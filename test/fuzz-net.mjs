// Random and damaged input for the parts that listen or write binary formats:
// the web server, the web client, the certificate encoder and the editor's debugger protocol.
//   node test/fuzz-net.mjs [seconds] [seed]
import c from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import tls from 'node:tls';
import { spawn, spawnSync } from 'node:child_process';
import { selfSigned } from '../src/certificate.mjs';
import { TLS_POLICY } from '../src/tls-policy.mjs';

const seconds = Number(process.argv[2] ?? 20);
let seed = Number(process.argv[3] ?? Date.now() % 2147483647) || 1;
console.log(`seed ${seed}`);
const rnd = (n) => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) % n; }; // mulberry32
const pick = (a) => a[rnd(a.length)];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fidel-fuzz-')), fidel = path.resolve(import.meta.dirname, '../fidel'), port = 20000 + (process.pid % 9000);
const env = { ...process.env, FIDEL_PASSWORD: 'correct horse battery staple' }, f = (n) => path.join(dir, n), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = new Set(), count = { requests: 0, answers: 0, certificates: 0, 'debugger messages': 0, 'server answers read': 0 }, end = Date.now() + seconds * 1000, children = [];
process.on('exit', () => children.forEach((p) => p.kill('SIGKILL')));
const junk = ['\0', '\r', '\n', '\r\n', '\r\n\r\n', ' ', ':', '%', '%00', '%0a', '%2e%2e/', '../', '\xff', '\x1b', '"', '{', '99999999999999999999', '-1', '0x10', 'chunked', 'Transfer-Encoding: chunked\r\n', 'Content-Length: 3\r\n', 'Host: a\r\n', 'Expect: 100-continue\r\n', 'Upgrade: h2c\r\n', 'HTTP/1.0', 'HTTP/2.0', '__proto__', 'a'.repeat(9000)];
const hurt = (s) => { for (let i = rnd(4) + 1; i; i--) { const at = rnd(s.length + 1); s = [s.slice(0, at) + pick(junk) + s.slice(at), s.slice(0, at) + s.slice(at + rnd(12)), s.slice(0, at) + String.fromCharCode(rnd(256)) + s.slice(at + 1)][rnd(3)]; } return s; };

async function webServer() {
  spawnSync(fidel, ['cert', f('s'), 'localhost', '--browser'], { env });
  fs.writeFileSync(f('s.fidel'), `serve(${port}, fn(q) {\n    if q.path == "/alive" { return "yes" }\n    return reply(200, to_json({p: q.path, q: q.query, h: q.headers, b: q.body}), "text/plain")\n})`);
  const p = spawn(fidel, ['--allow-serve', String(port), '--cert', f('s.crt'), f('s.fidel')], { env }); children.push(p);
  let out = '', err = '', dead = false; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d)); p.on('exit', () => (dead = true));
  while (!out.includes('https') && !dead) await sleep(20);
  const ca = fs.readFileSync(f('s.crt')), good = ['GET /a?b=c HTTP/1.1\r\nHost: localhost\r\nCookie: x=y\r\n\r\n', 'POST /p HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: 7\r\n\r\n{"a":1}', 'POST /p HTTP/1.1\r\nHost: localhost\r\nTransfer-Encoding: chunked\r\n\r\n3\r\nabc\r\n0\r\n\r\n'];
  const one = () => new Promise((done) => {
    const s = tls.connect({ port, host: 'localhost', ca, ...TLS_POLICY }, () => { s.write(Buffer.from(hurt(pick(good)), 'latin1')); setTimeout(() => s.destroy(), 60); });
    s.on('data', () => count.answers++); s.on('error', () => {}); s.on('close', () => { count.requests++; done(); });
  });
  const worker = async () => { while (Date.now() < end && !dead) await one(); };
  await Promise.all(Array.from({ length: 12 }, worker));
  const alive = await new Promise((ok) => https.get({ port, host: 'localhost', path: '/alive', ca, agent: false, ...TLS_POLICY }, (r) => { r.resume(); ok(r.statusCode); }).on('error', (e) => ok(e.message)));
  if (dead || alive !== 200) failures.add(`the web server did not survive: ${alive} ${err.slice(-500)}`);
  for (const l of err.split('\n')) if (l && !/^(Error|ስህተት)/.test(l)) failures.add('server log: ' + l.slice(0, 200));
}
async function webClient() { // a hostile server sends damaged answers
  const { cert, key } = selfSigned('localhost', { browser: true }), at = port + 1;
  const s = tls.createServer({ ...TLS_POLICY, cert, key }, (sock) => { sock.on('error', () => {}); sock.once('data', () => sock.end(Buffer.from(hurt(pick(['HTTP/1.1 200 OK\r\nContent-Length: 2\r\nSet-Cookie: a\r\nSet-Cookie: b\r\n\r\nhi', 'HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n2\r\nhi\r\n0\r\n\r\n'])), 'latin1'))); });
  await new Promise((ok) => s.listen(at, 'localhost', ok)); fs.writeFileSync(f('h.crt'), cert);
  fs.writeFileSync(f('h.fidel'), `for i in range(1000000) {\n    try { let r = fetch("https://localhost:${at}/", {timeout: 2})\n        to_json([r.status, r.headers, r.body])\n        print("a") } catch e { print("b") }\n}`);
  const p = spawn(fidel, ['--allow-net', `localhost:${at}`, '--trust-cert', f('h.crt'), f('h.fidel')]); children.push(p);
  let err = '', dead = null; p.stdout.on('data', (d) => (count['server answers read'] += d.length / 2)); p.stderr.on('data', (d) => (err += d)); p.on('exit', (x) => (dead = x));
  while (Date.now() < end && dead === null) await sleep(100);
  if (dead !== null) failures.add(`the web client stopped (${dead}): ${err.slice(0, 500)}`);
  p.kill('SIGKILL'); s.close();
}
async function certificates() {
  const parts = ['a', 'B', '0', '-', '.', 'example', 'com', '::', ':', '1', '255', 'ffff', '*', ' ', '\0', 'ሀ', 'x'.repeat(63)];
  while (Date.now() < end) {
    const host = Array.from({ length: rnd(9) }, () => pick(parts)).join('');
    let made = null;
    try { made = selfSigned(host, { browser: true }); } catch (e) { if (!/^Not a valid host/.test(e.message)) failures.add(`certificate for ${JSON.stringify(host)}: ${e.message}`); }
    if (made) try { const x = new c.X509Certificate(made.cert); if (!x.verify(x.publicKey) || x.ca || !(x.checkHost(host) || x.checkIP(host))) throw new Error('does not match its own name'); } catch (e) { failures.add(`certificate for ${JSON.stringify(host)}: ${e.message}`); }
    count.certificates++; await sleep(1);
  }
}
async function debuggerProtocol() {
  const program = f('d.fidel'); fs.writeFileSync(program, 'let a = [1, {b: 2}]\nfor i in range(3) { a[0] += i }\nprint(a)\n');
  const values = [null, 0, -1, 1e99, '', 'x', [], {}, true, [null], { path: 5 }, { path: program }, [{ line: 'x' }], [{ line: 2, condition: 5 }], [{ line: 2, condition: 'i ==' }], 'a[1]', '__proto__'];
  const names = ['initialize', 'launch', 'setBreakpoints', 'setExceptionBreakpoints', 'configurationDone', 'threads', 'stackTrace', 'scopes', 'variables', 'evaluate', 'next', 'stepIn', 'stepOut', 'continue', 'pause', 'nonsense', '__proto__', 'constructor', 5, null];
  const keys = ['program', 'source', 'breakpoints', 'filters', 'threadId', 'frameId', 'variablesReference', 'expression', 'context', 'args'];
  while (Date.now() < end) {
    const p = spawn(fidel, ['debug', '--editor'], { cwd: dir }); children.push(p); p.stdin.on('error', () => {}); p.stdout.resume();
    let err = '', closed = false; p.stderr.on('data', (d) => (err += d)); const gone = new Promise((r) => p.on('close', () => { closed = true; r(); }));
    let seq = 0; const send = (command, args) => { let m = JSON.stringify({ seq: ++seq, type: 'request', command, arguments: args }); if (rnd(40) === 0) m = m.slice(0, rnd(m.length)); p.stdin.write(`Content-Length: ${Buffer.byteLength(m)}\r\n\r\n${m}`); count['debugger messages']++; };
    if (rnd(4)) { send('initialize', {}); send('launch', { program, stopOnEntry: true }); send('configurationDone', {}); }
    for (let i = 0; i < 60; i++) send(pick(names), rnd(8) ? Object.fromEntries(Array.from({ length: rnd(4) }, () => [pick(keys), pick(values)])) : pick(values));
    await Promise.race([gone, sleep(400)]); p.stdin.end(); await Promise.race([gone, sleep(3000)]);
    if (!closed) { failures.add('the debugger kept running after the editor left'); p.kill('SIGKILL'); }
    const bad = /(\w*Error[^\n]*\n\s+at [^\n]*)/.exec(err); if (bad) failures.add('debugger: ' + bad[1]);
  }
}
await Promise.all([webServer(), webClient(), certificates(), debuggerProtocol()]);
console.log(count);
for (const x of failures) console.log(x);
console.log(failures.size ? `${failures.size} different failures` : 'no failures');
process.exit(failures.size ? 1 : 0);
