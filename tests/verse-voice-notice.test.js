/**
 * verse-voice-notice.test.js — the app never plays a different reciter without saying so.
 *
 * (2026-12-31, Main) A reader selected Saleh al Taleb, played Ya-Sin and heard Mishary Alafasy with no
 * notice anywhere. Two ways that happens: a stored verse id outside QURAN_RECITER_IDS is coerced to
 * the default, and a full-surah reciter has no verse-by-verse recording at all. This pins which
 * combinations produce the notice and which must stay silent.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { verseVoiceFor, verseVoiceNotice } from '../js/services/surahPlayback.js';
import { DEFAULT_RECITER, QURAN_RECITER_IDS } from '../js/core/config/quran.js';

test('a verse voice is used as chosen and says nothing', () => {
  const voice = [...QURAN_RECITER_IDS][0];
  assert.deepEqual(verseVoiceFor(voice), { id: voice, substituted: false });
  assert.equal(verseVoiceNotice({ reciter: voice, moshafId: null }), null);
});

test('a stored id outside the verse set is coerced, and the notice names both voices', () => {
  const coerced = verseVoiceFor('qa-35');
  assert.equal(coerced.substituted, true);
  assert.equal(coerced.id, DEFAULT_RECITER);
  assert.deepEqual(verseVoiceNotice({ reciter: 'qa-35', moshafId: null }), {
    chosenId: 'qa-35',
    voiceId: DEFAULT_RECITER,
  });
});

test('a full-surah reciter with no verse recording gets the notice, which is the reported case', () => {
  const voice = [...QURAN_RECITER_IDS][0];
  assert.deepEqual(verseVoiceNotice({ reciter: voice, moshafId: 'qa-35' }), {
    chosenId: 'qa-35',
    voiceId: voice,
  });
});

test('no full-surah choice, or the same reciter in both, says nothing', () => {
  const voice = [...QURAN_RECITER_IDS][0];
  assert.equal(verseVoiceNotice({ reciter: voice, moshafId: null }), null);
  assert.equal(verseVoiceNotice({ reciter: voice, moshafId: voice }), null);
  assert.equal(verseVoiceNotice({}), null);
});
