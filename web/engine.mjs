// Runs Fidel programs in a browser, on a separate thread, with the same engine as the downloaded version.
//
// A browser cannot pause a program while someone types. So when a program asks a question, it is stopped, and
// once the answer is known it runs again from the start with the same answers, random numbers and time.
// What was already shown or saved is not repeated, so the person only sees it continue.
import { BUILTIN, Interpreter } from '../src/interpreter.mjs';
import { FidelError, wordFor } from '../src/languages.mjs';
import { detect } from '../src/lexer.mjs';
import { parse } from '../src/parser.mjs';

const MOST_OUTPUT = 300000, MOST_PUSHED = 2e6, MOST_SAVED = 1e6;
const send = (m) => self.postMessage(m);

// Programs cannot reach these anyway: this is a second line of defence.
for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'BroadcastChannel', 'Worker'])
  if (name in self) Object.defineProperty(self, name, { value: undefined, configurable: false, writable: false });

class Question { constructor(secret) { this.secret = secret; } }
const stop = (en, am) => Object.defineProperty(new FidelError('package', [en, am]), 'fatal', { value: true }); // cannot be caught by the program

let job = null, turn = null; // the program, and this run of it
// The nth random number or time is the same in every run.
const same = (list, n, make) => { if (n === list.length) list.push(make()); return list[n]; };
self.fidelRandom = (low, high) => same(job.randoms, turn.random++, () => {
  const span = high - low, most = 2 ** 53 - (2 ** 53 % span), two = new Uint32Array(2);
  for (;;) { crypto.getRandomValues(two); const n = (two[0] & 0x1fffff) * 2 ** 32 + two[1]; if (n < most) return low + (n % span); }
});
const now = () => same(job.times, turn.time++, () => Date.now() / 1000);
self.fidelMemory = () => (turn.pushed > MOST_PUSHED ? Infinity : self.performance?.memory?.usedJSHeapSize ?? 0);

BUILTIN.now = () => Math.floor(now());
const date = BUILTIN.ethiopian_date;
BUILTIN.ethiopian_date = (r, t) => date(r, t === undefined ? now() : t);
const push = BUILTIN.push;
BUILTIN.push = (r, l, v) => { if (++turn.pushed > MOST_PUSHED) throw new FidelError('memory'); return push(r, l, v); };

// Files live in this browser only. The page keeps them.
const named = (name) => { if (typeof name !== 'string') throw new FidelError('type', ['text', 'number']); if (!name.trim() || name.length > 200) throw new FidelError('path', [name.slice(0, 200)]); return name; };
BUILTIN.read_file = (r, name) => { if (!turn.files.has(named(name))) throw new FidelError('io', [name, 'ENOENT']); return r.sized(turn.files.get(name)); };
BUILTIN.write_file = (r, name, text) => {
  named(name); if (typeof text !== 'string') throw new FidelError('type', ['text', r.typeOf(text)]);
  turn.files.set(name, text);
  let size = 0; for (const [n, t] of turn.files) size += n.length + t.length;
  if (size > MOST_SAVED) throw new FidelError('package', ['the files are too big to keep in the browser', 'ፋይሎቹ በአሳሹ ውስጥ ለማስቀመጥ በጣም ትልቅ ናቸው']);
  if (++turn.written > job.written) { job.written = turn.written; send({ job: job.id, save: [name, text] }); }
};
const absent = (en, am) => new FidelError('package', [`${en} works only in the downloaded version of Fidel`, `${am} የሚሠራው በወረደው ፊደል ብቻ ነው`]);
const DOWNLOAD_ONLY = ['hash', 'new_keys', 'public_key', 'encrypt', 'decrypt', 'sign', 'verify', 'lock', 'unlock', 'save_keys', 'load_keys', 'serve', 'fetch'];
for (const name of DOWNLOAD_ONLY) BUILTIN[name] = () => { throw absent(`'${wordFor('builtin', name, 'en')}'`, `'${wordFor('builtin', name, 'am')}'`); };

class WebInterpreter extends Interpreter {
  module() { throw absent("'use'", "'ተጠቀም'"); }
}

function run() {
  turn = { random: 0, time: 0, answer: 0, shown: 0, written: 0, pushed: 0, files: new Map(job.files) };
  const { id, lang } = job;
  const out = (s) => {
    const from = turn.shown; turn.shown += s.length;
    if (turn.shown > job.shown) { send({ job: id, out: s.slice(Math.max(0, job.shown - from)) }); job.shown = turn.shown; }
    if (turn.shown > MOST_OUTPUT) throw stop('stopped: the program showed too much', 'ቆሟል፦ ፕሮግራሙ ከመጠን በላይ ብዙ ነገር አሳይቷል');
  };
  const ask = (secret) => { if (turn.answer === job.answers.length) throw new Question(secret); return job.answers[turn.answer++]; };
  const io = {
    readLine: () => { const a = ask(false); echo(a ?? ''); return a; },
    readSecret: (question) => { out(question); const a = ask(true); echo(a === null ? '' : '••••••'); return a ?? ''; },
  };
  const echo = (s) => { out(s + '\n'); };
  try {
    const it = new WebInterpreter({ lang, out, io });
    it.run(parse(job.code));
    send({ job: id, done: true });
  } catch (e) {
    if (e instanceof Question) return send({ job: id, ask: true, secret: e.secret });
    if (!(e instanceof FidelError)) {
      const text = String(e?.message);
      if (/recursion|call stack/i.test(text)) e = new FidelError('depth');
      else if (/memory|allocation|invalid (array|string) length/i.test(text)) e = new FidelError('memory');
      else { console.error(e); e = new FidelError('package', ['Fidel itself had a problem; please report it', 'የፊደል የራሱ ችግር ነው፤ እባክዎ ያሳውቁን']); }
    }
    send({ job: id, error: e.format(lang), line: e.line || 0 });
  }
}

self.onmessage = ({ data }) => {
  if (data.run) {
    let lang = 'am';
    try { lang = detect(data.run.code); } catch { /* the mistake is reported when it runs */ }
    job = { ...data.run, lang, answers: [], randoms: [], times: [], shown: 0, written: 0 };
  } else job.answers.push(data.answer);
  run();
};
