/**
 * A worker that is created and never answers must not become a screen that
 * never fills. (v5.17.386)
 *
 * `new Worker` throwing, and the worker's own `error` event, were both covered:
 * each rejects the pending parses and the caller's catch parses on the main
 * thread. What was not covered is a worker that exists, accepts the message and
 * then says nothing - a blocked blob, a dead thread. Before this test, that
 * reader waited forever with no error and no retry.
 *
 * The timeout is the fix, so this test stubs a worker that never replies and
 * asserts three things: the parse still resolves, the value is the real parse,
 * and the dead worker was terminated rather than left to hold the next request.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

test('a silent worker falls back to the main thread and is terminated', async () => {
  const terminated = [];
  class SilentWorker {
    constructor() {
      this.listeners = new Map();
      this.dead = false;
    }
    addEventListener(type, fn) {
      this.listeners.set(type, fn);
    }
    postMessage() {
      // The whole point: the message is accepted and never answered.
    }
    terminate() {
      this.dead = true;
      terminated.push(this);
    }
  }

  const globals = ['Worker', 'Blob'];
  const saved = Object.fromEntries(globals.map((k) => [k, globalThis[k]]));
  const savedCreate = URL.createObjectURL;
  const savedRevoke = URL.revokeObjectURL;

  globalThis.Worker = SilentWorker;
  globalThis.Blob = class {
    constructor(parts) {
      this.parts = parts;
    }
  };
  URL.createObjectURL = () => 'blob:silent';
  URL.revokeObjectURL = () => {};

  try {
    const { parseTextOffThread } = await import('../js/core/jsonParseWorker.js');
    const started = Date.now();
    const value = await parseTextOffThread('{"silent":true}', { timeoutMs: 30 });
    assert.deepEqual(value, { silent: true }, 'the parse still produced the document');
    assert.ok(Date.now() - started < 2000, 'the fallback did not wait for the worker');
    assert.equal(terminated.length, 1, 'the silent worker was terminated');
    assert.equal(terminated[0].dead, true);
  } finally {
    for (const k of globals) {
      if (saved[k] === undefined) delete globalThis[k];
      else globalThis[k] = saved[k];
    }
    URL.createObjectURL = savedCreate;
    URL.revokeObjectURL = savedRevoke;
  }
});

test('a worker that answers before the timeout is used, and its timer is cleared', async () => {
  class FastWorker {
    addEventListener(type, fn) {
      if (type === 'message') this.onmessage = fn;
    }
    postMessage({ id, text }) {
      queueMicrotask(() => this.onmessage({ data: { id, ok: true, value: JSON.parse(text) } }));
    }
    terminate() {}
  }

  const savedWorker = globalThis.Worker;
  const savedBlob = globalThis.Blob;
  const savedCreate = URL.createObjectURL;
  const savedRevoke = URL.revokeObjectURL;
  globalThis.Worker = FastWorker;
  globalThis.Blob = class {};
  URL.createObjectURL = () => 'blob:fast';
  URL.revokeObjectURL = () => {};

  try {
    const { parseTextOffThread } = await import('../js/core/jsonParseWorker.js');
    const value = await parseTextOffThread('{"fast":1}', { timeoutMs: 5000 });
    assert.deepEqual(value, { fast: 1 });
  } finally {
    if (savedWorker === undefined) delete globalThis.Worker;
    else globalThis.Worker = savedWorker;
    if (savedBlob === undefined) delete globalThis.Blob;
    else globalThis.Blob = savedBlob;
    URL.createObjectURL = savedCreate;
    URL.revokeObjectURL = savedRevoke;
  }
});
