/**
 * reset-strings.test.js — (2027-01-02)
 *
 * The reset flow used to say "Reset All Data" and then a confirmation that named
 * three things - favorites, statistics, settings - while the reset erases every
 * persisted key in the app: notes, bookmarks, memorisation records, counters,
 * custom content, playlists, zakat figures, the recitations downloaded for
 * offline listening, and the rolling auto-backup that is the only copy a reader
 * could have come back to.
 *
 * These assertions hold the three strings that replaced it, and the one fact the
 * longest of them depends on: the wipe removes the auto-backup key.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('the three reset strings exist in both languages', () => {
  for (const key of ['settings.resetData', 'settings.resetConfirm', 'settings.resetDone']) {
    assert.ok(en[key], `EN ${key}`);
    assert.ok(ar[key], `AR ${key}`);
  }
});

test('the confirmation names more than the three things it used to', () => {
  // The old sentence said favorites, statistics and settings. The reset takes
  // notes, bookmarks, memorisation and reading records, counters and anything
  // the reader added as well, so the sentence has to say so - in both languages,
  // each in its own words rather than the English ones.
  const words = {
    EN: ['notes', 'bookmarks', 'counters'],
    AR: ['الملاحظات', 'العلامات', 'العدّادات'],
  };
  for (const [lang, strings] of [
    ['EN', en],
    ['AR', ar],
  ]) {
    const line = strings['settings.resetConfirm'];
    for (const word of words[lang]) assert.ok(line.includes(word), `${lang} names ${word}`);
    assert.ok(line.length > 120, `${lang} confirmation is a sentence, not a phrase`);
  }
});

test('the confirmation names the downloaded recitations, and names them last', () => {
  // The wipe deletes the audio database by name and every -data cache
  // (js/app/drawer.js, wipeAppDataForReset). A reader with hundreds of
  // megabytes of recitations was being told only about notes. The downloads go
  // last in both languages because the eye stops at the end of a list, and it
  // is the line a reader would most regret skimming past.
  const phrases = {
    EN: {
      recitations: 'the recitations you downloaded to listen offline',
      earlier: ['settings', 'favourites', 'notes', 'bookmarks', 'counters'],
    },
    AR: {
      recitations: 'التلاوات التي حمّلتها للاستماع دون اتصال',
      earlier: ['الإعدادات', 'المفضلة', 'الملاحظات', 'العلامات', 'العدّادات'],
    },
  };
  for (const [lang, strings] of [
    ['EN', en],
    ['AR', ar],
  ]) {
    const line = strings['settings.resetConfirm'];
    const { recitations, earlier } = phrases[lang];
    const at = line.indexOf(recitations);
    assert.ok(at > -1, `${lang} names the recitations downloaded for offline listening`);
    for (const word of earlier) {
      const wordAt = line.indexOf(word);
      assert.ok(wordAt > -1, `${lang} still names ${word}`);
      assert.ok(wordAt < at, `${lang}: ${word} comes before the recitations, which go last`);
    }
    // Nothing is listed after the recitations: the sentence that follows the
    // list is the one about no other copy existing.
    const after = line.slice(at + recitations.length);
    const closing = {
      EN: '. No other copy exists on this device to come back to afterwards.',
      AR: '. ولا توجد نسخة أخرى على هذا الجهاز يمكن الرجوع إليها بعد المحو.',
    };
    assert.ok(after.startsWith(closing[lang]), `${lang}: the recitations are the last item listed`);
  }
});

test('the khatma plan is named outright, and the Arabic catch-all reaches it', () => {
  // «المحتوى الذي أضفته» reads as content: the adhkar, the duas, what a reader
  // writes. It does not reach the reminders, the khatma plan, the zakat figures
  // or the saved prayer locations, all of which the wipe takes. The catch-all is
  // now «وكل ما أضفته», and the khatma plan is named in both languages because it
  // is months of a reader's work and nobody would file it under content.
  const line = en['settings.resetConfirm'];
  const arLine = ar['settings.resetConfirm'];
  assert.ok(line.includes('your khatma plan and its history'), 'EN names the khatma plan');
  assert.ok(arLine.includes('وخطّتك للختمة وسجلّها'), 'AR names the khatma plan and its history');
  assert.ok(arLine.includes('وكل ما أضفته'), 'AR catch-all is everything you added');
  assert.ok(!arLine.includes('المحتوى الذي أضفته'), 'AR no longer says "the content you added"');
  // The khatma plan sits before the recitations, which stay last.
  const recitations = arLine.indexOf('التلاوات التي حمّلتها');
  assert.ok(
    arLine.indexOf('وخطّتك للختمة') < recitations,
    'AR: the khatma plan comes before the recitations'
  );
  const enRecitations = line.indexOf('the recitations you downloaded');
  assert.ok(
    line.indexOf('your khatma plan') < enRecitations,
    'EN: the khatma plan comes before the recitations'
  );
});

test('the confirmation rests on the auto-backup key being removed by the wipe', () => {
  const drawer = read('js/app/drawer.js');
  const at = drawer.indexOf('wipeAppDataForReset');
  assert.ok(at > -1, 'the wipe exists');
  const body = drawer.slice(at);
  assert.ok(
    body.includes("'nur-al-dhikr-auto-backup'"),
    'the wipe removes the auto-backup key - the sentence "no other copy exists" is true only while it does'
  );
  assert.ok(
    body.includes('no other copy exists') || body.includes('لا توجد نسخة أخرى'),
    'the comment at that line names the reader-facing sentence it holds up'
  );
});

test('the wipe ends in a toast rather than in silence', () => {
  const system = read('js/app/handlers/system.js');
  const at = system.indexOf("'confirm-reset-all'");
  assert.ok(at > -1, 'the reset handler exists');
  const body = system.slice(at, at + 1600);
  assert.ok(body.includes("t('settings.resetDone'"), 'the handler shows the after-wipe toast');
  assert.ok(body.includes('showToast'), 'through the shared toast');
});
