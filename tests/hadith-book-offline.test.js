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

const sanitizeOfflineStatus = (o) => sanitizeSettings({ offline: o }).offline;
const BOOKS = [
  { id: 'bukhari', name: { en: 'Bukhari' }, count: 7580, sectionCount: 97, bundled: false },
  { id: 'muslim', name: { en: 'Muslim' }, count: 3033, sectionCount: 56, bundled: false },
  { id: 'tirmidhi', name: { en: 'Tirmidhi' }, count: 3956, sectionCount: 49, bundled: false },
  { id: 'abudawud', name: { en: 'Abu Dawud' }, count: 5274, sectionCount: 43, bundled: false },
  { id: 'nawawi', name: { en: 'Nawawi' }, count: 42, sectionCount: 1, bundled: true },
];

let fetched = [];
let failing = new Set();
const realFetch = globalThis.fetch;
function stubFetch() {
  fetched = [];
  globalThis.fetch = async (url) => {
    const u = String(url);
    fetched.push(u);
    const headers = { 'Content-Type': 'application/json' };
    if ([...failing].some((f) => u.includes(f)))
      return new Response('{}', { status: 500, headers });
    const body = u.includes('index.json')
      ? { books: BOOKS.map((b) => ({ id: b.id })) }
      : { ok: true };
    return new Response(JSON.stringify(body), { status: 200, headers });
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

  test('download label shows the record count, never MB', () => {
    const html = renderHadith(readerState('bukhari'));
    assert.match(html, /7580 hadith|7,580 hadith/);
    assert.doesNotMatch(html, /\bMB\b/);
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

function gridState() {
  return { ...store.getState(), activeParams: {} };
}
function readerState(id) {
  return { ...store.getState(), activeParams: { id } };
}
process.on('exit', () => {
  globalThis.fetch = realFetch;
});
