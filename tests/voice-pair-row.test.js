/**
 * voice-pair-row.test.js — the audio settings panel says, in the reader's own words, which voice the
 * verses use and which reciter the full surah uses.
 *
 * (2026-12-31, Main) A toast shown once per pair can be missed forever, so the same two facts belong
 * somewhere durable that reads the same state. This pins the durable surface: the row names the same
 * person the console bar names, it carries both labels in both locales, the case a reader most wants
 * to confirm - one person in both catalogs - reads as confirmation, and the two empty states are
 * different because they are different facts.
 *
 * THE CLASSES ARE PINNED EXACTLY, NOT BLOCKLISTED. The reviewer added class="voice-pair
 * voice-pair--mismatch" - the first thing a later style change adds when it wants to mark the pair as
 * different - and a guard that listed five forbidden words stayed green. A guard that enumerates what
 * must not appear is always one word behind, so these assert the class attribute itself.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { renderAudio } from '../js/views/audioManager.js';
import { initialState } from '../js/core/state/initial.js';
import { verseVoiceFor } from '../js/services/surahPlayback.js';
import { reciterDisplayName } from '../js/core/config/quran.js';
import { reciterShortLabel } from '../js/ui/recitationConsole.js';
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

/** The block from its OPENING TAG: the block's own classes are part of what is asserted. */
const pairBlock = (html) => {
  const start = html.lastIndexOf('<dl', html.indexOf('data-voice-pair'));
  assert.ok(start >= 0, 'the audio panel must carry the voice pair row');
  return html.slice(start, html.indexOf('</dl>', start));
};

const valueOf = (block, which) => {
  const m = block.match(new RegExp(`data-voice-pair-${which}>([^<]+)<`));
  return m ? m[1].trim() : null;
};

test('the row names the same person the console bar names', () => {
  const state = stateWith({ reciter: 'ar.alafasy', moshafId: 'qa-7' });
  const block = pairBlock(renderAudio(state));
  const verseName = valueOf(block, 'verse');
  const voiceId = verseVoiceFor(state.settings.reciter).id;
  assert.equal(verseName, reciterDisplayName(voiceId, 'en'), 'the row shows the full name');
  // the bar labels its voice with the first word of the name, so the reader sees two strings for one
  // person. The test sees both: the bar's short label must be a prefix of the row's name.
  const barLabel = reciterShortLabel(voiceId, 'en');
  assert.ok(
    verseName.toLowerCase().startsWith(barLabel.toLowerCase()),
    `the bar's "${barLabel}" must name the person the row calls "${verseName}"`
  );
  assert.equal(
    valueOf(block, 'full'),
    AS_SUDAIS.nameEn,
    'the full-surah line names the chosen reciter'
  );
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

test('the classes are exactly the row and its rows - any added class fails, whatever it is called', () => {
  const block = pairBlock(renderAudio(stateWith({ reciter: 'ar.alafasy', moshafId: 'qa-5' })));
  assert.ok(
    block.startsWith('<dl class="voice-pair" data-voice-pair>'),
    'the block carries one class'
  );
  const rowClasses = [...block.matchAll(/<div class="([^"]*)">/g)].map((m) => m[1]);
  assert.deepEqual(rowClasses, ['voice-pair__row', 'voice-pair__row']);
});

test('one person in both catalogs reads as confirmation', () => {
  const block = pairBlock(renderAudio(stateWith({ reciter: 'ar.alafasy', moshafId: 'qa-5' })));
  assert.equal(valueOf(block, 'verse'), valueOf(block, 'full'), 'the two lines name the same man');
});

test('an unset full-surah reciter is a word, and an id we cannot name is a dash', () => {
  const unset = pairBlock(renderAudio(stateWith({ reciter: 'ar.alafasy', moshafId: null })));
  assert.equal(valueOf(unset, 'full'), t('audio.voicePairNotSet', 'en'));
  assert.ok(!unset.includes(t('common.loading', 'en')), 'the row must never say it is loading');

  // the catalog failed and we cannot name the id: a dash says we cannot say, and the same screen
  // already carries the error and its retry. Never "loading" beside an error.
  const unnamed = pairBlock(
    renderAudio(stateWith({ reciter: 'ar.alafasy', moshafId: 'qa-unknown' }))
  );
  assert.equal(valueOf(unnamed, 'full'), '\u2014');
  assert.ok(!unnamed.includes('qa-unknown'), 'a raw id is not a reader-facing name');
  assert.ok(!unnamed.includes(t('common.loading', 'en')));
});

test('the not-set word exists in both locales and is not a dash', () => {
  for (const lang of ['en', 'ar']) {
    const word = t('audio.voicePairNotSet', lang);
    assert.ok(word && word !== '\u2014', `${lang} must carry a word`);
  }
});
