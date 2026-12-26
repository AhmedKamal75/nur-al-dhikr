/**
 * tests/mushaf-bookmark-anchor.test.js — 2026-12-26, the reader's place
 * survives repagination.
 *
 * The page files now hold the print's ayah boundaries (16641b36): 56 ayahs
 * moved page. A bookmark that stores only a page number therefore stopped
 * meaning what it meant — "page 121" no longer shows the ayah the reader was
 * reading, because 5:77 is printed on 120 now.
 *
 * The rule this file pins down:
 *   - a bookmark that carries the ayah it was saved at resolves through that
 *     ayah, so the reader lands on the page the ayah is printed on now;
 *   - a bookmark that carries only a page number cannot be recovered (nobody
 *     recorded the ayah) and stays a page request, resolved as before;
 *   - a re-stamp never silently moves the reader's ayah;
 *   - a crafted backup cannot inject an anchor outside the Qur'an's ranges.
 *
 * Every expectation is read from the shipped corpus — the meta map and the
 * page files themselves — never typed in from the print.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  bookmarkFor,
  bookmarkPage,
  mushafRoutePage,
  pageFirstAyah,
  resolvePage,
} from '../js/services/mushaf.js';
import { reduceQuran } from '../js/core/state/slices/quran.js';
import { sanitizeRestoredPayload } from '../js/core/state/restore.js';
import { readLastPositions } from '../js/domain/lastPosition.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const readJSON = (rel) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));

const meta = readJSON('data/mushaf-meta.json');

/** A page doc the assertions read, from the shipped corpus. */
const pageDoc = (n) => readJSON(`data/mushaf/${n}.json`);
const pageHolds = (n, surah, ayah) =>
  pageDoc(n).chapters.some((ch) => ch.number === surah && ch.verses.some((v) => v.number === ayah));

/** Every ayah in the book, so the rules below are checked corpus-wide. */
const ALL_AYAHS = Object.keys(readJSON('data/mushaf/pagination.json').pageOf);

const stateWith = (bookmark, extra = {}) => ({
  mushafBookmark: { page: null, surah: null, ayah: null, ts: 1, ...bookmark },
  mushaf: { meta, pages: {}, pageOrder: [] },
  ...extra,
});

describe('the corpus really did move ayahs (the premise of this file)', () => {
  test('meta and the page files agree on all 6,236 ayahs', () => {
    // A meta map that agreed only with itself would make every assertion in
    // this file vacuous, so each placement is checked against the page file.
    assert.equal(ALL_AYAHS.length, 6236);
    const pagination = readJSON('data/mushaf/pagination.json').pageOf;
    for (const key of ALL_AYAHS) {
      const [s, a] = key.split(':').map(Number);
      const page = meta.ayahPages[key];
      assert.equal(page, pagination[key], key);
      assert.ok(pageHolds(page, s, a), `${key} is not on page ${page}`);
    }
  });

  test('a known moved ayah is on a different page than the one it was saved on', () => {
    // 5:77 was on 121 before the division was applied; it is on 120 now.
    assert.equal(meta.ayahPages['5:77'], 120);
    assert.equal(pageHolds(121, 5, 77), false);
    assert.equal(pageHolds(120, 5, 77), true);
  });
});

describe('a bookmark that carries its ayah follows the ayah', () => {
  test('stored page 121 + anchor 5:77 resolves to the page 5:77 is printed on', () => {
    const state = stateWith({ page: 121, surah: 5, ayah: 77 });
    assert.equal(bookmarkPage(state), 120);
    assert.equal(mushafRoutePage(state).page, 120);
  });

  test('the ayah decides, not the page, for all 6,236 ayahs', () => {
    for (const key of ALL_AYAHS) {
      const [surah, ayah] = key.split(':').map(Number);
      const current = meta.ayahPages[key];
      // A deliberately wrong stored page: the anchor must still win.
      const stale = current === 121 ? 120 : 121;
      assert.equal(bookmarkPage(stateWith({ page: stale, surah, ayah })), current, key);
    }
  });
});

describe('a page-only bookmark stays a page request', () => {
  test('no anchor: the stored page is returned untouched', () => {
    assert.equal(bookmarkPage(stateWith({ page: 121 })), 121);
    assert.equal(mushafRoutePage(stateWith({ page: 121 })).page, 121);
  });

  test('half an anchor is no anchor', () => {
    assert.equal(bookmarkPage(stateWith({ page: 300, surah: 5, ayah: null })), 300);
    assert.equal(bookmarkPage(stateWith({ page: 300, surah: null, ayah: 77 })), 300);
  });

  test('an anchor the map does not place falls back to the page', () => {
    assert.equal(bookmarkPage(stateWith({ page: 300, surah: 114, ayah: 99 })), 300);
  });

  test('an empty bookmark is page 1, as before', () => {
    assert.equal(bookmarkPage(stateWith({})), 1);
  });
});

describe('a re-stamp never silently moves the reader ayah', () => {
  test('an anchor that resolves onto the stamped page is preserved', () => {
    const state = stateWith({ page: 121, surah: 5, ayah: 77 });
    const stamp = bookmarkFor(state, 120);
    assert.deepEqual(stamp, { page: 120, surah: 5, ayah: 77 });
  });

  test('an anchor on the facing page of a spread is preserved', () => {
    const state = stateWith({ page: 121, surah: 5, ayah: 77 });
    const stamp = bookmarkFor(state, 121, [120]);
    assert.deepEqual(stamp, { page: 121, surah: 5, ayah: 77 });
  });

  test('a page-only bookmark is anchored to the ayah printed at its top', () => {
    const doc = pageDoc(300);
    const top = doc.chapters[0].verses[0];
    const state = stateWith(
      { page: 1 },
      { mushaf: { meta, pages: { 300: doc }, pageOrder: [300] } }
    );
    assert.deepEqual(bookmarkFor(state, 300), {
      page: 300,
      surah: doc.chapters[0].number,
      ayah: top.number,
    });
  });

  test('pageFirstAyah finds the top ayah from the map when the doc is not loaded', () => {
    const fromMap = pageFirstAyah(stateWith({}), 300);
    const doc = pageDoc(300);
    assert.deepEqual(fromMap, {
      surah: doc.chapters[0].number,
      ayah: doc.chapters[0].verses[0].number,
    });
  });
});

describe('the reducer and the restore path keep the pair honest', () => {
  const base = { mushafBookmark: { page: null, surah: null, ayah: null, ts: null } };

  test('a full anchor is stored', () => {
    const out = reduceQuran(base, {
      type: 'MUSHAF_BOOKMARK_SET',
      page: 120,
      surah: 5,
      ayah: 77,
    });
    assert.equal(out.mushafBookmark.page, 120);
    assert.equal(out.mushafBookmark.surah, 5);
    assert.equal(out.mushafBookmark.ayah, 77);
  });

  test('half a pair is stored as no anchor', () => {
    const out = reduceQuran(base, { type: 'MUSHAF_BOOKMARK_SET', page: 120, surah: 5 });
    assert.equal(out.mushafBookmark.surah, null);
    assert.equal(out.mushafBookmark.ayah, null);
  });

  test('out-of-range anchors are refused, not clamped into a real ayah', () => {
    for (const [surah, ayah] of [
      [115, 1],
      [0, 1],
      [1, 0],
      [1, 287],
    ]) {
      const out = reduceQuran(base, { type: 'MUSHAF_BOOKMARK_SET', page: 120, surah, ayah });
      assert.equal(out.mushafBookmark.surah, null, `${surah}:${ayah}`);
      assert.equal(out.mushafBookmark.ayah, null, `${surah}:${ayah}`);
      assert.equal(out.mushafBookmark.page, 120);
    }
  });

  test('an ayah that does not exist resolves to no page, so the page request stands', () => {
    // The reducer guards the RANGE; whether an ayah exists is the map's
    // question, and the map answers it at resolve time, not by clamping.
    const out = reduceQuran(base, { type: 'MUSHAF_BOOKMARK_SET', page: 120, surah: 1, ayah: 8 });
    assert.equal(out.mushafBookmark.ayah, 8);
    assert.equal(bookmarkPage({ ...out, mushaf: { meta, pages: {} } }), 120);
  });

  test('a crafted backup cannot inject an anchor', () => {
    const ok = sanitizeRestoredPayload({
      mushafBookmark: { page: 121, surah: 5, ayah: 77, ts: 1 },
    });
    assert.equal(ok.mushafBookmark.surah, 5);
    assert.equal(ok.mushafBookmark.ayah, 77);
    for (const bad of [
      { page: 121, surah: 200, ayah: 1 },
      { page: 121, surah: 1, ayah: 0 },
      { page: 121, surah: '5', ayah: '77' },
    ]) {
      const out = sanitizeRestoredPayload({ mushafBookmark: { ...bad, ts: 1 } });
      assert.equal(out.mushafBookmark.surah, null, JSON.stringify(bad));
      assert.equal(out.mushafBookmark.ayah, null, JSON.stringify(bad));
      assert.equal(out.mushafBookmark.page, 121);
    }
  });
});

describe('the "where was I" reader reports the resolved place', () => {
  test('the mushaf slot follows the anchor and says which ayah it is', () => {
    const state = stateWith({ page: 121, surah: 5, ayah: 77 });
    const slot = readLastPositions(state).mushaf;
    assert.equal(slot.page, 120);
    assert.equal(slot.surah, 5);
    assert.equal(slot.ayah, 77);
  });

  test('a page-only bookmark reports the page it stores', () => {
    const slot = readLastPositions(stateWith({ page: 121 })).mushaf;
    assert.equal(slot.page, 121);
    assert.equal(slot.surah, undefined);
  });
});

describe('resolvePage stays the single ayah->page reader', () => {
  test('it reads the map, not a length', () => {
    assert.equal(resolvePage(meta.ayahPages, 2, 255), meta.ayahPages['2:255']);
    assert.equal(resolvePage(meta.ayahPages, 2, 9999), null);
    assert.equal(resolvePage(null, 2, 255), null);
  });
});
