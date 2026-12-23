import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import tls from 'node:tls';
import https from 'node:https';
import { spawn } from 'node:child_process';
import { TLS_POLICY } from '../src/tls-policy.mjs';
import { selfSigned } from '../src/certificate.mjs';

const root = path.resolve(import.meta.dirname, '..'), cli = path.join(root, 'fidel.mjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fidel-net-')), f = (n) => path.join(dir, n);
const env = { ...process.env, FIDEL_PASSWORD: 'correct horse battery' };
const PORT = 20000 + (process.pid % 20000), BOOK = 8443;
const children = [];
const start = (args) => { const p = spawn(process.execPath, [cli, ...args], { env }); children.push(p); p.out = ''; p.err = ''; p.stdout.on('data', (d) => (p.out += d)); p.stderr.on('data', (d) => (p.err += d)); return p; };
const cmd = (args) => new Promise((r) => { const p = start(args); p.on('close', (status) => r({ status, out: p.out, err: p.err })); });
const code = (src, ...args) => { fs.writeFileSync(f('c.fidel'), src); return cmd([...args, f('c.fidel')]); };
const ready = async (p) => { for (let i = 0; i < 100 && !p.out.includes('https://'); i++) await new Promise((r) => setTimeout(r, 50)); assert.match(p.out, /https:/, p.err); };
const ask = (pathName, { port = PORT, body, ...o } = {}) => new Promise((ok, no) => {
  const r = https.request({ host: 'localhost', port, path: pathName, ca: fs.readFileSync(f('s.crt')), agent: false, ...TLS_POLICY, ...o }, (res) => { let b = ''; res.on('data', (d) => (b += d)); res.on('end', () => ok({ status: res.statusCode, headers: res.headers, body: b })); });
  r.on('error', no); r.end(body);
});
let server;
before(async () => {
  assert.equal((await cmd(['cert', f('s'), 'localhost'])).status, 0);
  fs.writeFileSync(f('s.fidel'), `
let n = 0
serve(${PORT}, fn(q) {
  if q.path == "/crash" { return [1][5] }
  if q.path == "/secret" { return {x: secret("hunter2")} }
  if q.path == "/inject" { let r = reply(200, "x")
    r.headers["x-a"] = "1\\nset-cookie: evil=1"
    return r }
  if q.path == "/length" { let r = reply(200, "x")
    r.headers["Content-Length"] = "99"
    return r }
  if q.path == "/status" { return reply(99, "x") }
  if q.path == "/deep" { fn f() { return f() }
    return f() }
  if q.path == "/none" { return null }
  if q.path == "/slow" { let i = 0
    while i < 200000000 { i += 1 } }
  if q.path == "/forever" { while true { try { while true { } } catch e { } } }
  if q.path == "/hog" { let l = [0]
    while true { l = l + l } }
  if q.path == "/html" { return reply(200, escape_html("<script>'\\"&"), "html") }
  n += 1
  return {ዘዴ: q.ዘዴ, path: q.መንገድ, query: q.query, body: q.ይዘት, n: n}
})`);
  server = start(['--allow-serve', String(PORT), '--cert', f('s.crt'), '--request-time', '2', f('s.fidel')]);
  await ready(server);
});
after(() => children.forEach((p) => p.kill()));

test('requests reach the program, in either language', async () => {
  const r = await ask('/%E1%88%B0?a=1&a=2&__proto__=x', { method: 'POST', body: 'ሰላም' });
  assert.deepEqual(JSON.parse(r.body), JSON.parse('{"ዘዴ":"POST","path":"/ሰ","query":{"a":"2","__proto__":"x"},"body":"ሰላም","n":1}'));
  assert.equal(r.headers['content-type'], 'application/json');
  assert.equal(r.headers['x-content-type-options'], 'nosniff');
  assert.match(r.headers['content-security-policy'], /default-src 'self'/);
  assert.equal((await ask('/none')).status, 204);
  assert.equal((await ask('/html')).body, '&#60;script&#62;&#39;&#34;&#38;');
});
test('program mistakes give a plain 500 and the server keeps running', async () => {
  for (const p of ['/crash', '/secret', '/inject', '/length', '/status', '/deep']) {
    const r = await ask(p);
    assert.equal(r.status, 500, p);
    assert.ok(!/hunter2|line|position/.test(r.body) && !r.headers['set-cookie']);
  }
  assert.equal((await ask('/')).status, 200);
  assert.ok(!server.err.includes('hunter2'));
});
test('a visitor cannot tie up the server forever', async () => {
  const t = Date.now();
  assert.equal((await ask('/forever')).status, 500);
  assert.ok(Date.now() - t < 4000);
  assert.equal((await ask('/hog')).status, 500);
  assert.equal((await ask('/')).status, 200);
  assert.match(server.err, /time limit[^]*memory/);
});
test('hostile requests are refused', async () => {
  assert.equal((await ask('/', { method: 'POST', body: 'x'.repeat(1024 * 1024 + 1) }).catch(() => ({ status: 413 }))).status, 413);
  assert.equal((await ask('/%ff')).status, 400);
  assert.equal((await ask('/', { method: 'POST', headers: { 'sec-fetch-site': 'cross-site' }, body: 'x' })).status, 403);
  assert.equal((await ask('/', { headers: { 'x-big': 'a'.repeat(20000) } }).catch(() => ({ status: 431 }))).status, 431);
  for (const raw of ['GARBAGE\r\n\r\n', 'POST / HTTP/1.1\r\nHost: a\r\nContent-Length: 3\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n']) {
    const got = await new Promise((r) => { let b = ''; const s = tls.connect({ port: PORT, host: 'localhost', servername: 'localhost', ca: fs.readFileSync(f('s.crt')), ...TLS_POLICY }, () => s.write(raw)); s.on('data', (d) => (b += d)); s.on('error', () => r(b)); s.on('close', () => r(b)); });
    assert.ok(!got.includes('200 OK'), got);
  }
  assert.equal((await ask('/')).status, 200);
});
test('server: connections without post-quantum protection cannot be made', async () => {
  for (const o of [{ ecdhCurve: 'X25519' }, { ecdhCurve: 'P-256:P-384:X448' }, { minVersion: 'TLSv1.2', maxVersion: 'TLSv1.2', ecdhCurve: 'auto', ciphers: undefined }])
    await assert.rejects(ask('/', o), /handshake|protocol|version|ssl/i);
  for (const g of ['X25519MLKEM768', 'SecP384r1MLKEM1024']) assert.equal((await ask('/', { ecdhCurve: g })).status, 200);
  await new Promise((r) => { const s = https.request({ host: 'localhost', port: PORT, ca: fs.readFileSync(f('s.crt')), agent: false, ...TLS_POLICY }); s.on('response', (m) => { assert.match(m.socket.getEphemeralKeyInfo().name, /MLKEM/); m.resume(); r(); }); s.end(); });
});
test('client: refuses servers that are not post-quantum, untrusted, or misnamed', async () => {
  const good = selfSigned('localhost'), wrong = selfSigned('other.test');
  const listen = async (o) => { const s = https.createServer(o, (q, r) => r.end('leak')); await new Promise((r) => s.listen(0, r)); return s; };
  const go = async (s, cert) => { fs.writeFileSync(f('t.crt'), cert); const h = `localhost:${s.address().port}`; const r = await code(`print(fetch("https://${h}/").body)`, '--allow-net', h, '--trust-cert', f('t.crt')); s.close(); return r; };
  for (const o of [{ ecdhCurve: 'X25519' }, { maxVersion: 'TLSv1.2', c: 1 }]) {
    const c = o.c ? selfSigned('localhost', { browser: true }) : good;
    const r = await go(await listen({ ...c, ...o }), c.cert);
    assert.match(r.err, /does not support post-quantum/); assert.equal(r.out, '');
  }
  assert.match((await go(await listen(good), wrong.cert)).err, /SELF_SIGNED/);
  assert.match((await go(await listen(wrong), wrong.cert)).err, /ALTNAME/);
  assert.equal((await go(await listen(good), good.cert)).out, 'leak\n');
  const web = selfSigned('localhost', { browser: true });
  assert.equal((await go(await listen(web), web.cert)).out, 'leak\n');
});
test('client: permissions, addresses, headers, redirects, timeouts', async () => {
  const h = `localhost:${PORT}`, net = ['--allow-net', h, '--trust-cert', f('s.crt')];
  assert.match((await code(`fetch("https://${h}/")`)).err, /not allowed/);
  assert.match((await code(`fetch("https://localhost:1/")`, ...net)).err, /not allowed/);
  assert.match((await code(`fetch("https://${h}@evil.test/")`, ...net)).err, /https:\/\/ addresses/);
  assert.match((await code(`fetch("https://${h}.evil.test/")`, ...net)).err, /https:\/\/ addresses|not allowed/);
  for (const u of ['http://' + h, 'file:///etc/passwd', 'nope']) assert.match((await code(`fetch("${u}")`, ...net)).err, /https:\/\/ addresses/);
  assert.match((await code(`fetch("https://${h}/", {headers: {Host: "x"}})`, ...net)).err, /automatically/);
  assert.match((await code(`fetch("https://${h}/", {headers: {a: "1\\n2: 3"}})`, ...net)).err, /ERR_INVALID_CHAR/);
  assert.match((await code(`fetch("https://${h}/slow", {timeout: 0.05})`, ...net)).err, /TIMEOUT/);
  const r = await code(`ይሁን መ = አምጣ("https://${h}/x", {ዘዴ: "PUT", ይዘት: {ሀ: [1]}})\nአሳይ(መ.ሁኔታ, ከጄሰን(መ.ይዘት).body)`, ...net);
  assert.equal(r.out, '200 {"ሀ":[1]}\n', r.err);
});
test('serving needs permission and the certificate password', async () => {
  assert.match((await code('serve(9, fn(q) { return 1 })')).err, /not allowed/);
  assert.match((await code('serve(9, fn(q) { return 1 })', '--allow-serve', '10', '--cert', f('s.crt'))).err, /not allowed/);
  assert.match((await code('1', '--allow-serve', '10')).err, /--cert/);
  assert.ok(!fs.readFileSync(f('s.crt.key'), 'utf8').includes('PRIVATE'));
  assert.equal(fs.statSync(f('s.crt.key')).mode & 0o777, 0o600);
  assert.match((await code(`serve(${PORT}, fn(q) { return 1 })`, '--allow-serve', String(PORT), '--cert', f('s.crt'))).err, /EADDRINUSE/);
});
test('guestbook example escapes what visitors write', async () => {
  const p = start(['--allow-serve', String(BOOK), '--cert', f('s.crt'), path.join(root, 'examples/web/guestbook.fidel')]);
  await ready(p);
  const post = (body) => ask(encodeURI('/ጻፍ'), { port: BOOK, method: 'POST', body });
  const r = await post(new URLSearchParams({ name: 'አልማዝ', text: '<script>alert(1)</script>' }).toString());
  assert.equal(r.status, 303); assert.equal(r.headers.location, '/');
  const page = await ask('/', { port: BOOK });
  assert.ok(page.body.includes('አልማዝ') && !page.body.includes('<script>'));
  assert.equal((await post('name=x')).status, 400);
  assert.equal((await ask('/zzz', { port: BOOK })).status, 404);
  if (process.env.SAVE_PAGE) fs.writeFileSync(process.env.SAVE_PAGE, page.body);
});
test('packages from a link: post-quantum only, signature still decides', async () => {
  const { pack } = await import('../src/packages.mjs'), { newKeys } = await import('../src/pqc.mjs');
  const src = f('pkg'); fs.mkdirSync(src);
  fs.writeFileSync(path.join(src, 'fidel.json'), JSON.stringify({ name: 'demo', version: '1.0.0', description: '', needs: [], requires: {} })); fs.writeFileSync(path.join(src, 'main.fidel'), 'let v = 1');
  const { text } = pack(src, newKeys()), c = selfSigned('localhost'); fs.writeFileSync(f('p.crt'), c.cert);
  const handler = (q, r) => {
    if (q.url === '/moved') return r.writeHead(302, { location: '/demo' }).end();
    if (q.url === '/plain') return r.writeHead(302, { location: 'http://localhost:1/demo' }).end();
    if (q.url === '/loop') return r.writeHead(302, { location: '/loop' }).end();
    if (q.url === '/bad') return r.end(text.replace('let v = 1', 'let v = 2'));
    if (q.url === '/demo') return r.end(text);
    r.writeHead(404).end();
  };
  const listen = async (o) => { const s = https.createServer({ key: c.key, cert: c.cert, ...o }, handler); await new Promise((r) => s.listen(0, r)); return s; };
  const s = await listen({}), old = await listen({ ecdhCurve: 'X25519' });
  const add = async (srv, p) => { const d = fs.mkdtempSync(f('in-')); const r = await cmd(['add', '--yes', '--project', d, '--trust-cert', f('p.crt'), `https://localhost:${srv.address().port}${p}`]); return { ...r, files: fs.readdirSync(d) }; };
  const [a, b, bad, plain, loop, none, classic] = await Promise.all([add(s, '/demo'), add(s, '/moved'), add(s, '/bad'), add(s, '/plain'), add(s, '/loop'), add(s, '/none'), add(old, '/demo')]);
  s.close(); old.close();
  for (const r of [a, b]) { assert.equal(r.status, 0, r.err); assert.deepEqual(r.files, ['fidel.lock', 'packages']); }
  for (const [r, re] of [[bad, /damaged/], [plain, /https:\/\/ addresses/], [loop, /redirects/], [none, /404/], [classic, /post-quantum/]]) { assert.equal(r.status, 1); assert.match(r.err, re); assert.deepEqual(r.files, []); }
});
