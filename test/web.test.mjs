// The browser version: the built files are current, and its engine gives the same results as the guide shows.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { build } from '../web/build.mjs';

const docs = path.resolve(import.meta.dirname, '../docs'), built = build(), guide = fs.readFileSync(path.join(docs, 'guide.am.md'), 'utf8');

// Starts engine.js the way a browser does, answers its questions, and returns what the person sees.
function browser() {
  let got = [];
  const context = vm.createContext({ postMessage: (m) => got.push(structuredClone(m)), crypto: webcrypto, console, URLSearchParams, fetch() {}, WebSocket() {} });
  vm.runInContext('globalThis.self = globalThis', context); vm.runInContext(built['engine.js'], context);
  let id = 0;
  const run = (code, answers = [], files = []) => {
    got = []; const r = { screen: '', saved: [], secret: [], error: null, done: false }, left = [...answers], saved = new Map(files);
    const pass = () => { const now = got; got = []; for (const m of now) { assert.equal(m.job, id); if (m.out !== undefined) r.screen += m.out; if (m.save) { saved.set(...m.save); r.saved.push(m.save); } if (m.error) { r.screen += m.error + '\n'; r.error = m.error; r.line = m.line; } if (m.done) r.done = true; if (m.ask) { r.secret.push(m.secret); r.asked = true; } } };
    context.self.onmessage({ data: { run: { id: ++id, code, files } } }); pass();
    while (r.asked && left.length) { r.asked = false; context.self.onmessage({ data: { answer: left.shift() } }); pass(); }
    assert.equal(left.length, 0, 'a question was not asked'); r.files = [...saved];
    return r;
  };
  return { run, context };
}

test('the files in docs/ are built from the current source', () => {
  for (const [name, text] of Object.entries(built)) assert.ok(fs.readFileSync(path.join(docs, name), 'utf8') === text, `${name} is old: run node web/build.mjs`);
});
test('the page loads nothing from other sites and allows no inline code', () => {
  const page = built['index.html'];
  for (const [, to] of page.matchAll(/(?:src|href)="([^"]+)"/g)) assert.match(to, /^(app\.js|style\.css|data:image\/svg|https:\/\/(github\.com|code\.visualstudio\.com|nodejs\.org)\/|https:\/\/code\.visualstudio\.com$)/);
  assert.doesNotMatch(page, /<script(?! src="app\.js")|\son\w+=|\sstyle=|javascript:/i);
  assert.match(page, /default-src 'none'; script-src 'self'/);
  assert.match(built['style.css'], /#paint \{ pointer-events: none; \}\n#source \{ position: relative; z-index: 1;/); // the typing box must be on top, or it cannot be tapped
  assert.doesNotMatch(built['engine.js'] + built['app.js'], /innerHTML|insertAdjacentHTML|document\.write/);
});
test('every example in the guide gives the same result in the browser', () => {
  const { run } = browser(); let count = 0;
  for (const [, , typed, code, , shown] of guide.matchAll(/(?:<!-- (project; )?input: (.*) -->\n)?```fidel\n([\s\S]*?)```\n([\s\S]*?)```text\n([\s\S]*?)```/g)) {
    const needs = code.includes('ቆልፍ('), r = run(code, (typed?.split(' | ') ?? []).slice(0, needs ? 1 : undefined)), today = (s) => s.replace(/\d{4}\/\d+\/\d+/g, 'DATE');
    if (needs) { assert.match(r.error, /በወረደው ፊደል ብቻ/); continue; }
    assert.equal(today(r.screen), today(shown)); count++;
    if (code.includes('wechi.json')) { assert.equal(r.saved.length, 2); assert.match(run(code, ['2', '3'], r.files).screen, /ታክሲ 150 ብር[^]*ጠቅላላ: 370 ብር/); }
  }
  assert.equal(count, 23);
});
test('answering a question continues the program without repeating or changing anything', () => {
  const r = browser().run('let a = random(1, 1000000000)\nlet t = now()\nprint("once")\nwrite_file("f", text(a))\nlet n = ask("? ")\nprint(a == number(read_file("f")), t == now() or now() - t < 5, n)\nwrite_file("f", "2")\nask("again? ")\nprint(read_file("f"))', ['x', 'y']);
  assert.equal(r.screen, 'once\n? x\ntrue true x\nagain? y\n2\n');
  assert.equal(r.saved.length, 2); assert.equal(r.saved[1][1], '2');
  const numbers = new Set(browser().run('for i in range(200) { print(random(1, 6)) }').screen.trim().split('\n')); assert.deepEqual([...numbers].sort(), ['1', '2', '3', '4', '5', '6']);
});
test('programs cannot get out, hide the limits or flood the page', () => {
  const { run, context } = browser();
  for (const name of ['fetch', 'WebSocket']) assert.equal(vm.runInContext(`self.${name}`, context), undefined);
  assert.match(run('while true { try { while true { print("aaaaaaaaaaaaaaaa") } } catch e { } }').error, /showed too much/);
  assert.match(run('let l = []\nwhile true { push(l, [1]) }').error, /memory/);
  assert.match(run('fn f() { return f() + 1 }\nf()').error, /too many nested calls/);
  for (const s of ['fetch("https://example.com")', 'serve(80, fn(r) { })', 'hash("a")', 'new_keys()', 'lock("a", "b")', 'use "a.fidel" as a']) assert.match(run(s).error, /downloaded version/, s);
  assert.match(run('read_file("none")').error, /not found/); assert.match(run('write_file("", "a")').error, /outside/); assert.match(run('write_file("big", join(range(400000), ","))').error, /too big/);
  assert.deepEqual(run('let s = ask_secret("? ")\nprint(s)', ['hunter2']).secret, [true]); assert.equal(run('let s = ask_secret("? ")\nprint(s)', ['hunter2']).screen, '? ••••••\n<secret ••••••>\n');
  assert.equal(run('let x = 1\nprint(y)').line, 2);
  assert.equal(run('አሳይ(1)').done, true); // still works after all of that
});
