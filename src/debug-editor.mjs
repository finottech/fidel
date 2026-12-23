// The debugger for editors, speaking the Debug Adapter Protocol over standard input and output.
import fs from 'node:fs';
import path from 'node:path';
import { Worker, MessageChannel, receiveMessageOnPort } from 'node:worker_threads';
import { Debugger } from './debugger.mjs';
import { FidelError } from './languages.mjs';

// A normal exit would wait for the thread that is reading the editor's messages. Everything is already written.
const leave = () => process.kill(process.pid, 'SIGKILL');
const FUNCTIONS = ['function', 'class'];

export class EditorUI {
  constructor({ write, start }) {
    this.write = write; this.start = start; // start(launch arguments) -> { interpreter, program, lang }
    const { port1, port2 } = new MessageChannel(), signal = new SharedArrayBuffer(4);
    this.port = port1; this.flag = new Int32Array(signal); this.seen = 0; this.seq = 0;
    new Worker(new URL('./dap-worker.mjs', import.meta.url), { workerData: { port: port2, signal }, transferList: [port2] });
    this.waiting = []; this.paused = false; this.refs = []; this.wanted = new Map();
  }
  send(m) { const s = JSON.stringify({ seq: ++this.seq, ...m }); this.write(`Content-Length: ${Buffer.byteLength(s)}\r\n\r\n${s}`); }
  event(event, body) { this.send({ type: 'event', event, body }); }
  output(output, category = 'stdout') { if (output) this.event('output', { category, output }); }

  // Handles every message that has arrived; with "wait", sleeps until there is at least one.
  poll(wait = false) {
    for (;;) {
      const now = Atomics.load(this.flag, 0);
      let any = false;
      if (now !== this.seen || wait) for (let got; (got = receiveMessageOnPort(this.port)); any = true) this.handle(got.message);
      this.seen = now;
      if (!wait || any) return;
      Atomics.wait(this.flag, 0, now);
    }
  }
  handle(m) {
    if (m.type !== 'request') return;
    const reply = (body) => this.send({ type: 'response', request_seq: m.seq, command: m.command, success: true, body });
    try {
      const f = Object.hasOwn(REQUESTS, m.command) && REQUESTS[m.command];
      if (!f) throw new Error(`"${m.command}" is not supported`);
      f.call(this, m.arguments ?? {}, reply);
    } catch (e) {
      const text = e instanceof FidelError ? (e.file ? `${e.file}: ` : '') + e.format(this.lang ?? 'en') : e.message;
      this.send({ type: 'response', request_seq: m.seq, command: m.command, success: false, message: text, body: { error: { id: 1, format: text.replace(/[{}]/g, ' '), showUser: true } } });
    }
  }
  stopped(reason, error) {
    this.paused = true; this.refs = [];
    this.event('stopped', { reason: { error: 'exception', condition: 'exception' }[reason] ?? reason, threadId: 1, allThreadsStopped: true, ...(error && { description: error.format(this.lang), text: error.text(this.lang) }) });
    while (this.paused) this.poll(true);
  }
  // The program asks a question: it is answered in the editor's Debug Console.
  readLine() {
    this.output(this.lang === 'am' ? '\n(መልሱን በ Debug Console ውስጥ ይጻፉ)\n' : '\n(type the answer in the Debug Console)\n', 'console');
    this.answer = null; this.asking = true;
    while (this.asking) this.poll(true);
    return this.answer;
  }
  // Runs one whole session.
  run() {
    while (!this.ready) this.poll(true);
    let exitCode = 0;
    const { interpreter, program } = this.session;
    try { interpreter.run(program.files.get(program.id).ast); }
    catch (e) {
      if (!(e instanceof FidelError)) throw e;
      exitCode = 1; this.output(`${e.file ? `${e.file}: ` : ''}${e.format(this.lang)}\n`, 'stderr');
    }
    this.event('exited', { exitCode }); this.event('terminated', {});
    for (;;) this.poll(true); // until the editor says goodbye
  }

  full(file) { return path.join(this.root, file); }
  ref(v) { return this.refs.push(v); }
  variable([name, v]) {
    const parts = this.debugger.parts(v).length;
    return { name, value: this.debugger.brief(v), type: this.debugger.R.typeOf(v), variablesReference: parts ? this.ref({ value: v }) : 0 };
  }
  placeBreakpoints(source, list) {
    let file;
    try { file = path.relative(this.root, fs.realpathSync.native(source)).split(path.sep).join('/'); } catch { file = null; }
    if (!this.debugger.program.files.has(file)) return list.map((b) => ({ verified: false, line: b.line, message: 'This file is not part of the program' }));
    this.debugger.breakpoints.delete(file);
    return list.map((b) => {
      try {
        const line = this.debugger.setBreakpoint(file, b.line, b.condition?.trim() || null);
        return line === null ? { verified: false, line: b.line } : { verified: true, line };
      } catch (e) { if (!(e instanceof FidelError)) throw e; return { verified: false, line: b.line, message: e.text(this.lang) }; }
    });
  }
}

const go = (mode) => function (a, reply) { reply({ allThreadsContinued: true }); if (this.paused) { this.debugger.resume(mode); this.paused = false; } };
const REQUESTS = {
  initialize(a, reply) {
    reply({
      supportsConfigurationDoneRequest: true, supportsConditionalBreakpoints: true, supportsEvaluateForHovers: true, supportsTerminateRequest: true,
      exceptionBreakpointFilters: [{ filter: 'errors', label: 'Errors · ስህተቶች', default: true }],
    });
  },
  launch(a, reply) {
    if (this.session) throw new Error('Already started');
    if (typeof a.program !== 'string') throw new Error('No program to debug');
    this.session = this.start(a, this); this.lang = this.session.lang;
    this.root = fs.realpathSync.native(path.dirname(a.program));
    this.debugger = new Debugger(this.session.interpreter, this.session.program, this);
    if (a.stopOnEntry) this.debugger.mode = 'step';
    reply(); this.event('initialized');
  },
  setBreakpoints(a, reply) { reply({ breakpoints: this.placeBreakpoints(a.source.path ?? '', a.breakpoints ?? []) }); },
  setExceptionBreakpoints(a, reply) { this.debugger.stopOnErrors = (a.filters ?? []).includes('errors'); reply(); },
  configurationDone(a, reply) { if (!this.debugger) throw new Error('Nothing has been launched'); reply(); this.ready = true; },
  threads(a, reply) { reply({ threads: [{ id: 1, name: 'Fidel' }] }); },
  stackTrace(a, reply) {
    const D = this.debugger, all = [...D.frames.keys()].reverse(), from = a.startFrame ?? 0;
    if (!this.paused) return reply({ stackFrames: [], totalFrames: 0 });
    reply({
      totalFrames: all.length,
      stackFrames: all.slice(from, from + Math.min(a.levels || 100, 100)).map((i) => {
        const f = D.frames[i], file = D.file(f.pos);
        return { id: i + 1, name: f.label === null ? (this.lang === 'am' ? 'ዋና ፕሮግራም' : 'main program') : f.label || 'fn', line: f.pos % 1e7, column: 1, source: { name: path.basename(file), path: this.full(file) } };
      }),
    });
  },
  scopes(a, reply) {
    const frame = this.debugger.frames[a.frameId - 1], am = this.lang === 'am';
    const groups = frame ? this.debugger.scopes(frame) : [], data = [], functions = [];
    groups.forEach((g, i) => { const into = i === groups.length - 1 && groups.length > 1 ? 1 : 0; for (const x of g) if (FUNCTIONS.includes(this.debugger.R.typeOf(x[1]))) functions.push(x); else (data[into] ??= []).push(x); });
    const scope = (name, list, expensive = false) => ({ name, variablesReference: this.ref({ list }), expensive });
    reply({ scopes: [scope(am ? 'እዚህ' : 'Here', data[0] ?? []), ...(data[1] ? [scope(am ? 'ከላይ' : 'Top level', data[1])] : []), ...(functions.length ? [scope(am ? 'ተግባራት' : 'Functions', functions, true)] : [])] });
  },
  variables(a, reply) { const r = this.refs[a.variablesReference - 1]; reply({ variables: (r?.list ?? this.debugger.parts(r?.value)).map((x) => this.variable(x)) }); },
  evaluate(a, reply) {
    if (this.asking && a.context === 'repl') { this.answer = String(a.expression ?? ''); this.asking = false; return reply({ result: '', variablesReference: 0 }); }
    if (!this.paused) throw new Error('The program is running. Pause it first.');
    if (typeof a.expression !== 'string') throw new Error('Nothing to work out');
    // Pointing at something with the mouse must never run code.
    const v = this.debugger.evaluate(a.expression, this.debugger.frames[(a.frameId ?? this.debugger.frames.length) - 1], { simple: a.context === 'hover' });
    this.debugger.R.flush();
    const { value, type, variablesReference } = this.variable(['', v]);
    reply({ result: value, type, variablesReference });
  },
  continue: go('run'), next: go('next'), stepIn: go('step'), stepOut: go('out'),
  pause(a, reply) { reply(); if (!this.paused) this.debugger.mode = 'pause'; },
  terminate(a, reply) { reply(); leave(); },
  disconnect(a, reply) { reply(); leave(); },
};
