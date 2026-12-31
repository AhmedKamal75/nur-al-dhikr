/**
 * tests/mushaf-render-key.test.js — the mushaf is rebuilt when what it draws changes, and not otherwise.
 *
 * (2026-12-31, Main) One tap of next drew the same page four times, for four store actions. The fix is
 * a property, not a list of actions to ignore: renderMushaf.renderKey(state) reads the slice of state
 * the page actually draws from, and the renderer skips the rebuild when the key is unchanged. These
 * tests hold both halves of that - the fields that must move the key, and the one that must not.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { initialState } from '../js/core/state/initial.js';
import { setMushafWideLayout } from '../js/services/mushaf.js';
import { mushafRenderKey, renderMushaf } from '../js/views/mushafReader.js';

const base = () => {
  const state = initialState();
  return {
    ...state,
    activeView: 'mushaf',
    activeParams: { page: '42' },
    settings: { ...state.settings, mushafPrefs: { ...(state.settings?.mushafPrefs || {}) } },
  };
};

test('the key is exposed on the render function the renderer resolves', () => {
  assert.equal(typeof renderMushaf.renderKey, 'function');
  assert.equal(renderMushaf.renderKey, mushafRenderKey);
});

test('writing the reader last place does not move the key, because the page does not draw it', () => {
  const before = base();
  const after = { ...before, mushafBookmark: { page: 43, surah: 2, ayah: 255, ts: 1 } };
  assert.equal(mushafRenderKey(after), mushafRenderKey(before));
});

test('a different page, fullscreen, prefs or the language does move the key', () => {
  const state = base();
  const key = mushafRenderKey(state);
  assert.notEqual(mushafRenderKey({ ...state, activeParams: { page: '43' } }), key, 'page');
  assert.notEqual(mushafRenderKey({ ...state, mushafFullscreen: true }), key, 'fullscreen');
  assert.notEqual(
    mushafRenderKey({ ...state, settings: { ...state.settings, language: 'ar' } }),
    key,
    'language'
  );
  assert.notEqual(
    mushafRenderKey({
      ...state,
      settings: { ...state.settings, mushafPrefs: { ...state.settings.mushafPrefs, zoom: 1.5 } },
    }),
    key,
    'prefs'
  );
});

// (2026-12-31, the reviewer's NO on a2f361ee) TWO INPUTS THE KEY WAS MISSING.
test('elder mode moves the key, because the page reads it into its type scale', () => {
  const state = base();
  const off = mushafRenderKey({ ...state, settings: { ...state.settings, elderMode: false } });
  const on = mushafRenderKey({ ...state, settings: { ...state.settings, elderMode: true } });
  assert.notEqual(on, off, 'elder mode is drawn, so it must be in the key');
});

test('the spread is read from mushafSpreadActive and the facing page, not from a field nobody sets', () => {
  const state = base();
  const prefs = { ...state.settings.mushafPrefs, spread: true };
  const single = mushafRenderKey({ ...state, settings: { ...state.settings, mushafPrefs: prefs } });
  setMushafWideLayout(true);
  try {
    const wide = mushafRenderKey({ ...state, settings: { ...state.settings, mushafPrefs: prefs } });
    assert.notEqual(
      wide,
      single,
      'a wide layout turns the spread on, and the page draws two pages'
    );
  } finally {
    setMushafWideLayout(false);
  }
});

// (2026-12-31, Main) THE CHROME IS PART OF WHAT THE PAGE DRAWS. The fullscreen book renders its own
// console and the player bar's pill in the same pass, and both read the player and the minimized
// flag. When they were missing from the key the pass was skipped: a session started on the page
// never got a console, and minimizing left a stale console with no pill to restore from - audio
// playing with nothing on screen. These four inputs are the chrome's, so they are the key's.
test('the player the fullscreen console reads is in the key', () => {
  const state = base();
  const idle = mushafRenderKey(state);
  const playing = mushafRenderKey({
    ...state,
    player: { ...(state.player || {}), moshafId: 'moshaf-1', surah: 2, playing: true },
  });
  assert.notEqual(playing, idle, 'a session starting is a console appearing');
  const nextSurah = mushafRenderKey({
    ...state,
    player: { ...(state.player || {}), moshafId: 'moshaf-1', surah: 3, playing: true },
  });
  assert.notEqual(nextSurah, playing, 'the console prints the surah, so a surah move is a draw');
  const paused = mushafRenderKey({
    ...state,
    player: { ...(state.player || {}), moshafId: 'moshaf-1', surah: 2, playing: false },
  });
  assert.notEqual(paused, playing, 'play/pause is drawn on the console');
});

test('minimizing moves the key, because the console yields to the pill', () => {
  const state = base();
  const open = mushafRenderKey({ ...state, ui: { ...(state.ui || {}), playerMin: false } });
  const min = mushafRenderKey({ ...state, ui: { ...(state.ui || {}), playerMin: true } });
  assert.notEqual(min, open, 'the console and the pill are different chrome');
});

// (2026-12-31, Main) THE GUARD THAT ENDS THE ENUMERATION. Three rounds of the key being short, each
// found by a person listing fields they remembered. This test adds a field nobody has heard of to
// each slice the view reads and demands the key move. A key rebuilt from a field list fails here the
// moment the list is short again, in unit:1, instead of shipping a screen that never updates.
test('a field added to any slice the view reads moves the key, unnamed', () => {
  const cases = [
    ['settings', (s, extra) => ({ ...s, settings: { ...s.settings, ...extra } })],
    ['player', (s, extra) => ({ ...s, player: { ...(s.player || {}), ...extra } })],
    ['ui', (s, extra) => ({ ...s, ui: { ...(s.ui || {}), ...extra } })],
    [
      'quran.meta',
      (s, extra) => ({ ...s, quran: { ...s.quran, meta: { ...(s.quran?.meta || {}), ...extra } } }),
    ],
  ];
  for (const [name, grow] of cases) {
    const state = base();
    const before = mushafRenderKey(state);
    const after = mushafRenderKey(grow(state, { aFieldNobodyHasHeardOf: 1 }));
    assert.notEqual(after, before, `a new field in ${name} did not move the key`);
  }
});
