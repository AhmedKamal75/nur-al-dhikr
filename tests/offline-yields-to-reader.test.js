/**
 * tests/offline-yields-to-reader.test.js — (5.17.385, permanent)
 *
 * A background download must not compete with the reader. The essentials batch
 * fetches ~1,400 files on its own; if it keeps doing that while someone is
 * scrolling or tapping, every fetch and every parse lands on the same main
 * thread as their gesture. So the workers wait for a quiet moment before taking
 * the next file.
 *
 * The two halves that matter, and both are asserted here:
 *  - while the reader is touching the app, no file is fetched;
 *  - once they stop, the batch resumes on its own and still finishes with the
 *    honest row written.
 */
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { actions, store } from '../js/core/state.js';
import { rt } from '../js/app/rt.js';
import { runOfflineBatch, noteReaderInteraction } from '../js/app/offlineJobs.js';

const realFetch = globalThis.fetch;
let fetched = [];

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

beforeEach(() => {
  fetched = [];
  const cacheStore = makeCaches();
  globalThis.caches = cacheStore;
  globalThis.fetch = async (url) => {
    fetched.push(String(url));
    const response = new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
    const cache = await cacheStore.open('nur-al-dhikr-test-data');
    await cache.put(url, response.clone());
    return response;
  };
  rt.offlineBatchCancelled = false;
  store.dispatch(actions.updateSettings({ offline: {}, language: 'en' }));
  store.dispatch(
    actions.setOfflineProgress({ running: false, group: null, done: 0, total: 0, failed: 0 })
  );
});

const urls = (n) => Array.from({ length: n }, (_, i) => `data/hadith/muslim/p-${i}.json`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

describe('a background download yields to the reader', () => {
  test('YR-1 nothing is fetched while the reader is touching the app', async () => {
    const run = runOfflineBatch([{ key: 'hadith:muslim', urls: urls(12) }]);
    // the reader keeps touching: a tap every 100ms for 600ms
    for (let i = 0; i < 6; i += 1) {
      noteReaderInteraction();
      await wait(100);
    }
    assert.equal(fetched.length, 0, `paused while the reader was busy, got ${fetched.length}`);

    // they stop, and the batch resumes on its own
    await run;
    assert.equal(fetched.length, 12, 'every file was fetched once the reader was still');
    const row = store.getState().settings.offline['hadith:muslim'];
    assert.equal(row.done, 12, 'and the row is honest about what landed');
  });

  test('YR-2 a quiet phone pays nothing for the pause', async () => {
    const t0 = Date.now();
    await runOfflineBatch([{ key: 'hadith:muslim', urls: urls(12) }]);
    const took = Date.now() - t0;
    assert.equal(fetched.length, 12);
    assert.ok(took < 900, `twelve quiet files should not wait a quiet window each (${took}ms)`);
  });

  test('YR-3 Stop still stops it while it is paused', async () => {
    const run = runOfflineBatch([{ key: 'hadith:muslim', urls: urls(30) }]);
    noteReaderInteraction();
    await wait(150);
    rt.offlineBatchCancelled = true;
    await run;
    assert.ok(fetched.length < 30, 'the cancel was heard');
  });
});

process.on('exit', () => {
  globalThis.fetch = realFetch;
});
