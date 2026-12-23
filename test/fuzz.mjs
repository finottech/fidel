// Throws random and damaged input at every part that reads untrusted data.
//   node test/fuzz.mjs [seconds] [seed]
// The rule: only a FidelError (or success) is allowed. Anything else is a bug.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '../src/parser.mjs';
import { generate } from '../src/compiler.mjs';
import { format } from '../src/formatter.mjs';
import { translate } from '../src/lexer.mjs';
import { Interpreter } from '../src/interpreter.mjs';
import { BUILTINS, KEYWORDS, FidelError } from '../src/languages.mjs';
import { open } from '../src/packages.mjs';
import * as pqc from '../src/pqc.mjs';

const seconds = Number(process.argv[2] ?? 20);
let seed = Number(process.argv[3] ?? Date.now() % 2147483647) || 1;
console.log(`seed ${seed}`);
const rnd = (n) => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) % n; }; // mulberry32
const pick = (a) => a[rnd(a.length)];

const root = path.resolve(import.meta.dirname, '..');
const samples = fs.readdirSync(path.join(root, 'examples'), { recursive: true }).filter((f) => f.endsWith('.fidel')).map((f) => fs.readFileSync(path.join(root, 'examples', f), 'utf8'));
const blocked = new Set(['ask', 'ask_secret', 'serve', 'fetch', 'read_file', 'write_file', 'new_keys', 'lock', 'unlock', 'save_keys', 'load_keys']); // slow, or reach outside
const words = [...Object.values(KEYWORDS).flat(), ...Object.entries(BUILTINS).filter(([k]) => !blocked.has(k)).flatMap(([, w]) => w),
  ...'( ) [ ] { } , : ; . + - * / % = == != < > <= >= += -= ፣ ። ፤ " \\ # // \n \n \n'.split(' '), 'a', 'b', 'ሀ', 'ሐ', '0', '1', '2.5', '፲', '፼፩', '9007199254740991', '""', '"x"', '__proto__', 'constructor', '\ud800', '\0', '\u202e', '😀'];
const values = ['null', 'true', '-1', '0', '1.5', '1e', '9007199254740991', '""', '"ሀbc"', '[]', '[3, 1, 2]', '["b", "a"]', '{}', '{a: 1, b: [2]}', 'fn(x) { return x }', 'fn(x, y) { return y }', 'secret("s")', 'print', '[[], {}]', '"[1,2"', '"{\\"a\\":1}"'];

const damage = (s) => {
  const a = [...s];
  for (let i = rnd(4) + 1; i; i--) {
    const at = rnd(a.length + 1);
    [() => a.splice(at, rnd(20)), () => a.splice(at, 0, pick(words)), () => a.splice(at, 1, String.fromCodePoint(rnd(0x3000) + 1)), () => a.splice(at, 0, ...a.slice(rnd(a.length + 1)).slice(0, rnd(60)))][rnd(4)]();
  }
  return a.join('');
};
const execute = (src) => { const ast = parse(src); generate(ast); new Interpreter({ out() {}, maxTime: 0.2, maxMemory: 400 }).run(ast); };
const call = () => { const n = pick(Object.keys(BUILTINS).filter((k) => !blocked.has(k))); return `${n}(${Array.from({ length: rnd(4) }, () => pick(values)).join(', ')})`; };

const author = pqc.newKeys(), manifest = JSON.stringify({ name: 'demo', version: '1.0.0', description: '', needs: [], requires: {}, files: { 'main.fidel': pqc.hash(Buffer.from('let v = 1')) } });
const pkg = JSON.stringify({ format: 'fidel-package-1', manifest, publicKey: author.publicText, signature: pqc.sign(Buffer.from(manifest), author, 'package'), files: { 'main.fidel': 'let v = 1' } });
const box = pqc.encrypt(Buffer.from('hello'), author.publicText), sig = pqc.sign(Buffer.from('hello'), author), junk = [null, 0, '', [], {}, true, 'x', { a: 1 }, ['files']];
const hurt = (s) => { const at = rnd(s.length); return [s.slice(0, at), s.slice(0, at) + pick(['A', '_', '=', '.', '\n', 'é']) + s.slice(at + 1), s + 'A', s.slice(at)][rnd(4)]; };

const attacks = {
  'random words': () => execute(Array.from({ length: rnd(25) }, () => pick(words)).join(pick([' ', '']))),
  'damaged programs': () => { const s = damage(pick(samples)); generate(parse(s), { debug: true }); },
  'formatter and translator': () => { const s = damage(pick(samples)); parse(s); const t = format(s); if (format(t) !== t) throw new Error('formatting twice differs'); if (JSON.stringify(parse(translate(translate(s, 'am'), 'en')), (k, v) => (k === 'raw' || k === 'label' ? undefined : v)) !== JSON.stringify(parse(s), (k, v) => (k === 'raw' || k === 'label' ? undefined : v))) throw new Error('translation changed the meaning'); },
  'built-ins with odd values': () => execute(`print(${rnd(2) ? call() : `${pick(values)} ${pick(['+', '-', '*', '/', '%', '==', '<', '>='])} ${call()}`})`),
  'damaged packages': () => { const p = JSON.parse(pkg), m = JSON.parse(manifest); m[pick(Object.keys(m))] = pick(junk); p.manifest = JSON.stringify(m); p.signature = pqc.sign(Buffer.from(p.manifest), author, 'package'); if (rnd(3) === 0) p[pick(Object.keys(p))] = pick(junk); open(rnd(4) ? JSON.stringify(p) : hurt(pkg)); },
  'damaged ciphertexts and signatures': () => {
    const b = hurt(box); if (b !== box) { let ok = false; try { pqc.decrypt(b, author); ok = true; } catch (e) { if (!(e instanceof FidelError)) throw e; } if (ok) throw new Error('accepted a damaged ciphertext'); }
    const s = hurt(sig); if (s !== sig && pqc.verify(Buffer.from('hello'), s, author.publicText)) throw new Error('accepted a damaged signature');
    pqc.verify(Buffer.from('hello'), sig, hurt(author.publicText));
  },
};
const end = Date.now() + seconds * 1000, count = {}, failures = new Map();
while (Date.now() < end) for (const [name, attack] of Object.entries(attacks)) {
  const before = seed;
  try { attack(); } catch (e) {
    if (!(e instanceof FidelError)) { const key = `${name}: ${e.message}`.slice(0, 200); if (!failures.has(key)) failures.set(key, `${e.stack}\n  (state ${before})`); }
  }
  count[name] = (count[name] ?? 0) + 1;
}
console.log(count);
for (const [, stack] of failures) console.log(stack);
console.log(failures.size ? `${failures.size} different failures` : 'no failures');
process.exit(failures.size ? 1 : 0);
