/**
 * tests/sw-clear-channel.test.js — 5.17.290.
 *
 * The page's clear and the service worker both write the data caches. The page
 * now tells the worker before it deletes and waits for the acknowledgement, so
 * the worker can pause its own writes instead of re-seeding what was cleared.
 *
 * The page side is exercised here; the worker's own guards are pinned by reading
 * sw.js, because a service worker cannot be imported into the unit runner.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { store, actions } from '../js/core/state.js';
import { clearStudyData } from '../js/app/offlineJobs.js';
import { dataCacheName } from './helpers/dataCacheName.mjs';

const SW_SRC = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

function stubCaches() {
  const deleted = [];
  globalThis.caches = {
    keys: async () => [dataCacheName()],
    open: async () => ({ keys: async () => [{ url: '/x' }] }),
    delete: async (key) => {
      deleted.push(key);
      return true;
    },
  };
  return deleted;
}

/** A worker that records the messages it gets and acks the begin. */
function stubServiceWorker({ ack = true, silent = false } = {}) {
  const seen = [];
  const controller = {
    postMessage(data, ports) {
      seen.push({ type: data.type, at: Date.now() });
      if (silent) return;
      const port = ports && ports[0];
      if (ack && port && data.type === 'DATA_CLEAR_BEGIN') {
        setTimeout(() => port.postMessage({ type: 'DATA_CLEAR_ACK' }), 0);
      }
    },
  };
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      onLine: true,
      serviceWorker: { controller },
      storage: { estimate: async () => ({ usage: 1, quota: 2 }) },
    },
    configurable: true,
  });
  return seen;
}

test('the clear tells the worker before it deletes, and again when it is done', async () => {
  const deleted = stubCaches();
  const seen = stubServiceWorker();
  store.dispatch(actions.updateSettings({ offline: { quran: { total: 116, done: 116 } } }));
  await clearStudyData();
  assert.deepEqual(
    seen.map((m) => m.type),
    ['DATA_CLEAR_BEGIN', 'DATA_CLEAR_END'],
    'begin goes first and end follows the delete'
  );
  assert.ok(seen[0].at <= seen[1].at);
  assert.deepEqual(deleted, [dataCacheName()], 'and the corpus was deleted');
});

test('a worker that never acks does not stop the clear', async () => {
  const deleted = stubCaches();
  stubServiceWorker({ silent: true });
  store.dispatch(actions.updateSettings({ offline: {} }));
  const started = Date.now();
  const result = await clearStudyData();
  const waited = Date.now() - started;
  assert.deepEqual(deleted, [dataCacheName()], 'the reader can still clear their device');
  assert.equal(result.refused, undefined);
  assert.ok(waited < 3000, 'and the wait for the ack is bounded, not indefinite');
});

test('with no controller at all the clear still runs', async () => {
  const deleted = stubCaches();
  Object.defineProperty(globalThis, 'navigator', {
    value: { onLine: true, storage: { estimate: async () => ({ usage: 1, quota: 2 }) } },
    configurable: true,
  });
  store.dispatch(actions.updateSettings({ offline: {} }));
  await clearStudyData();
  assert.deepEqual(deleted, [dataCacheName()]);
});

test('the worker pauses its own data writes while a clear is marked', () => {
  // The message protocol exists and answers the begin.
  assert.match(SW_SRC, /DATA_CLEAR_BEGIN/);
  assert.match(SW_SRC, /DATA_CLEAR_ACK/);
  assert.match(SW_SRC, /DATA_CLEAR_END/);
  assert.match(SW_SRC, /CLEAR_GRACE_MS = 30000/);
  assert.match(SW_SRC, /CLEAR_MARKER_KEY/);
  // Every guard the design requires is present, counted rather than formatted:
  // migration, the stale-while-revalidate refresh, and the shell-copy seed.
  const guards = (SW_SRC.match(/clearMarkerActive\(\)/g) || []).length;
  assert.ok(
    guards >= 4,
    `expected the marker checked in migrate and both write paths, saw ${guards}`
  );
  const migrate = SW_SRC.slice(SW_SRC.indexOf('async function migrateDataCache'));
  assert.ok(
    migrate.slice(0, 600).includes('clearMarkerActive'),
    'migration refuses inside the window'
  );
});
