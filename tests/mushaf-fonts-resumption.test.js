/**
 * tests/mushaf-fonts-resumption.test.js — the hint's promise, held.
 *
 * «ولو وقف بيكمل من حيث ما وقف» is a promise in reader-facing text. This drives
 * the REAL batch runner twice against a cache: once with the run stopped partway,
 * once to finish, and holds three things - what is already on the device is not
 * fetched again, the row written after the stopped run counts what is really
 * there, and a face the worker failed to store is never counted as done.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { actions, store } from '../js/core/state.js';
import { rt } from '../js/app/rt.js';
import { runOfflineBatch } from '../js/app/offlineJobs.js';
import { MUSHAF_FONT_CACHE } from '../js/core/config/quran.js';
import { mushafFontUrls } from '../js/domain/offline.js';

const FACE_COUNT = 604;

function makeCache() {
  const entries = new Map();
  const store_ = {
    entries,
    keys: async () => [...entries.keys()].map((url) => ({ url })),
    match: async (u) => entries.get(String(u?.url ?? u)),
    delete: async (u) => entries.delete(String(u?.url ?? u)),
    put: async (u, res) => {
      entries.set(String(u?.url ?? u), res);
    },
  };
  globalThis.caches = {
    keys: async () => [MUSHAF_FONT_CACHE],
    open: async () => store_,
    delete: async () => true,
  };
  return store_;
}

let fetched;
let stopAfter;
let dropPut;

beforeEach(() => {
  fetched = [];
  stopAfter = null;
  dropPut = new Set();
  const cache = makeCache();
  globalThis.fetch = async (url) => {
    const u = String(url);
    fetched.push(u);
    if (stopAfter !== null && fetched.length >= stopAfter) rt.offlineBatchCancelled = true;
    const response = new Response('x', {
      status: 200,
      headers: { 'Content-Length': '8', 'Content-Type': 'font/woff2' },
    });
    if (!dropPut.has(u)) await cache.put(u, response.clone());
    return response;
  };
  rt.offlineBatchCancelled = false;
  store.dispatch(actions.updateSettings({ offline: {}, language: 'en' }));
  store.dispatch(actions.setOfflineProbe(null));
  store.dispatch(
    actions.setOfflineProgress({ running: false, group: null, done: 0, total: 0, failed: 0 })
  );
});

const settle = () => new Promise((r) => setTimeout(r, 300));

test('a stopped batch does not start over, and the row counts what is really there', async () => {
  assert.equal(mushafFontUrls().length, FACE_COUNT);

  stopAfter = 60;
  await runOfflineBatch(['mushafFonts']);
  await settle();
  const afterStop = store.getState().settings.offline.mushafFonts;
  assert.ok(afterStop, 'the stopped run still writes the row');
  assert.ok(afterStop.total === FACE_COUNT, 'against the whole group');
  assert.ok(afterStop.done > 0, 'with what it actually stored');
  assert.ok(afterStop.done < FACE_COUNT, 'and not more than it stored');
  const cachedAfterStop = fetched.length;

  // The second run: the same group, nothing changed but the reader tapping again.
  stopAfter = null;
  const before = fetched.length;
  await runOfflineBatch(['mushafFonts']);
  await settle();
  const secondRun = fetched.length - before;
  assert.ok(
    secondRun < FACE_COUNT,
    `the second run fetched ${secondRun} faces for a group of ${FACE_COUNT}: it must skip what is already here, or the hint's promise is false`
  );
  assert.ok(
    secondRun <= FACE_COUNT - cachedAfterStop + 5,
    'and it fetches only what the stopped run did not reach'
  );
  const done = store.getState().settings.offline.mushafFonts;
  assert.equal(done.done, FACE_COUNT, 'the group completes on the second run');
});

test('a face the worker could not store is not counted as done', async () => {
  dropPut = new Set([mushafFontUrls()[10], mushafFontUrls()[11]]);
  await runOfflineBatch(['mushafFonts']);
  await settle();
  const row = store.getState().settings.offline.mushafFonts;
  assert.equal(row.done, FACE_COUNT - 2, 'the two the bucket never held are not done');
  assert.ok(
    row.done < row.total,
    'so the row cannot complete with a page missing - the claim this feature exists to stop'
  );
  // And the batch's own tally says so, not just the row: a face that did not
  // land is a failure the reader's toast has to be able to mention.
  const jobs = store.getState().offlineJobs;
  assert.equal(jobs.failed, 2, `the batch counts the two failures (got ${jobs.failed})`);
  assert.equal(jobs.done, FACE_COUNT - 2, 'and does not count them as fetched');
});
