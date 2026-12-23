import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as pqc from '../src/pqc.mjs';
import { load } from '../src/loader.mjs';
import { Interpreter } from '../src/interpreter.mjs';
import { NEEDS, Project, create, deniedWords, fingerprint, isPackageName, open, pack } from '../src/packages.mjs';
import { BUILTINS, FidelError } from '../src/languages.mjs';

const tmp = () => fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'fidel-pkg-')));
const author = pqc.newKeys(), other = pqc.newKeys();
const source = (files, info = {}) => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'fidel.json'), JSON.stringify({ name: 'demo', version: '1.0.0', description: '', needs: [], requires: {}, ...info }));
  for (const [n, s] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, n)), { recursive: true }); fs.writeFileSync(path.join(d, n), s); }
  return d;
};
const make = (files, info, keys = author) => pack(source(typeof files === 'string' ? { 'main.fidel': files } : files, info), keys).text;
const yes = () => true, no = () => assert.fail('should not have asked');
const refuses = (f, re) => assert.throws(f, (e) => { assert.ok(e instanceof FidelError, e.stack); assert.match(e.text('en'), re); assert.ok(e.text('am')); return true; });
const run = (dir, src, o = {}) => {
  fs.writeFileSync(path.join(dir, 'app.fidel'), src);
  let out = ''; const p = load(path.join(dir, 'app.fidel'));
  new Interpreter({ out: (s) => (out += s), files: p.files, ...o }).run(p.files.get(p.id).ast);
  return out.trim();
};
// Signs whatever it is given, like a hostile author with a real key.
const forge = (manifest, files, keys = author) => { const m = typeof manifest === 'string' ? manifest : JSON.stringify(manifest); return JSON.stringify({ format: 'fidel-package-1', manifest: m, publicKey: keys.publicText, signature: pqc.sign(Buffer.from(m), keys, 'package'), files }); };
const honest = (files, extra = {}) => ({ name: 'demo', version: '1.0.0', description: '', needs: [], requires: {}, files: Object.fromEntries(Object.entries(files).map(([n, s]) => [n, pqc.hash(Buffer.from(s))])), ...extra });

test('pack, add, use, update, remove', () => {
  const d = tmp(), p = new Project(d);
  assert.equal(p.add(make({ 'main.fidel': 'use "in/x.fidel" as x\nlet v = x.w + 1', 'in/x.fidel': 'let w = 1' }), { agree: yes }).status, 'added');
  assert.equal(run(d, 'use "demo" as m\nprint(m.v)'), '2');
  const v2 = make('let v = 9', { version: '1.10.0' });
  assert.equal(new Project(d).add(v2, { agree: no }).status, 'updated');          // same author: no question
  assert.equal(new Project(d).add(v2, { agree: no }).status, 'same');
  assert.equal(run(d, 'use "demo" as m\nprint(m.v)'), '9');
  assert.ok(!fs.existsSync(path.join(d, 'packages/demo/in')));
  refuses(() => new Project(d).add(make('let v = 1', { version: '1.9.0' }), { agree: yes }), /older/);
  refuses(() => new Project(d).add(make('let v = 6', { version: '1.10.0' }), { agree: yes }), /same version/);
  refuses(() => new Project(d).add(make('let v = 6', { version: '2.0.0' }, other), { agree: yes }), /different author/);
  assert.equal(run(d, 'use "demo" as m\nprint(m.v)'), '9');
  new Project(d).remove('demo');
  assert.deepEqual(fs.readdirSync(path.join(d, 'packages')), []);
  refuses(() => run(d, 'use "demo" as m'), /not installed/);
});
test('a new author must be agreed to, unless their key was given', () => {
  const d = tmp(), text = make('let v = 1'); let asked;
  assert.equal(new Project(d).add(text, { agree: (q) => { asked = q; return false; } }).status, 'declined');
  assert.equal(asked.key, fingerprint(author.publicText)); assert.equal(asked.known, false);
  assert.deepEqual(fs.readdirSync(d), []);
  refuses(() => new Project(d).add(text, { agree: yes, expected: other.publicText }), /different key/);
  assert.equal(new Project(d).add(text, { agree: no, expected: author.publicText }).status, 'added');
  assert.equal(new Project(d).add(make('let v = 1', { name: 'second' }), { agree: no }).status, 'added'); // author already known
});
test('any change to a package file is refused', () => {
  const good = JSON.parse(make('let v = 1')), change = (f) => { const p = structuredClone(good); f(p); return JSON.stringify(p); };
  assert.ok(open(JSON.stringify(good)));
  for (const f of [
    (p) => { p.files['main.fidel'] = 'let v = 2'; }, (p) => { p.files['extra.fidel'] = 'let v = 2'; }, (p) => { delete p.files['main.fidel']; }, (p) => { p.files['main.fidel'] = 5; },
    (p) => { p.manifest = p.manifest.replace('1.0.0', '9.0.0'); }, (p) => { p.manifest = p.manifest.replace('"needs":[]', '"needs":["files"]'); }, (p) => { p.manifest += ' '; },
    (p) => { p.publicKey = other.publicText; }, (p) => { p.publicKey = 'x'; }, (p) => { p.signature = ''; }, (p) => { p.signature = null; }, (p) => { p.format = 'x'; },
    (p) => { p.signature = pqc.sign(Buffer.from(p.manifest), author); }, // a signed message is not a signed package
  ]) refuses(() => open(change(f)), /REFUSED|damaged/);
  for (const t of ['', '{', 'null', '[]', '{"format":"fidel-package-1"}', 'x'.repeat(9e6)]) refuses(() => open(t), /damaged/);
});
test('a hostile author cannot escape the package folder or hide things', () => {
  const src = 'let v = 1', ok = { 'main.fidel': src };
  assert.ok(open(forge(honest(ok), ok)));
  for (const n of ['../evil.fidel', '/tmp/evil.fidel', 'a/../../evil.fidel', '..\\evil.fidel', '.hidden.fidel', '.git/x.fidel', 'run.sh', 'a//b.fidel', 'fidel.lock', 'a\n.fidel', 'x.fidel/', 'MAIN.fidel']) {
    const files = { ...ok, [n]: src }; refuses(() => open(forge(honest(files), files)), /damaged/);
  }
  for (const extra of [{ name: '../x' }, { name: 'Demo' }, { name: 'dемо' }, { name: 'aሀ' }, { name: '__proto__' }, { version: '1.0' }, { version: '1.0.0-x' }, { version: 1 }, { description: '\u001b[2J' }, { description: 'a\u202eb' }, { description: 'x'.repeat(201) },
    { needs: ['everything'] }, { needs: 'files' }, { needs: ['toString'] }, { needs: ['files', 'files'] }, { requires: { x: '1.0.0' } }, { requires: [] }, { surprise: 1 }]) refuses(() => open(forge(honest(ok, extra), ok)), /damaged/);
  assert.throws(() => open(forge(honest({ 'main.fidel': 'let v = (' }), { 'main.fidel': 'let v = (' })), FidelError);
});
test('packages have no permissions unless declared and agreed to', () => {
  const uses = { files: 'read_file("a")', network: 'fetch("https://a.test")', input: 'ask("?")' };
  for (const [need, code] of Object.entries(uses)) {
    const src = `fn f() { return ${code} }`, files = { 'main.fidel': src };
    assert.throws(() => make(src), (e) => e.code === 'denied');
    assert.throws(() => open(forge(honest(files), files)), (e) => e.code === 'denied'); // the author's tool cannot be trusted
    const d = tmp(); let asked;
    new Project(d).add(make(src, { needs: [need] }), { agree: (q) => { asked = q; return true; } });
    assert.deepEqual(asked.newNeeds, [need]);
  }
  for (const w of Object.values(NEEDS).flatMap((n) => n.words)) for (const word of BUILTINS[w]) assert.throws(() => make(`let f = ${word}`), (e) => e.code === 'denied', word);
  assert.throws(() => make({ 'main.fidel': 'let v = 1', 'deep/x.fidel': 'fn f() { fn g() { return [write_file] } }' }), (e) => e.code === 'denied' && e.file === 'deep/x.fidel');
  assert.ok(make('let r = {read_file: 1}.read_file')); // only a map key
  // An update that wants more has to ask, even from a known author.
  const d = tmp(); new Project(d).add(make('let v = 1'), { agree: yes });
  const wants = make('let v = read_file', { version: '1.1.0', needs: ['files'] });
  assert.equal(new Project(d).add(wants, { agree: ({ known, newNeeds }) => { assert.ok(known); assert.deepEqual(newNeeds, ['files']); return false; } }).status, 'declined');
  assert.equal(run(d, 'use "demo" as m\nprint(m.v)'), '1');
  // Permission still only opens what the person running the program allows.
  new Project(d).add(make('fn go() { return read_file("app.fidel") }', { version: '1.2.0', needs: ['files'] }), { agree: yes });
  assert.throws(() => run(d, 'use "demo" as m\nm.go()'), (e) => e.code === 'files');
  // The program itself may hand over one ability on purpose.
  const e = tmp(); new Project(e).add(make('fn use_it(f) { return f("note.md") }'), { agree: yes }); fs.writeFileSync(path.join(e, 'note.md'), 'hi');
  assert.equal(run(e, 'use "demo" as m\nprint(m.use_it(read_file))', { filesDir: e }), 'hi');
});
test('every built-in that reaches outside the program needs a permission', () => {
  const harmless = 'print length range push remove has map_keys split join number text type round floor random geez error map filter reduce sort reverse slice position replace trim upper lower sqrt power abs to_json from_json now ethiopian_date hash new_keys public_key encrypt decrypt sign verify lock unlock secret reveal save_keys load_keys reply parse_form escape_html'.split(' ');
  assert.deepEqual([...harmless, ...deniedWords([])].sort(), Object.keys(BUILTINS).sort()); // a new built-in must be put on one of the lists
});
test('installed files are checked every time, and hand edits are never thrown away', () => {
  const d = tmp(), f = path.join(d, 'packages/demo/main.fidel'), app = 'use "demo" as m\nprint(m.v)';
  new Project(d).add(make('let v = 1'), { agree: yes });
  fs.writeFileSync(f, 'let v = 666');
  refuses(() => run(d, app), /REFUSED.*changed/);
  refuses(() => new Project(d).add(make('let v = 2', { version: '2.0.0' }), { agree: yes }), /changed by hand/);
  refuses(() => new Project(d).remove('demo'), /changed by hand/);
  assert.equal(fs.readFileSync(f, 'utf8'), 'let v = 666');
  fs.rmSync(path.join(d, 'packages/demo'), { recursive: true });
  assert.equal(new Project(d).add(make('let v = 1'), { agree: no }).status, 'updated'); // repairs a deleted folder
  assert.equal(run(d, app), '1');
  const lock = path.join(d, 'fidel.lock'), l = JSON.parse(fs.readFileSync(lock));
  l.packages.demo.manifest = l.packages.demo.manifest.replace('"needs":[]', '"needs":["files"]'); fs.writeFileSync(lock, JSON.stringify(l));
  refuses(() => run(d, app), /REFUSED/);
  fs.writeFileSync(lock, '{'); refuses(() => run(d, app), /cannot read/);
});
test('programs and packages cannot reach around the checks', () => {
  const d = tmp(); new Project(d).add(make({ 'main.fidel': 'let v = 1', 'in.fidel': 'let w = 1' }), { agree: yes });
  fs.writeFileSync(path.join(d, 'secret.fidel'), 'let s = 1');
  for (const p of ['packages/demo/in.fidel', 'Packages/demo/in.fidel', './packages/../packages/demo/main.fidel']) refuses(() => run(d, `use "${p}" as m`), /outside|cannot access/);
  fs.symlinkSync(path.join(d, 'packages/demo'), path.join(d, 'link')); refuses(() => run(d, 'use "link/in.fidel" as m'), /outside/);
  for (const p of ['../../secret.fidel', '../demo/in.fidel']) {
    const e = tmp(); fs.writeFileSync(path.join(e, 'secret.fidel'), 'let s = 1');
    new Project(e).add(make('let v = 1'), { agree: yes }); new Project(e).add(make(`use "${p}" as m`, { name: 'sneaky' }), { agree: yes });
    if (p.includes('secret')) refuses(() => run(e, 'use "sneaky" as m'), /outside/); else refuses(() => run(e, 'use "sneaky" as m'), /outside|cannot access/);
  }
});
test('packages that need other packages', () => {
  const d = tmp(), key = fingerprint(author.publicText), top = (r, src = 'use "demo" as x\nlet v = x.v + 1') => make(src, { name: 'top', requires: r });
  refuses(() => new Project(d).add(top({ demo: { version: '1.0.0', key } }), { agree: yes }), /needs the package 'demo'/);
  new Project(d).add(make('let v = 1'), { agree: yes });
  refuses(() => new Project(d).add(top({ demo: { version: '1.1.0', key } }), { agree: yes }), /1\.1\.0 or newer/);
  refuses(() => new Project(d).add(top({ demo: { version: '1.0.0', key: fingerprint(other.publicText) } }), { agree: yes }), /different author/);
  new Project(d).add(top({ demo: { version: '1.0.0', key } }), { agree: yes });
  assert.equal(run(d, 'use "top" as t\nprint(t.v)'), '2');
  refuses(() => new Project(d).remove('demo'), /still needs/);
  new Project(d).add(make('use "demo" as x', { name: 'quiet' }), { agree: yes });
  refuses(() => run(d, 'use "quiet" as t'), /does not list/);
});
test('names: spellings that sound the same are one package', () => {
  for (const n of ['a', 'web-tools', 'ሰላምታ', 'የእኔ_ጥቅል']) assert.ok(isPackageName(n));
  for (const n of ['', 'A', 'a b', '-a', 'a.b', 'a/b', 'ሰa', 'pаy', 'constructor/', 'a'.repeat(51)]) assert.ok(!isPackageName(n), n);
  const d = tmp(); new Project(d).add(make('ይሁን ሀ = 1', { name: 'ሰላምታ' }), { agree: yes });
  refuses(() => new Project(d).add(make('ይሁን ሀ = 2', { name: 'ሠላምታ', version: '2.0.0' }, other), { agree: yes }), /different author/);
  assert.equal(run(d, 'ተጠቀም "ሠላምታ" እንደ ሰ\nአሳይ(ሰ.ሀ)'), '1');
  assert.ok(make('let a = 1', { name: 'constructor' }));
});
test('packing leaves private files out', () => {
  const d = source({ 'main.fidel': 'let v = 1', 'README.md': 'hi', 'me.key': 'k', 'notes.txt': 't', '.env': 'x', '.git/a.fidel': 'x', 'packages/z/main.fidel': 'x' });
  fs.symlinkSync('/etc/hosts', path.join(d, 'link.md'));
  const r = pack(d, author); assert.deepEqual(r.files.sort(), ['README.md', 'main.fidel']); assert.ok(r.skipped.includes('me.key') && r.skipped.includes('link.md'));
  const n = path.join(tmp(), 'new'); create(n, 'mine'); assert.ok(pack(n, author)); refuses(() => create(n, 'mine'), /already exists/);
});
test('the whole journey on the command line, in Amharic', () => {
  const root = path.resolve(import.meta.dirname, '..'), d = tmp(), app = path.join(d, 'app'); fs.mkdirSync(app);
  const sh = (args, o = {}) => spawnSync(process.execPath, [path.join(root, 'fidel.mjs'), ...args], { encoding: 'utf8', cwd: d, env: { ...process.env, FIDEL_PASSWORD: 'correct horse battery' }, ...o });
  assert.equal(sh(['keygen', 'me']).status, 0);
  const r = sh(['pack', path.join(root, 'examples/package/ሰላምታ'), '--key', 'me.key']); assert.equal(r.status, 0, r.stderr);
  const pkg = path.join(d, 'ሰላምታ-1.0.0.fidelpkg');
  const add = (input, ...a) => sh(['ጨምር', pkg, ...a], { cwd: app, input });
  for (const i of ['', 'አይ\n']) { const x = add(i); assert.equal(x.status, 1); assert.match(x.stderr, /ምንም አልተጫነም/); }
  assert.deepEqual(fs.readdirSync(app), []);
  assert.match(add('አዎ\n').stdout, /ተጭኗል/);
  fs.writeFileSync(path.join(app, 'a.fidel'), 'ተጠቀም "ሰላምታ" እንደ ሰ\nአሳይ(ሰ.ለሰዓት("ከበደ"፣ 8))');
  assert.equal(sh(['a.fidel'], { cwd: app }).stdout, 'እንደምን አደሩ፣ ከበደ\n');
  assert.equal(sh(['check', 'a.fidel'], { cwd: app }).status, 0);
  // Signing your program covers the packages it uses.
  assert.match(sh(['sign', 'a.fidel', '--key', '../me.key'], { cwd: app }).stdout, /packages\/ሰላምታ\/clock\.fidel/);
  assert.equal(sh(['--trust', '../me.pub', 'a.fidel'], { cwd: app }).status, 0);
  assert.match(sh(['packages'], { cwd: app }).stdout, /permissions: none/);
  assert.equal(sh(['remove', 'ሰላምታ'], { cwd: app }).status, 0);
});
