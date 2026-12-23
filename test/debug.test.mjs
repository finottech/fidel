import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { parse } from '../src/parser.mjs';
import { compile, generate } from '../src/compiler.mjs';
import { load } from '../src/loader.mjs';
import { Interpreter } from '../src/interpreter.mjs';
import { Debugger } from '../src/debugger.mjs';
import { translate } from '../src/lexer.mjs';
import { fidel } from './program.mjs';

const root = path.resolve(import.meta.dirname, '..');
const dir = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'fidel-dbg-')));
let n = 0;
const file = (src) => { const f = path.join(dir, `p${n++}.fidel`); fs.writeFileSync(f, src); return f; };
const type = (src, commands, ...options) => spawnSync(fidel, ['debug', ...options, file(src)], { input: commands.join('\n') + '\n', encoding: 'utf8', timeout: 20000 });
// Records where a program stops when always using the same step.
const trace = (src, mode, breaks = []) => {
  const program = load(file(src)), stops = []; let out = '';
  const it = new Interpreter({ out: (s) => (out += s), files: program.files });
  const d = new Debugger(it, program, { poll() {}, stopped(reason) { stops.push((d.frames.at(-1).pos % 1e7) + (reason === 'error' ? '!' : '')); d.resume(mode); } });
  if (breaks.length) breaks.forEach((b) => d.setBreakpoint(program.id, ...[].concat(b))); else d.mode = 'step';
  try { it.run(program.files.get(program.id).ast); } catch { stops.push('error'); }
  return { stops: stops.join(' '), out, d };
};
const SRC = `let t = 0
fn add(a) {
    let s = t + a
    return s
}
for i in range(3) {
    t = add(i)
}
print(t)`;

test('stepping visits the right lines', () => {
  assert.equal(trace(SRC, 'step').stops, '1 6 7 3 4 7 3 4 7 3 4 9');
  assert.equal(trace(SRC, 'next').stops, '1 6 7 7 7 9');
  assert.equal(trace(SRC, 'run', [3]).stops, '3 3 3');
  assert.equal(trace(SRC, 'out', [3]).stops, '3 7 3 7 3 9');
  assert.equal(trace(SRC, 'run', [[3, 'a == 1']]).stops, '3');
  assert.equal(trace(SRC, 'run', [2]).stops, '3 3 3');            // moves to the first line where something happens
  assert.equal(trace('for i in range(3) { print(i) }', 'run', [1]).stops, '1 1 1');
  assert.equal(trace('let a = 1; let b = 2; let c = 3', 'step').stops, '1');
});
test('stops at mistakes nobody handles, with everything still there', () => {
  assert.equal(trace('fn f(x) {\n return x / 0 }\ntry { f(1) } catch e { print("ok") }\nf(2)', 'run', [99]).stops, '2! error');
  assert.equal(trace('fn f() { try { return 1 } catch e { } }\nf()\nlet i = 0\nwhile true { try { break } catch e { } }\n[1][9]', 'run').stops.split(' ').at(-2), '5!');
  const r = type('fn f(x) {\n    let y = x * 2\n    return y / 0\n}\nf(21)', ['c', 'y', 'w', 'c']);
  assert.match(r.stdout, /division by zero[^]*42[^]*f  p\d+\.fidel:3[^]*main program  p\d+\.fidel:5/); assert.equal(r.status, 1);
});
test('debugging does not change what programs do', () => {
  for (const f of ['examples/hello.am.fidel', 'examples/hello.en.fidel', 'examples/bank/main.fidel', 'examples/secure.am.fidel']) {
    const p = path.join(root, f), normal = spawnSync(fidel, [p], { encoding: 'utf8' }).stdout, d = spawnSync(fidel, ['debug', p], { input: 'c\n', encoding: 'utf8' }).stdout;
    assert.ok(d.includes(normal.split('\n').slice(0, 2).join('\n')), f); assert.match(d, /finished|አልቋል/);
  }
  const code = generate(parse(SRC)); assert.ok(!/dbg|enter|leave|trying/.test(code)); // costs nothing when not debugging
});
test('looking around: expressions, names, and what they may not do', () => {
  const r = type(`class P(name) { fn hi(x) {
        return self.name + x } }
let p = P("Almaz")
let print_me = [1, 2]
p.hi("!")
let s = 5
print(s)`, ['b 2', 'c', 'self.name + x', 'length(print_me)', 'p.hi("?")', 'x = 3', 'let q = 1', 'nope', '1 / 0', 'while', 'b 7', 'c', 'p s', 's + 1', 'c']);
  assert.match(r.stdout, /"Almaz!"[^]*2[^]*"Almaz\?"[^]*type an expression[^]*type an expression[^]*'nope' is not defined[^]*division by zero[^]*finished/);
  assert.match(r.stdout, /debug> 5\ndebug> 6\n/); // "p s" and "s + 1" are about the variable s
  const loop = type('fn forever() { while true { } }\nlet a = 1\nprint(a)', ['forever()', 'a', 'c']);
  assert.match(loop.stdout, /time limit[^]*1[^]*finished/);
});
test('secrets stay hidden and huge values stay short', () => {
  const r = type('let s = secret("hun" + "ter2")\nlet k = new_keys()\nlet big = range(100000)\nlet l = [1]\npush(l, l)\nprint(1)', ['b 6', 'c', 'v', 'p s', '[s, {a: s}]', 's + "x"', 'reveal(s) == "no"', 'c']);
  assert.ok(!r.stdout.includes('hunter2')); assert.match(r.stdout, /••••••/); assert.match(r.stdout, /\(100000\)/); assert.ok(r.stdout.length < 6000);
});
test('modules, Amharic commands, and limits while paused', () => {
  fs.writeFileSync(path.join(dir, 'm.fidel'), 'ተግባር እጥፍ(x) {\n    መልስ x * 2\n}\n');
  const r = type('ተጠቀም "m.fidel" እንደ መ\nይሁን ሀ = መ.እጥፍ(4)\nአሳይ(ሀ)', ['ማቆሚያ m.fidel:1', 'ቀጥል', 'ዋጋዎች', 'የት', 'ውጣ', 'ሀ', 'ጨርስ']);
  assert.match(r.stdout, /m\.fidel:2 ላይ ይቆማል[^]*x = 4[^]*እጥፍ  m\.fidel:2[^]*ዋና ፕሮግራም[^]*፡?8\n/); assert.equal(r.status, 0);
  assert.match(type('let i = 0\nwhile true { i += 1 }', ['c'], '--max-time', '0.5').stderr, /time limit/);
  assert.equal(type('1', [], '--break', 'x').status, 1);
});
test('debugging generated code still contains no program text', () => {
  const src = fs.readFileSync(path.join(root, 'examples/bank/account.fidel'), 'utf8');
  for (const lang of ['am', 'en']) assert.ok(/^[\x20-\x7e]*$/.test(generate(parse(translate(src, lang)), { debug: true })));
  assert.equal(typeof compile(parse(src), { constants: [], builtin: () => 0, debug: true }), 'function');
});

// ---- the editor's protocol ----
const children = []; // stopped at the end even if a test fails, so nothing is left running
after(() => children.forEach((p) => p.kill('SIGKILL')));
function editor(src, launch = {}, options = [], env = {}) {
  const program = file(src), p = spawn(fidel, ['debug', '--editor', ...options], { cwd: dir, env: { ...process.env, ...env } });
  children.push(p); p.stderr.on('data', (d) => (err += d));
  let have = Buffer.alloc(0), seq = 0, out = '', err = ''; const waiting = new Map(), events = [], wanted = [];
  p.stdout.on('data', (d) => {
    have = Buffer.concat([have, d]);
    for (let end; (end = have.indexOf('\r\n\r\n')) >= 0;) {
      const size = Number(/\d+/.exec(have.subarray(0, end))[0]); if (have.length < end + 4 + size) break;
      const m = JSON.parse(have.subarray(end + 4, end + 4 + size)); have = have.subarray(end + 4 + size);
      if (m.type === 'response') waiting.get(m.request_seq)(m);
      else { if (m.event === 'output') out += m.body.output; const i = wanted.findIndex((w) => w.name === m.event); if (i >= 0) wanted.splice(i, 1)[0].ok(m.body); else events.push(m); }
    }
  });
  const ask = (command, args) => new Promise((ok, no) => { const id = ++seq; waiting.set(id, ok); setTimeout(() => no(new Error(`no answer to ${command}: ${out}${err}`)), 8000).unref(); const s = JSON.stringify({ seq: id, type: 'request', command, arguments: args }); p.stdin.write(`Content-Length: ${Buffer.byteLength(s)}\r\n\r\n${s}`); });
  const event = (name) => { const i = events.findIndex((e) => e.event === name); if (i >= 0) return Promise.resolve(events.splice(i, 1)[0].body); return new Promise((ok, no) => { wanted.push({ name, ok }); setTimeout(() => no(new Error(`no ${name}: ${out}`)), 8000).unref(); }); };
  const begin = async (breakpoints = []) => {
    await ask('initialize', {}); const l = await ask('launch', { program, ...launch }); if (!l.success) return l;
    const b = await ask('setBreakpoints', { source: { path: program }, breakpoints }); await ask('setExceptionBreakpoints', { filters: ['errors'] }); await ask('configurationDone'); return b.body.breakpoints;
  };
  const look = async () => {
    const frames = (await ask('stackTrace', { threadId: 1 })).body.stackFrames, scopes = (await ask('scopes', { frameId: frames[0].id })).body.scopes, vars = {};
    for (const s of scopes) for (const v of (await ask('variables', { variablesReference: s.variablesReference })).body.variables) vars[v.name] = v;
    return { frames, vars, line: frames[0].line };
  };
  return { p, ask, event, begin, look, program, get out() { return out; }, closed: new Promise((r) => p.on('close', r)) };
}
test('editor: breakpoints, values, stepping, evaluating', async () => {
  const e = editor(SRC.replace('let t = 0', 'let t = 0\nlet m = {a: [7, 8], s: secret("hunter2")}'));
  assert.deepEqual((await e.begin([{ line: 3 }, { line: 5, condition: 'a > 1' }, { line: 5, condition: '(' }, { line: 99 }])).map((b) => [b.verified, b.line]), [[true, 4], [true, 5], [false, 5], [false, 99]]);
  assert.equal((await e.event('stopped')).reason, 'breakpoint');
  let { frames, vars } = await e.look();
  assert.deepEqual(frames.map((f) => [f.name, f.line, f.source.path]), [['add', 4, e.program], ['main program', 8, e.program]]);
  assert.equal(vars.a.value, '0'); assert.equal(vars.add.value, '<add>');
  const parts = (await e.ask('variables', { variablesReference: vars.m.variablesReference })).body.variables;
  assert.deepEqual(parts.map((v) => v.name), ['a', 's']); assert.match(parts[1].value, /••/);
  assert.equal((await e.ask('variables', { variablesReference: parts[0].variablesReference })).body.variables[1].value, '8');
  assert.equal((await e.ask('evaluate', { expression: 't + a + 40', frameId: frames[0].id, context: 'watch' })).body.result, '40');
  assert.equal((await e.ask('evaluate', { expression: 'm.a[1]', frameId: frames[1].id, context: 'hover' })).body.result, '8');
  assert.equal((await e.ask('evaluate', { expression: 'print("no")', frameId: frames[0].id, context: 'hover' })).success, false); // hovering runs nothing
  assert.equal((await e.ask('evaluate', { expression: '1 +', context: 'repl' })).success, false);
  await e.ask('next'); await e.event('stopped'); assert.equal((await e.look()).line, 5);
  await e.ask('stepOut'); await e.event('stopped'); assert.equal((await e.look()).line, 8);
  await e.ask('setBreakpoints', { source: { path: e.program }, breakpoints: [] });
  await e.ask('continue'); assert.equal((await e.event('exited')).exitCode, 0); await e.event('terminated');
  assert.equal(e.out, '3\n'); assert.ok(!e.out.includes('hunter2')); await e.ask('disconnect'); await e.closed;
});
test('editor: pause a busy program, stop it, answer questions, see errors', async () => {
  await Promise.all([
    (async () => { const e = editor('let i = 0\nwhile true {\n    i += 1\n}'); await e.begin(); await new Promise((r) => setTimeout(r, 300)); await e.ask('pause'); assert.equal((await e.event('stopped')).reason, 'pause'); assert.ok(Number((await e.look()).vars.i.value) > 0); await e.ask('disconnect'); await e.closed; })(),
    (async () => { const e = editor('while true { }'); await e.begin(); await new Promise((r) => setTimeout(r, 300)); await e.ask('pause'); await e.event('stopped'); await e.ask('continue'); e.ask('terminate'); await e.closed; })(),
    (async () => { const e = editor('while true { }'); await e.begin(); e.p.stdin.end(); await e.closed; })(), // the editor crashed
    (async () => { const e = editor('let a = ask("name? ")\nprint("hi " + a)'); await e.begin(); while (!e.out.includes('Debug Console')) await new Promise((r) => setTimeout(r, 20)); await e.ask('evaluate', { expression: 'Almaz', context: 'repl' }); await e.event('exited'); assert.match(e.out, /hi Almaz/); })(),
    (async () => { const e = editor('ask_secret("pw")'); await e.begin(); assert.match((await e.event('stopped')).text, /visible/); await e.ask('disconnect'); await e.closed; })(),
    (async () => { const e = editor('fn f() { return [][0] }\nf()'); await e.begin(); const s = await e.event('stopped'); assert.equal(s.reason, 'exception'); assert.match(s.text, /position 0/); await e.ask('continue'); assert.equal((await e.event('exited')).exitCode, 1); })(),
    (async () => { const e = editor('let x = ('); const r = await e.begin(); assert.equal(r.success, false); assert.match(r.message, /expected a value/); await e.ask('disconnect'); await e.closed; })(),
    (async () => { const e = editor('print(arguments(), read_file("p0.fidel") != "")', { args: ['a b'] }, ['--allow-files', dir]); await e.begin(); await e.event('exited'); assert.equal(e.out, '["a b"] true\n'); })(),
    (async () => { const e = editor('print(read_file("p0.fidel"))'); await e.begin(); assert.match((await e.event('stopped')).text, /file access is off/); await e.ask('disconnect'); await e.closed; })(),
  ]);
});
test('editor: messages in the wrong order or damaged never crash it or leave it running', async () => {
  const early = editor('print(1)');
  for (const m of ['configurationDone', 'stackTrace', 'evaluate', 'setBreakpoints', 'next']) assert.equal((await early.ask(m, {})).success, m === 'next', m);
  assert.equal((await early.ask('launch', { program: early.program })).success, true); assert.equal((await early.ask('launch', { program: early.program })).success, false);
  await early.ask('disconnect'); await early.closed;
  await Promise.all(['{"a":', 'null', '5', ''].map(async (m) => { const e = editor('while true { }'); await e.begin(); e.p.stdin.write(`Content-Length: ${m.length}\r\n\r\n${m}`); await e.closed; }));
});
test('editor: a web server can be paused while it waits for visitors', async () => {
  const env = { FIDEL_PASSWORD: 'correct horse battery' }, port = 41000 + (process.pid % 9000);
  assert.equal(spawnSync(fidel, ['cert', path.join(dir, 's'), 'localhost'], { env: { ...process.env, ...env } }).status, 0);
  const e = editor(`serve(${port}, fn(q) {\n    let p = q.path\n    return p\n})`, {}, ['--allow-serve', String(port), '--cert', path.join(dir, 's.crt')], env);
  await e.begin(); while (!e.out.includes('https:')) await new Promise((r) => setTimeout(r, 20));
  assert.equal((await e.ask('setBreakpoints', { source: { path: e.program }, breakpoints: [{ line: 3 }] })).body.breakpoints[0].verified, true);
  const visit = spawn(fidel, ['--allow-net', `localhost:${port}`, '--trust-cert', path.join(dir, 's.crt'), file(`print(fetch("https://localhost:${port}/hi").body)`)]); let got = ''; visit.stdout.on('data', (d) => (got += d));
  await e.event('stopped'); assert.equal((await e.look()).vars.p.value, '"/hi"');
  await e.ask('continue'); await new Promise((r) => visit.on('close', r)); assert.equal(got, '/hi\n');
  await e.ask('disconnect'); await e.closed;
});
