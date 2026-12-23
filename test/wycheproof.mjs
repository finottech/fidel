// Runs the Wycheproof tests (known cryptography mistakes) for every algorithm Fidel uses.
//   git clone https://github.com/C2SP/wycheproof        (large; or download only the files below)
//   node test/wycheproof.mjs <folder with the *_test.json files>
// Post-quantum public keys go through Fidel's own functions. The rest uses the same OpenSSL calls as src/pqc.mjs.
import c from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as pqc from '../src/pqc.mjs';

const folder = process.argv[2], hex = (s) => Buffer.from(s, 'hex'), only = process.argv.slice(3);
if (!folder) { console.error('node test/wycheproof.mjs <folder>'); process.exit(2); }
const spkiHead = (type) => { const der = c.generateKeyPairSync(type).publicKey.export({ format: 'der', type: 'spki' }); return (size) => { const h = Buffer.from(der.subarray(0, der.length - size)); return h; }; };
const publicKey = (type, size) => { const head = spkiHead(type)(size); return (raw) => { return c.createPublicKey({ key: Buffer.concat([head, raw]), format: 'der', type: 'spki' }); }; };
const seedKey = (type, size) => { const der = c.generateKeyPairSync(type).privateKey.export({ format: 'der', type: 'pkcs8' }), head = Buffer.from(der.subarray(0, der.length - size)); return (seed) => { return c.createPrivateKey({ key: Buffer.concat([head, seed]), format: 'der', type: 'pkcs8' }); }; };
const tail = (key, n) => c.createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-n);
const x448Public = publicKey('x448', 56), x448Private = seedKey('x448', 56), ed448Public = publicKey('ed448', 57);
const kemSeed = seedKey('ml-kem-1024', 64), dsaPublic = publicKey('ml-dsa-87', 2592), dsaSeed = seedKey('ml-dsa-87', 32);
// Puts a raw public key into a real Fidel key and asks Fidel to use it. OpenSSL alone ignores extra bytes after
// a key; Fidel must not. Written two ways: with the usual header, and with a header that states the true length.
const der = (tag, body) => { const n = body.length; return Buffer.concat([Buffer.from([tag, ...(n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255])]), body]); };
const parts = (() => { const b = Buffer.from(pqc.newKeys().publicText.slice(10), 'base64url'), out = []; for (let i = 0; i < b.length;) { const n = b.readUInt32BE(i); out.push(b.subarray(i + 4, i + 4 + n)); i += 4 + n; } return out; })();
const fidelAccepts = (slot, size, raw) => {
  const usual = parts[slot].subarray(0, parts[slot].length - size), alg = usual.subarray(4, 4 + 2 + usual[5]);
  const answers = [Buffer.concat([usual, raw]), der(0x30, Buffer.concat([alg, der(3, Buffer.concat([Buffer.from([0]), raw]))]))].map((spki) => {
    const text = 'fidelpub1.' + Buffer.concat(parts.map((p, i) => (i === slot ? spki : p)).flatMap((p) => { const n = Buffer.alloc(4); n.writeUInt32BE(p.length); return [n, p]; })).toString('base64url');
    try { return pqc.encrypt(Buffer.from('x'), text).startsWith('fidelbox1.'); } catch (e) { if (e.code !== 'badkey') throw new Error('UNEXPECTED ' + e.message); return false; }
  });
  if (answers[0] !== answers[1]) { odd++; console.log('  the two encodings disagree', raw.length); }
  return answers[0] || answers[1];
};
let odd = 0;
const same = (a, b) => Buffer.compare(a, b) === 0;

// Each returns true (worked and gave the expected value) or false; throwing counts as refusing.
const RUN = {
  ed448: (t, g) => c.verify(null, hex(t.msg), ed448Public(hex(g.publicKey.pk)), hex(t.sig)),
  aes_gcm: (t, g) => {
    if (g.keySize !== 256 || g.ivSize !== 96 || g.tagSize !== 128) return null; // Fidel uses only this form
    const d = c.createDecipheriv('aes-256-gcm', hex(t.key), hex(t.iv), { authTagLength: 16 }); d.setAAD(hex(t.aad)); d.setAuthTag(hex(t.tag));
    const plain = Buffer.concat([d.update(hex(t.ct)), d.final()]), e = c.createCipheriv('aes-256-gcm', hex(t.key), hex(t.iv), { authTagLength: 16 }); e.setAAD(hex(t.aad));
    return same(plain, hex(t.msg)) && same(Buffer.concat([e.update(plain), e.final(), e.getAuthTag()]), Buffer.concat([hex(t.ct), hex(t.tag)]));
  },
  hkdf_sha384: (t) => same(Buffer.from(c.hkdfSync('sha384', hex(t.ikm), hex(t.salt), hex(t.info), t.size)), hex(t.okm)),
  x448: (t) => same(c.diffieHellman({ privateKey: x448Private(hex(t.private)), publicKey: x448Public(hex(t.public)) }), hex(t.shared)),
  x448_asn: (t) => { const pub = c.createPublicKey({ key: hex(t.public), format: 'der', type: 'spki' }), prv = c.createPrivateKey({ key: hex(t.private), format: 'der', type: 'pkcs8' }); if (pub.asymmetricKeyType !== 'x448') throw new Error('type'); return same(c.diffieHellman({ privateKey: prv, publicKey: pub }), hex(t.shared)); },
  mlkem_1024_keygen_seed: (t) => { const k = kemSeed(hex(t.seed)); return same(tail(k, 1568), hex(t.ek)); },
  mlkem_1024: (t) => { const k = kemSeed(hex(t.seed)); if (t.ek && !same(tail(k, 1568), hex(t.ek))) return false; return same(c.decapsulate(k, hex(t.c)), hex(t.K)); },
  // Node cannot take the random value as an input, so a valid key is checked by using it, not by its exact output.
  mlkem_1024_encaps: (t) => fidelAccepts(1, 1568, hex(t.ek)),
  mldsa_87_verify: (t, g) => { if (!fidelAccepts(3, 2592, hex(g.publicKey))) return false; const ctx = hex(t.ctx ?? ''); return c.verify(null, hex(t.msg), { key: dsaPublic(hex(g.publicKey)), ...(ctx.length ? { context: ctx } : {}) }, hex(t.sig)); },
  // Signing uses fresh randomness, so the published signature is checked instead of remade.
  mldsa_87_sign_seed: (t, g) => {
    if (t.msg === undefined) return null; // tests of an internal step that Fidel has no way to call
    const k = dsaSeed(hex(g.privateSeed)), pub = c.createPublicKey(k), ctx = hex(t.ctx ?? ''), o = ctx.length ? { context: ctx } : {}, m = hex(t.msg);
    if (g.publicKey && !same(tail(k, 2592), hex(g.publicKey))) return false;
    return c.verify(null, m, { key: pub, ...o }, hex(t.sig)) && c.verify(null, m, { key: pub, ...o }, c.sign(null, m, { key: k, ...o }));
  },
};
let bad = 0, total = 0, skippedAll = 0, missing = 0;
for (const [name, run] of Object.entries(RUN)) {
  if (only.length && !only.includes(name)) continue;
  const file = path.join(folder, `${name}_test.json`);
  if (!fs.existsSync(file)) { console.log(`${name}: file not found`); missing++; continue; }
  const j = JSON.parse(fs.readFileSync(file, 'utf8')), n = { pass: 0, refused: 0, skipped: 0, acceptable: 0 }, wrong = [];
  for (const g of j.testGroups) for (const t of g.tests) {
    let got, why = '';
    try { got = run(t, g); } catch (e) { got = false; why = e.message; }
    if (got === null) { n.skipped++; continue; }
    if (t.result === 'acceptable') n.acceptable++; // either answer is allowed
    else if (got !== (t.result === 'valid')) wrong.push(`  test ${t.tcId}: ${t.result}, but got ${got} (${t.comment}) ${(t.flags ?? []).join(' ')} ${why}`);
    else if (got) n.pass++; else n.refused++;
  }
  total += n.pass + n.refused; skippedAll += n.skipped; bad += wrong.length;
  console.log(`${name}: ${n.pass} valid accepted, ${n.refused} invalid refused, ${n.acceptable} either way, ${n.skipped} not used by Fidel, ${wrong.length} WRONG`);
  for (const w of wrong.slice(0, 15)) console.log(w.slice(0, 260));
}
console.log(`${total} tests correct, ${bad} wrong, ${skippedAll} skipped${missing ? `, ${missing} files missing` : ''}`);
process.exit(bad || missing || odd ? 1 : 0);
