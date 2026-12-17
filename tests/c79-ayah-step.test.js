/**
 * tests/c79-ayah-step.test.js — 5.17.293 (C79).
 *
 * The study modal held exactly one ayah: every entry point re-opened a fixed
 * reference, so reading on meant closing, finding the next ayah and opening
 * again. These pin the step pair beside the reference, its bounds, the edition
 * riding along, and the three states a stepped ayah can land in.
 *
 * Direction is mushaf order, not reading order: previous is the RIGHT chevron.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { ayahStepTarget } from '../js/domain/ayahStep.js';
import { buildMushafAyahDetail } from '../js/views/ayahStudy.js';
import { runAyahStep } from '../js/app/handlers/quran.js';
import { store, actions } from '../js/core/state.js';
import { DEFAULT_SETTINGS } from '../js/core/config.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));
const quranMeta = read('data/quran-meta.json');
const surah1 = read('data/quran/1.json');

const REMOTE = {
  id: 'remote-tafsir',
  bundled: false,
  nameEn: 'Remote tafsir',
  nameAr: 'تفسير بعيد',
  authorEn: 'A',
  authorAr: 'ب',
  category: 'tafsir',
  dir: 'rtl',
};

function stateFor({ language = 'en', tafsirTab = null, tafsir = {}, loadErrors = {} } = {}) {
  return {
    settings: { ...DEFAULT_SETTINGS, language, audio: { ayahFollow: true } },
    quran: { meta: quranMeta, surahs: { 1: surah1 } },
    mushafSession: tafsirTab ? { tafsirTab } : {},
    ayahBookmarks: [],
    ayahBookmarkFolders: [],
    ayahNotes: {},
    hifzRecords: {},
    quranWords: {},
    tafsirEditions: { editions: [REMOTE] },
    tafsir,
    loadErrors,
  };
}

const stepBtn = (html, dir) => {
  const m = html.match(
    new RegExp(`<button[^>]*data-action="ayah-step"[^>]*data-dir="${dir}"[^>]*>[\\s\\S]*?</button>`)
  );
  return m ? m[0] : null;
};

const detail = (surah, ayah, opts) =>
  buildMushafAyahDetail('نص', opts?.surahDoc ?? surah1, surah, ayah, stateFor(opts), null);

/* ---------------------------------------------------------------- bounds */

test('bounds: 1:1 has no previous and 114:6 has no next, both rendered disabled', () => {
  const first = detail(1, 1, {});
  const last = detail(114, 6, {});
  assert.match(stepBtn(first, 'prev'), /\sdisabled/, '1:1 previous must be disabled');
  assert.doesNotMatch(stepBtn(first, 'next'), /\sdisabled/, '1:1 next must stay usable');
  assert.match(stepBtn(last, 'next'), /\sdisabled/, '114:6 next must be disabled');
  assert.doesNotMatch(stepBtn(last, 'prev'), /\sdisabled/);
  // Disabled, never hidden: the pair keeps its place.
  assert.ok(stepBtn(first, 'prev') && stepBtn(first, 'next'));
});

test('bounds: the ends of the book are the only disabled steps', () => {
  for (const [s, a] of [
    [1, 2],
    [2, 1],
    [2, 286],
    [114, 5],
  ]) {
    const html = detail(s, a, {});
    assert.doesNotMatch(stepBtn(html, 'prev'), /\sdisabled/, `${s}:${a} previous`);
    assert.doesNotMatch(stepBtn(html, 'next'), /\sdisabled/, `${s}:${a} next`);
  }
});

test('direction is mushaf order: previous is the right chevron, next is the left', () => {
  const html = detail(2, 3, {});
  const prev = stepBtn(html, 'prev');
  const next = stepBtn(html, 'next');
  // The glyphs themselves, not their names: chevronRight points right
  // (M9 5l7 7-7 7), chevronLeft points left (M15 5 8 12l7 7).
  assert.match(prev, /M9 5l7 7-7 7/, 'previous must be the RIGHT chevron');
  assert.match(next, /M15 5 8 12l7 7/, 'next must be the LEFT chevron');
  assert.doesNotMatch(prev, /M15 5 8 12l7 7/);
});

test('the labels are the app’s existing words for this movement, in both locales', () => {
  const en = detail(2, 3, { language: 'en' });
  // (v5.17.296, UX-4) the chevron cannot explain itself in a non-RTL language,
  // so the book-order note rides in the accessible name there and only there.
  // The tooltip stays the short label: a sentence in a tooltip is clutter for
  // someone who can see the glyph and invisible to a touch reader.
  const note = 'Pages and ayahs follow mushaf order \u2014 right to left in both languages';
  assert.ok(stepBtn(en, 'prev').includes(`aria-label="Previous ayah. ${note}"`));
  assert.ok(stepBtn(en, 'next').includes(`aria-label="Next ayah. ${note}"`));
  assert.ok(stepBtn(en, 'prev').includes('title="Previous ayah"'), 'title stays short');
  const ar = detail(2, 3, { language: 'ar' });
  assert.match(stepBtn(ar, 'prev'), /aria-label="الآية السابقة"/);
  assert.match(stepBtn(ar, 'next'), /aria-label="الآية التالية"/);
  assert.ok(!stepBtn(ar, 'prev').includes(note), 'RTL readers need no note');
});

test('crossing a surah boundary targets the next surah’s first ayah', () => {
  const html = detail(2, 286, {});
  const next = stepBtn(html, 'next');
  assert.match(next, /data-surah="3"/);
  assert.match(next, /data-ayah="1"/);
  const back = stepBtn(detail(3, 1, {}), 'prev');
  assert.match(back, /data-surah="2"/);
  assert.match(back, /data-ayah="286"/);
});

test('the step never guesses when the surah metadata is not loaded', () => {
  assert.equal(ayahStepTarget(undefined, 2, 3, 'next'), null);
  assert.equal(ayahStepTarget([], 2, 3, 'prev'), null);
  // A meta that knows the surah but not its count cannot place a boundary step.
  assert.equal(ayahStepTarget([{ number: 2, ayahCount: 286 }], 2, 286, 'next')?.surah, 3);
  // Backwards needs surah 3's own count to know where 3:1 starts from, so a
  // meta that does not carry it steps nowhere rather than guessing 2:286.
  assert.equal(ayahStepTarget([{ number: 2, ayahCount: 286 }], 3, 1, 'prev'), null);
  assert.equal(
    ayahStepTarget(
      [
        { number: 2, ayahCount: 286 },
        { number: 3, ayahCount: 200 },
      ],
      3,
      1,
      'prev'
    )?.ayah,
    286
  );
});

/* --------------------------------------------------------------- stepping */

function seed(tab = 'remote-tafsir') {
  store.dispatch(actions.setQuranMeta?.({ surahs: quranMeta.surahs }) ?? { type: 'noop' });
  const s = store.getState();
  if (!s.quran?.meta?.surahs?.length) {
    // the meta action name varies by tree; fall back to a direct write
    store.getState().quran.meta = { surahs: quranMeta.surahs };
  }
  store.dispatch(actions.setMushafSession({ tafsirTab: tab }));
  // A page for the target surah, so the bookmark page a step carries can be
  // checked for a real number rather than for "not undefined".
  store.getState().mushaf = { pages: {}, meta: { surahFirstPage: { 2: 22, 3: 49, 114: 604 } } };
}

test('a step re-opens the same modal on the target ayah, carrying the edition', async () => {
  seed('remote-tafsir');
  const calls = [];
  const open = async (...args) => calls.push(args);
  const target = await runAyahStep({ surah: 2, ayah: 4, dir: 'next' }, { open });
  assert.deepEqual(target, { surah: 2, ayah: 4 });
  assert.equal(calls.length, 1);
  const [surah, ayah, page, opts] = calls[0];
  assert.equal(surah, 2);
  assert.equal(ayah, 4);
  assert.equal(page, 22, 'the target surah’s page rides along, or the bookmark loses it');
  assert.equal(opts.focusSelector, '[data-action="ayah-step"][data-dir="next"]');
  // The edition the reader picked is still the session tab: the step does not
  // reset it the way `tafsir-open` does.
  assert.equal(store.getState().mushafSession.tafsirTab, 'remote-tafsir');
});

test('a step across a surah boundary lands on the first ayah of the next surah', async () => {
  seed();
  const calls = [];
  const target = await runAyahStep(
    { surah: 3, ayah: 1, dir: 'next' },
    { open: async (...a) => calls.push(a) }
  );
  assert.deepEqual(target, { surah: 3, ayah: 1 }, 'the boundary step lands on 3:1');
  assert.equal(calls[0][0], 3);
  assert.equal(calls[0][1], 1);
});

test('focus stays on the control that was used, unless the step lands on a boundary', async () => {
  seed();
  const seen = [];
  await runAyahStep(
    { surah: 114, ayah: 6, dir: 'next' },
    { open: async (_s, _a, _p, o) => seen.push(o.focusSelector) }
  );
  assert.equal(seen[0], null, 'next is disabled at 114:6, so focus cannot go there');
  await runAyahStep(
    { surah: 2, ayah: 2, dir: 'prev' },
    { open: async (_s, _a, _p, o) => seen.push(o.focusSelector) }
  );
  assert.equal(seen[1], '[data-action="ayah-step"][data-dir="prev"]');
});

test('two quick taps move two ayahs, never the one it started from', async () => {
  seed();
  const calls = [];
  let release;
  const gate = new Promise((r) => (release = r));
  const open = async (...a) => {
    calls.push(a);
    if (calls.length === 1) await gate;
  };
  const opts = { open, isOpen: () => true };
  const first = runAyahStep({ surah: 2, ayah: 4, dir: 'next' }, opts);
  const second = runAyahStep({ surah: 2, ayah: 4, dir: 'next' }, opts);
  await Promise.resolve();
  // Asserted before the first step lands: only one build is open at a time.
  assert.equal(calls.length, 1, 'one build at a time');
  release();
  assert.deepEqual(await first, { surah: 2, ayah: 5 }, 'the double tap lands two on');
  assert.equal(await second, null, 'the second tap was remembered, not run on its own');
  assert.deepEqual(
    calls.map((c) => [c[0], c[1]]),
    [
      [2, 4],
      [2, 5],
    ],
    'the pending step resolves from live state, so it never lands 2:3 or 2:4 twice'
  );
});

test('three quick taps move two ayahs, not three', async () => {
  seed();
  const calls = [];
  let release;
  const gate = new Promise((r) => (release = r));
  const open = async (...a) => {
    calls.push(a);
    if (calls.length === 1) await gate;
  };
  const opts = { open, isOpen: () => true };
  const first = runAyahStep({ surah: 2, ayah: 4, dir: 'next' }, opts);
  const second = runAyahStep({ surah: 2, ayah: 4, dir: 'next' }, opts);
  const third = runAyahStep({ surah: 2, ayah: 4, dir: 'next' }, opts);
  await Promise.resolve();
  release();
  assert.deepEqual(await first, { surah: 2, ayah: 5 });
  assert.equal(await second, null);
  assert.equal(await third, null);
  assert.deepEqual(
    calls.map((c) => [c[0], c[1]]),
    [
      [2, 4],
      [2, 5],
    ],
    'depth one: a burst cannot run away'
  );
});

test('a pending step is dropped when the reader closes the modal first', async () => {
  seed();
  const calls = [];
  let release;
  const gate = new Promise((r) => (release = r));
  const open = async (...a) => {
    calls.push(a);
    await gate;
  };
  const first = runAyahStep({ surah: 2, ayah: 4, dir: 'next' }, { open, isOpen: () => false });
  runAyahStep({ surah: 2, ayah: 4, dir: 'next' }, { open, isOpen: () => false });
  await Promise.resolve();
  release();
  assert.deepEqual(await first, { surah: 2, ayah: 4 });
  assert.equal(calls.length, 1, 'a closed modal gets no second build');
});

test('the pending step keeps the direction of the tap that asked for it', async () => {
  seed();
  const calls = [];
  let release;
  const gate = new Promise((r) => (release = r));
  const open = async (...a) => {
    calls.push(a);
    if (calls.length === 1) await gate;
  };
  const opts = { open, isOpen: () => true };
  const first = runAyahStep({ surah: 2, ayah: 4, dir: 'next' }, opts);
  runAyahStep({ surah: 2, ayah: 2, dir: 'prev' }, opts);
  await Promise.resolve();
  release();
  await first;
  assert.deepEqual(
    calls.map((c) => [c[0], c[1]]),
    [
      [2, 4],
      [2, 3],
    ],
    'next then previous comes back to where it started, one step at a time'
  );
});

test('the dataset the view emits steps one ayah, not two', async () => {
  // This is the case that shipped wrong in 5.17.293: the button names the ayah
  // it steps TO, and the handler treated that as the ayah it was stepping FROM,
  // so every tap skipped one. The dataset here comes from the rendered button,
  // not from a hand-written object, which is what let the bug through.
  seed();
  const html = detail(2, 255, {});
  const ds = {};
  for (const [, key, value] of stepBtn(html, 'next').matchAll(/(data-[a-z]+)="([^"]*)"/g)) {
    ds[key.replace('data-', '')] = value;
  }
  assert.equal(ds.ayah, '256', 'the next button on 2:255 names 2:256');
  const calls = [];
  const target = await runAyahStep(ds, { open: async (...a) => calls.push(a) });
  assert.deepEqual(target, { surah: 2, ayah: 256 });
  assert.deepEqual(calls[0].slice(0, 2), [2, 256], 'one tap moves one ayah');
});

/* --------------------------------------------------- the three empty states */

test('a stepped ayah in an uncached remote edition asks to download, and fetches nothing', async () => {
  const realFetch = globalThis.fetch;
  let fetches = 0;
  globalThis.fetch = (...a) => {
    fetches += 1;
    return realFetch(...a);
  };
  try {
    const html = detail(2, 4, { tafsirTab: 'remote-tafsir', tafsir: {} });
    assert.match(html, /Not downloaded/, 'the shared missing-data frame');
    const dl = html.match(/<button[^>]*data-action="tafsir-download"[^>]*>/);
    assert.ok(dl, 'the download button must sit directly under the frame');
    assert.match(dl[0], /data-surah="2"/);
    assert.match(dl[0], /data-ayah="4"/, 'the button carries the target ayah, not the one before');
    assert.equal(fetches, 0, 'building the stepped view must not fetch');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('a cached surah whose ayah has no commentary says so', () => {
  const html = detail(2, 4, { tafsirTab: 'remote-tafsir', tafsir: { 'remote-tafsir': { 2: {} } } });
  assert.match(html, /no commentary for this ayah/i);
  assert.doesNotMatch(html, /Not downloaded/);
});

test('a previous load failure takes precedence and offers Retry', () => {
  const html = detail(2, 4, {
    tafsirTab: 'remote-tafsir',
    tafsir: {},
    loadErrors: { 'tafsir-text': true },
  });
  assert.match(html, /data-action="tafsir-retry"|Retry/i);
});
