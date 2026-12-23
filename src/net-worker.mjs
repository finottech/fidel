// Does the network work on its own thread, so Fidel programs can stay simple and sequential.
import { workerData } from 'node:worker_threads';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import { TLS_POLICY, GROUPS } from './tls-policy.mjs';

const { port, signal } = workerData;
const flag = new Int32Array(signal);
const send = (m) => { port.postMessage(m); Atomics.add(flag, 0, 1); Atomics.notify(flag, 0); };
process.on('uncaughtException', (e) => send({ fatal: e.code ?? e.message }));

const MAX_REQUEST = 1024 * 1024, MAX_RESPONSE = 10 * 1024 * 1024, MAX_WAITING = 256;
const MAX_BUFFERED = 64 * 1024 * 1024; // of request bodies, from all visitors together
let buffered = 0;
const SAFE_HEADERS = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'cache-control': 'no-store', // answers may be private
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};

function readBody(stream, max, done, count = () => true) {
  const parts = []; let size = 0, over = false;
  stream.on('data', (d) => {
    if (over) return;
    size += d.length;
    if (size > max || !count(d.length)) { over = true; parts.length = 0; done(null); } else parts.push(d);
  });
  stream.on('end', () => over || done(Buffer.concat(parts).toString()));
}

const waiting = new Map();
let nextId = 0;
function serve({ host, portNumber, cert, key }) {
  const server = https.createServer({ ...TLS_POLICY, cert, key, maxHeaderSize: 16384, headersTimeout: 10000, requestTimeout: 30000, handshakeTimeout: 10000 }, (req, res) => {
    const plain = (code, close) => { if (!res.headersSent) res.writeHead(code, { 'content-type': 'text/plain', ...(close && { connection: 'close' }) }); res.end(); };
    if (req.method === 'TRACE') return plain(405, true); // it repeats a visitor's headers back
    // Tell browsers to use only https here for a year. Not on localhost, where other programs share the name.
    const name = (req.headers.host ?? '').replace(/:\d+$/, '').toLowerCase();
    if (!/(^|\.)localhost$/.test(name) && !net.isIP(name.replace(/^\[|\]$/g, ''))) res.setHeader('strict-transport-security', 'max-age=31536000');
    // Browsers label requests made by other websites. Those may read pages, never change things.
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && ['cross-site', 'same-site'].includes(req.headers['sec-fetch-site'])) return plain(403, true);
    let mine = 0; // given back when the answer is finished or the visitor leaves
    res.on('close', () => { buffered -= mine; mine = 0; });
    readBody(req, MAX_REQUEST, (body) => {
      if (body === null) return plain(413, true);
      if (waiting.size >= MAX_WAITING) return plain(503);
      const [rawPath, ...q] = req.url.split('?');
      let path;
      try { path = decodeURIComponent(rawPath); } catch { return plain(400); }
      if (/[\u0000-\u001f\u007f]/.test(path)) return plain(400);
      const id = nextId++;
      waiting.set(id, res);
      res.on('close', () => waiting.delete(id));
      send({ request: { id, method: req.method, path, query: [...new URLSearchParams(q.join('?'))], headers: Object.entries(req.headers), body } });
    }, (n) => { buffered += n; mine += n; return buffered <= MAX_BUFFERED; });
  });
  server.maxConnections = 1000;
  server.setTimeout(60000); // a visitor who stops reading or sending is let go
  server.on('tlsClientError', (e, socket) => socket.destroy());
  server.on('clientError', (e, socket) => socket.destroy());
  server.on('error', (e) => send({ error: e.code ?? e.message }));
  server.listen(portNumber, host, () => send({ listening: true }));
}
function respond({ id, status, headers, body }) {
  const res = waiting.get(id);
  waiting.delete(id);
  if (!res || res.destroyed) return;
  try {
    for (const [k, v] of Object.entries(SAFE_HEADERS)) res.setHeader(k, v);
    for (const [k, v] of headers) res.setHeader(k, v);
    res.statusCode = status;
    res.end(body);
  } catch { // an invalid header or status from the program
    for (const h of res.getHeaderNames()) res.removeHeader(h);
    res.statusCode = 500; res.end();
  }
}

function fetchUrl({ url, method, headers, body, trust, timeout }) {
  let finished = false;
  const done = (m) => { if (!finished) { finished = true; clearTimeout(timer); send(m); } };
  let req;
  const timer = setTimeout(() => { done({ error: 'TIMEOUT' }); req?.destroy(); }, timeout);
  try {
    req = https.request(url, {
      ...TLS_POLICY, method, headers: Object.fromEntries(headers), agent: false, rejectUnauthorized: true,
      ca: trust ? [...tls.rootCertificates, trust] : undefined,
    }, (res) => {
      // The policy already guarantees this; check what was really negotiated anyway.
      if (!GROUPS.includes(res.socket.getEphemeralKeyInfo()?.name)) { done({ error: 'NOT_POST_QUANTUM' }); return req.destroy(); }
      res.on('error', (e) => done({ error: e.code ?? 'CLOSED' }));
      readBody(res, MAX_RESPONSE, (text) => {
        if (text === null) { done({ error: 'TOO_LARGE' }); return req.destroy(); }
        done({ response: { status: res.statusCode, headers: Object.entries(res.headers), body: text } });
      });
    });
    req.on('error', (e) => done({ error: /handshake|protocol version|no suitable|insufficient/i.test(e.message) ? 'NOT_POST_QUANTUM' : e.code ?? e.message }));
    req.end(body);
  } catch (e) { done({ error: e.code ?? e.message }); }
}

port.on('message', (m) => ({ serve, respond, fetchUrl })[m.do](m));
