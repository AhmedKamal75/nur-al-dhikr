/**
 * arabic-reserved-words.test.js — row 107, made true by a test instead of a note.
 *
 * The app's Arabic has words already spoken for (docs/ARABIC-RESERVED-WORDS.md):
 * تنبيه and إشعار are the notification field, ملاحظة is the reader's own notes.
 * A new string that reuses one of them means something else to the reader, and
 * «الملاحظة تختفي» would say their note had been deleted.
 *
 * The list below is the set that legitimately uses them today - every one is about
 * notifications, alerts or notes. Adding to it is a decision; this test exists so
 * the decision is made rather than assumed.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const ar = readFileSync(ROOT + 'js/core/i18n/ar.js', 'utf8');
const doc = readFileSync(ROOT + 'docs/ARABIC-RESERVED-WORDS.md', 'utf8');

const RESERVED = ['تنبيه', 'إشعار', 'ملاحظة'];

/** Keys that may use a reserved word, because that is what they are about. */
const ALLOWED = new Set([
  'about.capPrayer',
  'about.gd.tasbih',
  'calendar.addNote',
  'calendar.hasNotes',
  'calendar.sheet.note',
  'count.note.many',
  'count.note.one.acc',
  'count.note.one.gen',
  'count.note.one.nom',
  'editor.fieldCustomGrade',
  'hadith.addNote',
  'hadith.noteDeleted',
  'hadith.noteSaved',
  'hadith.noteTitle',
  'list.filterGifts',
  'mushaf.noteLabel',
  'mushaf.notePh',
  'notes.add',
  'notes.deleted',
  'notes.edit',
  'notes.emptyHint',
  'notes.modalTitle',
  'notes.saved',
  'onboarding.notifications',
  'onboarding.notificationsPrime',
  'prayer.adhanVolume',
  'prayer.alertMode',
  // (2026-12-26) the alert notice itself: the lead and the condition line
  // that says what else has to be true for an alert to arrive. These are
  // about notifications, which is what the two words are reserved for.
  'prayer.alertNoticeDetail',
  'prayer.alertNoticeLead',
  'prayer.alertOff',
  'prayer.alertOffNote',
  'prayer.alertOn',
  'prayer.alertSound',
  'prayer.alertSoundNote',
  'prayer.enableNotifications',
  'prayer.iqamaHint',
  'prayer.notifDenied',
  'prayer.notifGranted',
  'prayer.offsetsHint',
  'prayer.quietCancels',
  'prayer.quietCancelsHint',
  'prayer.quietHint',
  'prayer.reliabilityArmed',
  'prayer.reliabilityPermission',
  'prayer.reliabilityTab',
  'prayer.sheet.adhan',
  'prayer.tzZoneShown',
  'preset.dailyVerse',
  'ramadan.alertsDenied',
  'ramadan.alertsNeedPermission',
  'ramadan.alertsNote',
  'ramadan.alertsTitle',
  'ramadan.enableNotifications',
  'ramadan.notificationsDenied',
  'ramadan.notificationsGranted',
  'ramadan.suhoorOffset',
  'schedule.alsoCalendar',
  'schedule.note',
  'settings.dailyVerseReminder',
  'settings.milestone',
  'settings.notifications',
  'tajweed.conventionSources',
  'worship.sadaqahNote',
  'zakat.hawlNote',
]);

const used = [];
for (const m of ar.matchAll(/'([\w.]+)':\s*'((?:[^'\\]|\\.)*)'/g)) {
  const [, key, value] = m;
  if (RESERVED.some((w) => value.includes(w))) used.push(key);
}

test('the doc names every reserved word and what it already means', () => {
  for (const w of RESERVED) assert.ok(doc.includes(w), `the list names ${w}`);
  assert.match(doc, /السطر/, 'and names what the notice uses instead');
  assert.match(doc, /محدَّدة/, 'and the word the mark uses, so the notices stay aligned');
});

test('no string reuses a reserved word without being on the list', () => {
  const unexpected = used.filter((k) => !ALLOWED.has(k)).sort();
  assert.deepEqual(
    unexpected,
    [],
    `these keys use تنبيه/إشعار/ملاحظة and are not listed: ${unexpected.join(', ')}`
  );
});

test('the list does not keep entries that no longer use one', () => {
  const stale = [...ALLOWED].filter((k) => !used.includes(k)).sort();
  assert.deepEqual(stale, [], `these keys are listed but no longer use one: ${stale.join(', ')}`);
});
