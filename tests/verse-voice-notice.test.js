/**
 * verse-voice-notice.test.js — the app says why a verse session plays a voice other than the
 * full-surah reciter the reader chose, and says it once per pair.
 *
 * (2026-12-31, Main) The report: a reader chose Saleh al Taleb, played Ya-Sin, heard Mishary Alafasy
 * and nothing said so. Two situations sit behind that and they are not the same claim, so there are
 * two sentences: the two preferences differ (both facts about our own state), and we do not have verse
 * audio for the id the reader stored (a claim about our library, not about the reciter).
 *
 * The trigger is unchanged - the full-surah choice is set and it is not the voice that will play -
 * because a rule that silenced the reported case would be the same fault with no sentence at all.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  verseVoiceFor,
  verseVoiceNotice,
  verseVoiceNoticeIsNews,
  verseVoiceNoticeKey,
} from '../js/services/surahPlayback.js';
import { store } from '../js/core/state/store.js';
import { actions } from '../js/core/state/actions.js';
import { sanitizeSettings } from '../js/core/config/sanitize.js';
import { DEFAULT_RECITER, QURAN_RECITER_IDS } from '../js/core/config/quran.js';
import { t } from '../js/core/i18n.js';

const voice = [...QURAN_RECITER_IDS][0];

/** A stand-in for localStorage: the rule is about remembering a key, not about the browser. */
const memoryStorage = () => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    map,
  };
};

test('a verse voice with no full-surah choice is used as chosen and says nothing', () => {
  assert.deepEqual(verseVoiceFor(voice), { id: voice, substituted: false });
  assert.equal(verseVoiceNotice({ reciter: voice }), null);
  assert.equal(verseVoiceNotice({ reciter: voice, moshafId: null }), null);
});

test('the reported case: the default verse voice against a chosen full-surah reciter is a PAIR notice', () => {
  // qa-35 is Saleh al Taleb, the reciter in the report. He is not a verse id, so the session plays
  // the default - and that must be announced, not silenced.
  const notice = verseVoiceNotice({ reciter: DEFAULT_RECITER, moshafId: 'qa-35' });
  assert.deepEqual(notice, { kind: 'pair', chosenId: 'qa-35', voiceId: DEFAULT_RECITER });
});

test('the same voice in both places says nothing', () => {
  assert.equal(verseVoiceNotice({ reciter: voice, moshafId: voice }), null);
});

test('a stored id we have no verse audio for is a COERCION notice, naming both voices', () => {
  const notice = verseVoiceNotice({ reciter: 'not-a-voice', moshafId: null });
  assert.deepEqual(notice, { kind: 'coercion', chosenId: 'not-a-voice', voiceId: DEFAULT_RECITER });
  assert.equal(verseVoiceFor('not-a-voice').substituted, true);
});

test('no choice at all is not a substitution', () => {
  assert.deepEqual(verseVoiceFor(undefined), { id: DEFAULT_RECITER, substituted: false });
  assert.equal(verseVoiceNotice({}), null);
  assert.equal(verseVoiceNotice({ reciter: null }), null);
});

test('a notice is news when the pair changes, and not news again after', () => {
  const pair = verseVoiceNotice({ reciter: DEFAULT_RECITER, moshafId: 'qa-35' });
  const key = verseVoiceNoticeKey(pair);
  assert.equal(verseVoiceNoticeIsNews(pair, null), true, 'the first time is news');
  assert.equal(verseVoiceNoticeIsNews(pair, key), false, 'the same pair is not news again');
  const coercion = verseVoiceNotice({ reciter: 'not-a-voice' });
  assert.notEqual(key, verseVoiceNoticeKey(coercion), 'the two situations are different news');
  assert.equal(verseVoiceNoticeIsNews(coercion, key), true);
  assert.equal(verseVoiceNoticeIsNews(null, key), false, 'no notice is never news');
});

test('the pair the reader was told about survives the store and the sanitizer', () => {
  const pair = verseVoiceNotice({ reciter: DEFAULT_RECITER, moshafId: 'qa-35' });
  const key = verseVoiceNoticeKey(pair);
  store.dispatch(
    actions.updateSettings({
      audio: { ...store.getState().settings.audio, verseVoiceNoticeSeen: key },
    })
  );
  assert.equal(store.getState().settings.audio.verseVoiceNoticeSeen, key);
  // a restored state must keep the pair quiet, and a hostile value must not silence anything
  const restored = sanitizeSettings({
    ...store.getState().settings,
    audio: { ...store.getState().settings.audio, verseVoiceNoticeSeen: key },
  });
  assert.equal(restored.audio.verseVoiceNoticeSeen, key);
  assert.equal(
    sanitizeSettings({ audio: { verseVoiceNoticeSeen: 42 } }).audio.verseVoiceNoticeSeen,
    null
  );
  store.dispatch(
    actions.updateSettings({
      audio: { ...store.getState().settings.audio, verseVoiceNoticeSeen: null },
    })
  );
});

test('both sentences exist in both locales, fill both placeholders, and are not each other', () => {
  const seen = {};
  for (const lang of ['en', 'ar']) {
    for (const key of ['audio.verseVoiceNotice', 'audio.verseVoicePair']) {
      const text = t(key, lang, { chosen: 'CHOSEN', voice: 'VOICE' });
      assert.ok(text.includes('CHOSEN') && text.includes('VOICE'), `${lang} ${key} must name both`);
      assert.ok(
        !text.includes('{chosen}') && !text.includes('{voice}'),
        `${lang} ${key} must fill both`
      );
      seen[`${lang}:${key}`] = text;
    }
    assert.notEqual(
      seen[`${lang}:audio.verseVoiceNotice`],
      seen[`${lang}:audio.verseVoicePair`],
      `${lang} must not reuse one sentence for both situations`
    );
  }
});
