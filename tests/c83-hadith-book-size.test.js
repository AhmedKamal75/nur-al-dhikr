/**
 * tests/c83-hadith-book-size.test.js — (v5.17.298, C83) a reader is told what
 * a hadith book costs before the tap that spends it.
 *
 * The size line hangs off bookOfflineReady, so the removal case falls out of
 * the same predicate as the download case rather than needing its own flag.
 * Everything here renders the real view; only the state is built by hand.
 */
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { actions, store } from '../js/core/state.js';
import { renderHadith } from '../js/views/hadith.js';
import { formatBytes } from '../js/core/utils.js';

const BOOKS = [
  {
    id: 'bukhari',
    name: { en: 'Sahih al-Bukhari' },
    author: { en: 'al-Bukhari' },
    blurb: { en: 'The most authentic book after the Qur’an.' },
    count: 7580,
    sectionCount: 98,
    bundled: false,
    order: 1,
    file: 'data/hadith/bukhari.json',
    size: 12966431,
  },
  {
    id: 'nawawi',
    name: { en: 'Forty Hadith of an-Nawawi' },
    author: { en: 'an-Nawawi' },
    blurb: { en: 'Forty-two foundational hadith.' },
    count: 42,
    sectionCount: 1,
    bundled: true,
    order: 3,
    file: 'data/hadith/nawawi.json',
    size: 75789,
  },
];

const SIZE = formatBytes(12966431, 'en'); // "12.4 MB" — the app's one convention
const BUNDLED_SIZE = formatBytes(75789, 'en');

const state = (over = {}) => ({
  activeParams: {},
  settings: store.getState().settings,
  hadith: { index: { books: BOOKS }, docs: {}, errors: {} },
  offlineJobs: { running: false, group: null, done: 0, total: 0 },
  ...over,
});
const grid = (over = {}) => state(over);
const reader = (id, over = {}) => state({ activeParams: { id }, ...over });
const download = (id) => ({ [`hadith:${id}`]: { done: 1, total: 1, at: 1 } });

beforeEach(() => {
  store.dispatch(actions.updateSettings({ offline: {}, language: 'en' }));
});

describe('C83 what a hadith book costs', () => {
  test('a tile states the size before the tap, and the download control carries it', () => {
    const html = renderHadith(grid());
    assert.match(
      html,
      new RegExp(`hadith-tile__count[^<]*· ${SIZE.replace('.', '\\.')}`),
      'the tile meta line ends with the size'
    );
    assert.match(
      html,
      new RegExp(`Download for offline · ${SIZE.replace('.', '\\.')}`),
      'the control names what the tap costs'
    );
  });

  test('the size leaves the tile once the book is on the device, and comes back after a removal', () => {
    store.dispatch(actions.updateSettings({ offline: download('bukhari') }));
    const offlineHtml = renderHadith(grid());
    assert.ok(!offlineHtml.includes(SIZE), 'a downloaded book states no size');
    assert.doesNotMatch(offlineHtml, /offline-download-book/, 'and offers no download control');

    store.dispatch(actions.updateSettings({ offline: {} }));
    const backHtml = renderHadith(grid());
    assert.ok(backHtml.includes(SIZE), 'the size returns when the book is gone from the device');
  });

  test('a bundled book never states a size', () => {
    const html = renderHadith(grid());
    assert.ok(!html.includes(BUNDLED_SIZE), 'nawawi is 74 KB and a size line there is noise');
  });

  test('a book that is loading names itself and its size instead of a bare shimmer', () => {
    const html = renderHadith(reader('bukhari'));
    assert.match(html, new RegExp(`Loading Sahih al-Bukhari · ${SIZE.replace('.', '\\.')}`));
  });

  test('the failed state is unchanged: its own message and Retry, and no size line', () => {
    const html = renderHadith(
      reader('bukhari', {
        hadith: { index: { books: BOOKS }, docs: {}, errors: { bukhari: 'boom' } },
      })
    );
    assert.match(html, /data-action="hadith-retry"/, 'Retry stays');
    assert.doesNotMatch(html, /Loading /, 'the loading line must not appear in the failed state');
  });
});
