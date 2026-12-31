/**
 * verse-voice-notice.test.js — the app never plays a different reciter without saying so, and never
 * says so when it did not.
 *
 * (2026-12-31, Main) A reader selected Saleh al Taleb, played Ya-Sin and heard Mishary Alafasy with no
 * notice anywhere. The first repair produced the notice for a second case that was not a substitution
 * at all: qa-5 and ar.alafasy are one man in two catalogs, and the reviewer proved the app was telling
 * a reader he had no verse recitation in his own voice.
 *
 * So the rule now resolves in three steps - the reader's verse voice, then his full-surah reciter
 * through VERSE_VOICE_OF, then the default with a notice - and `substituted` is the only thing the
 * notice may key on. A difference between two catalogs' id strings is our plumbing, not a sentence
 * about the reader.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { verseVoiceFor, verseVoiceNotice } from '../js/services/surahPlayback.js';
import { DEFAULT_RECITER, QURAN_RECITER_IDS, VERSE_VOICE_OF } from '../js/core/config/quran.js';
import { t } from '../js/core/i18n.js';

const catalog = () =>
  JSON.parse(readFileSync(new URL('../data/reciters.json', import.meta.url), 'utf8')).reciters;

test('a verse voice is used as chosen and says nothing', () => {
  const voice = [...QURAN_RECITER_IDS][0];
  assert.deepEqual(verseVoiceFor(voice), { id: voice, substituted: false });
  assert.equal(verseVoiceNotice({ reciter: voice }), null);
});

test('a full-surah reciter we have in the verse catalog keeps his own voice, silently', () => {
  // the reported case: the same man in both catalogs. Nothing was substituted, so nothing is said.
  const mapped = Object.entries(VERSE_VOICE_OF).find(([, v]) => v.verseId === 'ar.alafasy');
  assert.ok(mapped, 'the table must carry at least one entry for ar.alafasy');
  assert.deepEqual(verseVoiceFor(mapped[0]), { id: 'ar.alafasy', substituted: false });
  assert.equal(verseVoiceNotice({ reciter: mapped[0] }), null);
});

test('a reciter we cannot serve is substituted, and the notice names the chosen and the playing voice', () => {
  // qa-35 is Saleh al Taleb, the reciter in the original report: in the full-surah catalog, not in
  // the verse one, and not in the table.
  assert.equal(
    VERSE_VOICE_OF['qa-35'],
    undefined,
    'the reported reciter must still exercise the notice'
  );
  const voice = verseVoiceFor('qa-35');
  assert.equal(voice.substituted, true);
  assert.equal(voice.id, DEFAULT_RECITER);
  assert.deepEqual(verseVoiceNotice({ reciter: 'qa-35' }), {
    chosenId: 'qa-35',
    voiceId: DEFAULT_RECITER,
  });
});

test('no choice at all is not a substitution', () => {
  assert.deepEqual(verseVoiceFor(undefined), { id: DEFAULT_RECITER, substituted: false });
  assert.equal(verseVoiceNotice({}), null);
  assert.equal(verseVoiceNotice({ reciter: null }), null);
});

test('the notice exists in both locales and carries both placeholders', () => {
  for (const lang of ['en', 'ar']) {
    const text = t('audio.verseVoiceNotice', lang, { chosen: 'A', voice: 'B' });
    assert.ok(text.includes('A') && text.includes('B'), `${lang} must name both voices`);
    assert.ok(!text.includes('{chosen}') && !text.includes('{voice}'), `${lang} must fill both`);
  }
});

/**
 * THE STALENESS THIS TABLE CAN SUFFER, and the only one it can: an id that stops existing in one of
 * the two catalogs. A table nobody re-checks goes stale silently, so this is the cheap catch.
 */
test('every table entry still exists in both catalogs, and carries its evidence', () => {
  const ids = new Set(catalog().map((r) => r.id));
  for (const [fullId, entry] of Object.entries(VERSE_VOICE_OF)) {
    assert.ok(ids.has(fullId), `${fullId} is no longer in data/reciters.json`);
    assert.ok(
      QURAN_RECITER_IDS.has(entry.verseId),
      `${fullId} points at ${entry.verseId}, not a verse id`
    );
    assert.ok(entry.fullName && entry.verseName, `${fullId} must record both catalogs' names`);
    assert.ok(entry.kindBasis, `${fullId} must record why the recording kind matches`);
  }
});

test('the table never maps two catalogs onto an id the verse CDN does not serve', () => {
  for (const entry of Object.values(VERSE_VOICE_OF)) {
    assert.ok(QURAN_RECITER_IDS.has(entry.verseId));
  }
});
