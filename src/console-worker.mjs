// Reads one line, or one hidden password, from the console each time it is asked.
import { ReadStream } from 'node:tty';
import { workerData } from 'node:worker_threads';

const { port, signal } = workerData, flag = new Int32Array(signal), input = new ReadStream(0);
let have = '', kind = null, ended = false;
input.setEncoding('utf8');
input.pause();
const answer = (m) => { kind = null; input.pause(); if (input.isRaw) input.setRawMode(false); port.postMessage(m); Atomics.add(flag, 0, 1); Atomics.notify(flag, 0); };
function look() {
  if (kind === 'line') {
    const at = have.indexOf('\n');
    if (at >= 0) { const line = have.slice(0, at).replace(/\r$/, ''); have = have.slice(at + 1); return answer({ text: line }); }
    if (have.startsWith('\u001a') || ended) { have = ''; return answer({ text: null }); } // Ctrl+Z
  } else if (kind === 'secret') {
    const at = have.search(/[\r\n\u0003\u0004]/);
    if (at < 0) return ended ? answer({ text: '' }) : undefined;
    const typed = have.slice(0, at), end = have[at], kept = [];
    have = have.slice(at + 1);
    for (const c of typed) if (c === '\b' || c === '\u007f') kept.pop(); else kept.push(c);
    return answer(end === '\u0003' ? { cancelled: true } : { text: kept.join('') });
  }
}
input.on('data', (s) => { have += s; look(); });
input.on('end', () => { ended = true; look(); });
port.on('message', (k) => { kind = k; if (k === 'secret') input.setRawMode(true); look(); if (kind) input.resume(); });
