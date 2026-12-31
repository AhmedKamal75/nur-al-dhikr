/**
 * voice-pair-row.test.js — the audio settings panel says, in the reader's own words, which voice the
 * verses use and which reciter the full surah uses.
 *
 * (2026-12-31, Main) A toast shown once per pair can be missed forever, so the same two facts belong
 * somewhere durable that reads the same state. This pins the durable surface: the row agrees with the
 * value the console bar and the notice read, it carries both labels in both locales, and the case a
 * reader most wants to confirm - one person in both catalogs - does not look like a problem.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { renderAudio } from '../js/views/audioManager.js';
import { initialState } from '../js/core/state/initial.js';
import { verseVoiceFor } from '../js/services/surahPlayback.js';
import { reciterDisplayName } from '../js/core/config/quran.js';
import { t } from '../js/core/i18n.js';

// The full-surah reciter rides as a custom entry: the catalog cache is filled by a fetch the unit
// process does not make, and the app renders this panel with the catalog already loaded. The
// resolution path - findMoshaf over the catalog and the customs - is the same one.
const AS_SUDAIS = {
  id: 'qa-7',
  nameEn: 'Abdur-Rahman as-Sudais',
  nameAr:
    '\u0639\u0628\u062f\u0627\u0644\u0631\u062d\u0645\u0646 \u0627\u0644\u0633\u062f\u064a\u0633',
  server: 'https://example.invalid/',
};
// qa-5 is the same man as the verse id ar.alafasy, in the other catalog.
const ALAFASY_FULL = {
  id: 'qa-5',
  nameEn: 'Mishary Alafasy',
  nameAr: '\u0645\u0634\u0627\u0631\u064a \u0627\u0644\u0639\u0641\u0627\u0633\u064a',
  server: 'https://example.invalid/',
};
const stateWith = ({ reciter, moshafId, language = 'en' }) => {
  const s = initialState();
  s.settings.reciter = reciter;
  s.settings.language = language;
  s.settings.audio = { ...s.settings.audio, moshafId };
  s.settings.customReciters = [AS_SUDAIS, ALAFASY_FULL];
  return s;
};

const pairBlock = (html) => {
  // from the OPENING TAG, not the attribute: the block's own classes are what the same-person case is
  // asserted against, and a slice that starts after the class attribute cannot see them.
  const start = html.lastIndexOf('<dl', html.indexOf('data-voice-pair'));
  assert.ok(start >= 0, 'the audio panel must carry the voice pair row');
  return html.slice(start, html.indexOf('</dl>', start));
};

test('the row names the verse voice that will play, the same value the bar and the notice read', () => {
  const state = stateWith({ reciter: 'ar.husary', moshafId: 'qa-7' });
  const block = pairBlock(renderAudio(state));
  const expectedVerse = reciterDisplayName(verseVoiceFor(state.settings.reciter).id, 'en');
  assert.ok(block.includes(expectedVerse), `the row must name ${expectedVerse}`);
  assert.ok(block.includes(AS_SUDAIS.nameEn), 'the row must name the chosen full-surah reciter');
});

test('both labels are the reader-facing words, in both locales', () => {
  for (const lang of ['en', 'ar']) {
    const block = pairBlock(
      renderAudio(stateWith({ reciter: 'ar.husary', moshafId: 'qa-7', language: lang }))
    );
    assert.ok(block.includes(t('audio.verseVoiceRow', lang)), `${lang} must label the verse voice`);
    assert.ok(
      block.includes(t('audio.fullSurahRow', lang)),
      `${lang} must label the full-surah reciter`
    );
  }
});

test('one person in both catalogs reads as confirmation, not as a warning', () => {
  // the state a reader most wants to confirm: Alafasy as his verse voice and his full-surah reciter
  const block = pairBlock(renderAudio(stateWith({ reciter: 'ar.alafasy', moshafId: 'qa-5' })));
  const verse = block.match(/data-voice-pair-verse>([^<]+)</);
  const full = block.match(/data-voice-pair-full>([^<]+)</);
  assert.ok(verse && full, 'both values must render');
  assert.equal(verse[1].trim(), full[1].trim(), 'the two lines name the same man');
  for (const marker of ['warn', 'alert', 'error', 'chip', 'danger']) {
    assert.ok(!block.includes(marker), `the same-person state must not carry "${marker}"`);
  }
});

test('an id we cannot name yet says the name is coming rather than showing a raw id', () => {
  const block = pairBlock(
    renderAudio(stateWith({ reciter: 'ar.alafasy', moshafId: 'qa-unknown' }))
  );
  assert.ok(!block.includes('qa-unknown'), 'a raw id is not a reader-facing name');
  assert.ok(block.includes(t('common.loading', 'en')));
});

test('no full-surah choice shows a dash rather than a warning or an empty line', () => {
  const block = pairBlock(renderAudio(stateWith({ reciter: 'ar.alafasy', moshafId: null })));
  assert.ok(block.includes('\u2014'), 'an unset full-surah reciter reads as a dash');
});
