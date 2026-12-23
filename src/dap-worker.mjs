// Reads the editor's messages on its own thread, so "pause" and "stop" work while the program is busy.
import fs from 'node:fs';
import { workerData } from 'node:worker_threads';

const { port, signal } = workerData, flag = new Int32Array(signal), nap = new Int32Array(new SharedArrayBuffer(4));
const send = (m) => { port.postMessage(m); Atomics.add(flag, 0, 1); Atomics.notify(flag, 0); };
let have = Buffer.alloc(0);
const chunk = Buffer.alloc(65536);
for (;;) {
  let n;
  try { n = fs.readSync(0, chunk, 0, chunk.length, null); }
  catch (e) { if (e.code === 'EAGAIN') { Atomics.wait(nap, 0, 0, 10); continue; } n = 0; }
  if (n === 0) process.kill(process.pid, 'SIGKILL'); // the editor is gone
  have = Buffer.concat([have, chunk.subarray(0, n)]);
  for (;;) {
    const end = have.indexOf('\r\n\r\n');
    if (end < 0) break;
    const size = Number(/content-length: *(\d+)/i.exec(have.subarray(0, end).toString())?.[1]);
    if (!Number.isSafeInteger(size) || size > 1e7) process.kill(process.pid, 'SIGKILL');
    if (have.length < end + 4 + size) break;
    let m = null;
    try { m = JSON.parse(have.subarray(end + 4, end + 4 + size).toString()); } catch { /* handled below */ }
    if (m === null || typeof m !== 'object') process.kill(process.pid, 'SIGKILL'); // not an editor: never stay behind, stuck
    have = have.subarray(end + 4 + size);
    send(m);
    if (m.command === 'disconnect' || m.command === 'terminate') { Atomics.wait(nap, 0, 0, 1000); process.kill(process.pid, 'SIGKILL'); }
  }
}
