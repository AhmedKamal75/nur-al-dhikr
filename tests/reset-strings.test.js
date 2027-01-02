/**
 * reset-strings.test.js — (2027-01-02)
 *
 * The reset flow used to say "Reset All Data" and then a confirmation that named
 * three things - favorites, statistics, settings - while the reset erases every
 * persisted key in the app: notes, bookmarks, memorisation records, counters,
 * custom content, playlists, zakat figures, and the rolling auto-backup that is
 * the only copy a reader could have come back to.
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
  // the reader added as well, so the sentence has to say so.
  for (const [lang, strings] of [
    ['EN', en],
    ['AR', ar],
  ]) {
    const line = strings['settings.resetConfirm'];
    for (const word of ['notes', 'bookmarks', 'counters']) {
      if (lang === 'EN') assert.ok(line.includes(word), `${lang} names ${word}`);
    }
    assert.ok(line.length > 120, `${lang} confirmation is a sentence, not a phrase`);
  }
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
