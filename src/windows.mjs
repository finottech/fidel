// What works differently on Windows. On other systems nothing here is used.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { isatty } from 'node:tty';
import { Worker, MessageChannel, receiveMessageOnPort } from 'node:worker_threads';

export const windows = process.platform === 'win32';

// File names with a special meaning on Windows. "\\server\share" would make Windows contact that server, and
// offer it the user's login, as soon as the path is looked at; so this must be checked before touching the disk.
// ":" reaches other drives and hidden streams; CON, NUL and similar are devices, not files.
const DEVICE = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]|conin\$|conout\$)\s*(\.|$)/i;
export const specialName = (name) => /^[\\/]{2}|[:*?"<>|\u0000-\u001f]/.test(name) || name.split(/[\\/]/).some((part) => DEVICE.test(part) || (/[. ]$/.test(part) && part !== '.' && part !== '..'));

// Lets only the file's owner read it, as mode 600 does on other systems. (S-1-3-4 means "the owner".)
export function onlyOwner(file) {
  if (!windows) return;
  // "/reset" first removes rules set on the file itself, which "/inheritance:r" would keep.
  for (const change of [['/reset'], ['/inheritance:r', '/grant:r', '*S-1-3-4:F']]) execFileSync(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'icacls.exe'), [path.resolve(file), ...change], { stdio: 'ignore' });
}

// Reading the console as bytes loses Amharic letters on Windows. Node's own console reader does not,
// but it cannot be waited for, so it runs on another thread while this one sleeps.
export const windowsConsole = windows && isatty(0);
let reader = null;
export function fromConsole(kind) {
  if (!reader) {
    const { port1, port2 } = new MessageChannel(), signal = new SharedArrayBuffer(4);
    new Worker(new URL('./console-worker.mjs', import.meta.url), { workerData: { port: port2, signal }, transferList: [port2] }).unref();
    reader = { port: port1, flag: new Int32Array(signal) };
  }
  reader.port.postMessage(kind);
  for (;;) {
    const now = Atomics.load(reader.flag, 0), got = receiveMessageOnPort(reader.port);
    if (got) return got.message;
    Atomics.wait(reader.flag, 0, now);
  }
}
