/**
 * tests/c79-flip-refusal.test.js — 5.17.289.
 *
 * The storage-mode flip is destructive: it clears the corpus the clear button
 * clears. It used to write the mode, await the clear, and then toast success
 * whatever happened, so a flip refused because a batch held the caches left the
 * reader in the new mode with the old-encoding bytes still on disk and a success
 * sentence over the top.
 *
 * These pin the outcome rather than the mechanism: on a refusal the stored
 * setting does not move and the reader hears the refusal, never the success.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { store, actions } from '../js/core/state.js';
import {
  acquireDataCacheClaim,
  releaseDataCacheClaim,
  refusalMessageKey,
} from '../js/app/offlineJobs.js';
import { applyCompressedMode } from '../js/app/handlers/offline.js';
import { t } from '../js/core/i18n.js';
import { dataCacheName } from './helpers/dataCacheName.mjs';

function stubDom() {
  const toastText = [];
  const el = () => ({
    querySelector: () => null,
    querySelectorAll: () => [],
    appendChild(node) {
      if (node && node.textContent) toastText.push(node.textContent);
    },
    insertBefore(node) {
      if (node && node.textContent) toastText.push(node.textContent);
    },
    removeChild() {},
    remove() {},
    setAttribute() {},
    removeAttribute() {},
    addEventListener() {},
    removeEventListener() {},
    classList: { add() {}, remove() {}, contains: () => false },
    style: {},
    focus() {},
    children: [],
    innerHTML: '',
    textContent: '',
  });
  globalThis.document = {
    getElementById: () => el(),
    querySelector: () => el(),
    querySelectorAll: () => [],
    createElement: () => el(),
    addEventListener() {},
    removeEventListener() {},
    body: el(),
    documentElement: el(),
    activeElement: null,
  };
  globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
  return toastText;
}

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

test('a flip refused by a running batch changes nothing and says so', async () => {
  const toasts = stubDom();
  const deleted = stubCaches();
  Object.defineProperty(globalThis, 'navigator', {
    value: { onLine: true, storage: { estimate: async () => ({ usage: 1, quota: 2 }) } },
    configurable: true,
  });
  store.dispatch(actions.updateSettings({ compressedDownloads: false, offline: {} }));
  const batch = acquireDataCacheClaim('batch');

  const result = await applyCompressedMode(true, 'en');

  assert.deepEqual(result, { refused: 'batch' }, 'the flip reports the refusal');
  assert.equal(
    store.getState().settings.compressedDownloads,
    false,
    'the stored mode did not move'
  );
  assert.deepEqual(deleted, [], 'nothing was deleted');
  const said = toasts.join(' | ');
  assert.match(said, /nothing was cleared/, 'the reader hears the refusal');
  assert.doesNotMatch(said, /Compressed storage on/, 'and never the success sentence');
  releaseDataCacheClaim(batch);
});

test('a flip that can run still clears and reports success', async () => {
  const toasts = stubDom();
  const deleted = stubCaches();
  Object.defineProperty(globalThis, 'navigator', {
    value: { onLine: true, storage: { estimate: async () => ({ usage: 1, quota: 2 }) } },
    configurable: true,
  });
  store.dispatch(actions.updateSettings({ compressedDownloads: false, offline: {} }));

  const result = await applyCompressedMode(true, 'en');

  assert.deepEqual(result, { ok: true });
  assert.equal(store.getState().settings.compressedDownloads, true, 'the mode moved');
  assert.deepEqual(deleted, [dataCacheName()], 'and the corpus went');
  assert.match(toasts.join(' | '), /Compressed storage on/);
});

test('the four refusal combinations are keyed on holder and action', () => {
  assert.equal(refusalMessageKey('batch', 'clear'), 'offline.clearRefusedBatch');
  assert.equal(refusalMessageKey('clear', 'batch'), 'offline.batchRefusedClear');
  assert.equal(refusalMessageKey('clear', 'clear'), null);
  assert.equal(refusalMessageKey('batch', 'batch'), null);
  // Both sentences exist in both locales: a missing translation would ship the key.
  for (const key of ['offline.clearRefusedBatch', 'offline.batchRefusedClear']) {
    for (const lang of ['en', 'ar']) {
      assert.notEqual(t(key, lang), key, `${key} is translated in ${lang}`);
    }
  }
});
