import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parse } from '../src/parser.mjs';
import { Interpreter } from '../src/interpreter.mjs';
import { compile, checkGenerated } from '../src/compiler.mjs';
import { FidelError } from '../src/languages.mjs';

const fidel = path.resolve(import.meta.dirname, '../fidel');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fidel-lim-'));
const sh = (src, ...args) => { const f = path.join(dir, 'p.fidel'); fs.writeFileSync(f, src); const t = Date.now(); const r = spawnSync(fidel, [...args, f], { encoding: 'utf8', timeout: 60000 }); return { ...r, ms: Date.now() - t }; };
const run = (src, o = {}) => { let s = ''; new Interpreter({ out: (x) => (s += x), ...o }).run(parse(src)); return s.trim(); };

test('time limit stops every kind of endless program, and try cannot catch it', () => {
  for (const src of [
    'while true { }',
    'while true { try { while true { } } catch e { print("caught") } }',
    'fn f() { try { f() } catch e { f() } }\nwhile true { f() }',
    'for i in range(9000000000000) { }',
    'fn go(n) { return map(range(1000), fn(x) { return go(n + 1) }) }\ntry { go(0) } catch e { while true { } }',
    'class C() { fn m() { while true { } } }\nC().m()',
    'let l = [1]\nfor i in range(60) { l = [l, l] }\nprint(l == [l, l], l == l)\nlet k = [1]\nfor i in range(60) { k = [k, k] }\nprint(l == k)',
  ]) {
    const r = sh(src, '--max-time', '0.5');
    assert.match(r.stderr, /time limit|too much memory/, src); assert.ok(!r.stdout.includes('caught'), src);
    assert.ok(r.ms < 4000, `${r.ms} ms: ${src}`); assert.equal(r.status === 0, false);
  }
});
test('memory limit stops programs that hoard, without crashing', () => {
  for (const src of [
    'let l = []\nwhile true { push(l, [1, 2, 3]) }',
    'let l = [0]\nwhile true { l = l + l }',
    'let s = "a"\nwhile true { s = s + s }',
    'let s = "a"\nwhile true { s = s + s + 1 }',
    'let m = {}\nlet i = 0\nwhile true { i += 1\n m["k" + i] = i }',
    'let l = []\nwhile true { push(l, range(1000000)) }',
    'let l = [1]\nfor i in range(60) { l = [l, l] }\nprint(l)',
    'let l = [1]\nfor i in range(60) { l = [l, l] }\nto_json(l)',
    'let s = join(map(range(1000000), fn(x) { return "a" }))\nreplace(s, "a", s)',
    'let l = []\nwhile true { try { while true { push(l, "x" + length(l)) } } catch e { } }',
  ]) {
    const r = sh(src, '--max-memory', '128', '--max-time', '30');
    assert.match(r.stderr, /too much memory/, src + r.stderr.slice(0, 300)); assert.ok(r.ms < 20000, `${r.ms} ms: ${src}`);
  }
});
test('honest programs are not stopped: garbage does not count as use', () => {
  const r = sh('let t = 0\nfor i in range(3000) { t += length(range(20000)) }\nprint(t)', '--max-memory', '64', '--max-time', '30');
  assert.equal(r.stdout, '60000000\n', r.stderr);
});
test('limits must be sensible numbers', () => {
  for (const a of [['--max-time', 'x'], ['--max-time', '-1'], ['--max-memory', '1'], ['--max-memory', '99999999'], ['--request-time', 'NaN']]) assert.equal(sh('print(1)', ...a).stdout, '', a.join());
});
test('compiled code never contains program text', () => {
  const nasty = ['constructor', '__proto__', 'process', 'require', 'H', 'K', 'G', 'eval', 'v0', 'F', 'undefined', 'return_', 'arguments_', 'prototype'];
  for (const n of nasty) assert.equal(run(`let ${n} = 1\nfn f(${n}_) { return ${n}_ + ${n} }\nprint(f(2), {${n}: 5}.${n})`), '3 5', n);
  assert.equal(run('let s = "`);process.exit(9);//${process.exit(9)}\\"\\n\\\\"\nprint(length(s) > 5, {"\\"];x": 1})'), 'true {"\\"];x": 1}');
  const constants = [];
  const f = compile(parse('let evil = "process.exit()"\nclass Danger(evil2) { let gone = evil\n fn boom() { return self.gone } }\nprint(Danger(1).boom())'), { constants, builtin: (n) => n });
  assert.ok(!/evil|Danger|gone|boom|exit/.test(f.toString()));
  for (const bad of ['process.exit()', 'v1["x"]', '`x`', 'v1.constructor', "'a'", 'v1=eval', 'a/b/', 'import(v1)', 'this']) assert.throws(() => checkGenerated(bad), /safety/, bad);
  for (const e of ['f.constructor', '[1].constructor', '{}.__proto__', '"a".length', 'f["call"]', '[1]["push"]']) assert.throws(() => run(`fn f() { }\nprint(${e})`), FidelError, e);
});
test('names follow the same rules as before', () => {
  assert.equal(run('let x = 1\nif true { print(x)\n let x = 2\n print(x) }\nprint(x)'), '1\n2\n1');
  assert.equal(run('let x = 1\nif true { let x = x + 1\n print(x) }'), '2');
  assert.equal(run('fn a(n) { if n == 0 { return "done" }\n return b(n - 1) }\nfn b(n) { return a(n) }\nprint(a(5))'), 'done');
  assert.equal(run('let fs = []\nfor i in range(3) { let k = i * 10\n push(fs, fn() { k += 1\n return k + i }) }\nprint(fs[0](), fs[0](), fs[2]())'), '1 2 23');
  assert.equal(run('let l = [1, 2, 3]\nfor x in l { push(l, x) }\nprint(l)'), '[1, 2, 3, 1, 2, 3]');
  assert.equal(run('fn f(x) { x = x + 1\n for i in range(5) { if i == 3 { return x + i } } }\nprint(f(1), print)'), '5 <print>');
  for (const [s, c, line] of [['fn f() { return later }\nf()\nlet later = 1', 'undefined', 1], ['print(1)\nprint(nope)', 'undefined', 2], ['let a = 1\nfn f(a) { let a = 2 }', 'redeclared', 2],
    ['let l = [1]\n\nl[4] = 1', 'index', 3], ['fn f(a) { return a }\nf()', 'args', 2], ['let x = 5\nx()', 'type', 2], ['let m = {a: 1}\nm.b += 1', 'key', 2],
    ['fn g(x) {\n return x / 0\n}\nmap([1], g)', 'zero', 2]])
    assert.throws(() => run(s), (e) => { assert.deepEqual([e.code, e.line], [c, line], s); return true; });
});
test('errors inside a module name its file and line', () => {
  fs.writeFileSync(path.join(dir, 'm.fidel'), 'fn bad(x) {\n  return x.nope\n}');
  assert.match(sh('use "m.fidel" as m\nprint("start")\nm.bad({})').stderr, /^m\.fidel: Error \(line 2\)/);
});
test('printing arrives complete and in order, even before an error', () => {
  const r = sh('for i in range(50000) { print(i) }\nprint("last")\n1 / 0');
  assert.equal(r.stdout.split('\n').length, 50002); assert.match(r.stdout, /49999\nlast\n$/); assert.match(r.stderr, /line 3/);
});
