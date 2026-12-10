/**
 * tests/ayah-clipboard.test.js - (C56) what "Copy" produces for a verse.
 *
 * Pure pieces only: the two surface rules and the text builder. The buttons
 * themselves are driven in a real browser by tests/e2e/ayah-copy-translation
 * .spec.js, because they need navigator.clipboard and a rendered surface.
 *
 * The point of these tests is that the flag deciding the copy is the SAME
 * function the render calls, so a change to one surface's rule cannot leave
 * its Copy behind.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ayahClipboardText,
  detailShowsTranslation,
  readerShowsTranslation,
} from '../js/domain/ayahClipboard.js';
import { DEFAULT_SETTINGS } from '../js/core/config.js';

const stateOf = (over = {}) => ({ settings: { ...DEFAULT_SETTINGS }, ...over });

test('the reader copies the translation exactly when the reader shows it', () => {
  assert.equal(
    readerShowsTranslation(
      stateOf({ settings: { ...DEFAULT_SETTINGS, showTranslation: true } }),
      2
    ),
    true
  );
  assert.equal(
    readerShowsTranslation(
      stateOf({ settings: { ...DEFAULT_SETTINGS, showTranslation: false } }),
      2
    ),
    false
  );
});

test('hifz practice at ayah level shows the translation, so the copy carries it', () => {
  const off = { ...DEFAULT_SETTINGS, showTranslation: false };
  const ayahLevel = { mode: true, surah: 2, level: 'ayah' };
  assert.equal(
    readerShowsTranslation(stateOf({ settings: off, hifzSession: ayahLevel }), 2),
    true,
    'the recall prompt is on screen, so it is in the copy'
  );
  assert.equal(
    readerShowsTranslation(
      stateOf({ settings: off, hifzSession: { ...ayahLevel, level: 'word' } }),
      2
    ),
    false,
    'word-level practice hides it, so the copy omits it'
  );
  assert.equal(
    readerShowsTranslation(stateOf({ settings: off, hifzSession: { ...ayahLevel, surah: 3 } }), 2),
    false,
    'a session on another surah does not change this surah'
  );
});

test('the ayah detail copies the translation exactly when the detail shows it', () => {
  assert.equal(
    detailShowsTranslation(stateOf({ settings: { ...DEFAULT_SETTINGS, showTranslation: true } })),
    true
  );
  assert.equal(
    detailShowsTranslation(stateOf({ settings: { ...DEFAULT_SETTINGS, showTranslation: false } })),
    false
  );
  assert.equal(detailShowsTranslation({}), false, 'a cold state shows nothing');
});

test('the copied text is Arabic, then the translation when shown, then the reference', () => {
  const base = { arabic: 'نص', translation: 'Text', reference: '\u2014 Surah 1:2' };
  assert.equal(
    ayahClipboardText({ ...base, showTranslation: true }),
    'نص\n\nText\n\n\u2014 Surah 1:2'
  );
  assert.equal(ayahClipboardText({ ...base, showTranslation: false }), 'نص\n\n\u2014 Surah 1:2');
});

test('the Arabic and the reference survive when there is no translation at all', () => {
  for (const translation of [undefined, null, '']) {
    assert.equal(
      ayahClipboardText({
        arabic: 'نص',
        translation,
        reference: '\u2014 1:2',
        showTranslation: true,
      }),
      'نص\n\n\u2014 1:2',
      `no translation (${String(translation)}) leaves no empty line`
    );
  }
});
