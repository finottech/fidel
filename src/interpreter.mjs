import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import vm from 'node:vm';
import { Worker } from 'node:worker_threads';
import { isatty } from 'node:tty';
import { randomInt } from 'node:crypto';
import { ARITY, FidelError, FIELDS, fieldName, plain, typeName, wordFor } from './languages.mjs';
import { toGeez } from './lexer.mjs';
import * as pqc from './pqc.mjs';
import { Network } from './network.mjs';
import { compile, LINES } from './compiler.mjs';
import { fromConsole, specialName, windows, windowsConsole } from './windows.mjs';

const MAX_ITEMS = 2 ** 24, MAX_TEXT = 2 ** 26; // largest single list and text
const MAX = Number.MAX_SAFE_INTEGER;

class Secret { #v; constructor(v) { this.#v = v; } reveal() { return this.#v; } }
// A web request or response: a map whose fields answer to English and Amharic names.
class Message extends Map {
  get(k) { return super.get(fieldName(k)); }
  has(k) { return super.has(fieldName(k)); }
  set(k, v) { return super.set(fieldName(k), v); }
  delete(k) { return super.delete(fieldName(k)); }
}
// A compiled function: c is the JavaScript function, n how many arguments it takes.
class Fn { constructor(c, n, label) { this.c = c; this.n = n; this.label = label; } }
class Class { constructor(label, n, init, methods) { this.label = label; this.n = n; this.init = init; this.methods = new Map(methods); } }
class Instance { constructor(cls) { this.cls = cls; this.fields = new Map(); } }
class Builtin { constructor(name) { this.name = name; this.run = BUILTIN[name]; } }

export function typeOf(v) {
  if (v === null) return 'null';
  if (typeof v === 'string') return 'text';
  if (typeof v === 'boolean') return 'bool';
  if (typeof v === 'number') return 'number';
  if (Array.isArray(v)) return 'list';
  if (v instanceof Map) return 'map';
  if (v instanceof Instance) return 'object';
  if (v instanceof Class) return 'class';
  if (v instanceof Secret) return 'secret';
  if (v instanceof pqc.Keys) return 'keys';
  return 'function';
}
const want = (v, t) => { if (typeOf(v) !== t) throw new FidelError('type', [t, typeOf(v)]); return v; };
const tooBig = () => { throw new FidelError('memory'); };
const safe = (n) => { if (!Number.isFinite(n) || (Number.isInteger(n) && !Number.isSafeInteger(n))) throw new FidelError('overflow'); return n; };

export function readLine() {
  if (windowsConsole) return fromConsole('line').text;
  const bytes = [], b = Buffer.alloc(1);
  for (;;) {
    let n;
    try { n = fs.readSync(0, b, 0, 1, null); }
    catch (e) {
      if (e.code === 'EAGAIN') { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); continue; }
      if (e.code === 'EOF') n = 0; else throw e;
    }
    if (n === 0) return bytes.length ? Buffer.from(bytes).toString() : null;
    if (b[0] === 10) return Buffer.from(bytes).toString().replace(/\r$/, '');
    bytes.push(b[0]);
  }
}

// Reads a line without showing it on screen.
export function readSecret(prompt) {
  if (windowsConsole) {
    process.stderr.write(prompt);
    const { text, cancelled } = fromConsole('secret');
    process.stderr.write('\n');
    if (cancelled) process.exit(130);
    return text;
  }
  const { stdin, stderr } = process;
  if (!stdin.isTTY) { stderr.write(prompt); return readLine() ?? ''; }
  stdin.setRawMode(true);
  stderr.write(prompt);
  const bytes = [], b = Buffer.alloc(1);
  try {
    for (;;) {
      try { if (fs.readSync(0, b, 0, 1, null) === 0) break; }
      catch (e) { if (e.code !== 'EAGAIN') throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); continue; }
      const k = b[0];
      if (k === 13 || k === 10 || k === 4) break;
      if (k === 3) { stdin.setRawMode(false); stderr.write('\n'); process.exit(130); }
      if (k === 127 || k === 8) { while (bytes.length && (bytes.pop() & 0xc0) === 0x80); continue; }
      bytes.push(k);
    }
  } finally { stdin.setRawMode(false); }
  stderr.write('\n');
  return Buffer.from(bytes).toString();
}

const terminal = isatty(1);
// Writes everything before returning, so nothing is lost if the program stops right after.
export function writeOut(s) {
  if (windows && terminal) { process.stdout.write(plain(s)); return; } // the only way that shows Amharic there; it does not return early
  let b = Buffer.from(terminal ? plain(s) : s); // files and pipes get exactly what was printed
  while (b.length) {
    try { b = b.subarray(fs.writeSync(1, b)); }
    catch (e) {
      if (e.code === 'EPIPE') process.exit(0); // the reader (such as "head") has seen enough
      if (e.code !== 'EAGAIN') throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
    }
  }
}

let gc;
function collectGarbage() {
  if (!gc) { v8.setFlagsFromString('--expose-gc'); gc = vm.runInNewContext('gc'); }
  gc();
}

// Stops the whole program from another thread, in case one long operation never reaches a check.
export function watchdog(seconds, message) {
  new Worker(`const { workerData: w } = require('node:worker_threads');
    setTimeout(() => { require('node:fs').writeSync(2, w.message + '\\n'); process.kill(process.pid, 'SIGKILL'); }, w.ms);`,
  { eval: true, workerData: { ms: Math.min(seconds * 1000 + 1000, 2 ** 31 - 1), message } }).unref();
}

// The small functions that compiled programs are made of. Common cases first, the rest in the slow path.
function makeHelpers(R) {
  const F = R.fuel;
  const guard = (l, f) => { try { return f(); } catch (e) { throw R.wrap(e, l); } };
  const slow = (op, a, b, l) => guard(l, () => R.binary(op, a, b));
  const num = (r) => r <= MAX && r >= -MAX;
  const H = {
    F, Fn,
    dbg: (pos, id, names) => R.debug.statement(pos, id, names), enter: (label, pos) => R.debug.enter(label, pos), leave: (depth) => R.debug.leave(depth), trying: (n) => R.debug.trying(n),
    cond: (v, l) => { if (v === true) return true; if (v === false) return false; throw R.wrap(new FidelError('type', ['bool', typeOf(v)]), l); },
    unset: (v, name, l) => { if (v === undefined) throw R.wrap(new FidelError('undefined', [name]), l); return v; },
    neg: (v, l) => { if (typeof v === 'number') return -v; throw R.wrap(new FidelError('type', ['number', typeOf(v)]), l); },
    int: (v, l) => { if (Number.isSafeInteger(v)) return v; return guard(l, () => whole(v)); },
    mkmap: (pairs) => new Map(pairs),
    add: (a, b, l) => {
      if (typeof a === 'number' && typeof b === 'number') { const r = a + b; if (num(r)) return r; }
      else if (typeof a === 'string' && typeof b === 'string') { const r = a.length + b.length; if (r <= MAX_TEXT && (F.n -= r >> 6) >= 0) return a + b; }
      return slow('+', a, b, l);
    },
    sub: (a, b, l) => { if (typeof a === 'number' && typeof b === 'number') { const r = a - b; if (num(r)) return r; } return slow('-', a, b, l); },
    mul: (a, b, l) => { if (typeof a === 'number' && typeof b === 'number') { const r = a * b; if (num(r)) return r; } return slow('*', a, b, l); },
    div: (a, b, l) => { if (typeof a === 'number' && typeof b === 'number' && b !== 0) { const r = a / b; if (num(r)) return r; } return slow('/', a, b, l); },
    mod: (a, b, l) => { if (typeof a === 'number' && typeof b === 'number' && b !== 0) return a % b; return slow('%', a, b, l); },
    lt: (a, b, l) => (typeof a === 'number' && typeof b === 'number' ? a < b : slow('<', a, b, l)),
    gt: (a, b, l) => (typeof a === 'number' && typeof b === 'number' ? a > b : slow('>', a, b, l)),
    le: (a, b, l) => (typeof a === 'number' && typeof b === 'number' ? a <= b : slow('<=', a, b, l)),
    ge: (a, b, l) => (typeof a === 'number' && typeof b === 'number' ? a >= b : slow('>=', a, b, l)),
    eq: (a, b, l) => {
      const t = typeof a;
      if (t === typeof b && (t === 'number' || t === 'string' || t === 'boolean')) return a === b;
      return guard(l, () => R.equal(a, b));
    },
    index: (o, i, l) => {
      if (typeof i === 'number' && Array.isArray(o)) { const v = o[i]; if (v !== undefined) return v; }
      return guard(l, () => R.index(o, i));
    },
    setIndex: (o, i, v, l) => {
      if (Array.isArray(o) && Number.isInteger(i) && i >= 0 && i < o.length) { o[i] = v; return; }
      guard(l, () => {
        if (o instanceof Instance) { if (!o.fields.has(i)) throw new FidelError('key', [R.show(i)]); o.fields.set(i, v); }
        else if (o instanceof Map) o.set(want(i, 'text'), v);
        else { want(o, 'list'); R.index(o, i); }
      });
    },
    updateIndex: (o, i, v, op, l) => H.setIndex(o, i, op(H.index(o, i, l), v, l), l),
    iter: (v, l) => guard(l, () => {
      if (typeof v === 'string') return R.chars(v);
      const list = v instanceof Map ? v.keys() : want(v, 'list');
      R.alloc(v.size ?? v.length);
      return [...list]; // a copy, so the loop may change the original
    }),
    mkclass: (label, n, init, methods) => new Class(label, n, init, methods),
    field: (o, k, v) => { o.fields.set(k, v); },
    use: (id, l) => guard(l, () => R.module(id)),
    // The program may handle its own mistakes, but never the limits set by the person running it.
    caught: (e0, l) => { if (e0 instanceof FidelError) e0.shown = true; const e = R.wrap(e0, l); if (!(e instanceof FidelError) || e.fatal) throw e; return e.text(R.lang); },

    c0: (f, l) => { try { return f instanceof Fn && f.n === 0 ? f.c() : R.call(f, []); } catch (e) { throw R.wrap(e, l); } },
    c1: (f, l, a) => { try { return f instanceof Fn && f.n === 1 ? f.c(a) : R.call(f, [a]); } catch (e) { throw R.wrap(e, l); } },
    c2: (f, l, a, b) => { try { return f instanceof Fn && f.n === 2 ? f.c(a, b) : R.call(f, [a, b]); } catch (e) { throw R.wrap(e, l); } },
    c3: (f, l, a, b, c) => { try { return f instanceof Fn && f.n === 3 ? f.c(a, b, c) : R.call(f, [a, b, c]); } catch (e) { throw R.wrap(e, l); } },
    cn: (f, l, args) => { try { return R.call(f, args); } catch (e) { throw R.wrap(e, l); } },
    m0: (o, k, l) => { const m = method(o, k, 0); return m ? guarded0(m, o, l) : H.c0(H.index(o, k, l), l); },
    m1: (o, k, l, a) => { const m = method(o, k, 1); if (!m) return H.c1(H.index(o, k, l), l, a); try { return m.c(o, a); } catch (e) { throw R.wrap(e, l); } },
    m2: (o, k, l, a, b) => { const m = method(o, k, 2); if (!m) return H.c2(H.index(o, k, l), l, a, b); try { return m.c(o, a, b); } catch (e) { throw R.wrap(e, l); } },
    mn: (o, k, l, args) => H.cn(H.index(o, k, l), l, args),
    b0: (f, l) => { try { return f.run(R) ?? null; } catch (e) { throw R.wrap(e, l); } },
    b1: (f, l, a) => { try { return f.run(R, a) ?? null; } catch (e) { throw R.wrap(e, l); } },
    b2: (f, l, a, b) => { try { return f.run(R, a, b) ?? null; } catch (e) { throw R.wrap(e, l); } },
    bn: (f, l, args) => { try { return f.run(R, ...args) ?? null; } catch (e) { throw R.wrap(e, l); } },
  };
  // A method called directly on an object, without making a separate function value first.
  const method = (o, k, n) => { if (!(o instanceof Instance) || o.fields.has(k)) return null; const m = o.cls.methods.get(k); return m?.n === n ? m : null; };
  const guarded0 = (m, o, l) => { try { return m.c(o); } catch (e) { throw R.wrap(e, l); } };
  return H;
}

export class Interpreter {
  constructor({ lang = 'en', out = writeOut, filesDir = null, args = [], files = new Map(), allowNet = [], server = null, trust = null,
    maxTime = Infinity, maxMemory = 512, requestTime = 10, io = {} } = {}) {
    this.io = { readLine, readSecret, report: console.error, ...io }; this.debug = null; this.typeOf = typeOf;
    Object.assign(this, { lang, args, files, allowNet, server, trust, maxTime, maxMemory, requestTime });
    this.write = out; this.pending = '';
    this.filesDir = filesDir && fs.realpathSync(filesDir);
    this.modules = new Map(); this.fileNames = [null];
    this.constants = []; this.builtins = new Map();
    this.deadline = this.runDeadline = Infinity;
    this.fuel = { n: 0, slow: () => this.checkLimits() };
    this.helpers = makeHelpers(this);
    this.slots = [];
    this.globals = { vars: new Map(), pending: new Map(), parent: null, fn: {}, slot: () => `G[${this.slots.push(undefined) - 1}]` };
  }
  builtin = (name) => { if (!this.builtins.has(name)) this.builtins.set(name, new Builtin(name)); return this.builtins.get(name); };

  start() {
    this.runDeadline = this.deadline = this.maxTime === Infinity ? Infinity : Date.now() + this.maxTime * 1000;
    this.fuel.n = 0;
  }
  // Runs a whole program.
  run(ast) {
    this.start();
    try { compile(ast, { constants: this.constants, builtin: this.builtin, debug: this.debug !== null })(this.helpers, this.constants, this.slots); }
    catch (e) { throw this.wrap(e); }
    finally { this.flush(); }
  }
  // Runs one input of the interactive mode and returns its value.
  runLine(ast) {
    this.start();
    try { return compile(ast, { constants: this.constants, builtin: this.builtin, globals: this.globals })(this.helpers, this.constants, this.slots); }
    catch (e) { throw this.wrap(e); }
    finally {
      this.flush();
      // Forget names whose value was never computed because of an error.
      for (const [name, js] of this.globals.vars) if (this.slots[js.slice(2, -1)] === undefined) this.globals.vars.delete(name);
    }
  }
  // A module runs once; each importer gets its own table of the module's top-level names.
  module(id) {
    if (!this.modules.has(id)) {
      const file = this.fileNames.push(id) - 1;
      const depth = this.debug?.enter(id, file * LINES + 1);
      try { this.modules.set(id, compile(this.files.get(id).ast, { file, denied: this.files.get(id).denied, constants: this.constants, builtin: this.builtin, debug: this.debug !== null })(this.helpers, this.constants, this.slots)); }
      catch (e) { if (e instanceof FidelError) e.file ??= id; throw e; }
      finally { this.debug?.leave(depth); }
    }
    return new Map(this.modules.get(id)());
  }

  // Called regularly from every loop and function call of the program.
  checkLimits() {
    this.fuel.n = 50000;
    this.debug?.poll();
    const now = Date.now();
    if (this.pending && now - this.lastFlush > 50) this.flush();
    if (now > this.deadline) throw new FidelError('time');
    const limit = this.maxMemory * 2 ** 20;
    if (v8.getHeapStatistics().used_heap_size > limit) {
      collectGarbage(); // count only what the program still uses
      if (v8.getHeapStatistics().used_heap_size > limit * 0.9) throw new FidelError('memory');
    }
  }
  // Every operation that can make something big says how big first.
  alloc(items) {
    if (items > MAX_ITEMS) tooBig();
    if ((this.fuel.n -= items >> 3) < 0) this.checkLimits();
  }
  sized(s) {
    if (s.length > MAX_TEXT) tooBig();
    if ((this.fuel.n -= s.length >> 6) < 0) this.checkLimits();
    return s;
  }
  tick() { if (--this.fuel.n < 0) this.checkLimits(); }
  // indexOf, but never slow: JavaScript's own can take minutes on texts made to be hard to search,
  // and nothing can interrupt it. Large searches use the Knuth-Morris-Pratt method instead.
  find(s, what, from) {
    if (what.length < 32 || what.length * (s.length - from) < 1e7) return s.indexOf(what, from);
    if (this.tableOf !== what) {
      this.alloc(what.length);
      const table = new Int32Array(what.length);
      for (let i = 1, k = 0; i < what.length; i++) {
        this.tick();
        while (k && what.charCodeAt(i) !== what.charCodeAt(k)) k = table[k - 1];
        if (what.charCodeAt(i) === what.charCodeAt(k)) k++;
        table[i] = k;
      }
      this.table = table; this.tableOf = what;
    }
    for (let i = from, k = 0; i < s.length; i++) {
      this.tick();
      while (k && s.charCodeAt(i) !== what.charCodeAt(k)) k = this.table[k - 1];
      if (s.charCodeAt(i) === what.charCodeAt(k)) k++;
      if (k === what.length) return i - k + 1;
    }
    return -1;
  }

  // Printing is collected and written in larger pieces, which is much faster.
  out(s) {
    if (!this.pending) this.lastFlush = Date.now();
    this.pending += s;
    if (this.pending.length > 65536) this.flush();
  }
  flush() { const s = this.pending; this.pending = ''; if (s) this.write(s); }

  // Gives an error its position, and turns JavaScript's own limits into Fidel errors.
  wrap(e, position = 0) {
    if (!(e instanceof FidelError) && typeof e?.message === 'string') {
      if (e.message.includes('Maximum call stack')) e = new FidelError('depth');
      else if (e instanceof RangeError && (e.message.includes('Invalid') || e.message.includes('maximum size'))) e = new FidelError('memory');
    }
    if (e instanceof FidelError && !e.line && position) {
      e.line = position % LINES;
      e.file = this.fileNames[Math.floor(position / LINES)] ?? undefined;
    }
    if (this.debug && e instanceof FidelError) this.debug.failed(e);
    return e;
  }

  index(o, i) {
    if (o instanceof Instance) {
      if (o.fields.has(i)) return o.fields.get(i);
      const m = o.cls.methods.get(i);
      if (!m) throw new FidelError('key', [this.show(i)]);
      return new Fn((...a) => m.c(o, ...a), m.n, m.label);
    }
    if (o instanceof Map) { want(i, 'text'); if (!o.has(i)) throw new FidelError('key', [i]); return o.get(i); }
    const arr = typeof o === 'string' ? this.chars(o) : want(o, 'list');
    want(i, 'number');
    if (!Number.isInteger(i) || i < 0 || i >= arr.length) throw new FidelError('index', [i]);
    return arr[i];
  }
  // The letters of a text. The last one is remembered, so reading it letter by letter is fast.
  chars(s) {
    if (this.charsOf !== s) { this.alloc(s.length); this.charList = [...s]; this.charsOf = s; }
    return this.charList;
  }

  binary(op, a, b) {
    const ta = typeOf(a), tb = typeOf(b);
    if (ta === 'secret' || tb === 'secret' || ta === 'keys' || tb === 'keys') throw new FidelError('secret');
    if (op === '+' && (ta === 'text' || tb === 'text')) return this.sized(this.show(a) + this.show(b));
    if (op === '+' && ta === 'list' && tb === 'list') { this.alloc(a.length + b.length); return a.concat(b); }
    const ordered = '<><=>='.includes(op);
    if (ta !== tb || !(ta === 'number' || (ordered && ta === 'text'))) throw new FidelError('operator', [op, ta, tb]);
    switch (op) {
      case '<': return a < b; case '>': return a > b; case '<=': return a <= b; case '>=': return a >= b;
      case '+': return safe(a + b); case '-': return safe(a - b); case '*': return safe(a * b);
      default: if (b === 0) throw new FidelError('zero'); return safe(op === '/' ? a / b : a % b);
    }
  }
  equal(a, b) {
    this.tick();
    const t = typeOf(a), u = typeOf(b);
    if (t === 'secret' || t === 'keys' || u === 'secret' || u === 'keys') throw new FidelError('secret');
    if (t !== u) return false;
    if (t === 'list') return a.length === b.length && a.every((x, i) => this.equal(x, b[i]));
    if (t === 'map') return a.size === b.size && [...a].every(([k, v]) => b.has(k) && this.equal(v, b.get(k)));
    return a === b;
  }

  show(v, nested = false) {
    const am = this.lang === 'am';
    const items = (start, list, each, end) => {
      let s = start, first = true;
      for (const x of list) { this.tick(); s += (first ? '' : ', ') + each(x); first = false; if (s.length > MAX_TEXT) tooBig(); }
      return s + end;
    };
    switch (typeOf(v)) {
      case 'null': return wordFor('kw', 'null', this.lang);
      case 'bool': return wordFor('kw', String(v), this.lang);
      case 'text': return nested ? JSON.stringify(v) : v;
      case 'number': return String(v === 0 ? 0 : v);
      case 'list': return items('[', v, (x) => this.show(x, true), ']');
      case 'map': return items('{', v, ([k, x]) => `${JSON.stringify(v instanceof Message && am ? FIELDS[k]?.[1] ?? k : k)}: ${this.show(x, true)}`, '}');
      case 'class': return `<${v.label}>`;
      case 'object': return items(v.cls.label + '{', v.fields, ([k, x]) => `${k}: ${this.show(x, true)}`, '}');
      case 'function': return v instanceof Builtin ? `<${wordFor('builtin', v.name, this.lang)}>` : `<${v.label || (am ? 'ተግባር' : 'fn')}>`;
      default: return `<${typeName(typeOf(v), this.lang)} ••••••>`; // never prints the contents
    }
  }

  call(f, args) {
    if (f instanceof Fn) {
      if (args.length !== f.n) throw new FidelError('args', [f.n, args.length]);
      return f.c(...args);
    }
    if (f instanceof Builtin) {
      const [min, max] = ARITY[f.name];
      if (args.length < min || args.length > max) throw new FidelError('args', [min === max ? min : `${min}-${max === Infinity ? '…' : max}`, args.length]);
      return f.run(this, ...args) ?? null;
    }
    if (!(f instanceof Class)) want(f, 'function');
    if (args.length !== f.n) throw new FidelError('args', [f.n, args.length]);
    const o = new Instance(f);
    f.init(o, ...args);
    return o;
  }

  fetch(address, options = new Map()) {
    want(address, 'text');
    let url;
    try { url = new URL(address); } catch { throw new FidelError('https'); }
    if (url.protocol !== 'https:' || url.username || url.password) throw new FidelError('https');
    const port = url.port || '443', host = url.hostname;
    if (!this.allowNet.some((a) => a === `${host}:${port}` || (port === '443' && a === host))) throw new FidelError('net', [port === '443' ? host : url.host]);
    const o = new Message(want(options, 'map')), headers = headerList(o.get('headers'));
    const { body, type } = content(this, o.get('body') ?? null);
    if (body !== null && !headers.some(([k]) => k === 'content-type')) headers.push(['content-type', type]);
    if (body !== null) headers.push(['content-length', String(Buffer.byteLength(body))]);
    const seconds = o.has('timeout') ? want(o.get('timeout'), 'number') : 30;
    if (!(seconds > 0 && seconds <= 600)) throw new FidelError('numeral', [seconds]);
    const method = o.has('method') ? want(o.get('method'), 'text').toUpperCase() : body === null ? 'GET' : 'POST';
    this.network ??= new Network();
    this.network.send({ do: 'fetchUrl', url: url.href, method, headers, body, trust: this.trust, timeout: Math.max(1, Math.min(seconds * 1000, this.deadline - Date.now())) });
    this.flush();
    const { response, error } = this.network.wait(Infinity, 'response', 'error');
    if (Date.now() >= this.deadline) throw new FidelError('time');
    if (error) throw error === 'NOT_POST_QUANTUM' ? new FidelError('notpq', [url.host]) : new FidelError('connect', [url.host, error]);
    return new Message([['status', response.status], ['headers', headerMap(response.headers)], ['body', response.body]]);
  }

  // Runs until the program is stopped. A mistake while answering one visitor never stops the server.
  serve(port, handler) {
    whole(port); want(handler, 'function');
    const s = this.server;
    if (!s || s.port !== port) throw new FidelError('serve', [port]);
    this.network ??= new Network();
    this.network.send({ do: 'serve', host: s.host, portNumber: port, cert: s.cert, key: s.key });
    const { error } = this.network.wait(Infinity, 'listening', 'error');
    if (error) throw new FidelError('listen', [port, error]);
    this.out(`https://${s.host === '127.0.0.1' ? 'localhost' : s.host.includes(':') ? `[${s.host}]` : s.host}:${port}\n`);
    for (;;) {
      this.flush();
      const { request: q } = this.network.wait(this.debug ? Math.min(this.runDeadline, Date.now() + 100) : this.runDeadline, 'request');
      if (!q) { if (Date.now() >= this.runDeadline) throw new FidelError('time'); this.debug?.poll(); continue; }
      this.deadline = Math.min(this.runDeadline, Date.now() + this.requestTime * 1000);
      this.fuel.n = 0;
      let answer;
      try {
        const m = new Message([['method', q.method], ['path', q.path], ['query', new Map(q.query)], ['headers', headerMap(q.headers)], ['body', q.body]]);
        answer = this.answer(this.call(handler, [m]));
      } catch (e0) {
        const e = this.wrap(e0);
        if (Date.now() > this.runDeadline) throw e;
        this.io.report(e instanceof FidelError ? e.format(this.lang) : e); // details stay here, not with the visitor
        answer = { status: 500, headers: [['content-type', 'text/plain; charset=utf-8']], body: 'Error 500\n' };
      }
      this.deadline = this.runDeadline;
      this.network.send({ do: 'respond', id: q.id, ...answer });
    }
  }
  answer(v) {
    const m = v instanceof Message ? v : makeReply(v === null ? 204 : 200, v);
    const { body, type } = content(this, m.get('body') ?? null), headers = headerList(m.get('headers'));
    const status = whole(m.get('status'));
    if (status < 200 || status > 599) throw new FidelError('numeral', [status]);
    if (body !== null && !headers.some(([k]) => k === 'content-type')) headers.unshift(['content-type', m.has('type') ? (Object.hasOwn(MIME, want(m.get('type'), 'text')) ? MIME[m.get('type')] : m.get('type')) : type]);
    return { status, headers, body };
  }

  // Files are off by default, and limited to one folder (symlinks resolved) when allowed.
  file(name, use) {
    want(name, 'text');
    if (!this.filesDir) throw new FidelError('files');
    if (windows && specialName(name)) throw new FidelError('path', [name]);
    try {
      let full = path.resolve(this.filesDir, name);
      full = path.join(fs.realpathSync(path.dirname(full)), path.basename(full));
      if (fs.lstatSync(full, { throwIfNoEntry: false })?.isSymbolicLink()) throw new FidelError('path', [name]);
      const rel = path.relative(this.filesDir, full);
      if (!rel || rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) throw new FidelError('path', [name]);
      return use(full);
    } catch (e) { throw e instanceof FidelError ? e : new FidelError('io', [name, e.code ?? '?']); }
  }
}

const bytes = (v) => Buffer.from(v instanceof Secret ? v.reveal() : want(v, 'text'));
const text = (v) => want(v, 'text');
const whole = (v) => { want(v, 'number'); if (!Number.isSafeInteger(v)) throw new FidelError('numeral', [v]); return v; };

const MIME = { html: 'text/html; charset=utf-8', text: 'text/plain; charset=utf-8', json: 'application/json', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', svg: 'image/svg+xml' };
// Opens an ordinary file only. O_NOFOLLOW closes the gap in which a file could be swapped for a link after
// the check, and O_NONBLOCK with the type check keeps a pipe or device from hanging the program.
function withFile(p, flags, use) {
  const fd = fs.openSync(p, flags | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK, 0o666);
  try { if (!fs.fstatSync(fd).isFile()) throw new FidelError('path', [path.basename(p)]); return use(fd); } finally { fs.closeSync(fd); }
}
const headerMap = (list) => new Map(list.map(([k, v]) => [k, v]));
// Headers that decide where a message ends or goes are Fidel's job; a wrong one could smuggle requests.
const FRAMING = /^(host|connection|content-length|transfer-encoding|upgrade|expect|te|trailer)$/;
const headerList = (m) => (m == null ? [] : [...want(m, 'map')].map(([k, v]) => {
  if (FRAMING.test(k.toLowerCase())) throw new FidelError('header', [k]);
  return [k.toLowerCase(), Array.isArray(v) ? v.map(text) : String(typeof v === 'number' ? v : text(v))];
}));
// Text is sent as it is; lists, maps and objects become JSON.
const content = (r, v) => (v === null ? { body: null } : typeof v === 'string' ? { body: v, type: MIME.text } : { body: toJson(r, v), type: MIME.json });
const makeReply = (status, body = null, type) => new Message([['status', status], ['body', body], ['headers', new Map()], ...(type === undefined ? [] : [['type', type]])]);

const compare = (r, a, b) => (r.binary('<', a, b) ? -1 : r.binary('<', b, a) ? 1 : 0);
function toJson(r, v) {
  r.tick();
  const t = typeOf(v);
  if (t === 'secret' || t === 'keys') throw new FidelError('secret');
  if (t === 'function' || t === 'class') throw new FidelError('type', ['text', t]);
  if (t === 'object') return toJson(r, v.fields);
  if (t !== 'list' && t !== 'map') return JSON.stringify(v);
  let s = '';
  for (const x of v) {
    s += (s ? ',' : '') + (t === 'list' ? toJson(r, x) : JSON.stringify(x[0]) + ':' + toJson(r, x[1]));
    if (s.length > MAX_TEXT) tooBig();
  }
  return t === 'list' ? `[${s}]` : `{${s}}`;
}
// JSON.parse cannot be interrupted, so work out roughly how much memory the result needs first.
function roomForJson(r, s) {
  let bytes = s.length * 2;
  for (let i = 0; i < s.length; i++) {
    if ((i & 1023) === 0) r.tick();
    const c = s.charCodeAt(i);
    if (c === 0x7b) bytes += 300; else if (c === 0x5b) bytes += 80; else if (c === 0x2c) bytes += 24; else if (c === 0x3a) bytes += 60;
  }
  if (bytes > r.maxMemory * 2 ** 20) tooBig();
}
function fromJson(r, v) {
  r.tick();
  if (Array.isArray(v)) return v.map((x) => fromJson(r, x));
  if (v && typeof v === 'object') return new Map(Object.entries(v).map(([k, x]) => [k, fromJson(r, x)]));
  return typeof v === 'number' ? safe(v) : v;
}
// Seconds since 1970 -> [year, month, day] in the Ethiopian calendar, using Addis Ababa time (UTC+3).
export function ethiopianDate(seconds) {
  const days = Math.floor((seconds + 3 * 3600) / 86400) + 2440588 - 1724221; // days since 1 Meskerem, year 1
  const cycle = Math.floor(days / 1461), r = days - cycle * 1461;
  const y = Math.min(Math.floor(r / 365), 3), d = r - y * 365;
  // Leap years are those where year % 4 == 3, the third of each cycle.
  const fix = y === 3 && d === 0 ? [2, 365] : y === 3 ? [3, d - 1] : [y, d];
  return [cycle * 4 + fix[0] + 1, Math.floor(fix[1] / 30) + 1, (fix[1] % 30) + 1];
}

// What each built-in does. The first argument is always the running interpreter.
export const BUILTIN = {
  print: (r, ...a) => r.out(a.map((x) => r.show(x)).join(' ') + '\n'),
  ask: (r, q = '') => { r.out(r.show(q)); r.flush(); return r.io.readLine(); },
  length: (r, v) => (v instanceof Map ? v.size : typeof v === 'string' ? r.chars(v).length : want(v, 'list').length),
  range: (r, a, b) => {
    const [lo, hi] = b === undefined ? [0, whole(a)] : [whole(a), whole(b)];
    r.alloc(hi - lo);
    return Array.from({ length: Math.max(0, hi - lo) }, (_, i) => lo + i);
  },
  push: (r, l, v) => { if (want(l, 'list').length >= MAX_ITEMS) tooBig(); l.push(v); return l; },
  remove: (r, o, k) => { const v = r.index(typeof o === 'string' ? want(o, 'list') : o, k); if (o instanceof Map) o.delete(k); else o.splice(k, 1); return v; },
  has: (r, o, k) => (o instanceof Map ? o.has(text(k)) : typeof o === 'string' ? r.find(o, text(k), 0) >= 0 : want(o, 'list').some((x) => r.equal(x, k))),
  map_keys: (r, m) => { r.alloc(want(m, 'map').size); return [...m.keys()]; },
  split: (r, s, by) => { r.alloc(text(s).length); if (text(by) === '') return [...s];
    const out = []; let from = 0;
    for (let at; (at = r.find(s, by, from)) >= 0; from = at + by.length) { r.tick(); out.push(s.slice(from, at)); }
    out.push(s.slice(from));
    return out;
  },
  join: (r, l, by = '') => {
    let s = ''; text(by);
    want(l, 'list').forEach((x, i) => {
      if (x instanceof Secret || x instanceof pqc.Keys) throw new FidelError('secret');
      s += (i ? by : '') + r.show(x);
      r.tick(); if (s.length > MAX_TEXT) tooBig();
    });
    return s;
  },
  number: (r, v) => {
    if (typeof v === 'number') return v;
    const s = text(v).trim();
    if (!/^-?[0-9]+(\.[0-9]+)?$/.test(s)) throw new FidelError('numeral', [s]);
    return safe(Number(s));
  },
  text: (r, v) => r.show(v),
  type: (r, v) => typeName(typeOf(v), r.lang),
  round: (r, v) => Math.round(want(v, 'number')),
  floor: (r, v) => Math.floor(want(v, 'number')),
  random: (r, a, b) => { if (whole(b) < whole(a) || b === MAX || b - a >= 2 ** 48 - 1) throw new FidelError('numeral', [b]); return randomInt(a, b + 1); },
  geez: (r, v) => { if (whole(v) < 1) throw new FidelError('numeral', [v]); return toGeez(v); },
  error: (r, m) => { throw new FidelError('user', [r.show(m)]); },
  map: (r, l, f) => { r.alloc(want(l, 'list').length); return [...l].map((x) => r.call(f, [x])); },
  filter: (r, l, f) => { r.alloc(want(l, 'list').length); return [...l].filter((x) => want(r.call(f, [x]), 'bool')); },
  reduce: (r, l, start, f) => { r.alloc(want(l, 'list').length); return [...l].reduce((a, x) => r.call(f, [a, x]), start); },
  sort: (r, l, f) => { r.alloc(want(l, 'list').length * 4); return [...l].map((x) => [f === undefined ? x : r.call(f, [x]), x]).sort((a, b) => { r.tick(); return compare(r, a[0], b[0]); }).map((p) => p[1]); },
  reverse: (r, v) => { r.alloc(v?.length ?? 0); return (typeof v === 'string' ? [...v].reverse().join('') : [...want(v, 'list')].reverse()); },
  slice: (r, v, a, b) => { whole(a); if (b !== undefined) whole(b); r.alloc(v?.length ?? 0); return typeof v === 'string' ? [...v].slice(a, b).join('') : want(v, 'list').slice(a, b); },
  position: (r, v, x) => { const i = typeof v === 'string' ? r.find(v, text(x), 0) : want(v, 'list').findIndex((y) => r.equal(y, x)); return i < 0 ? null : typeof v === 'string' ? [...v.slice(0, i)].length : i; },
  replace: (r, s, a, b) => {
    text(b);
    let times = 0;
    if (text(a) === '') times = text(s).length + 1;
    else for (let at = 0; (at = r.find(text(s), a, at)) >= 0; at += a.length) { r.tick(); times++; }
    if (times === 0) return s;
    r.alloc(times);
    if (s.length + times * (b.length - a.length) > MAX_TEXT) tooBig(); // known before doing the work
    if (a.length < 32) return r.sized(s.replaceAll(a, () => b)); // too short to be slow
    const out = []; let from = 0;
    for (let at; (at = r.find(s, a, from)) >= 0; from = at + a.length) { r.tick(); out.push(s.slice(from, at)); }
    out.push(s.slice(from));
    return r.sized(out.join(b));
  },
  trim: (r, s) => text(s).trim(),
  upper: (r, s) => text(s).toUpperCase(),
  lower: (r, s) => text(s).toLowerCase(),
  sqrt: (r, n) => { if (want(n, 'number') < 0) throw new FidelError('numeral', [n]); return Math.sqrt(n); },
  power: (r, a, b) => safe(want(a, 'number') ** want(b, 'number')),
  abs: (r, n) => Math.abs(want(n, 'number')),
  to_json: (r, v) => toJson(r, v),
  from_json: (r, s) => { roomForJson(r, text(s)); let v; try { v = JSON.parse(s); } catch (e) { if (e instanceof SyntaxError) throw new FidelError('json'); throw e; } return fromJson(r, v); },
  now: () => Math.floor(Date.now() / 1000),
  ethiopian_date: (r, t) => ethiopianDate(t === undefined ? Date.now() / 1000 : want(t, 'number')),
  arguments: (r) => [...r.args],
  ask_secret: (r, q = '') => { r.flush(); return new Secret(r.io.readSecret(text(q))); },
  hash: (r, v) => pqc.hash(bytes(v)),
  new_keys: () => pqc.newKeys(),
  public_key: (r, k) => want(k, 'keys').publicText,
  encrypt: (r, v, pub) => pqc.encrypt(bytes(v), text(pub)),
  decrypt: (r, v, k) => pqc.decrypt(text(v), want(k, 'keys')).toString(),
  sign: (r, v, k) => pqc.sign(bytes(v), want(k, 'keys')),
  verify: (r, v, sig, pub) => pqc.verify(bytes(v), text(sig), text(pub)),
  lock: (r, v, pw) => pqc.lock(bytes(v), bytes(pw)),
  unlock: (r, v, pw) => pqc.unlock(text(v), bytes(pw)).toString(),
  secret: (r, v) => new Secret(text(v)),
  reveal: (r, v) => want(v, 'secret').reveal(),
  save_keys: (r, k, pw) => pqc.lock(want(k, 'keys').export(), bytes(pw), 'keys'),
  load_keys: (r, v, pw) => { const raw = pqc.unlock(text(v), bytes(pw), 'keys'); try { return pqc.importKeys(raw); } finally { raw.fill(0); } },
  read_file: (r, f) => r.file(f, (p) => withFile(p, fs.constants.O_RDONLY, (fd) => { if (fs.fstatSync(fd).size > MAX_TEXT) tooBig(); return r.sized(fs.readFileSync(fd, 'utf8')); })),
  serve: (r, port, f) => r.serve(port, f),
  reply: (r, status, body, type) => makeReply(whole(status), body, type),
  fetch: (r, url, o) => r.fetch(url, o),
  parse_form: (r, s) => new Map(new URLSearchParams(text(s))),
  escape_html: (r, v) => r.sized(r.show(v).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`)),
  write_file: (r, f, v) => r.file(f, (p) => { text(v); withFile(p, fs.constants.O_WRONLY | fs.constants.O_CREAT, (fd) => { fs.ftruncateSync(fd); fs.writeFileSync(fd, v); }); }),
};
