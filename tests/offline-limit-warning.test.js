import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { applyDownloadLimit } from '../js/app/handlers/offline.js';

/**
 * The release note for 5.17.433 says the app tells you when it deletes a
 * download. Turning the limit ON can put a cache that is already over it under
 * the cap immediately, and that path used to drop the files in silence - so the
 * note would have been true where it was checked and false where it was not.
 *
 * The eviction and the notification are injected here: the behaviour under test
 * is "does the switch-on path say something when it drops files", not the toast
 * component or the store.
 */
const deps = (dropped) => {
  const calls = { dispatch: [], notify: [] };
  return {
    calls,
    deps: {
      dispatch: (patch) => calls.dispatch.push(patch),
      getState: () => ({ settings: { language: 'en', audio: { audioCacheMB: 200 } } }),
      applyCap: () => 200 * 1024 * 1024,
      evict: async () => dropped,
      notify: (msg, opts) => calls.notify.push({ msg, opts }),
    },
  };
};

describe('the download limit switch', () => {
  test('turning it on and dropping files tells the reader', async () => {
    const { calls, deps: d } = deps(['k1', 'k2', 'k3']);
    const out = await applyDownloadLimit(true, d);
    assert.deepEqual(out, ['k1', 'k2', 'k3']);
    assert.equal(calls.notify.length, 1, 'one warning, not one per file');
    assert.match(calls.notify[0].msg, /3/, 'the warning carries the count');
  });

  test('turning it on with room says nothing', async () => {
    const { calls, deps: d } = deps([]);
    await applyDownloadLimit(true, d);
    assert.equal(calls.notify.length, 0);
  });

  test('turning it off never evicts and never warns', async () => {
    const { calls, deps: d } = deps(['k1']);
    let evicted = false;
    const out = await applyDownloadLimit(false, {
      ...d,
      evict: async () => ((evicted = true), []),
    });
    assert.deepEqual(out, []);
    assert.equal(evicted, false, 'switching the limit off does not delete anything');
    assert.equal(calls.notify.length, 0);
    assert.deepEqual(calls.dispatch[0], { audioCacheMB: null });
  });
});
