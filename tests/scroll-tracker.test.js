import test from 'node:test';
import assert from 'node:assert/strict';

test('readScrollTop answers from the tracker, not from the layout', async () => {
  let reads = 0;
  const listeners = {};
  globalThis.window = {
    get scrollY() {
      reads += 1;
      return 321;
    },
    addEventListener: (name, fn) => {
      listeners[name] = fn;
    },
    scrollTo: () => {},
  };
  const { readScrollTop, writeScrollTop } = await import('../js/app/renderer.js');
  const first = readScrollTop();
  const afterFirst = reads;
  for (let i = 0; i < 20; i += 1) assert.equal(readScrollTop(), first);
  assert.equal(reads, afterFirst, 'twenty renders must not touch window.scrollY');
  writeScrollTop(900);
  assert.equal(readScrollTop(), 900, 'a write updates the tracker');
  listeners.scroll?.();
  assert.equal(readScrollTop(), 321, 'and the scroll event keeps it current');
  delete globalThis.window;
});
