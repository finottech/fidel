import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { format } from '../src/formatter.mjs';
import { translate } from '../src/lexer.mjs';
import { BUILTINS, KEYWORDS } from '../src/languages.mjs';
import { SIGNATURES } from '../editor/signatures.mjs';
import { files } from '../editor/build.mjs';

const root = path.resolve(import.meta.dirname, '..');
const sources = ['examples', 'bench'].flatMap((d) => fs.readdirSync(path.join(root, d), { recursive: true }).filter((f) => f.endsWith('.fidel')).map((f) => path.join(root, d, f)));
const cli = (args, o) => spawnSync(process.execPath, [path.join(root, 'fidel.mjs'), ...args], { encoding: 'utf8', ...o });

test('formatter: known layouts', () => {
  const cases = {
    'let  x=1+2*-3 #hi': 'let x = 1 + 2 * -3  #hi\n',
    'if a{b}else{ c\nd }': 'if a { b } else {\n    c\n    d\n}\n',
    'x\n\n\n\ny': 'x\n\ny\n',
    'x\n-1': 'x\n-1\n',
    'f( {a:1,b :[ ]} ).c [0]': 'f({a: 1, b: []}).c[0]\n',
    'let a=1+\n2': 'let a = 1 +\n    2\n',
    'f(1,fn(q){\nq})': 'f(1, fn(q) {\n    q\n})\n',
    'አሳይ( ፲፪ ፣x )።አሳይ(«ሀ»)': 'አሳይ(፲፪፣ x)። አሳይ(«ሀ»)\n',
    'fn f(){ # why\nreturn  not(a) }': 'fn f() {  # why\n    return not (a)\n}\n',
    '# only a comment': '# only a comment\n', '': '',
  };
  for (const [a, b] of Object.entries(cases)) { assert.equal(format(a), b); assert.equal(format(b), b); }
});
test('formatter: random damage to spacing is always repaired the same way', () => {
  let seed = 7; const rnd = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (const f of sources) for (const lang of ['am', 'en']) {
    const good = format(translate(fs.readFileSync(f, 'utf8'), lang));
    assert.equal(format(good), good, f);
    for (let i = 0; i < 30; i++) {
      const bad = good.split('\n').map((l) => ' '.repeat(rnd(9)) + l.trimStart() + ' '.repeat(rnd(3))).join('\n').replace(/\n\n/g, () => '\n'.repeat(2 + rnd(3)));
      assert.equal(format(bad), good, f);
    }
  }
});
test('all our own programs are formatted and free of mistakes', () => {
  const r = cli(['format', '--check', ...sources]); assert.equal(r.status + r.stdout + r.stderr, '0');
  const c = cli(['check', ...sources]); assert.equal(c.status + c.stdout + c.stderr, '0');
});
test('format and check commands', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fidel-ed-')), f = path.join(d, 'a.fidel'), g = path.join(d, 'b.fidel');
  fs.writeFileSync(f, 'let  x=1'); fs.writeFileSync(g, 'let x = (\n');
  assert.equal(cli(['format', '--check', f]).status, 1); assert.equal(fs.readFileSync(f, 'utf8'), 'let  x=1');
  const r = cli(['format', g, f]);
  assert.equal(r.status, 1); assert.match(r.stderr, /b\.fidel: Error/);
  assert.equal(fs.readFileSync(f, 'utf8'), 'let x = 1\n'); assert.equal(fs.readFileSync(g, 'utf8'), 'let x = (\n');
  assert.equal(cli(['format', '-'], { input: 'x=1' }).stdout, 'x = 1\n');
  fs.writeFileSync(g, 'let y = nope'); fs.writeFileSync(f, 'use "b.fidel" as b\nprint("must not run")');
  const c = cli(['check', f]); assert.equal(c.status, 1); assert.equal(c.stdout, ''); assert.match(c.stderr, /^b\.fidel: Error \(line 1\): 'nope'/);
});
test('extension: complete, and the same code as the language', () => {
  assert.deepEqual(Object.keys(SIGNATURES).sort(), Object.keys(BUILTINS).sort());
  for (const [name, text] of Object.entries(files)) if (name.startsWith('extension/core/'))
    for (const [, dep] of String(text).matchAll(/from '\.\/(.+?)'/g)) assert.ok(files['extension/core/' + dep], `${name} needs ${dep}`);
});

// Uses the coloring engine from an installed VS Code or Cursor.
const app = ['Cursor', 'Visual Studio Code'].map((n) => `/Applications/${n}.app/Contents/Resources/app/node_modules/`).find((p) => fs.existsSync(p + 'vscode-textmate') && fs.existsSync(p + 'vscode-oniguruma'));
test('colors, with the real editor engine', { skip: !app && 'no editor installed' }, async () => {
  const load = async (n) => { const m = await import(`file://${app}${n}/release/main.js`); return m.default ?? m; };
  const tm = await load('vscode-textmate'), onig = await load('vscode-oniguruma');
  await onig.loadWASM(fs.readFileSync(app + 'vscode-oniguruma/release/onig.wasm'));
  const registry = new tm.Registry({
    onigLib: Promise.resolve({ createOnigScanner: (p) => new onig.OnigScanner(p), createOnigString: (s) => new onig.OnigString(s) }),
    loadGrammar: async () => tm.parseRawGrammar(files['extension/fidel.tmLanguage.json'], 'x.json'),
  });
  const g = await registry.loadGrammar('source.fidel');
  const colors = (line) => g.tokenizeLine(line, tm.INITIAL).tokens.map((t) => [line.slice(t.startIndex, t.endIndex), t.scopes.at(-1).replace(/\.fidel$/, '')]).filter(([s]) => s.trim());
  const is = (line, text, scope) => assert.equal(colors(line).find(([s]) => s === text)?.[1], scope, `${text} in ${line}: ${JSON.stringify(colors(line))}`);
  for (const words of Object.values(BUILTINS)) for (const w of words) is(`x = ${w}(1)`, w, 'support.function.builtin');
  for (const [k, words] of Object.entries(KEYWORDS)) for (const w of words) assert.match(colors(`${w} `)[0][1], /^(keyword|storage|constant\.language|variable\.language)/, k);
  is('ሐሠት ', 'ሐሠት', 'constant.language');                     // another spelling of ሐሰት
  is('ተግባር ድምር(ሀ) {', 'ድምር', 'entity.name.function');
  is('ክፍል ሰው(ስም) {', 'ሰው', 'entity.name.type.class');
  is('x.print', 'print', 'variable.other.property'); is('{print: 1}', 'print', 'variable.other.property');
  is('printer', 'printer', 'variable.other'); is('አሳይታ', 'አሳይታ', 'variable.other');
  is('ሀ = ፲፪', '፲፪', 'constant.numeric'); is('x1 = 25', '25', 'constant.numeric');
  is('a # print', '# print', 'comment.line'); is('"let # x"', 'let # x', 'string.quoted.double'); is('"a\\"b" + print', 'print', 'support.function.builtin');
});
