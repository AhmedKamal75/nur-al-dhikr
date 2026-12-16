/**
 * tests/offline-hadith-epoch.test.js — v5.17.285.
 *
 * C75 gave the group probe an epoch guard so a check that started before a
 * cache clear could not land afterwards and restore the pre-clear answer. The
 * book badges read the same caches through a different probe and had no guard,
 * so a slow book read could put back a map claiming downloads the clear had
 * just deleted. These hold the guard, the clear's invalidation, and the rule
 * that a missing probe never overrules the app's own record.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { actions, store } from '../js/core/state.js';
import { rt } from '../js/app/rt.js';
import { invalidateAndReprobeOfflineCache, maybeProbeHadithBooks } from '../js/app/offlineProbe.js';
import { hadithBookOfflineStatus, hadithBookRowKey } from '../js/domain/offline.js';
import { dataCacheName } from './helpers/dataCacheName.mjs';

const BOOKS = [
  { id: 'bukhari', name: { en: 'Bukhari' }, count: 3, sectionCount: 2, bundled: false },
  { id: 'muslim', name: { en: 'Muslim' }, count: 3, sectionCount: 2, bundled: false },
];

/** A cache store whose read the test releases by hand. */
function deferredCaches() {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  return {
    release: () => release(),
    store: {
      async keys() {
        await gate;
        return [dataCacheName()];
      },
      async open() {
        await gate;
        return {
          async keys() {
            return [];
          },
        };
      },
    },
  };
}

function withCaches(store_, fn) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'caches');
  const previous = globalThis.caches;
  Object.defineProperty(globalThis, 'caches', {
    value: store_,
    configurable: true,
    writable: true,
  });
  return Promise.resolve(fn()).finally(() => {
    if (had) globalThis.caches = previous;
    else delete globalThis.caches;
  });
}

function enterHadith() {
  store.dispatch(actions.navigate('hadith', {}));
  store.dispatch(actions.setHadithIndex({ books: BOOKS }));
  rt.hadithOfflineProbeStarted = false;
}

test('a book read that started before a clear does not land after it', async () => {
  const gate = deferredCaches();
  await withCaches(gate.store, async () => {
    enterHadith();
    store.dispatch(actions.setHadithOfflineBooks(null));
    const before = rt.offlineProbeEpoch;
    maybeProbeHadithBooks(store.getState());
    // The clear happens while the read is in flight.
    rt.offlineProbeEpoch = before + 1;
    store.dispatch(actions.setHadithOfflineBooks(null));
    gate.release();
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(
      store.getState().hadithOfflineBooks,
      null,
      'the pre-clear read must not write itself back'
    );
    rt.offlineProbeEpoch = before;
  });
});

test('a clear drops the book map, resets the latch and re-reads under the guard', async () => {
  await withCaches(
    {
      async keys() {
        return [dataCacheName()];
      },
      async open() {
        return {
          async keys() {
            return [];
          },
        };
      },
    },
    async () => {
      enterHadith();
      store.dispatch(actions.setHadithOfflineBooks({ bukhari: true, muslim: true }));
      rt.hadithOfflineProbeStarted = true;
      await invalidateAndReprobeOfflineCache();
      const map = store.getState().hadithOfflineBooks;
      assert.notDeepEqual(map, { bukhari: true, muslim: true }, 'the pre-clear map is gone');
      assert.equal(map && map.bukhari, false, 'the fresh read found nothing present');
      assert.equal(rt.hadithOfflineProbeStarted, false, 'the latch is reset so the view re-probes');
    }
  );
});

test('a missing probe never overrules the record of what the app downloaded', () => {
  const book = { id: 'bukhari', bundled: false };
  const row = { [hadithBookRowKey('bukhari')]: { total: 3, done: 3 } };
  assert.equal(
    hadithBookOfflineStatus(book, { offline: row, probe: null }),
    'ready',
    'no measurement falls back to the record, which says this book is downloaded'
  );
  assert.equal(
    hadithBookOfflineStatus(book, { offline: row, probe: { bukhari: false } }),
    'missing',
    'a fresh measurement that says absent wins over the record'
  );
});
