// One test for every weakness found while preparing for the audit, and for the written formats.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { parse } from '../src/parser.mjs';
import { Interpreter } from '../src/interpreter.mjs';
import { isPackageName } from '../src/packages.mjs';
import { FidelError } from '../src/languages.mjs';
import { TLS_POLICY } from '../src/tls-policy.mjs';
import * as pqc from '../src/pqc.mjs';
import { fidel, windows } from './program.mjs';

const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'fidel-audit-')));
const run = (src, o = {}) => { let s = ''; new Interpreter({ out: (x) => (s += x), ...o }).run(parse(src)); return s.trim(); };
const fails = (src, code, o) => assert.throws(() => run(src, o), (e) => { assert.equal(e instanceof FidelError ? e.code : e.stack, code, JSON.stringify(src).slice(0, 100)); return true; });

test('line breaks and characters that some editors hide', () => {
  for (const c of ['\r', '\u0085', '\u2028', '\u2029', '\u00ad', '\u3164', '\ufff9', '\u{e0041}', '\u1249']) { fails(`# note${c}print(1)`, 'hidden'); fails(`print("a${c}b")`, 'hidden'); }
  assert.equal(run('# windows\r\nprint("ሀ 😀")\r\n'), 'ሀ 😀');
});
test('look-alike names that mix alphabets', () => {
  for (const n of ['tዐtal', 'ሀa', 'a_ዐb']) fails(`let ${n} = 1`, 'mixed');
  assert.equal(run('let x_ዋጋ = 1\nlet ዋጋ1 = 2\nprint(x_ዋጋ + ዋጋ1)'), '3');
  assert.ok(!isPackageName('ሀ\u1249'));
});
test('text searches made to be slow still obey the time limit', () => {
  const src = (f) => `let a = "a"\nfor i in range(20) { a = a + a }\nlet h = slice(a, 0, 500000)\nlet b = h + "b" + h\nprint(${f})`;
  for (const [f, want] of [['has(a, b)', 'false'], ['position(a + b, b)', '1048576'], ['length(split(a + b + a, b))', '2'], ['length(replace(a + b, b, "x"))', '1048577']]) {
    const t = Date.now(); assert.equal(run(src(f), { maxTime: 10 }), want, f); assert.ok(Date.now() - t < 5000, f);
  }
  // The careful search and the plain one agree.
  const r = new Interpreter(); let seed = 5; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n, word = (n) => Array.from({ length: n }, () => 'ab'[rnd(2)]).join('');
  for (let i = 0; i < 40; i++) { const s = word(3e5), w = rnd(2) ? s.slice(1e5, 1e5 + 40 + rnd(100)) : word(40); assert.equal(r.find(s + s, w, rnd(1000)) >= 0, (s + s).includes(w)); assert.equal(r.find(s + s, w, 7), (s + s).indexOf(w, 7)); }
});
test('huge JSON meets the memory limit instead of crashing', () => {
  for (const piece of ['{},', '[],', '0,', '{\\"a\\":0},']) fails(`let a = "${piece}"\nfor i in range(${piece.length > 6 ? 21 : 23}) { a = a + a }\nfrom_json("[" + a + "1]")`, 'memory', { maxMemory: 128, maxTime: 20 });
  assert.equal(run('print(length(from_json(to_json(range(200000)))))'), '200000');
});
test('unlock cannot open a private-key file, new or old', () => {
  const k = pqc.newKeys(), pw = Buffer.from('correct horse battery'), old = pqc.lock(k.export(), pw);
  fails('unlock(save_keys(new_keys(), "pw"), "pw")', 'decrypt');
  fails(`unlock(${JSON.stringify(old)}, "correct horse battery")`, 'decrypt');
  assert.equal(pqc.importKeys(pqc.unlock(old, pw, 'keys')).publicText, k.publicText);                       // old files still load
  assert.equal(pqc.importKeys(pqc.unlock(pqc.lock(k.export(), pw, 'keys'), pw, 'keys')).publicText, k.publicText);
  const swap = pqc.lock(k.export(), pw, 'keys').replace('fidelkeys1.', 'fidellock1.');
  for (const kind of ['data', 'keys', 'cert']) assert.throws(() => pqc.unlock(swap, pw, kind), { code: 'decrypt' }); // the label itself is protected
  assert.equal(run('print(unlock(lock("ሰላም", "pw"), "pw"))'), 'ሰላም');
});
test('random at the edge of exact numbers', () => { fails('random(9007199254740990, 9007199254740991)', 'numeral'); assert.match(run('print(random(9007199254740989, 9007199254740990))'), /^90071992547409(89|90)$/); });
test('files: links, pipes and folders are refused, and saving replaces everything', () => {
  fs.writeFileSync(path.join(dir, 'a.txt'), 'a long text'); fs.symlinkSync('a.txt', path.join(dir, 'inside-link')); if (!windows) execFileSync('mkfifo', [path.join(dir, 'pipe')]); fs.mkdirSync(path.join(dir, 'folder'));
  assert.equal(run('write_file("a.txt", "ሀ")\nwrite_file("new.txt", "")\nprint(read_file("a.txt") + read_file("new.txt"))', { filesDir: dir }), 'ሀ');
  if (windows) for (const n of ['\\\\localhost\\c$\\x', '//localhost/c$/x', 'C:x', 'a.txt:hidden', 'NUL', 'sub/con.txt', 'a.txt.', 'a.txt ']) { fails(`read_file(${JSON.stringify(n)})`, 'path', { filesDir: dir }); fails(`write_file(${JSON.stringify(n)}, "x")`, 'path', { filesDir: dir }); }
  for (const n of ['inside-link', 'folder', ...(windows ? [] : ['pipe'])]) for (const f of [`read_file("${n}")`, `write_file("${n}", "x")`]) assert.throws(() => run(f, { filesDir: dir }), (e) => ['path', 'io'].includes(e.code), f);
});
test('web server: odd reply types, and many large requests at once', async () => {
  const env = { ...process.env, FIDEL_PASSWORD: 'correct horse battery' }, port = 52000 + (process.pid % 8000), crt = path.join(dir, 's.crt');
  assert.equal(spawnSync(fidel, ['cert', path.join(dir, 's'), 'localhost'], { env }).status, 0);
  fs.writeFileSync(path.join(dir, 's.fidel'), `serve(${port}, fn(q) {\n    if q.method == "POST" { return length(q.body) }\n    return reply(200, "x", slice(q.path, 1))\n})`);
  const p = spawn(fidel, ['--allow-serve', String(port), '--cert', crt, path.join(dir, 's.fidel')], { env }); let out = ''; p.stdout.on('data', (d) => (out += d));
  try {
    while (!out.includes('https')) await new Promise((r) => setTimeout(r, 20));
    const https = await import('node:https'), ca = fs.readFileSync(crt);
    const open = (method, pathName, headers) => https.request({ host: 'localhost', port, method, path: pathName, headers, ca, agent: false, ...TLS_POLICY });
    const answer = (r) => new Promise((ok) => { r.on('response', (m) => { m.resume(); m.on('end', () => ok(m.statusCode)); }); r.on('error', () => ok('closed')); });
    for (const t of ['constructor', '__proto__', 'html']) { const r = open('GET', `/${t}`); r.end(); assert.equal(await answer(r), 200, t); }
    // 80 visitors each send 1 MB but do not finish: more than the 64 MB allowed in total.
    const body = Buffer.alloc(1000000, 97), slow = Array.from({ length: 80 }, () => { const r = open('POST', '/', { 'content-length': body.length + 1 }); r.write(body); return r; });
    const results = slow.map(answer), refused = await Promise.race([Promise.any(results.map(async (r) => { const v = await r; if (v !== 413 && v !== 'closed') throw v; return v; })), new Promise((r) => setTimeout(() => r('none refused'), 15000))]);
    assert.ok([413, 'closed'].includes(refused), refused);
    slow.forEach((r) => r.destroy()); await new Promise((r) => setTimeout(r, 300));
    const ok = open('POST', '/', { 'content-length': body.length }); ok.end(body); assert.equal(await answer(ok), 200); // the room was given back
  } finally { p.kill('SIGKILL'); }
});

// Follows docs/AUDIT.md with the separate "openssl" program doing the new mathematics,
// so the written description, Fidel and an outside tool must all agree.
const ossl = ['/opt/homebrew/bin/openssl', '/usr/local/bin/openssl', '/usr/bin/openssl'].find((p) => fs.existsSync(p) && spawnSync(p, ['list', '-kem-algorithms'], { encoding: 'utf8' }).stdout.includes('ML-KEM-1024'));
test('formats match the audit document', { skip: !ossl && 'needs OpenSSL 3.5 or newer' }, () => {
  const parts = (b) => { const out = []; for (let i = 0; i < b.length;) { const n = b.readUInt32BE(i); out.push(b.subarray(i + 4, i + 4 + n)); i += 4 + n; } return out; };
  const pack = (l) => Buffer.concat(l.flatMap((x) => { const b = Buffer.from(x), n = Buffer.alloc(4); n.writeUInt32BE(b.length); return [n, b]; }));
  const raw = (t, tag) => { assert.ok(t.startsWith(tag + '.')); return Buffer.from(t.slice(tag.length + 1), 'base64url'); };
  const f = (n, data) => { const p = path.join(dir, n); if (data) fs.writeFileSync(p, data); return p; };
  const k = pqc.newKeys(), priv = parts(k.export()), pub = parts(raw(k.publicText, 'fidelpub1'));

  const signed = pack(['fidel-sign-v1', 'message', k.publicText, 'ሰላም']), sig = parts(raw(pqc.sign(Buffer.from('ሰላም'), k), 'fidelsig1'));
  f('m', signed);
  for (const i of [0, 1]) { f(`sig${i}`, sig[i]); const check = () => execFileSync(ossl, ['pkeyutl', '-verify', '-rawin', '-pubin', '-keyform', 'DER', '-inkey', f(`pub${i}`, pub[2 + i]), '-in', f('m'), '-sigfile', f(`sig${i}`)], { encoding: 'utf8' }); assert.match(check(), /Success/); }

  const box = raw(pqc.encrypt(Buffer.from('ሚስጥር'), k.publicText), 'fidelbox1'), header = box.subarray(0, 56 + 1568), sealed = box.subarray(56 + 1568);
  execFileSync(ossl, ['pkeyutl', '-decap', '-keyform', 'DER', '-inkey', f('kem', priv[1]), '-in', f('ct', header.subarray(56)), '-secret', f('ss')]);
  const eph = crypto.createPublicKey({ key: { kty: 'OKP', crv: 'X448', x: header.subarray(0, 56).toString('base64url') }, format: 'jwk' });
  const x = crypto.diffieHellman({ privateKey: crypto.createPrivateKey({ key: priv[0], format: 'der', type: 'pkcs8' }), publicKey: eph });
  const info = Buffer.concat([Buffer.from('fidel-encrypt-v1\0'), crypto.createHash('sha3-512').update(pack([header, k.publicText])).digest()]);
  const key = Buffer.from(crypto.hkdfSync('sha384', Buffer.concat([fs.readFileSync(f('ss')), x]), Buffer.alloc(0), info, 32));
  const d = crypto.createDecipheriv('aes-256-gcm', key, sealed.subarray(0, 12)); d.setAAD(header); d.setAuthTag(sealed.subarray(-16));
  assert.equal(Buffer.concat([d.update(sealed.subarray(12, -16)), d.final()]).toString(), 'ሚስጥር');
});
