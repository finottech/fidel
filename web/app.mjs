// The page around the engine: editor, word buttons, lessons and results. Programs run in engine.js, on another thread.
import { LOOKUP, fold, wordFor } from '../src/languages.mjs';
import { detect, translate } from '../src/lexer.mjs';
import { format } from '../src/formatter.mjs';

const $ = (id) => document.getElementById(id);
const source = $('source'), paint = $('paint'), output = $('output'), typed = $('typed');
const memory = { get: (k) => { try { return localStorage.getItem('fidel.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('fidel.' + k, v); return true; } catch { return false; } } };
const wide = matchMedia('(min-width: 821px)');
const HELLO = '# ይህ የመጀመሪያ ፕሮግራምዎ ነው። "አስኪድ" ይጫኑ።\nይሁን ስም = ጠይቅ("ስምዎ ማን ነው? ")\nአሳይ("ሰላም " + ስም + "!")\n';

let am = (memory.get('language') ?? 'am') === 'am';
const say = (a, e) => (am ? a : e);

// ---- Words on the page
function label() {
  document.documentElement.lang = am ? 'am' : 'en';
  for (const e of document.querySelectorAll('[data-am]')) e.textContent = am ? e.dataset.am : e.dataset.en;
  for (const e of document.querySelectorAll('[data-am-label]')) e.setAttribute('aria-label', am ? e.dataset.amLabel : e.dataset.enLabel);
  $('language').textContent = say('English', 'አማርኛ'); $('language').lang = say('en', 'am');
  if (worker && job.busy) $('run').textContent = say('አቁም', 'Stop');
  offerTranslation();
}
const offerTranslation = () => { $('translate').textContent = detect(source.value) === 'am' ? say('ወደ እንግሊዝኛ', 'Show in English') : say('ወደ አማርኛ', 'Show in Amharic'); };
$('language').onclick = () => { am = !am; memory.set('language', am ? 'am' : 'en'); label(); };

function show(tab) {
  document.body.dataset.tab = tab;
  for (const b of document.querySelectorAll('[role="tab"]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
}
for (const b of document.querySelectorAll('[role="tab"]')) b.onclick = () => show(b.dataset.tab);

// ---- Editor
const PIECES = /(#[^\n]*)|("(?:\\.|[^"\\\n])*"?|“[^”\n]*”?|«[^»\n]*»?)|([0-9]+(?:\.[0-9]+)?|[\u1369-\u137c]+)|([A-Za-z_\u1200-\u135a\u1380-\u138f\u2d80-\u2dde\uab01-\uab2e][A-Za-z0-9_\u1200-\u135a\u135d-\u135f\u1380-\u138f\u2d80-\u2dde\uab01-\uab2e]*)|(\n)|([^#"“«0-9A-Za-z_\u1200-\u135a\u1369-\u137c\n]+|.)/gu;
let wrongLine = 0;
function repaint() {
  const lines = []; let line;
  const add = () => { line = document.createElement('div'); line.className = 'l' + (lines.length + 1 === wrongLine ? ' wrong' : ''); lines.push(line); };
  add();
  for (const [text, note, string, number, word, end] of source.value.matchAll(PIECES)) {
    if (end) { add(); continue; }
    const found = word && LOOKUP.get(fold(word)), kind = note ? 'c' : string ? 's' : number ? 'n' : found ? (found.kind === 'kw' ? 'k' : 'b') : '';
    if (!kind) { line.append(text); continue; }
    const span = document.createElement('span'); span.className = kind; span.textContent = text; line.append(span);
  }
  paint.replaceChildren(...lines);
}
let later;
function changed() { wrongLine = 0; repaint(); clearTimeout(later); later = setTimeout(() => { memory.set('code', source.value); offerTranslation(); }, 300); }
source.addEventListener('input', changed);

// Typing through the browser keeps its own undo working.
function insert(text) {
  source.focus();
  if (!document.execCommand('insertText', false, text)) { source.setRangeText(text, source.selectionStart, source.selectionEnd, 'end'); changed(); }
}
source.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); start(); return; }
  if (e.key !== 'Enter' || e.isComposing || e.shiftKey) return;
  const before = source.value.slice(0, source.selectionStart), line = before.slice(before.lastIndexOf('\n') + 1);
  const indent = /^ */.exec(line)[0], opens = /[{[(]\s*$/.test(line), closes = /^[}\])]/.test(source.value.slice(source.selectionEnd));
  if (!indent && !opens) return;
  e.preventDefault();
  insert('\n' + indent + (opens ? '    ' : '') + (opens && closes ? '\n' + indent : ''));
  if (opens && closes) source.selectionStart = source.selectionEnd -= indent.length + 1;
});

// "|" is where typing continues.
const kw = (name) => wordFor('kw', name, 'am'), fn = (name) => wordFor('builtin', name, 'am');
const WORDS = [[fn('print'), `${fn('print')}("|")`], [kw('let'), `${kw('let')} | = `], [fn('ask'), `${fn('ask')}("|")`], [fn('number'), `${fn('number')}(|)`],
  [kw('if'), `${kw('if')} | {\n    \n}`], [kw('else'), `${kw('else')} {\n    |\n}`], [kw('for'), `${kw('for')} ቁ ${kw('in')} ${fn('range')}(1፣ |) {\n    \n}`], [kw('while'), `${kw('while')} | {\n    \n}`],
  [kw('fn'), `${kw('fn')} |() {\n    \n}`], [kw('return'), `${kw('return')} |`], ...['"|"', '(|)', '{|}', '[|]'].map((s) => [s.replace('|', ' '), s]), ...['=', '==', '+', '-', '*', '/', '<', '>', '፣', '_', '#'].map((s) => [s, s])];
for (const [name, text] of WORDS) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.lang = 'am';
  b.onpointerdown = (e) => e.preventDefault(); // keeps the phone's keyboard open
  b.onclick = () => {
    const at = source.selectionStart, line = source.value.slice(0, at), indent = /^ */.exec(line.slice(line.lastIndexOf('\n') + 1))[0];
    const whole = text.replaceAll('\n', '\n' + indent), cursor = whole.indexOf('|');
    insert(whole.replace('|', ''));
    if (cursor >= 0) source.selectionStart = source.selectionEnd = at + cursor;
  };
  $('words').append(b);
}

let undo = null, hide;
function toast(text, back = null) {
  $('toast').firstElementChild.textContent = text; $('toast').lastElementChild.hidden = !back; $('toast').hidden = false;
  undo = back; clearTimeout(hide); hide = setTimeout(() => { $('toast').hidden = true; }, 7000);
}
$('toast').lastElementChild.onclick = () => { $('toast').hidden = true; undo?.(); };
const put = (code) => { source.value = code; changed(); source.selectionStart = source.selectionEnd = 0; $('code').querySelector('.editor').scrollTop = 0; };
function replaceCode(code, message) {
  const old = source.value;
  if (old === code) return;
  put(code);
  if (old.trim()) toast(message, () => put(old));
}

// ---- Running
let worker = null, job = { id: 0, busy: false }, shown = 0;
const files = () => { try { const f = JSON.parse(memory.get('files') ?? '[]'); return Array.isArray(f) ? f.filter((x) => Array.isArray(x) && x.length === 2 && x.every((s) => typeof s === 'string')) : []; } catch { return []; } };
const bottom = () => { $('screen').scrollTop = $('screen').scrollHeight; };
let waiting = '', drawing = false;
function write(text) {
  waiting += text;
  if (!drawing) { drawing = true; setTimeout(draw, 16); }
}
function draw() { drawing = false; if (waiting) { output.append(waiting); waiting = ''; bottom(); } }
function finish(message) {
  job.busy = false; draw(); $('answer').hidden = true; $('state').textContent = message;
  $('run').textContent = say('አስኪድ', 'Run'); $('run').classList.remove('busy'); bottom();
}
function stop() { worker?.terminate(); worker = null; }
function start() {
  if (job.busy) { stop(); finish(say('ቆሟል', 'Stopped')); return; }
  $('more').open = false; $('toast').hidden = true;
  worker ??= listen(new Worker('engine.js'));
  wrongLine = 0; repaint(); output.replaceChildren(); waiting = '';
  job = { id: job.id + 1, busy: true };
  $('state').textContent = say('እየሠራ ነው…', 'Running…'); $('run').textContent = say('አቁም', 'Stop'); $('run').classList.add('busy');
  if (!wide.matches) { source.blur(); show('result'); }
  worker.postMessage({ run: { id: job.id, code: source.value, files: files() } });
}
$('run').onclick = start;
function goTo(line) {
  show('code');
  const at = source.value.split('\n').slice(0, line - 1).join('\n').length + (line > 1 ? 1 : 0);
  source.focus(); source.selectionStart = source.selectionEnd = at;
  paint.children[line - 1]?.scrollIntoView({ block: 'center' });
}
function listen(w) {
  w.onmessage = ({ data: m }) => {
    if (w !== worker || m.job !== job.id || !job.busy) return;
    if (m.out !== undefined) write(m.out);
    else if (m.save) {
      const all = new Map(files()); all.set(...m.save);
      if (!memory.set('files', JSON.stringify([...all]))) toast(say('ፋይሉ በዚህ አሳሽ ውስጥ ሊቀመጥ አልቻለም', 'This browser could not keep the file'));
    } else if (m.ask) {
      draw(); $('state').textContent = ''; typed.value = ''; typed.type = m.secret ? 'password' : 'text'; $('answer').hidden = false; bottom(); typed.focus();
    } else if (m.done) finish(output.textContent || waiting ? say('ፕሮግራሙ አልቋል', 'Finished') : say('ፕሮግራሙ አልቋል፤ ምንም አላሳየም። አሳይ("…") ይሞክሩ', 'Finished without showing anything. Try print("…")'));
    else if (m.error) {
      draw();
      if (output.textContent && !output.textContent.endsWith('\n')) output.append('\n');
      const e = document.createElement(m.line ? 'button' : 'span'); e.className = 'error'; e.textContent = m.error;
      if (m.line) { e.type = 'button'; e.onclick = () => goTo(m.line); wrongLine = m.line; repaint(); if (wide.matches) paint.children[m.line - 1]?.scrollIntoView({ block: 'nearest' }); }
      output.append(e); finish(m.line && !wide.matches ? say('መስመሩን ለማየት ስህተቱን ይጫኑ', 'Tap the error to see the line') : '');
    }
  };
  // The thread itself failed, for example because the device ran out of memory.
  w.onerror = (e) => { e.preventDefault(); if (w === worker) { stop(); if (job.busy) finish(say('ፕሮግራሙ በድንገት ቆሟል', 'The program stopped unexpectedly')); } };
  return w;
}
$('answer').onsubmit = (e) => {
  e.preventDefault();
  if (!job.busy || $('answer').hidden) return;
  $('answer').hidden = true; $('state').textContent = say('እየሠራ ነው…', 'Running…');
  worker.postMessage({ answer: typed.value });
  typed.value = '';
};

// ---- Menu
const item = (id, act) => { $(id).onclick = () => { $('more').open = false; act(); }; };
document.addEventListener('click', (e) => { if (!$('more').contains(e.target)) $('more').open = false; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('more').open = false; });
const needsFixing = () => toast(say('መጀመሪያ በኮዱ ውስጥ ያለውን ስህተት ያስተካክሉ', 'Fix the mistake in the code first'));
item('translate', () => { let t; try { t = translate(source.value, detect(source.value) === 'am' ? 'en' : 'am'); } catch { return needsFixing(); } replaceCode(t, say('ተተርጉሟል', 'Translated')); });
item('tidy', () => { let t; try { t = format(source.value); } catch { return needsFixing(); } if (t === source.value) toast(say('ኮዱ ቀድሞውኑ የተስተካከለ ነው', 'Already tidy')); else replaceCode(t, say('ተስተካክሏል', 'Tidied')); });
item('fresh', () => replaceCode('', say('አዲስ ፕሮግራም', 'New program')));
item('forget', () => { const old = memory.get('files'); if (!files().length) return toast(say('የተቀመጠ ፋይል የለም', 'There are no saved files')); memory.set('files', '[]'); toast(say('ፋይሎቹ ተሰርዘዋል', 'Files deleted'), () => memory.set('files', old)); });
item('save', () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([source.value], { type: 'text/plain' })); a.download = 'program.fidel'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

// A shared link carries the code after "#", which browsers never send to the website.
const LONGEST = 100000;
const through = async (bytes, stream) => {
  const w = stream.writable.getWriter(); w.write(bytes).catch(() => {}); w.close().catch(() => {});
  const parts = []; let size = 0;
  for (const r = stream.readable.getReader(); ;) { const { done, value } = await r.read(); if (done) break; size += value.length; if (size > LONGEST * 3) { r.cancel(); throw new Error('too long'); } parts.push(value); }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
};
item('share', async () => {
  try {
    if (source.value.length > LONGEST) throw new Error('too long');
    const bytes = await through(new TextEncoder().encode(source.value), new CompressionStream('deflate-raw'));
    const link = location.href.split('#')[0] + '#c=' + btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
    await navigator.clipboard.writeText(link);
    toast(say('ሊንኩ ተቀድቷል', 'Link copied'));
  } catch { toast(say('ሊንኩን መቅዳት አልተቻለም', 'Could not copy the link')); }
});
async function openLink() {
  if (!location.hash.startsWith('#c=')) return;
  const packed = location.hash.slice(3);
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const bytes = Uint8Array.from(atob(packed.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
    const code = new TextDecoder('utf-8', { fatal: true }).decode(await through(bytes, new DecompressionStream('deflate-raw')));
    if (job.busy) start();
    show('code'); replaceCode(code, say('የተጋራ ኮድ ተከፍቷል', 'Opened shared code')); // it runs only when the person presses Run
  } catch { toast(say('ሊንኩ ተበላሽቷል', 'The link is damaged')); }
}
addEventListener('hashchange', openLink);

// ---- Lessons
const lessons = [...document.querySelectorAll('.lesson')], pick = $('lesson');
lessons.forEach((l, i) => pick.append(new Option(`${i + 1}. ${l.dataset.title}`, String(i))));
function openLesson(i, scroll = true) {
  i = Math.max(0, Math.min(lessons.length - 1, Number.isInteger(i) ? i : 0));
  lessons.forEach((l, n) => { l.hidden = n !== i; });
  pick.value = String(i); $('previous').disabled = i === 0; $('next').disabled = i === lessons.length - 1; memory.set('lesson', String(i));
  if (scroll) $('learn').scrollTop = 0;
}
pick.onchange = () => openLesson(Number(pick.value));
$('previous').onclick = () => openLesson(Number(pick.value) - 1);
$('next').onclick = () => openLesson(Number(pick.value) + 1);
$('learn').addEventListener('click', (e) => {
  if (!e.target.classList.contains('try')) return;
  if (job.busy) start();
  replaceCode(e.target.parentElement.querySelector('code').textContent + '\n', say('ምሳሌው ገብቷል', 'Example loaded')); show('code');
});

// Phones cover the page with the keyboard; keep the word buttons above it.
if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (visualViewport.scale === 1) { document.body.style.setProperty('--height', visualViewport.height + 'px'); scrollTo(0, 0); } });

source.value = memory.get('code') ?? HELLO;
label(); show('code'); repaint(); openLesson(Number(memory.get('lesson') ?? 0)); openLink();
