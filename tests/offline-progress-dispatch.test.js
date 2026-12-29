/**
 * tests/offline-progress-dispatch.test.js — (5.17.385, permanent)
 *
 * The rule: a background download does not dispatch into the store.
 *
 * The essentials batch used to flush progress every ten files OR every 500ms,
 * whichever came first, and each flush was a full dispatch -> render ->
 * applyTheme of whatever screen the reader was on. Ten files pass in a few
 * milliseconds on a warm cache, so a stationary Home took four or five
 * dispatches a second for the whole batch - measured at 862ms of main thread
 * per 12 seconds, about a third of a core, with nothing on screen changing.
 *
 * What still has to be true, and is asserted here:
 *  - the batch's start and finish still reach the store, because every guard
 *    in the app reads them (a second batch refuses, the probe stands down, the
 *    finished row redraws);
 *  - the count of progress dispatches does not grow with the number of files
 *    when nobody is watching;
 *  - when the reader IS on a screen that draws the bar, the tally still
 *    reaches it, no more often than the floor.
 */
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { actions, store } from '../js/core/state.js';
import { rt } from '../js/app/rt.js';
import { runOfflineBatch } from '../js/app/offlineJobs.js';
import { VIEWS } from '../js/core/config.js';

const realFetch = globalThis.fetch;

function makeCaches() {
  const BASE = 'https://offline.invalid/';
  const abs = (u) => new URL(String(u?.url ?? u), BASE).href;
  const handles = new Map();
  return {
    keys: async () => [...handles.keys()],
    open: async (name) => {
      if (!handles.has(name)) {
        const entries = new Map();
        handles.set(name, {
          keys: async () => [...entries.keys()].map((url) => ({ url })),
          match: async (u) => entries.get(abs(u)),
          put: async (u, res) => {
            entries.set(abs(u), res);
          },
          delete: async (u) => entries.delete(abs(u)),
        });
      }
      return handles.get(name);
    },
    delete: async (name) => handles.delete(name),
  };
}

function stubFetch() {
  const cacheStore = makeCaches();
  globalThis.caches = cacheStore;
  globalThis.fetch = async (url) => {
    const u = String(url);
    const headers = { 'Content-Type': 'application/json' };
    const response = new Response(JSON.stringify({ ok: true }), { status: 200, headers });
    const cache = await cacheStore.open('nur-al-dhikr-test-data');
    await cache.put(u, response.clone());
    return response;
  };
}

/** Every OFFLINE_PROGRESS_SET that reached the store during fn(). */
async function progressDispatchesDuring(fn) {
  const seen = [];
  const real = store.dispatch.bind(store);
  store.dispatch = (action) => {
    if (action && action.type === 'OFFLINE_PROGRESS_SET') seen.push(action.progress);
    return real(action);
  };
  try {
    await fn();
    await new Promise((r) => setTimeout(r, 150));
  } finally {
    store.dispatch = real;
  }
  return seen;
}

const urls = (n) => Array.from({ length: n }, (_, i) => `data/hadith/muslim/part-${i}.json`);

beforeEach(() => {
  stubFetch();
  rt.offlineBatchCancelled = false;
  store.dispatch(actions.updateSettings({ offline: {}, language: 'en' }));
  store.dispatch(
    actions.setOfflineProgress({ running: false, group: null, done: 0, total: 0, failed: 0 })
  );
});

describe('a background download does not dispatch into the store', () => {
  test('PD-1 the reader is on Home: the batch costs two dispatches, not one per ten files', async () => {
    store.dispatch(actions.navigate(VIEWS.HOME));
    const seen = await progressDispatchesDuring(() =>
      runOfflineBatch([{ key: 'hadith:muslim', urls: urls(60) }])
    );
    assert.equal(seen.length, 2, `start and finish only, got ${seen.length}`);
    assert.equal(seen[0].running, true, 'the start reaches the store, so a second batch refuses');
    assert.equal(seen[0].total, 60);
    assert.equal(seen[1].running, false, 'the finish reaches the store, so the row redraws');
    assert.equal(seen[1].done, 60);
  });

  test('PD-2 the count does not grow with the number of files', async () => {
    store.dispatch(actions.navigate(VIEWS.HOME));
    const small = await progressDispatchesDuring(() =>
      runOfflineBatch([{ key: 'hadith:muslim', urls: urls(12) }])
    );
    const large = await progressDispatchesDuring(() =>
      runOfflineBatch([{ key: 'hadith:muslim', urls: urls(120) }])
    );
    assert.equal(small.length, 2, 'twelve files');
    assert.equal(large.length, 2, 'ten times the files, the same two dispatches');
  });

  test('PD-3 the reader is on the Offline screen: the tally still reaches the bar', async () => {
    store.dispatch(actions.navigate(VIEWS.OFFLINE));
    const seen = await progressDispatchesDuring(() =>
      runOfflineBatch([{ key: 'hadith:muslim', urls: urls(60) }])
    );
    assert.ok(seen.length >= 2, 'at least the start and the finish');
    assert.ok(
      seen.length <= 6,
      `held to the floor rather than one per file, got ${seen.length} for 60 files`
    );
    assert.ok(
      seen.some((p) => p.running && p.done > 0 && p.done < 60),
      'a mid-batch tally reached the store while the bar was on screen'
    );
  });

  test('PD-4 leaving the screen stops the dispatches, without stopping the batch', async () => {
    store.dispatch(actions.navigate(VIEWS.OFFLINE));
    let left = false;
    const seen = await progressDispatchesDuring(async () => {
      const run = runOfflineBatch([{ key: 'hadith:muslim', urls: urls(80) }]);
      // leave as soon as the batch is under way
      if (!left) {
        left = true;
        store.dispatch(actions.navigate(VIEWS.HOME));
      }
      await run;
    });
    assert.ok(seen.length <= 6, `nothing flushes to a screen that is gone (${seen.length})`);
    const row = store.getState().settings.offline['hadith:muslim'];
    assert.equal(row.done, 80, 'the download itself finished; only the reporting was quiet');
  });
});

process.on('exit', () => {
  globalThis.fetch = realFetch;
});
