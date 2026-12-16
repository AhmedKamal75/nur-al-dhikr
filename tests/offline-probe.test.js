/**
 * offline-probe.test.js — (CR-99) the cache counter behind the Offline rows.
 *
 * The counter is the only thing standing between the reader and a row that
 * says "Downloaded" about files that are gone, so it is tested directly:
 * what is present, what is absent, what happens when the caches cannot be
 * read at all, and what happens when a catalog has not loaded.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { probeOfflineGroups, groupUrlsFromCatalogs } from '../js/app/offlineProbe.js';
import { quranUrls, mushafUrls } from '../js/domain/offline.js';
import { dataCacheName } from './helpers/dataCacheName.mjs';

const BASE = 'https://offline.invalid/';
const abs = (p) => new URL(p, BASE).href;

/** A CacheStorage stand-in holding exactly the given paths. */
function fakeCaches(paths, { failKeys = false, failOpen = false, names = [dataCacheName()] } = {}) {
  return {
    async keys() {
      if (failKeys) throw new Error('keys unavailable');
      return names;
    },
    async open() {
      if (failOpen) throw new Error('open failed');
      return {
        async keys() {
          return paths.map((p) => ({ url: abs(p) }));
        },
      };
    },
  };
}

test('a known third missing is counted as missing, not as downloaded', async () => {
  const urls = quranUrls();
  const missing = urls.filter((_, i) => i % 3 === 0);
  const present = urls.filter((_, i) => i % 3 !== 0);
  const result = await probeOfflineGroups({ cacheStore: fakeCaches(present) });
  assert.equal(result.quran.total, urls.length);
  assert.equal(result.quran.present, urls.length - missing.length);
});

test('a compressed entry counts as present, because that is what was stored', async () => {
  const urls = quranUrls().slice(0, 10);
  const gzOnly = urls.map((u) => `${u}.gz`);
  const result = await probeOfflineGroups({ cacheStore: fakeCaches(gzOnly) });
  assert.equal(result.quran.present, 10);
});

test('an empty cache reports nothing present, it does not report success', async () => {
  const result = await probeOfflineGroups({ cacheStore: fakeCaches([]) });
  assert.equal(result.quran.present, 0);
  assert.equal(result.quran.total, quranUrls().length);
  assert.equal(result.mushaf.present, 0);
  assert.equal(result.mushaf.total, mushafUrls().length);
});

test('no Cache API means no result, so the row keeps what it had', async () => {
  assert.equal(await probeOfflineGroups({ cacheStore: null }), null);
  assert.equal(await probeOfflineGroups({ cacheStore: {} }), null);
});

test('keys() throwing means no result, not an empty device', async () => {
  const result = await probeOfflineGroups({ cacheStore: fakeCaches([], { failKeys: true }) });
  assert.equal(result, null);
});

test('a cache that cannot be opened means no result', async () => {
  const result = await probeOfflineGroups({ cacheStore: fakeCaches([], { failOpen: true }) });
  assert.equal(result, null);
});

test('a catalog that has not loaded leaves its row alone', async () => {
  const result = await probeOfflineGroups({ cacheStore: fakeCaches([]) });
  assert.equal('hadith' in result, false);
  assert.equal('tafsir' in result, false);
  assert.equal(groupUrlsFromCatalogs('hadith', {}), null);
  assert.equal(groupUrlsFromCatalogs('tafsir', { editions: [] }), null);
});

test('a loaded catalog makes the row measurable', async () => {
  const books = [{ id: 'bukhari' }, { id: 'muslim' }];
  const result = await probeOfflineGroups({ books, cacheStore: fakeCaches([]) });
  assert.deepEqual(result.hadith, { present: 0, total: 2 });
  assert.equal(groupUrlsFromCatalogs('hadith', { books }).length, 2);
});
