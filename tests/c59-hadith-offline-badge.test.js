/**
 * tests/c59-hadith-offline-badge.test.js — C59.
 *
 * The hadith tile's "Offline ready" was decided from the stored rows alone,
 * and those rows record a FINISHED job. The same eviction CR-99 made visible on
 * the Offline screen therefore left the badge standing where the reader picks a
 * book. This file holds the badge to the caches: present -> ready, absent ->
 * the on-demand wording with Download and no removal, and a check that cannot
 * run leaves the stored row exactly as it was.
 */
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { actions, store } from '../js/core/state.js';
import { renderHadith } from '../js/views/hadith.js';
import {
  probeHadithBooks,
  maybeProbeHadithBooks,
  refreshHadithOfflineProbe,
} from '../js/app/offlineProbe.js';
import { hadithBookOfflineStatus } from '../js/domain/offline.js';
import { hadithBookCachedBytes } from '../js/app/offlineJobs.js';
import { removeBookConfirmMessage, canRemoveBook } from '../js/app/handlers/offline.js';
import { rt } from '../js/app/rt.js';
import { VIEWS, HADITH_BOOK_URL } from '../js/core/config.js';
import { validateHadithDoc } from '../js/services/hadith.js';
import { t } from '../js/core/i18n.js';
import { dataCacheName } from './helpers/dataCacheName.mjs';
import { formatBytes } from '../js/core/utils.js';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';

const BASE = 'https://offline.invalid/';
const abs = (p) => new URL(p, BASE).href;
const READY = en['hadith.offlineReady'];
const ON_DEMAND = en['hadith.onDemand'];

const BOOKS = [
  { id: 'bukhari', name: { en: 'Bukhari' }, count: 3, sectionCount: 2, bundled: false },
  { id: 'muslim', name: { en: 'Muslim' }, count: 3, sectionCount: 2, bundled: false },
  { id: 'nawawi', name: { en: 'Nawawi' }, count: 2, sectionCount: 1, bundled: true },
];

/** A book document the reader can render (the badge sits inside its header). */
function docFor(id) {
  return validateHadithDoc({
    id,
    sections: [{ id: '1', name: 'Faith', count: 2 }],
    hadiths: [
      { n: 1, b: '1', ar: 'الأول', en: 'First' },
      { n: 2, b: '1', ar: 'الثاني', en: 'Second' },
    ],
  });
}

/** A CacheStorage stand-in holding exactly the given paths. */
function fakeCaches(paths, { failKeys = false, failOpen = false } = {}) {
  return {
    async keys() {
      if (failKeys) throw new Error('keys unavailable');
      return [dataCacheName()];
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

/** Install a cache store for one test, restore whatever was there before. */
function withCaches(store_, fn) {
  const had = Object.prototype.hasOwnProperty.call(globalThis, 'caches');
  const previous = globalThis.caches;
  Object.defineProperty(globalThis, 'caches', {
    value: store_,
    configurable: true,
    writable: true,
  });
  return Promise.resolve(fn()).finally(() => {
    if (had) globalThis.caches = previous;
    else delete globalThis.caches;
  });
}

/** A state the hadith view can render, without touching the real store. */
function stateFor({ probe = null, offline = {}, params = {}, lang = 'en', docs = null } = {}) {
  const base = store.getState();
  return {
    ...base,
    settings: { ...base.settings, language: lang, offline },
    hadith: {
      ...base.hadith,
      index: { books: BOOKS },
      docs: docs || { bukhari: docFor('bukhari'), muslim: docFor('muslim') },
      errors: {},
    },
    hadithOfflineBooks: probe,
    activeParams: params,
  };
}

/** The one tile for a book, so an assertion cannot be satisfied by a neighbour. */
function tileOf(html, id) {
  const at = html.indexOf(`data-id="${id}"`);
  assert.ok(at > 0, `tile for ${id} is rendered`);
  const start = html.lastIndexOf('<div class="category-tile-wrap">', at);
  const end = html.indexOf('</a>', at);
  return html.slice(start === -1 ? at : start, end === -1 ? at + 2000 : end);
}

// The badge element itself, not the word "Offline" - the English ready label is
// literally "Offline", which also appears in the shell's navigation.
const isReady = (fragment) => fragment.includes('<span class="hadith-tile__badge">');
const isOnDemand = (fragment) => fragment.includes('hadith-tile__badge--ondemand');

describe('probeHadithBooks: what the caches hold, per book', () => {
  test('a plain entry counts as present', async () => {
    const probe = await probeHadithBooks({
      books: BOOKS,
      cacheStore: fakeCaches([HADITH_BOOK_URL('bukhari')]),
    });
    assert.equal(probe.bukhari, true);
    assert.equal(probe.muslim, false);
  });

  test('a .gz-only entry counts as present, because that is what compressed mode stores', async () => {
    const probe = await probeHadithBooks({
      books: BOOKS,
      cacheStore: fakeCaches([`${HADITH_BOOK_URL('muslim')}.gz`]),
    });
    assert.equal(probe.muslim, true, 'the compressed spelling is the book');
    assert.equal(probe.bukhari, false);
  });

  test('a bundled book is left out of the map: its badge is not a cache question', async () => {
    const probe = await probeHadithBooks({
      books: BOOKS,
      cacheStore: fakeCaches([HADITH_BOOK_URL('bukhari')]),
    });
    assert.equal('nawawi' in probe, false);
  });

  test('no Cache API means no answer at all', async () => {
    assert.equal(await probeHadithBooks({ books: BOOKS, cacheStore: null }), null);
  });

  test('a cache that throws means no answer, not "nothing is present"', async () => {
    assert.equal(
      await probeHadithBooks({ books: BOOKS, cacheStore: fakeCaches([], { failKeys: true }) }),
      null
    );
    assert.equal(
      await probeHadithBooks({ books: BOOKS, cacheStore: fakeCaches([], { failOpen: true }) }),
      null
    );
  });
});

describe('the badge on both surfaces', () => {
  test('present: Offline ready on the tile and on the book page, with removal offered', () => {
    const state = stateFor({ probe: { bukhari: true, muslim: false } });
    const grid = renderHadith(state);
    assert.ok(isReady(tileOf(grid, 'bukhari')), 'the tile says Offline ready');
    const page = renderHadith({ ...state, activeParams: { id: 'bukhari' } });
    assert.ok(isReady(page), 'the book page says Offline ready');
    assert.match(page, /data-action="offline-remove-book"/, 'a present book can be removed');
  });

  test('absent: the on-demand wording and Download, and no removal offered', () => {
    const state = stateFor({ probe: { bukhari: true, muslim: false } });
    const grid = renderHadith(state);
    assert.ok(isOnDemand(tileOf(grid, 'muslim')), 'the tile says it loads on first open');
    const page = renderHadith({ ...state, activeParams: { id: 'muslim' } });
    // The book page carries the control, not the tile badge: absent means the
    // download action, and never the ready badge it used to stand on.
    assert.equal(isReady(page), false, 'the book page drops the ready badge');
    assert.match(page, /data-action="offline-download-book" data-book-id="muslim"/);
    assert.doesNotMatch(page, /data-action="offline-remove-book"/, 'nothing to remove is offered');
  });

  test('gone but the row says done: renders exactly as absent (the defect)', () => {
    const offline = {
      'hadith:bukhari': { done: 1, total: 1, at: '2026-12-01T10:00:00.000Z' },
    };
    const state = stateFor({ probe: { bukhari: false }, offline });
    const grid = renderHadith(state);
    assert.ok(
      isOnDemand(tileOf(grid, 'bukhari')),
      'the stored row no longer buys the badge: the file is gone'
    );
    const page = renderHadith({ ...state, activeParams: { id: 'bukhari' } });
    assert.equal(isReady(page), false, 'the book page stops claiming it is offline');
    assert.match(page, /data-action="offline-download-book" data-book-id="bukhari"/);
    assert.doesNotMatch(page, /data-action="offline-remove-book"/, 'nothing is left to remove');
  });

  test('a check that cannot run leaves the stored row exactly as it was', () => {
    const offline = { 'hadith:bukhari': { done: 1, total: 1, at: '2026-12-01T10:00:00.000Z' } };
    const state = stateFor({ probe: null, offline });
    assert.ok(isReady(tileOf(renderHadith(state), 'bukhari')), 'the row still says offline');
    assert.ok(
      isOnDemand(tileOf(renderHadith(state), 'muslim')),
      'and a book with no row is still on demand'
    );
  });

  test('a bundled book is unchanged in every case', () => {
    for (const probe of [null, { nawawi: false }, { nawawi: true }]) {
      const state = stateFor({ probe });
      assert.ok(isReady(tileOf(renderHadith(state), 'nawawi')), `bundled book with probe ${probe}`);
      assert.equal(
        hadithBookOfflineStatus(BOOKS[2], { offline: {}, probe }),
        'ready',
        'bundled is precached, so the probe never overrides it'
      );
    }
  });

  test('the tile and the book page render the same state for the same book', () => {
    for (const present of [true, false]) {
      const state = stateFor({ probe: { bukhari: present } });
      const tile = tileOf(renderHadith(state), 'bukhari');
      const page = renderHadith({ ...state, activeParams: { id: 'bukhari' } });
      assert.equal(isReady(tile), isReady(page), `present=${present}: both surfaces agree`);
    }
  });

  test('both languages read the same decision, with their own existing strings', () => {
    const state = stateFor({ probe: { bukhari: false }, lang: 'ar' });
    const grid = renderHadith(state);
    const tile = tileOf(grid, 'bukhari');
    assert.ok(tile.includes(ar['hadith.onDemand']), 'Arabic on-demand wording');
    assert.ok(isOnDemand(tile), 'the on-demand badge class');
    assert.equal(isReady(tile), false);
  });
});

describe('removal pricing', () => {
  test('a present book whose responses carry no length is not priced at nothing', async () => {
    const store_ = {
      async keys() {
        return [dataCacheName()];
      },
      async open() {
        return {
          async keys() {
            return [{ url: abs(HADITH_BOOK_URL('bukhari')) }];
          },
          async match() {
            return { blob: async () => ({ size: undefined }) }; // no length metadata
          },
        };
      },
    };
    store.dispatch(actions.setHadithIndex({ books: BOOKS }));
    await withCaches(store_, async () => {
      const bytes = await hadithBookCachedBytes('bukhari');
      assert.equal(bytes, 0, 'the size is unknown, not invented');
      const copy = removeBookConfirmMessage(bytes, 'en', 'Bukhari');
      assert.equal(
        copy,
        t('offline.removeBookConfirmNoSize', 'en', { book: 'Bukhari', size: null })
      );
      assert.equal(/\d/.test(copy), false, 'the unpriced copy names no size at all');
      assert.match(copy, /downloaded text goes/, 'and it does not claim there is nothing to free');
    });
  });

  test('a present book with a measured size is priced', () => {
    const copy = removeBookConfirmMessage(4096, 'en', 'Bukhari');
    assert.equal(
      copy,
      t('offline.removeBookConfirm', 'en', { book: 'Bukhari', size: formatBytes(4096, 'en') })
    );
    assert.match(copy, /About 4 KB will be freed/);
  });
});

describe('the removal guard reads the same decision', () => {
  const guardState = ({ probe = null, offline = {} } = {}) => ({
    ...store.getState(),
    settings: { ...store.getState().settings, offline },
    hadith: { ...store.getState().hadith, index: { books: BOOKS } },
    hadithOfflineBooks: probe,
    offlineJobs: { running: false },
  });

  test('a book the cache holds is removable even with no stored row', () => {
    assert.equal(canRemoveBook(guardState({ probe: { bukhari: true } }), 'bukhari'), true);
  });

  test('a book the cache no longer holds is not removable, row or no row', () => {
    const offline = { 'hadith:bukhari': { done: 1, total: 1, at: '2026-12-01T10:00:00.000Z' } };
    assert.equal(
      canRemoveBook(guardState({ probe: { bukhari: false }, offline }), 'bukhari'),
      false
    );
  });

  test('an unknown check falls back to the row, and a batch says no', () => {
    const offline = { 'hadith:bukhari': { done: 1, total: 1, at: '2026-12-01T10:00:00.000Z' } };
    assert.equal(canRemoveBook(guardState({ probe: null, offline }), 'bukhari'), true);
    const busy = { ...guardState({ probe: { bukhari: true } }), offlineJobs: { running: true } };
    assert.equal(canRemoveBook(busy, 'bukhari'), false);
  });

  test('a bundled book is never removable', () => {
    assert.equal(canRemoveBook(guardState({ probe: { nawawi: true } }), 'nawawi'), false);
  });
});

describe('the answer follows the cache', () => {
  beforeEach(() => {
    rt.hadithOfflineProbeStarted = false;
    store.dispatch(actions.setHadithIndex({ books: BOOKS }));
    store.dispatch(actions.navigate(VIEWS.HADITH, {}));
  });

  afterEach(() => {
    rt.hadithOfflineProbeStarted = false;
  });

  test('one read per entry to the view, not one per tile', async () => {
    let opens = 0;
    const counting = {
      async keys() {
        return [dataCacheName()];
      },
      async open() {
        opens += 1;
        return {
          async keys() {
            return [{ url: abs(HADITH_BOOK_URL('bukhari')) }];
          },
        };
      },
    };
    await withCaches(counting, async () => {
      maybeProbeHadithBooks(store.getState());
      await new Promise((resolve) => setTimeout(resolve, 20));
      maybeProbeHadithBooks(store.getState());
      await new Promise((resolve) => setTimeout(resolve, 20));
      assert.equal(opens, 1, 'a grid of tiles costs one cache read, not one per book');
      assert.equal(store.getState().hadithOfflineBooks.bukhari, true);
    });
  });

  test('the check waits for the catalogue instead of answering from an empty one', async () => {
    let opens = 0;
    const counting = {
      async keys() {
        return [dataCacheName()];
      },
      async open() {
        opens += 1;
        return {
          async keys() {
            return [{ url: abs(HADITH_BOOK_URL('bukhari')) }];
          },
        };
      },
    };
    await withCaches(counting, async () => {
      const base = store.getState();
      maybeProbeHadithBooks({
        ...base,
        activeView: VIEWS.HADITH,
        hadith: { ...base.hadith, index: null },
      });
      await new Promise((resolve) => setTimeout(resolve, 20));
      assert.equal(opens, 0, 'no catalogue, no read');
      assert.equal(
        rt.hadithOfflineProbeStarted,
        false,
        'and the latch stays open, so the answer is not an empty map for the visit'
      );
      maybeProbeHadithBooks(store.getState());
      await new Promise((resolve) => setTimeout(resolve, 20));
      assert.equal(opens, 1, 'the catalogue arrived, so the read runs');
      assert.equal(store.getState().hadithOfflineBooks.bukhari, true);
    });
  });

  test('leaving the view lets the next entry read again', async () => {
    await withCaches(fakeCaches([]), async () => {
      maybeProbeHadithBooks(store.getState());
      await new Promise((resolve) => setTimeout(resolve, 20));
      assert.equal(store.getState().hadithOfflineBooks.bukhari, false);
      store.dispatch(actions.navigate(VIEWS.HOME, {}));
      maybeProbeHadithBooks(store.getState());
      assert.equal(rt.hadithOfflineProbeStarted, false, 'the guard resets off the view');
    });
  });

  test('after a download or a removal completes, the same read updates the badge', async () => {
    const state = () => store.getState();
    // Present first: the badge says ready.
    await withCaches(fakeCaches([HADITH_BOOK_URL('bukhari')]), async () => {
      await refreshHadithOfflineProbe();
      const ready = renderHadith({ ...state(), activeParams: { id: 'bukhari' } });
      assert.ok(isReady(ready), 'the book page follows the cache: present');
    });
    // The entry is gone (removal, or an eviction): one more read, same page.
    await withCaches(fakeCaches([]), async () => {
      await refreshHadithOfflineProbe();
      const gone = renderHadith({ ...state(), activeParams: { id: 'bukhari' } });
      assert.equal(isReady(gone), false, 'the book page follows the cache: gone');
      assert.match(gone, /data-action="offline-download-book" data-book-id="bukhari"/);
    });
  });

  test('outside the hadith view the refresh does nothing', async () => {
    store.dispatch(actions.navigate(VIEWS.HOME, {}));
    const before = store.getState().hadithOfflineBooks;
    const result = await withCaches(fakeCaches([HADITH_BOOK_URL('bukhari')]), () =>
      refreshHadithOfflineProbe()
    );
    assert.equal(result, null);
    assert.equal(store.getState().hadithOfflineBooks, before, 'no probe ran off the view');
  });
});
