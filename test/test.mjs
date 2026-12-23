import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parse } from '../src/parser.mjs';
import { translate, toGeez, parseGeez } from '../src/lexer.mjs';
import { Interpreter, ethiopianDate } from '../src/interpreter.mjs';
import { FidelError, KEYWORDS, BUILTINS } from '../src/languages.mjs';
import * as pqc from '../src/pqc.mjs';
import { fidel, onlyOwner } from './program.mjs';

const run = (src, o = {}) => { let s = ''; new Interpreter({ out: (x) => (s += x), ...o }).run(parse(src)); return s.trim(); };
const fails = (src, code, o) => assert.throws(() => run(src, o), (e) => e instanceof FidelError && e.code === code || assert.fail(`${src} -> ${e.code ?? e}`));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fidel-'));
const sh = (args, o = {}) => spawnSync(fidel, args, { encoding: 'utf8', env: { ...process.env, FIDEL_PASSWORD: 'correct horse battery' }, ...o });

test('core language', () => {
  assert.equal(run('print(1 + 2 * 3, 7 % 4, 10 / 4, -(2))'), '7 3 2.5 -2');
  assert.equal(run('let i = 0\nlet s = 0\nwhile true { i += 1\n if i > 9 { break }\n if i % 2 == 0 { continue }\n s += i }\nprint(s)'), '25');
  assert.equal(run('fn mk() { let n = 0\n return fn() { n += 1\n return n } }\nlet a = mk()\na()\nprint(a(), mk()())'), '2 1');
  assert.equal(run('fn f(n) { if n < 2 { return n }\n return f(n-1) + f(n-2) }\nprint(f(15))'), '610');
  assert.equal(run('let m = {a: 1, "b c": [1, {d: null}]}\nm.z = 5\nm["b c"][0] += 9\nprint(m, m.z)'), '{"a": 1, "b c": [10, {"d": null}], "z": 5} 5');
  assert.equal(run('if false { print(1) }\nelse if true { print(2) }\nelse { print(3) }'), '2');
  assert.equal(run('print(not 1 == 2 and true, [1,[2]] == [1,[2]])'), 'true true');
  assert.equal(run('print(map([1,2,3], fn(x) { return x * 2 }), sort([3,1,2]), slice("ሰላም", 1, 3), position("ሰላም", "ም"))'), '[2, 4, 6] [1, 2, 3] ላም 2');
  assert.equal(run('print(replace("a.b", ".", "$&"), split("a,b", ","), join([1,2], "-"))'), 'a$&b ["a", "b"] 1-2');
});
test('classes', () => {
  assert.equal(run('class P(x) { let n = x * 2\n fn add(k) { self.x += k\n return self } }\nlet p = P(1)\np.add(2).add(3)\nprint(p, p.n)\nlet f = p.add\nf(1)\nprint(p.x)'), 'P{x: 6, n: 2} 2\n7');
  fails('class P(x) { }\nlet p = P(1)\np.y = 2', 'key');
  fails('print(self)', 'outside');
});
test('mistakes give clear errors, never crashes', () => {
  for (const [s, c] of [['x', 'undefined'], ['x = 1', 'undefined'], ['let a = 1\nlet a = 2', 'redeclared'], ['1/0', 'zero'], ['[1][1]', 'index'], ['[1][-1]', 'index'], ['{a: 1}.b', 'key'],
    ['if 1 { }', 'type'], ['1 + true', 'operator'], ['"abc', 'string'], ['break', 'outside'], ['return 1', 'outside'], ['let print = 1', 'reserved'], ['fn f() { f() }\nf()', 'depth'],
    ['9007199254740991 + 1', 'overflow'], ['print(' + '('.repeat(50000), 'depth'], ['let l = []\npush(l, l)\nprint(l)', 'depth'], ['length()', 'args'], ['from_json("{")', 'json'], ['{a: 1}.', 'expected'], ['remove("abc", 0)', 'type'], ['1 = 2', 'assign']]) fails(s, c);
  assert.equal(run('try { fn f() { f() }\nf() } catch e { print("ok") }\nfn g() { return 1 }\nprint(g())'), 'ok\n1');
  const f = path.join(tmp(), 'deep.fidel');
  fs.writeFileSync(f, 'fn d(n) { if n == 0 { return 0 } else { for i in [1] { return 1 + d(n - 1) } } }\nprint(d(900))\nfn forever() { return forever() + 1 }\nforever()');
  const r = spawnSync(fidel, [f], { encoding: 'utf8' });
  assert.equal(r.stdout, '900\n'); assert.match(r.stderr, /too many nested calls/);
  assert.equal(run('print(from_json("{\\"__proto__\\": 1}"))'), '{"__proto__": 1}');
});
test('Amharic: spelling variants, punctuation, numerals, messages', () => {
  assert.equal(run('ይሁን ሠላም = ፲፪፤ አሳይ(ሰላም፣ ሀሰት)።', { lang: 'am' }), '12 ሐሰት');
  for (let n = 1; n < 12000; n++) assert.equal(parseGeez(toGeez(n)), n);
  for (const n of [19999, 20000, 10000 * 10000, 100010001, 123456789, 1e12 + 5]) assert.equal(parseGeez(toGeez(n)), n);
  assert.equal(toGeez(2019), '፳፻፲፱');
  fails('print(፩፪)', 'numeral');
  try { run('ግን', { lang: 'am' }); assert.fail(); } catch (e) { assert.equal(e.format('am'), "ስህተት (መስመር 1): 'ግን' አልተሰየመም"); }
});
test('Amharic mistakes are explained in Amharic only', () => {
  for (const s of ['አሳይ(1) አሳይ(2)', 'ለእያንዳንዱ ሀ ከ {', 'አሳይ(', 'ተጠቀም 5', 'ተጠቀም "a"', 'ይሁን = 5', '{5: 1}', 'ሀ.', 'ከሆነ እውነት {', 'ይሁን ሀ', 'ይሁን ሀ = )', 'ክፍል', 'ሞክር { }', '"ሀ'])
    assert.throws(() => run(s, { lang: 'am' }), (e) => { assert.doesNotMatch(e.format('am'), /[a-z]/i); return true; });
});
test('Ethiopian calendar', () => {
  const d = (s) => ethiopianDate(Date.parse(s) / 1000);
  assert.deepEqual(d('2026-12-23T12:00Z'), [2019, 4, 14]);
  assert.deepEqual(d('2023-09-11T12:00Z'), [2015, 13, 6]); // leap day
  assert.deepEqual(d('2023-09-12T12:00Z'), [2016, 1, 1]);
  assert.deepEqual(d('2024-09-11T12:00Z'), [2017, 1, 1]);
  assert.deepEqual(d('2000-01-07T12:00Z'), [1992, 4, 28]);
});
test('every word works in both languages and translation round-trips', () => {
  const words = [...Object.values(KEYWORDS), ...Object.values(BUILTINS)];
  for (const w of words) assert.equal(translate(translate(w[0], 'am'), 'en'), w[0]);
  const src = 'let m = {print: 1}\nprint(m.print) # print\nprint("print")';
  const am = translate(src, 'am');
  assert.ok(am.includes('{print: 1}') && am.includes('# print') && am.includes('"print"'));
  assert.equal(run(src), run(am));
});
test('source code cannot hide what it does', () => {
  for (const ch of ['\u202e', '\u2066', '\u200b', '\u200d', '\0']) fails(`print("a${ch}b")`, 'hidden');
  fails('let pаssword = 1', 'char'); // Cyrillic а
});

test('encryption: round trip, wrong key, every kind of tampering', () => {
  const a = pqc.newKeys(), b = pqc.newKeys(), ct = pqc.encrypt(Buffer.from('ምስጢር'), a.publicText);
  assert.equal(pqc.decrypt(ct, a).toString(), 'ምስጢር');
  assert.notEqual(ct, pqc.encrypt(Buffer.from('ምስጢር'), a.publicText));
  const bad = (f) => assert.throws(f, (e) => e.code === 'decrypt');
  bad(() => pqc.decrypt(ct, b));
  const raw = Buffer.from(ct.split('.')[1], 'base64url');
  for (const i of [0, 55, 56, 900, 1623, 1624, 1636, raw.length - 1]) {
    const t = Buffer.from(raw); t[i] ^= 1;
    bad(() => pqc.decrypt('fidelbox1.' + t.toString('base64url'), a));
  }
  for (const s of ['', 'fidelbox1.', ct.slice(0, -4), ct + '=', ct.slice(10)]) bad(() => pqc.decrypt(s, a));
  assert.equal(pqc.decrypt(pqc.encrypt(Buffer.alloc(0), a.publicText), a).length, 0);
});
test('signatures: both halves required, purposes separated', () => {
  const k = pqc.newKeys(), o = pqc.newKeys(), m = Buffer.from('ሰላም'), s = pqc.sign(m, k);
  assert.ok(pqc.verify(m, s, k.publicText));
  assert.ok(!pqc.verify(Buffer.from('ሰላም!'), s, k.publicText));
  assert.ok(!pqc.verify(m, s, o.publicText));
  assert.ok(!pqc.verify(m, s, k.publicText, 'program'));
  const raw = Buffer.from(s.split('.')[1], 'base64url');
  assert.equal(raw.length, 4 + 114 + 4 + 4627);
  for (const i of [10, 130, raw.length - 1]) { // first half (Ed448), then second half (ML-DSA)
    const t = Buffer.from(raw); t[i] ^= 1;
    assert.ok(!pqc.verify(m, 'fidelsig1.' + t.toString('base64url'), k.publicText));
  }
  for (const x of ['', 'fidelsig1.', 'junk', 'fidelsig1.' + raw.subarray(0, 118).toString('base64url')]) assert.ok(!pqc.verify(m, x, k.publicText));
  assert.throws(() => pqc.verify(m, s, 'fidelpub1.AAAA'), (e) => e.code === 'badkey');
});
test('locking with a password, and saving keys', () => {
  assert.equal(run('let k = new_keys()\nlet s = save_keys(k, secret("pw"))\nlet k2 = load_keys(s, "pw")\nprint(public_key(k) == public_key(k2), decrypt(encrypt("hi", public_key(k)), k2))'), 'true hi');
  fails('unlock(lock("x", "a"), "b")', 'decrypt');
  fails('lock("x", "")', 'password');
});
test('secrets do not leak', () => {
  for (const e of ['"a" + s', 's == s', 'to_json([s])', 'join([s])', 's + "a"', '[s] == [s]', 'to_json({k: k})', 'hash(k)']) fails(`let s = secret("hunter2")\nlet k = new_keys()\n${e}`, e === 'hash(k)' ? 'type' : 'secret');
  const out = run('let s = secret("hunter2")\nprint(s, [s], {a: s}, text(s), new_keys())');
  assert.ok(!out.includes('hunter2'));
  assert.equal(run('print(reveal(secret("x")))'), 'x');
});
test('files: off by default, locked to one folder', () => {
  const d = tmp(), inner = path.join(d, 'in'); fs.mkdirSync(inner);
  fs.writeFileSync(path.join(d, 'out.txt'), 'private');
  fs.symlinkSync(path.join(d, 'out.txt'), path.join(inner, 'link')); fs.symlinkSync(d, path.join(inner, 'dir'));
  fails('read_file("a")', 'files');
  assert.equal(run('write_file("a", "ሀ")\nprint(read_file("a"))', { filesDir: inner }), 'ሀ');
  for (const p of ['../out.txt', path.join(d, 'out.txt'), 'link', 'dir/out.txt', '..', '.']) { fails(`read_file(${JSON.stringify(p)})`, 'path', { filesDir: inner }); fails(`write_file(${JSON.stringify(p)}, "x")`, 'path', { filesDir: inner }); }
  assert.equal(fs.readFileSync(path.join(d, 'out.txt'), 'utf8'), 'private');
});
test('signed programs: any change to any file is refused', () => {
  const d = tmp(), f = (n) => path.join(d, n), w = (n, s) => fs.writeFileSync(f(n), s);
  w('main.fidel', 'use "a.fidel" as a\nprint(a.v, arguments())'); w('a.fidel', 'let v = 1'); w('b.fidel', 'let v = 2');
  assert.equal(sh(['keygen', f('me')]).status, 0); assert.equal(sh(['keygen', f('evil')]).status, 0);
  assert.equal(sh(['keygen', f('me')]).status, 1); // never overwrites
  assert.ok(onlyOwner(f('me.key')));
  const go = () => sh(['--trust', f('me.pub'), f('main.fidel'), 'x', '--y']);
  assert.match(go().stderr, /REFUSED/); // unsigned
  assert.equal(sh(['sign', f('main.fidel'), '--key', f('me.key')]).status, 0);
  assert.equal(go().stdout, '1 ["x", "--y"]\n');
  assert.notEqual(sh(['sign', f('main.fidel'), '--key', f('me.key')], { env: { ...process.env, FIDEL_PASSWORD: 'wrong password' } }).status, 0);
  const refused = () => { const r = go(); assert.equal(r.stdout, ''); assert.equal(r.status, 1); assert.match(r.stderr, /REFUSED/); };
  w('a.fidel', 'let v = 2'); refused();                                    // changed module
  w('a.fidel', 'let v = 1'); assert.equal(go().status, 0);
  w('main.fidel', 'use "b.fidel" as a\nprint(a.v, arguments())'); refused(); // swapped module
  w('main.fidel', 'use "a.fidel" as a\nprint(a.v, arguments())');
  sh(['sign', f('main.fidel'), '--key', f('evil.key')]); refused();        // someone else's signature
});
test('modules: circles and escapes are refused', () => {
  const d = tmp(), inner = path.join(d, 'p'); fs.mkdirSync(inner);
  fs.writeFileSync(path.join(d, 'x.fidel'), 'let v = 1');
  const go = (s) => { fs.writeFileSync(path.join(inner, 'm.fidel'), s); return sh([path.join(inner, 'm.fidel')]).stderr; };
  assert.match(go('use "../x.fidel" as x'), /outside/);
  assert.match(go('use "m.fidel" as x'), /circle/);
  assert.match(go('use "nope.fidel" as x'), /not found/);
});
test('all examples run', () => {
  const dir = path.resolve(import.meta.dirname, '../examples');
  for (const f of ['hello.am.fidel', 'hello.en.fidel', 'secure.am.fidel', 'secure.en.fidel', 'bank/main.fidel']) { const r = sh([path.join(dir, f)]); assert.equal(r.status, 0, r.stderr); }
});
