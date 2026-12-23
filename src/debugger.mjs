// The debugging engine: decides when to pause, and lets a front end (terminal or editor) look around.
// Programs compiled with "debug" call statement(), enter(), leave() and trying() as they run.
import { compile, generate, LINES } from './compiler.mjs';
import { parse } from './parser.mjs';
import { FidelError, fold } from './languages.mjs';

export class Debugger {
  // ui: { stopped(reason, error) waits until the person continues; poll() handles messages while running }
  constructor(interpreter, program, ui) {
    Object.assign(this, { R: interpreter, program, ui });
    this.frames = [{ label: null, pos: 0, id: 0, names: null }];
    this.breakpoints = new Map(); // file -> Map(line -> condition or null)
    this.mode = 'run'; this.base = 0; this.last = {}; this.tries = 0; this.busy = false;
    this.stopOnErrors = true;
    this.lines = new Map(); // file -> lines where a pause is possible
    for (const [id, f] of program.files) {
      const stops = []; generate(f.ast, { denied: f.denied, debug: true, stops });
      this.lines.set(id, [...new Set(stops)].sort((a, b) => a - b));
    }
    interpreter.debug = this;
  }
  file(pos) { return this.R.fileNames[Math.floor(pos / LINES)] ?? this.program.id; }
  source(file, line) { return (this.sources ??= new Map()).get(file)?.[line - 1] ?? this.sources.set(file, this.program.files.get(file).bytes.toString().split('\n')).get(file)[line - 1] ?? ''; }

  // Puts a breakpoint on the line, or on the next line where something happens. Returns the line used, or null.
  setBreakpoint(file, line, condition = null) {
    const at = this.lines.get(file)?.find((l) => l >= line);
    if (at === undefined) return null;
    if (condition !== null) expression(condition); // reports a mistake now rather than later
    if (!this.breakpoints.has(file)) this.breakpoints.set(file, new Map());
    this.breakpoints.get(file).set(at, condition);
    return at;
  }

  // ---- called by the running program ----

  statement(pos, id, names) {
    if (this.busy) return;
    const top = this.frames.at(-1), depth = this.frames.length;
    Object.assign(top, { pos, id, names });
    this.ui.poll();
    // Several statements on one line count as one stop, but coming round a loop again is a new one.
    const fresh = pos !== this.last.pos || depth !== this.last.depth || id === this.last.id;
    this.last = { pos, id, depth };
    if (this.mode === 'pause') return this.stop('pause');
    if (!fresh) return;
    if (this.mode === 'step' || (this.mode === 'next' && depth <= this.base) || (this.mode === 'out' && depth < this.base)) return this.stop('step');
    const condition = this.breakpoints.get(this.file(pos))?.get(pos % LINES);
    if (condition === undefined) return;
    if (condition !== null) {
      let value;
      try { value = this.evaluate(condition); } catch (e) { if (!(e instanceof FidelError)) throw e; return this.stop('condition', e); }
      if (value === false) return;
    }
    this.stop('breakpoint');
  }
  enter(label, pos) { if (!this.busy) this.frames.push({ label, pos, tries: this.tries, names: null }); return this.frames.length - (this.busy ? 0 : 1); }
  leave(depth) { if (this.busy) return; this.tries = this.frames[depth]?.tries ?? this.tries; this.frames.length = depth; }
  trying(change) { if (!this.busy) this.tries += change; }
  // An error the program does not handle: pause while everything can still be looked at.
  failed(e) {
    if (this.busy || e.shown) return;
    e.shown = true;
    if (this.tries > 0 || !this.stopOnErrors || e.fatal || e.code === 'depth') return;
    if (e.line) this.frames.at(-1).pos = Math.floor(this.frames.at(-1).pos / LINES) * LINES + e.line;
    this.stop('error', e);
  }
  // Also called from loops that contain no statements.
  poll() { if (this.busy) return; this.ui.poll(); if (this.mode === 'pause') this.stop('pause'); }

  stop(reason, error = null) {
    const began = Date.now();
    this.mode = 'run'; this.busy = true;
    this.R.flush();
    try { this.ui.stopped(reason, error); }
    finally {
      this.busy = false;
      const waited = Date.now() - began; // time spent looking around does not count against limits
      this.R.deadline += waited; this.R.runDeadline += waited;
    }
  }
  resume(mode) { this.mode = mode; this.base = this.frames.length; }

  // ---- looking around while paused ----

  // Every name the frame can see, nearest first: [[name, value], ...] for each surrounding block.
  scopes(frame) {
    const out = [], seen = new Set();
    for (let s = frame.names?.(); s; s = s[1]?.()) {
      const group = s[0].filter(([n, v]) => v !== undefined && !seen.has(fold(n)));
      group.forEach(([n]) => seen.add(fold(n)));
      out.push(group);
    }
    return out;
  }
  // Works out an expression as if it were written at that place in the program.
  evaluate(text, frame = this.frames.at(-1), { simple = false } = {}) {
    const ast = expression(text);
    if (simple && !isPath(ast[0].value)) throw new FidelError('expression');
    const values = [], vars = new Map();
    for (const [n, v] of this.scopes(frame).flat()) vars.set(fold(n), `G[${values.push(v) - 1}]`);
    const { R } = this, saved = [this.busy, R.deadline];
    this.busy = true; R.deadline = Date.now() + 5000; R.fuel.n = 0;
    try {
      const run = compile(ast, { constants: R.constants, builtin: R.builtin, globals: { vars, pending: new Map(), parent: null, fn: {}, slot: () => 'G[0]' } });
      return run(R.helpers, R.constants, values);
    } catch (e) { throw R.wrap(e); }
    finally { [this.busy, R.deadline] = saved; R.fuel.n = 0; }
  }
  // A value as short text, however large it is. Secrets stay hidden.
  brief(v, room = 3) {
    const some = (list, each, a, b) => (room === 0 && list.length ? `${a}…${b}` : a + list.slice(0, 20).map(each).join(', ') + (list.length > 20 ? `, … (${list.length})` : '') + b);
    const entries = (m) => { const out = []; for (const e of m) { if (out.push(e) > 20) break; } out.length = Math.min(out.length, 21); return out; };
    if (typeof v === 'string') { const s = JSON.stringify(v.slice(0, 200)); return v.length > 200 ? `${s}… (${v.length})` : s; }
    if (Array.isArray(v)) return some(v, (x) => this.brief(x, room - 1), '[', ']');
    if (v instanceof Map) return some(entries(v), ([k, x]) => `${JSON.stringify(k.slice(0, 60))}: ${this.brief(x, room - 1)}`, '{', '}');
    if (v?.fields instanceof Map) return some(entries(v.fields), ([k, x]) => `${k}: ${this.brief(x, room - 1)}`, v.cls.label + '{', '}');
    return this.R.show(v, true);
  }
  // The parts of a list, map or object, for opening it up in an editor.
  parts(v) {
    if (Array.isArray(v)) return v.slice(0, 1000).map((x, i) => [String(i), x]);
    const m = v instanceof Map ? v : v?.fields instanceof Map ? v.fields : null;
    if (!m) return [];
    const out = [];
    for (const e of m) { if (out.push(e) >= 1000) break; }
    return out;
  }
}

function expression(text) {
  const ast = parse(text, { self: true });
  if (ast.length !== 1 || ast[0].k !== 'expr') throw new FidelError('expression');
  return ast;
}
const isPath = (n) => n.k === 'var' || (n.k === 'index' && isPath(n.of) && (n.at.k === 'lit' || isPath(n.at)));
