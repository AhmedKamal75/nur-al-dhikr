/**
 * tests/offline-data-cache-claim.test.js — 5.17.288.
 *
 * The clear and the batch both check a flag and then act after an await, so
 * either could start inside the other's window: the clear waits on
 * `storage.estimate` before deleting, and the batch waits on the room check and
 * its URL lists before it sets `running`. A batch that started in the clear's
 * window wrote into a cache the clear then deleted.
 *
 * These pin the claim that closes both windows: it is taken synchronously, so
 * there is no gap between deciding and holding, and a stale release cannot free
 * someone else's hold.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { store, actions } from '../js/core/state.js';
import {
  acquireDataCacheClaim,
  releaseDataCacheClaim,
  dataCacheClaimOwner,
  clearStudyData,
  runOfflineBatch,
  refusalMessageKey,
} from '../js/app/offlineJobs.js';
import { t } from '../js/core/i18n.js';
import { dataCacheName } from './helpers/dataCacheName.mjs';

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

function stubNavigator({ onEstimate } = {}) {
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      onLine: true,
      storage: {
        estimate: async () => {
          if (onEstimate) await onEstimate();
          return { usage: 1, quota: 2 };
        },
        persisted: async () => true,
      },
    },
    configurable: true,
  });
}

test('the claim is exclusive, and a stale release frees nothing', () => {
  const first = acquireDataCacheClaim('clear');
  assert.ok(first, 'the first holder gets the claim');
  assert.equal(dataCacheClaimOwner(), 'clear');
  assert.equal(acquireDataCacheClaim('batch'), null, 'a second holder is refused');

  releaseDataCacheClaim({ owner: 'batch' });
  assert.equal(dataCacheClaimOwner(), 'clear', 'a token that is not current releases nothing');

  releaseDataCacheClaim(first);
  assert.equal(dataCacheClaimOwner(), null, 'the holder releases its own claim');
});

test('a clear refuses while a batch holds the caches, and deletes nothing', async () => {
  const deleted = stubCaches();
  stubNavigator();
  store.dispatch(actions.updateSettings({ offline: { quran: { total: 116, done: 116 } } }));
  const batch = acquireDataCacheClaim('batch');
  const result = await clearStudyData();
  assert.deepEqual(result, { refused: 'batch' }, 'the clear says who is in the way');
  assert.deepEqual(deleted, [], 'nothing was deleted');
  assert.deepEqual(
    store.getState().settings.offline,
    { quran: { total: 116, done: 116 } },
    'the rows were not reset'
  );
  releaseDataCacheClaim(batch);
});

test('a batch refuses while a clear holds the caches', async () => {
  const deleted = stubCaches();
  stubNavigator();
  const clear = acquireDataCacheClaim('clear');
  const result = await runOfflineBatch(['quran']);
  assert.deepEqual(result, { refused: 'clear' }, 'the batch says who is in the way');
  assert.deepEqual(deleted, [], 'nothing was deleted');
  assert.notEqual(store.getState().offlineJobs?.running, true, 'no batch started');
  releaseDataCacheClaim(clear);
});

test('a batch cannot slip into the clear while it waits on the estimate', async () => {
  const deleted = stubCaches();
  let batchGotIn = null;
  stubNavigator({
    onEstimate: async () => {
      // This is the old window: the clear is inside its await, so before the
      // claim a batch could start here and its writes were deleted underneath it.
      batchGotIn = acquireDataCacheClaim('batch');
    },
  });
  store.dispatch(actions.updateSettings({ offline: { quran: { total: 116, done: 116 } } }));
  const result = await clearStudyData();
  assert.equal(batchGotIn, null, 'the batch is refused inside the window');
  assert.equal(result.refused, undefined, 'the clear proceeded');
  assert.deepEqual(deleted, [dataCacheName()], 'the clear deleted the corpus');
  assert.deepEqual(store.getState().settings.offline, {}, 'and reset the rows');
});

test('each refusal has its own sentence, and both exist in both locales', () => {
  assert.equal(refusalMessageKey('batch', 'clear'), 'offline.clearRefusedBatch');
  assert.equal(refusalMessageKey('clear', 'batch'), 'offline.batchRefusedClear');
  assert.equal(
    refusalMessageKey('clear', 'clear'),
    null,
    'the action already running is the one asked for, so its own sentence speaks'
  );
  assert.equal(refusalMessageKey('batch', 'batch'), null, 'unreachable, and silent if reached');
  assert.equal(refusalMessageKey(null, 'clear'), null, 'nothing refused, nothing said');

  // The sentences themselves, pinned in both languages: a missing translation
  // would otherwise fall back to the key and ship as "offline.clearRefusedBatch".
  const enClear = t('offline.clearRefusedBatch', 'en');
  const arClear = t('offline.clearRefusedBatch', 'ar');
  const enBatch = t('offline.batchRefusedClear', 'en');
  const arBatch = t('offline.batchRefusedClear', 'ar');
  assert.match(enClear, /nothing was cleared/);
  assert.match(enBatch, /did not start/);
  assert.notEqual(arClear, 'offline.clearRefusedBatch', 'Arabic clear sentence is translated');
  assert.notEqual(arBatch, 'offline.batchRefusedClear', 'Arabic download sentence is translated');
  assert.notEqual(arClear, enClear);
  assert.notEqual(arBatch, enBatch);
});
