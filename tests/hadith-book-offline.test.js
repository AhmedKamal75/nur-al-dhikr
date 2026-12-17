/**
 * tests/hadith-book-offline.test.js — C38 (v5.17.221): download ONE hadith
 * book offline through the existing runOfflineBatch runner.
 * Drives the REAL click handler, the real global store and real renderers;
 * only globalThis.fetch is stubbed (to record URLs and fail chosen ones).
 */
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { actions, store } from '../js/core/state.js';
import { clickHandlers } from '../js/app/handlers/offline.js';
import { rt } from '../js/app/rt.js';
import { runOfflineBatch } from '../js/app/offlineJobs.js';
import { renderHadith } from '../js/views/hadith.js';
import { sanitizeSettings } from '../js/core/config/sanitize.js';
import { HADITH_BOOK_ROW_RE, hadithBookJob, hadithBookOfflineState } from '../js/domain/offline.js';
import { hadithBookCachedBytes, removeHadithBook } from '../js/app/offlineJobs.js';
import { formatBytes } from '../js/core/utils.js';

const sanitizeOfflineStatus = (o) => sanitizeSettings({ offline: o }).offline;
const BOOKS = [
  {
    id: 'bukhari',
    name: { en: 'Bukhari' },
    count: 7580,
    sectionCount: 97,
    bundled: false,
    size: 12966431,
  },
  { id: 'muslim', name: { en: 'Muslim' }, count: 3033, sectionCount: 56, bundled: false },
  { id: 'tirmidhi', name: { en: 'Tirmidhi' }, count: 3956, sectionCount: 49, bundled: false },
  { id: 'abudawud', name: { en: 'Abu Dawud' }, count: 5274, sectionCount: 43, bundled: false },
  { id: 'nawawi', name: { en: 'Nawawi' }, count: 42, sectionCount: 1, bundled: true },
];

let fetched = [];
let failing = new Set();
const realFetch = globalThis.fetch;

/**
 * (CR-99) A minimal Cache Storage.
 *
 * The batch now writes its row from what the cache holds, not from the request
 * tally: a fetch that resolves is not proof the file persisted. So the stub
 * fetch has to put what it fetched where the worker would, or the row would
 * honestly say nothing is on the device - which is the behaviour this file
 * exists to rule out.
 */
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
  fetched = [];
  const cacheStore = makeCaches();
  globalThis.caches = cacheStore;
  globalThis.fetch = async (url) => {
    const u = String(url);
    fetched.push(u);
    const headers = { 'Content-Type': 'application/json' };
    if ([...failing].some((f) => u.includes(f)))
      return new Response('{}', { status: 500, headers });
    const body = u.includes('index.json')
      ? { books: BOOKS.map((b) => ({ id: b.id })) }
      : { ok: true };
    const response = new Response(JSON.stringify(body), { status: 200, headers });
    const cache = await cacheStore.open('nur-al-dhikr-test-data');
    await cache.put(u, response.clone());
    return response;
  };
}
const settle = () => new Promise((r) => setTimeout(r, 60));
const offline = () => store.getState().settings.offline || {};

beforeEach(() => {
  failing = new Set();
  stubFetch();
  rt.offlineBatchCancelled = false;
  store.dispatch(actions.setHadithIndex({ books: BOOKS }));
  store.dispatch(actions.updateSettings({ offline: {}, language: 'en' }));
  store.dispatch(
    actions.setOfflineProgress({ running: false, group: null, done: 0, total: 0, failed: 0 })
  );
});

describe('C38 one hadith book offline', () => {
  test('caches only that book URL and records only its own row', async () => {
    clickHandlers['offline-download-book']({ bookId: 'bukhari' });
    await settle();
    assert.equal(fetched.length, 1);
    assert.match(fetched[0], /data\/hadith\/bukhari\.json(\.gz)?$/);
    assert.deepEqual(Object.keys(offline()), ['hadith:bukhari']);
    assert.equal(offline()['hadith:bukhari'].done, 1);
    assert.equal(offline().hadith, undefined, 'group row never written');
  });

  test('unknown or hostile book id starts nothing', async () => {
    clickHandlers['offline-download-book']({ bookId: '../../etc' });
    clickHandlers['offline-download-book']({ bookId: 'nope' });
    clickHandlers['offline-download-book']({});
    await settle();
    assert.equal(fetched.length, 0);
    assert.deepEqual(offline(), {});
  });

  test('a failing book is not done and never marks the group done', async () => {
    failing.add('tirmidhi');
    clickHandlers['offline-download-book']({ bookId: 'tirmidhi' });
    await settle();
    assert.equal(hadithBookOfflineState(offline(), 'tirmidhi'), 'partial');
    assert.equal(offline()['hadith:tirmidhi'].done, 0);
    assert.equal(offline().hadith, undefined);
    assert.ok(!renderHadith(gridState()).includes('hadith-badge--offline-tirmidhi'));
  });

  test('Stop (real handler) flags the running book job, which then ends cleanly', async () => {
    let release;
    const gate = new Promise((r) => (release = r));
    const inner = globalThis.fetch;
    globalThis.fetch = async (url) => {
      await gate;
      return inner(url);
    };
    clickHandlers['offline-download-book']({ bookId: 'abudawud' });
    await settle();
    assert.equal(store.getState().offlineJobs.running, true);
    assert.equal(store.getState().offlineJobs.group, 'hadith:abudawud');
    clickHandlers['offline-stop']();
    assert.equal(rt.offlineBatchCancelled, true, 'stop flags the runner');
    release();
    await settle();
    assert.equal(store.getState().offlineJobs.running, false);
    assert.equal(rt.offlineBatchCancelled, false, 'flag reset after the run');
    assert.equal(offline().hadith, undefined, 'group row untouched');
    assert.deepEqual(
      Object.keys(offline()).filter((k) => k !== 'hadith:abudawud'),
      []
    );
  });

  test('group job still writes group rows, not book rows', async () => {
    clickHandlers['offline-download-group']({ group: 'hadith' });
    await settle();
    assert.equal(offline().hadith.total, BOOKS.length, 'group row covers every book');
    assert.equal(offline().hadith.done, BOOKS.length);
    assert.ok(!Object.keys(offline()).some((k) => k.startsWith('hadith:')));
  });

  test('a running book job renders progress and Stop on that book only', () => {
    store.dispatch(
      actions.setOfflineProgress({
        running: true,
        group: 'hadith:bukhari',
        done: 0,
        total: 1,
        failed: 0,
      })
    );
    const html = renderHadith(readerState('bukhari'));
    assert.match(html, /data-action="offline-stop"/);
    const other = renderHadith(readerState('muslim'));
    assert.doesNotMatch(other, /data-action="offline-stop"/);
    assert.match(other, /data-action="offline-download-book"[^>]*disabled/);
  });

  // (v5.17.298, C83) the rule moved: the label states the MEASURED size from
  // the index, which is what the tap costs, and never the record count dressed
  // up as a size. The old rule ("never MB") existed because there was no real
  // number to show; there is one now, and inventing it is still forbidden.
  test('download label states the measured size, never the record count', () => {
    const html = renderHadith(readerState('bukhari'));
    const size = formatBytes(12966431, 'en');
    assert.match(html, new RegExp(`Download for offline · ${size.replace('.', '\\.')}`));
    assert.doesNotMatch(html, /Download for offline · 7,?580/);
  });

  test('badge: done book shows offline, sibling does not, bundled keeps its own', async () => {
    clickHandlers['offline-download-book']({ bookId: 'bukhari' });
    await settle();
    const html = renderHadith(gridState());
    const tile = (id) =>
      html.split('category-tile-wrap').find((s) => s.includes(`/${id}`) || s.includes(`"${id}"`)) ||
      '';
    assert.match(tile('bukhari'), /Offline/);
    assert.doesNotMatch(tile('muslim'), />\s*Offline\s*</);
    assert.doesNotMatch(
      renderHadith(readerState('bukhari')),
      /data-action="offline-download-book"/
    );
  });

  test('runner refuses a job whose key is a group row or hostile, or whose urls are not strings', async () => {
    await runOfflineBatch([{ key: 'hadith', urls: ['data/hadith/muslim.json'] }]);
    await runOfflineBatch([{ key: 'hadith:../x', urls: ['data/hadith/muslim.json'] }]);
    await runOfflineBatch([{ key: 'hadith:muslim', urls: [42] }]);
    await runOfflineBatch([{ key: 'hadith:muslim', urls: [] }]);
    await runOfflineBatch([null]);
    await settle();
    assert.equal(fetched.length, 0);
    assert.deepEqual(offline(), {});
  });

  test('a finished group row counts every book as offline: badge, no download button', () => {
    store.dispatch(actions.updateSettings({ offline: { hadith: { done: 8, total: 8, at: 1 } } }));
    assert.equal(hadithBookOfflineState(offline(), 'muslim'), 'done');
    assert.doesNotMatch(renderHadith(readerState('muslim')), /offline-download-book/);
    assert.doesNotMatch(renderHadith(gridState()), /offline-download-book/);
  });

  test('bundled books never get a download control; other tiles do', () => {
    assert.doesNotMatch(renderHadith(readerState('nawawi')), /offline-download-book/);
    const grid = renderHadith(gridState());
    assert.match(grid, /data-action="offline-download-book" data-book-id="muslim"/);
    assert.doesNotMatch(
      grid,
      /data-book-id="nawawi"[^>]*offline-download-book|offline-download-book" data-book-id="nawawi"/
    );
  });

  test('real runner names the solo book job at once, so Stop renders during the run', async () => {
    let release;
    const gate = new Promise((r) => (release = r));
    const inner = globalThis.fetch;
    globalThis.fetch = async (url) => {
      await gate;
      return inner(url);
    };
    clickHandlers['offline-download-book']({ bookId: 'muslim' });
    await settle();
    assert.equal(store.getState().offlineJobs.group, 'hadith:muslim');
    assert.match(renderHadith(readerState('muslim')), /data-action="offline-stop"/);
    assert.match(renderHadith(gridState()), /data-action="offline-stop"/);
    release();
    await settle();
    assert.doesNotMatch(renderHadith(readerState('muslim')), /data-action="offline-stop"/);
  });

  test('a partial group row (5 of 10) does not mark any book offline', () => {
    assert.equal(
      hadithBookOfflineState({ hadith: { done: 5, total: 10, at: 1 } }, 'muslim'),
      'none'
    );
    assert.equal(
      hadithBookOfflineState({ hadith: { done: 10, total: 10, at: 1 } }, 'muslim'),
      'done'
    );
  });

  test('sanitize accepts hadith:<id>, drops hostile keys; regexes agree', () => {
    const row = { done: 1, total: 1, at: 5 };
    const out = sanitizeOfflineStatus({
      'hadith:bukhari': row,
      'hadith:../x': row,
      'hadith:': row,
      __proto__x: row,
      hadith: row,
    });
    assert.ok(out['hadith:bukhari']);
    assert.ok(out.hadith);
    assert.equal(out['hadith:../x'], undefined);
    assert.equal(out['hadith:'], undefined);
    for (const k of [
      'hadith:a',
      'hadith:A',
      'hadith:a_b',
      'hadith:' + 'a'.repeat(41),
      'tafsir:a',
    ]) {
      assert.equal(Boolean(sanitizeOfflineStatus({ [k]: row })[k]), HADITH_BOOK_ROW_RE.test(k), k);
    }
  });

  test('hadithBookJob rejects ids outside the catalog', () => {
    assert.equal(hadithBookJob(BOOKS, 'zzz'), null);
    assert.deepEqual(hadithBookJob(BOOKS, 'muslim').urls, ['data/hadith/muslim.json']);
  });
});

/* ------------------------------------------------------------------ */
/* C45 (v5.17.251): remove ONE book, the way it was added              */
/* ------------------------------------------------------------------ */

/**
 * A CacheStorage stand-in shaped like the real one for the two calls the
 * removal path makes: keys() then open() per cache, and match/delete per
 * entry. Seeded as if the download had already written the book.
 */
function stubCaches(seed = {}) {
  const store = new Map();
  for (const [name, urls] of Object.entries(seed)) {
    const entries = new Map();
    for (const [url, size] of Object.entries(urls)) {
      // (v5.17.299) The body is the size it claims, because that is what a
      // cache holds: the removal path now measures the stored body rather than
      // the content-length header, since for a gzip-served file the header is
      // the compressed transfer length and the cache keeps the decoded bytes.
      // A one-byte body claiming 900 would be a fixture lying about the thing
      // under test.
      entries.set(
        url,
        new Response('x'.repeat(size), {
          status: 200,
          headers: { 'content-length': String(size) },
        })
      );
    }
    store.set(name, entries);
  }
  const api = {
    keys: async () => [...store.keys()],
    open: async (name) => {
      if (!store.has(name)) store.set(name, new Map());
      const entries = store.get(name);
      return {
        match: async (url) => entries.get(String(url)),
        delete: async (url) => entries.delete(String(url)),
        keys: async () => [...entries.keys()],
        put: async (url, res) => entries.set(String(url), res),
      };
    },
    delete: async (name) => store.delete(name),
  };
  globalThis.caches = api;
  return store;
}
const DATA = 'nur-al-dhikr-v9.9.9-data';
const has = (store, cache, url) => (store.get(cache) || new Map()).has(url);
const downloaded = (id, at = 1) => ({ [`hadith:${id}`]: { done: 1, total: 1, at } });

describe('C45 remove one hadith book', () => {
  let cacheStore;

  /** Put the named books' files in the seeded data cache, as a download would. */
  function seedBookFiles(...ids) {
    const entries = cacheStore.get(DATA);
    for (const id of ids) {
      entries.set(
        `data/hadith/${id}.json`,
        new Response('x', { status: 200, headers: { 'content-length': '120' } })
      );
    }
  }
  beforeEach(() => {
    cacheStore = stubCaches({
      [DATA]: {
        'data/hadith/index.json': 40,
        'data/hadith/bukhari.json': 900,
        'data/hadith/muslim.json': 700,
      },
    });
  });

  test('removes that book entry and row, and leaves the sibling book alone', async () => {
    store.dispatch(
      actions.updateSettings({ offline: { ...downloaded('bukhari'), ...downloaded('muslim') } })
    );
    const res = await removeHadithBook('bukhari');
    assert.equal(res.removed, true);
    assert.equal(res.bytes, 900, 'reports the bytes the entry held');
    assert.equal(has(cacheStore, DATA, 'data/hadith/bukhari.json'), false);
    assert.equal(has(cacheStore, DATA, 'data/hadith/muslim.json'), true, 'sibling survives');
    assert.equal(has(cacheStore, DATA, 'data/hadith/index.json'), true, 'index survives');
    assert.deepEqual(Object.keys(offline()), ['hadith:muslim']);
    assert.equal(hadithBookOfflineState(offline(), 'bukhari'), 'none');
    assert.equal(hadithBookOfflineState(offline(), 'muslim'), 'done');
  });

  test('a book that is not downloaded is a silent no-op: no rows, no bytes, no deletion', async () => {
    const before = { ...offline() };
    const res = await removeHadithBook('muslim');
    assert.equal(res.removed, false);
    assert.equal(res.reason, 'not-downloaded');
    assert.equal(res.bytes, 0);
    assert.deepEqual(offline(), before);
    assert.equal(has(cacheStore, DATA, 'data/hadith/muslim.json'), true);
  });

  test('the click handler on a book that is not downloaded opens nothing and changes nothing', async () => {
    // The dialog path needs a DOM; if the guard ever stops returning early the
    // handler throws here instead of quietly opening a confirm for a book that
    // has nothing to remove. That is the assertion, not the absence of a throw.
    assert.equal(typeof globalThis.document, 'undefined', 'this test relies on having no DOM');
    const before = { ...offline() };
    await clickHandlers['offline-remove-book']({ bookId: 'muslim' });
    assert.deepEqual(offline(), before);
  });

  test('a group row that claimed the whole corpus loses exactly the one missing file', async () => {
    seedBookFiles('tirmidhi', 'abudawud', 'nawawi'); // the stub catalog's five books, all cached
    store.dispatch(
      actions.updateSettings({
        offline: { hadith: { done: 5, total: 5, at: 1 }, ...downloaded('bukhari') },
      })
    );
    await removeHadithBook('bukhari');
    assert.equal(offline().hadith.total, 5);
    assert.equal(offline().hadith.done, 4, 'the group no longer claims the missing file');
    assert.equal(offline()['hadith:bukhari'], undefined);
    assert.equal(hadithBookOfflineState(offline(), 'bukhari'), 'none');
    assert.equal(
      hadithBookOfflineState(offline(), 'muslim'),
      'none',
      'a partial group marks no book'
    );
  });

  test('a partial group row is recounted, not left claiming a file that is gone', async () => {
    store.dispatch(
      actions.updateSettings({
        offline: { hadith: { done: 2, total: 5, at: 1 }, ...downloaded('bukhari') },
      })
    );
    await removeHadithBook('bukhari');
    assert.deepEqual(offline().hadith, { done: 1, total: 5, at: offline().hadith.at });
    assert.ok(offline().hadith.at > 1, 'the row records when it was last true');
  });

  test('a row that over-claimed is corrected by the measurement, not decremented', async () => {
    // The row says every file is here, the cache holds two of the five. A
    // decrement would leave 4; the count says 1 once bukhari goes.
    store.dispatch(
      actions.updateSettings({
        offline: { hadith: { done: 5, total: 5, at: 1 }, ...downloaded('bukhari') },
      })
    );
    await removeHadithBook('bukhari');
    assert.equal(offline().hadith.done, 1);
    assert.equal(offline().hadith.total, 5);
  });

  test('condition 1: notes, bookmarks and the place in the book all survive', async () => {
    store.dispatch(actions.updateSettings({ offline: downloaded('bukhari') }));
    store.dispatch(actions.setHadithNote('bukhari:1', 'my note'));
    store.dispatch(actions.toggleHadithBookmark('bukhari', 2));
    store.dispatch(actions.setHadithLast('bukhari', 7));
    const notesBefore = { ...store.getState().hadithNotes };
    const marksBefore = [...store.getState().hadithBookmarks];
    const posBefore = { ...store.getState().lastPosition.hadith };
    assert.ok(Object.keys(notesBefore).length > 0, 'the note was written');
    assert.ok(marksBefore.length > 0, 'the bookmark was written');
    await removeHadithBook('bukhari');
    assert.deepEqual(store.getState().hadithNotes, notesBefore);
    assert.deepEqual(store.getState().hadithBookmarks, marksBefore);
    assert.deepEqual(store.getState().lastPosition.hadith, posBefore);
  });

  test('a batch that starts while the confirmation is open stops the removal', async () => {
    store.dispatch(actions.updateSettings({ offline: downloaded('bukhari') }));
    store.dispatch(
      actions.setOfflineProgress({ running: true, group: null, done: 1, total: 9, failed: 0 })
    );
    const res = await removeHadithBook('bukhari');
    assert.equal(res.removed, false);
    assert.equal(res.reason, 'busy');
    assert.equal(has(cacheStore, DATA, 'data/hadith/bukhari.json'), true, 'nothing deleted');
    assert.deepEqual(Object.keys(offline()), ['hadith:bukhari'], 'row untouched');
  });

  test('the measured bytes are 0 when the entry is already gone, and the row still goes', async () => {
    cacheStore.get(DATA).delete('data/hadith/bukhari.json');
    store.dispatch(actions.updateSettings({ offline: downloaded('bukhari') }));
    const res = await removeHadithBook('bukhari');
    assert.equal(res.removed, true);
    assert.equal(res.bytes, 0);
    assert.deepEqual(offline(), {});
  });

  test('the control renders only for a downloaded book, on the tile and on the book page', async () => {
    clickHandlers['offline-download-book']({ bookId: 'bukhari' });
    await settle();
    const grid = renderHadith(gridState());
    assert.match(grid, /data-action="offline-remove-book" data-book-id="bukhari"/);
    assert.doesNotMatch(grid, /data-action="offline-remove-book" data-book-id="muslim"/);
    assert.match(renderHadith(readerState('bukhari')), /data-action="offline-remove-book"/);
    assert.doesNotMatch(renderHadith(readerState('muslim')), /data-action="offline-remove-book"/);
    assert.doesNotMatch(renderHadith(readerState('nawawi')), /data-action="offline-remove-book"/);
  });

  test('the control is disabled while a batch owns the cache', async () => {
    store.dispatch(actions.updateSettings({ offline: downloaded('bukhari') }));
    store.dispatch(
      actions.setOfflineProgress({ running: true, group: null, done: 1, total: 9, failed: 0 })
    );
    assert.match(
      renderHadith(readerState('bukhari')),
      /data-action="offline-remove-book"[^>]*disabled/
    );
  });
});

function gridState() {
  return { ...store.getState(), activeParams: {} };
}
function readerState(id) {
  return { ...store.getState(), activeParams: { id } };
}
process.on('exit', () => {
  globalThis.fetch = realFetch;
});
