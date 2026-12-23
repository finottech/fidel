import { Worker, MessageChannel, receiveMessageOnPort } from 'node:worker_threads';

// Lets the interpreter ask the network thread for something and wait for the answer.
export class Network {
  #queue = [];
  constructor() {
    const { port1, port2 } = new MessageChannel(), signal = new SharedArrayBuffer(4);
    this.port = port1; this.flag = new Int32Array(signal);
    this.worker = new Worker(new URL('./net-worker.mjs', import.meta.url), { workerData: { port: port2, signal }, transferList: [port2] });
    this.worker.unref();
    port1.unref();
  }
  send(m) { this.port.postMessage(m); }
  // Waits for a message with one of these fields; keeps web requests that arrive meanwhile.
  // Returns {} if "until" (a time) passes first.
  wait(until, ...fields) {
    const fits = (m) => m.fatal || fields.some((f) => f in m);
    const i = this.#queue.findIndex(fits);
    if (i >= 0) return this.#queue.splice(i, 1)[0];
    for (;;) {
      const seen = Atomics.load(this.flag, 0), got = receiveMessageOnPort(this.port);
      if (!got) { if (Date.now() >= until) return {}; Atomics.wait(this.flag, 0, seen, Math.min(until - Date.now(), 2 ** 31)); continue; }
      const m = got.message;
      if (m.fatal) throw new Error(`network thread failed: ${m.fatal}`);
      if (fits(m)) return m;
      this.#queue.push(m);
    }
  }
}
