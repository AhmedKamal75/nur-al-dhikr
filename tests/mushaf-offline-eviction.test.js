/**
 * tests/mushaf-offline-eviction.test.js — the row a reader sees after the
 * browser takes a download back.
 *
 * The record this asserts against is written by the app's own batch runner
 * (runOfflineBatch, through the real click handler), not seeded by the test: a
 * seeded row would prove what the test believes, not what the app writes. Only
 * globalThis.fetch and Cache Storage are stubbed.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { actions, store } from '../js/core/state.js';
import { clickHandlers } from '../js/app/handlers/offline.js';
import { rt } from '../js/app/rt.js';
import { probeOfflineGroups } from '../js/app/offlineProbe.js';
import { renderOffline } from '../js/views/offline.js';
import { OFFLINE_GROUPS } from '../js/domain/offline.js';

const DATA_CACHE = 'nur-al-dhikr-test-data';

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

let fetched = [];
let cacheStore;

beforeEach(() => {
  fetched = [];
  cacheStore = makeCaches();
  globalThis.caches = cacheStore;
  globalThis.fetch = async (url) => {
    const u = String(url);
    fetched.push(u);
    const response = new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
    const cache = await cacheStore.open(DATA_CACHE);
    await cache.put(u, response.clone());
    return response;
  };
  rt.offlineBatchCancelled = false;
  store.dispatch(actions.updateSettings({ offline: {}, language: 'ar' }));
  store.dispatch(actions.setOfflineProbe(null));
  store.dispatch(
    actions.setOfflineProgress({ running: false, group: null, done: 0, total: 0, failed: 0 })
  );
});

const settle = () => new Promise((r) => setTimeout(r, 250));

const mushafRow = (html) => {
  const at = html.indexOf('data-group="mushaf"');
  assert.ok(at > 0, 'the mushaf row is on the screen');
  const start = html.lastIndexOf('<div class="offline-row">', at);
  return html.slice(start, html.indexOf('</div>', at) + 6);
};

test('the mushaf row says it was downloaded before, not that 605 files are missing', async () => {
  const mushaf = OFFLINE_GROUPS.find((g) => g.id === 'mushaf');
  assert.ok(mushaf, 'the mushaf group exists');

  // A real download, through the real handler and the real runner.
  clickHandlers['offline-download-group']({ group: 'mushaf' });
  await settle();
  const stored = store.getState().settings.offline.mushaf;
  assert.ok(stored, 'the batch wrote the row');
  assert.equal(stored.done, stored.total, 'the row says it finished');
  assert.ok(stored.total > 500, `the row covers the whole group (${stored.total})`);

  // The browser takes it back behind the app's back.
  await cacheStore.delete(DATA_CACHE);
  const probe = await probeOfflineGroups({});
  store.dispatch(actions.setOfflineProbe(probe));
  const row = mushafRow(renderOffline(store.getState()));

  assert.match(row, /كانت محمّلة قبل كده/, 'the row says it was downloaded before');
  // The gap sentence counts what is missing ("N من أصل M ملفًا غير متوفرة"); the
  // evicted row must not carry it, in any digits.
  assert.ok(!/من أصل/.test(row), `no count of missing files in the row: ${row}`);
  assert.ok(!/غير محمّل/.test(row), 'and it does not call the group not downloaded');
});

test('a row that was never downloaded still says what is missing', async () => {
  // Same screen, no stored record: the eviction sentence must not appear for a
  // reader who never downloaded anything.
  const probe = await probeOfflineGroups({});
  store.dispatch(actions.setOfflineProbe(probe));
  const row = mushafRow(renderOffline(store.getState()));
  assert.ok(!/كانت محمّلة قبل كده/.test(row), 'no eviction sentence without a stored row');
  assert.match(row, /غير محمّل/, `the row says not downloaded: ${row}`);
  assert.doesNotMatch(row, /من أصل/, 'and does not report a count of missing files');
});
