// Checks against published standards: NIST FIPS 202/203/204 and SP 800-38D/56C/63B, RFC 5280, 7748,
// 8032, 8446, 9106, 9110, OWASP ASVS and the CWE list. docs/AUDIT.md says which test covers what.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import c from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import tls from 'node:tls';
import https from 'node:https';
import { spawn, spawnSync } from 'node:child_process';
import * as pqc from '../src/pqc.mjs';
import { selfSigned } from '../src/certificate.mjs';
import { FidelError, plain } from '../src/languages.mjs';
import { TLS_POLICY } from '../src/tls-policy.mjs';

const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'fidel-std-'))), fidel = path.resolve(import.meta.dirname, '../fidel');
const env = { ...process.env, FIDEL_PASSWORD: 'correct horse battery staple' }, f = (n) => path.join(dir, n), hex = (s) => Buffer.from(s, 'hex');
const children = []; after(() => children.forEach((p) => p.kill('SIGKILL')));
const unpack = (b) => { const out = []; for (let i = 0; i < b.length;) { const n = b.readUInt32BE(i); out.push(b.subarray(i + 4, i + 4 + n)); i += 4 + n; } return out; };
const pack = (l) => Buffer.concat(l.flatMap((x) => { const b = Buffer.from(x), n = Buffer.alloc(4); n.writeUInt32BE(b.length); return [n, b]; }));
const raw = (t) => Buffer.from(t.slice(t.indexOf('.') + 1), 'base64url');
const okp = (crv, x) => c.createPublicKey({ key: { kty: 'OKP', crv, x: x.toString('base64url') }, format: 'jwk' });
const pkcs8 = (head, d) => c.createPrivateKey({ key: Buffer.concat([hex(head), hex(d)]), format: 'der', type: 'pkcs8' });

test('published values: SHA3-512, AES-256-GCM, Argon2id, X448, Ed448', () => {
  assert.equal(pqc.hash('abc'), 'b751850b1a57168a5693cd924b6b096e08f621827444f70d884f5d0240d2712e10e116e9192af3c91a7ec57647e3934057340b4cf408d5a56592f8274eec53f0'); // FIPS 202
  const g = c.createCipheriv('aes-256-gcm', Buffer.alloc(32), Buffer.alloc(12));
  assert.equal(Buffer.concat([g.update(Buffer.alloc(16)), g.final(), g.getAuthTag()]).toString('hex'), 'cea7403d4d606b6e074ec5d3baf39d18d0d1c8a799996bf0265b98b5d48ab919'); // GCM test case 14
  assert.equal(c.argon2Sync('argon2id', { message: Buffer.alloc(32, 1), nonce: Buffer.alloc(16, 2), secret: Buffer.alloc(8, 3), associatedData: Buffer.alloc(12, 4), parallelism: 4, tagLength: 32, memory: 32, passes: 3 }).toString('hex'), '0d640df58d78766c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659'); // RFC 9106 5.3
  const x = pkcs8('3046020100300506032b656f043a0438', '3d262fddf9ec8e88495266fea19a34d28882acef045104d0d1aae121700a779c984c24f8cdd78fbff44943eba368f54b29259a4f1c600ad3');
  assert.equal(c.diffieHellman({ privateKey: x, publicKey: okp('X448', hex('06fce640fa3487bfda5f6cf2d5263f8aad88334cbd07437f020f08f9814dc031ddbdc38c19c6da2583fa5429db94ada18aa7a7fb4ef8a086')) }).toString('hex'), 'ce3e4ff95a60dc6697da1db1d85e6afbdf79b50a2412d7546d5f239fe14fbaadeb445fc66a01b0779d98223961111e21766282f73dd96b6f'); // RFC 7748 5.2
  const e = pkcs8('3047020100300506032b6571043b0439', '6c82a562cb808d10d632be89c8513ebf6c929f34ddfa8c9f63c9960ef6e348a3528c8a3fcc2f044e39a3fc5b94492f8f032e7549a20098f95b');
  assert.equal(c.sign(null, Buffer.alloc(0), e).toString('hex'), '533a37f6bbe457251f023c0d88f976ae2dfb504a843e34d2074fd823d41a591f2b233f034f628281f2fd7a22ddd47d7828c59bd0a21bfd3980ff0d2028d4b18a9df63e006c5d1c2d345b925d8dc00b4104852db99ac5c7cdda8530a113a0f4dbb61149f05a7363268c71d95808ff2e652600'); // RFC 8032 7.4
});

const swift = process.platform === 'darwin' && spawnSync('xcrun', ['swiftc', path.join(import.meta.dirname, 'apple/interop.swift'), '-o', f('interop')], { encoding: 'utf8', timeout: 60000 });
test("Fidel and Apple's separate implementation agree (FIPS 203, 204, 202, SP 800-56C)", { skip: swift?.status !== 0 && 'needs macOS 26 and Xcode' }, (t) => {
  for (let i = 0; i < 25; i++) {
    const k = pqc.newKeys(), priv = unpack(k.export()), pub = unpack(raw(k.publicText)), message = c.randomBytes(i * 7);
    const box = raw(pqc.encrypt(message, k.publicText)), header = box.subarray(0, 1624), signed = pack(['fidel-sign-v1', 'message', k.publicText, message]);
    const x448 = c.diffieHellman({ privateKey: c.createPrivateKey({ key: priv[0], format: 'der', type: 'pkcs8' }), publicKey: okp('X448', header.subarray(0, 56)) });
    const input = {
      kemSeed: priv[1].subarray(-64), dsaSeed: priv[3].subarray(-32), ct: header.subarray(56), header, sealed: box.subarray(1624), x448, signed, signature: unpack(raw(pqc.sign(message, k)))[1],
      info: Buffer.concat([Buffer.from('fidel-encrypt-v1\0'), c.createHash('sha3-512').update(pack([header, k.publicText])).digest()]),
    };
    const p = spawnSync(f('interop'), { input: JSON.stringify(Object.fromEntries(Object.entries(input).map(([n, v]) => [n, v.toString('base64')]))), encoding: 'utf8' });
    assert.equal(p.status, 0, p.stderr);
    const a = JSON.parse(p.stdout), b = (n) => Buffer.from(a[n], 'base64');
    if (a.old) return t.skip('needs macOS 26');
    assert.ok(pub[1].subarray(-1568).equals(b('kemPublic')) && pub[3].subarray(-2592).equals(b('dsaPublic'))); // the same seed gives the same key
    assert.ok(b('plain').equals(message)); assert.ok(b('sha3').equals(hex(pqc.hash(signed))));
    assert.ok(c.decapsulate(c.createPrivateKey({ key: priv[1], format: 'der', type: 'pkcs8' }), b('ct')).equals(b('shared')));
    assert.deepEqual([a.valid, a.tampered], [true, false]);
    assert.ok(c.verify(null, signed, c.createPublicKey({ key: pub[3], format: 'der', type: 'spki' }), b('signature')));
  }
});
test('keys and signatures the standards forbid are refused', () => {
  const k = pqc.newKeys(), pub = unpack(raw(k.publicText)), swap = (i, body) => { const l = [...pub]; l[i] = Buffer.concat([l[i].subarray(0, l[i].length - body.length), body]); return 'fidelpub1.' + pack(l).toString('base64url'); };
  for (const [i, bad] of [[0, Buffer.alloc(56)], [0, Buffer.from([1, ...Buffer.alloc(55)])], [1, Buffer.concat([Buffer.alloc(1536, 255), Buffer.alloc(32)])]]) // RFC 7748 6.2, FIPS 203 7.2
    assert.throws(() => pqc.encrypt(Buffer.from('x'), swap(i, bad)), `key part ${i}`);
  for (const i of [0, 1, 2, 3]) for (const end of [Buffer.alloc(1), Buffer.from('extra')]) { const l = [...pub]; l[i] = Buffer.concat([l[i], end]); const text = 'fidelpub1.' + pack(l).toString('base64url'); assert.throws(() => pqc.encrypt(Buffer.from('x'), text), { code: 'badkey' }); assert.throws(() => pqc.verify(Buffer.from('x'), 'fidelsig1.', text), { code: 'badkey' }); } // OpenSSL ignores such extra bytes
  const [ed, ml] = unpack(raw(pqc.sign(Buffer.from('x'), k))), L = 0x3fffffffffffffffffffffffffffffffffffffffffffffffffffffff7cca23e9c44edb49aed63690216cc2728dc58f552378c292ab5844f3n;
  let S = BigInt('0x' + Buffer.from(ed.subarray(57)).reverse().toString('hex')) + L; const other = Buffer.from(ed); for (let i = 57; i < 114; i++) { other[i] = Number(S & 255n); S >>= 8n; }
  const sig = (...l) => 'fidelsig1.' + pack(l).toString('base64url'), valid = (s) => pqc.verify(Buffer.from('x'), s, k.publicText);
  assert.ok(valid(sig(ed, ml)));
  for (const s of [sig(other, ml), sig(ml, ed), sig(ed), sig(ed, ml, ml), sig(ed, Buffer.concat([ml, Buffer.alloc(1)])), sig(Buffer.alloc(114), ml), sig(ed, Buffer.alloc(4627))]) assert.equal(valid(s), false); // RFC 8032 5.2.7
  assert.notEqual(pqc.sign(Buffer.from('x'), k), pqc.sign(Buffer.from('x'), k)); // FIPS 204 3.4: signing uses fresh randomness
});
test('passwords follow NIST SP 800-63B-4', () => {
  const make = (pw, n) => spawnSync(fidel, ['keygen', f(n)], { env: { ...env, FIDEL_PASSWORD: pw }, encoding: 'utf8' });
  for (const pw of ['fourteen chars', 'aaaaaaaaaaaaaaaaaaaa', 'abcdefabcdefabcdef', 'Password1234567!', 'passwordpassword1', '123456789012345', 'ሀለሐመሠረሰ']) { assert.equal(make(pw, 'weak').status, 1, pw); assert.ok(!fs.existsSync(f('weak.key'))); }
  for (const [i, pw] of ['zebra lamp quiet river', 'ዝሆን መብራት ጸጥታ ወንዝ ደመና', 'x'.repeat(3) + 'qvmzktrw pld fnb'].entries()) assert.equal(make(pw, `good${i}`).status, 0, pw);
  assert.equal(fs.statSync(f('good0.key')).mode & 0o777, 0o600);
});
test('certificates follow RFC 5280 and RFC 1123', { skip: spawnSync('openssl', ['version']).status !== 0 && 'needs openssl' }, () => {
  for (const host of ['localhost', 'a-b.example.com', '127.0.0.1', '::1', `${'a'.repeat(63)}.example`]) for (const browser of [true, false]) {
    const { cert } = selfSigned(host, { browser }), x = new c.X509Certificate(cert); fs.writeFileSync(f('c.crt'), cert);
    assert.ok(host.includes(':') || host === '127.0.0.1' ? x.checkIP(host) : x.checkHost(host)); assert.ok(!x.ca && x.verify(x.publicKey) && x.serialNumber.length === 32);
    const r = spawnSync('openssl', ['verify', '-x509_strict', '-purpose', 'sslserver', '-CAfile', f('c.crt'), f('c.crt')], { encoding: 'utf8' });
    if (browser || !/unsupported|unable|decode/i.test(r.stderr)) assert.equal(r.status, 0, host + r.stderr); // an old openssl does not know ML-DSA
  }
  for (const host of ['', '-a.com', 'a-.com', 'a..com', 'a.com.', 'a_b.com', '1.2.3.999', `${'a'.repeat(64)}.com`, '*.com', 'a b', 'a\0.com', 'a.com\n', 'ሀ.com', `${'a.'.repeat(130)}com`]) assert.throws(() => selfSigned(host), JSON.stringify(host));
});
test('terminal codes from other people are shown, not obeyed (CWE-150, CWE-117)', () => {
  assert.equal(plain('a\u001b[31m\u0007\u009b\u202eb\tሀ\n'), 'a\\u001b[31m\\u0007\\u009b\\u202eb\tሀ\n');
  assert.equal(new FidelError('undefined', ['x\n\u001b]0;y\u0007']).format('en'), "Error: 'x\\n\\u001b]0;y\\u0007' is not defined");
  fs.writeFileSync(f('esc.fidel'), 'print(from_json("\\"\\\\u001b[31mred\\""))');
  assert.equal(spawnSync(fidel, [f('esc.fidel')], { encoding: 'utf8' }).stdout, '\u001b[31mred\n'); // a file or pipe gets the exact text
  if (process.platform === 'darwin') assert.match(spawnSync('script', ['-q', '/dev/null', fidel, f('esc.fidel')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).stdout, /\\u001b\[31mred/);
});

// ---- the web server ----
let port, log = '';
async function server() {
  if (port) return;
  port = 30000 + (process.pid % 9000);
  assert.equal(spawnSync(fidel, ['cert', f('s'), 'localhost', '--browser'], { env }).status, 0);
  fs.writeFileSync(f('s.fidel'), `serve(${port}, fn(q) {\n    if q.path == "/err" {\n        let m = {}\n        return m[q.query.x]\n    }\n    if q.path == "/split" { return {a: 1, b: reply(200, "x", q.query.t)}.b }\n    return {path: q.path, body: q.body}\n})`);
  const p = spawn(fidel, ['--allow-serve', String(port), '--cert', f('s.crt'), f('s.fidel')], { env }); children.push(p);
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (log += d));
  while (!out.includes('https')) await new Promise((r) => setTimeout(r, 20));
}
const connect = (o = {}) => new Promise((ok, no) => { const s = tls.connect({ port, host: 'localhost', ca: fs.readFileSync(f('s.crt')), ...TLS_POLICY, ...o }, () => ok(s)); s.on('error', no); });
async function send(text, wait = 1500) { const s = await connect(); let got = ''; s.on('data', (d) => (got += d)); s.on('error', () => {}); s.write(text); await Promise.race([new Promise((r) => s.on('close', r)), new Promise((r) => setTimeout(r, wait))]); s.destroy(); return got; }

test('TLS: no older version, group or cipher is accepted (RFC 8446, RFC 9325)', async () => {
  await server();
  for (const o of [{ minVersion: 'TLSv1.2', maxVersion: 'TLSv1.2', ciphers: 'DEFAULT' }, { ecdhCurve: 'X25519' }, { ecdhCurve: 'P-384:P-256:X448' }, { ciphers: 'TLS_AES_128_GCM_SHA256' }]) await assert.rejects(connect(o), JSON.stringify(o));
  for (const g of ['X25519MLKEM768', 'SecP384r1MLKEM1024']) { const s = await connect({ ecdhCurve: g }); assert.equal(s.getEphemeralKeyInfo().name, g); s.destroy(); }
});
test('malformed and smuggled web requests are dropped (RFC 9112, CWE-444)', async () => {
  await server();
  const post = (h, b) => `POST / HTTP/1.1\r\nHost: localhost\r\n${h}\r\n\r\n${b}`;
  assert.match(await send(post('Content-Length: 2', 'hi')), /200 OK[^]*"body":"hi"/);
  const results = await Promise.all([
    post('Content-Length: 5\r\nTransfer-Encoding: chunked', '0\r\n\r\n'), post('Content-Length: 5\r\nContent-Length: 6', 'helloo'), post('Transfer-Encoding: xchunked', '0\r\n\r\n'), post('Transfer-Encoding: chunked, identity', '0\r\n\r\n'),
    post('Content-Length: +2', 'hi'), post('Content-Length: 0x2', 'hi'), post('Transfer-Encoding: chunked', '-1\r\nhi\r\n0\r\n\r\n'), 'GET / HTTP/1.1\r\n\r\n', 'GET / HTTP/1.1\r\nHost : localhost\r\n\r\n', 'GET / HTTP/1.1\nHost: localhost\n\n', 'GET / HTTP/1.1\r\nHost: localhost\r\nA: b\0c\r\n\r\n',
    'GET /a%00b HTTP/1.1\r\nHost: localhost\r\n\r\n', 'GET /a%0d%0ab HTTP/1.1\r\nHost: localhost\r\n\r\n', 'GET /%ff HTTP/1.1\r\nHost: localhost\r\n\r\n', 'TRACE / HTTP/1.1\r\nHost: localhost\r\n\r\n', 'CONNECT evil:443 HTTP/1.1\r\nHost: evil\r\n\r\n', `GET / HTTP/1.1\r\nHost: localhost\r\nA: ${'a'.repeat(20000)}\r\n\r\n`,
  ].map((t) => send(t)));
  results.forEach((r, i) => assert.ok(!/ 200 /.test(r), `request ${i}: ${r.slice(0, 80)}`));
});
test('answers carry the OWASP security headers, and cannot be split', async () => {
  await server();
  const head = (host) => send(`GET / HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`), local = await head('localhost'), site = await head('example.com');
  for (const h of ['x-content-type-options: nosniff', 'x-frame-options: DENY', 'referrer-policy: no-referrer', 'cache-control: no-store', 'cross-origin-opener-policy: same-origin', 'cross-origin-resource-policy: same-origin', "content-security-policy: default-src 'self'", 'permissions-policy: ']) assert.ok(local.includes(h), h);
  assert.match(site, /strict-transport-security: max-age=31536000/); assert.doesNotMatch(local, /strict-transport/); assert.doesNotMatch(local, /^(server|x-powered-by):/im);
  const split = await send('GET /split?t=a%0d%0aset-cookie:x HTTP/1.1\r\nHost: localhost\r\n\r\n'); assert.match(split, / 500 /); assert.doesNotMatch(split, /set-cookie/);
  const e = await send('GET /err?x=%1b]0;owned%07%0aError:+fake HTTP/1.1\r\nHost: localhost\r\n\r\n'); assert.match(e, / 500 /); assert.doesNotMatch(e, /owned/);
  assert.match(log, /\\u001b\]0;owned\\u0007\\nError: fake/); assert.ok(!log.includes('\u001b'));
});
test('the client refuses certificates that are expired, misused or for another name (RFC 5280, RFC 9525)', { skip: spawnSync('openssl', ['version']).status !== 0 && 'needs openssl' }, async () => {
  const cases = { good: [['-days', '2'], 'serverAuth', 'localhost'], expired: [['-not_before', '20200101000000Z', '-not_after', '20210101000000Z'], 'serverAuth', 'localhost'], early: [['-not_before', '20400101000000Z', '-not_after', '20410101000000Z'], 'serverAuth', 'localhost'], usage: [['-days', '2'], 'clientAuth', 'localhost'], name: [['-days', '2'], 'serverAuth', 'other.example'] };
  let next = port ? port + 1 : 30000 + (process.pid % 9000) + 1;
  await Promise.all(Object.entries(cases).map(async ([n, [time, use, host]]) => {
    const r = spawnSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-384', '-nodes', '-keyout', f(`${n}.k`), '-out', f(`${n}.c`), '-subj', `/CN=${host}`, '-addext', `subjectAltName=DNS:${host}`, '-addext', `extendedKeyUsage=${use}`, ...time], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const at = next++, s = https.createServer({ ...TLS_POLICY, cert: fs.readFileSync(f(`${n}.c`)), key: fs.readFileSync(f(`${n}.k`)) }, (q, a) => a.end('reached')); s.on('tlsClientError', () => {});
    await new Promise((ok) => s.listen(at, 'localhost', ok));
    fs.writeFileSync(f(`${n}.fidel`), `print(fetch("https://localhost:${at}/").body)`);
    const p = spawn(fidel, ['--allow-net', `localhost:${at}`, '--trust-cert', f(`${n}.c`), f(`${n}.fidel`)]); let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
    await new Promise((ok) => p.on('close', ok)); s.close(); s.closeAllConnections();
    if (n === 'good') assert.equal(out, 'reached\n'); else assert.ok(!out.includes('reached') && /CERT|ERR_TLS|INVALID_PURPOSE/.test(out), `${n}: ${out}`);
  }));
});
