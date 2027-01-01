/**
 * offline-essentials.test.js — the "works offline" promise (v5.17.17)
 *
 * The About copy says "Everything lives on your device and works
 * offline". An independent audit found that false for the corpus people
 * actually recite from: on a first visit with no prior signal, #/quran
 * and #/mushaf rendered error states, because the only path to the data
 * was a Download button on a screen nobody had been told about.
 *
 * These tests pin the fix at three levels: the guard logic that decides
 * whether to spend a reader's bandwidth, the wiring that starts it, and
 * the opt-out that keeps it from being a surprise.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { DEFAULT_SETTINGS } from '../js/core/config.js';
import { sanitizeSettings } from '../js/core/config/sanitize.js';
import { essentialsAutoBlocker, ESSENTIAL_GROUPS_TEST } from '../js/app/offlineJobs.js';
import { renderOffline } from '../js/views/offline.js';
import { t } from '../js/core/i18n.js';

const root = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test("the essentials batch is small enough to be the app's baseline", () => {
  // The whole justification for auto-downloading is that it is cheap. If a
  // future corpus growth pushes this past a few MB, auto-download stops
  // being respectful and this test is the reminder to make it opt-in.
  assert.deepEqual([...ESSENTIAL_GROUPS_TEST], ['quran', 'mushaf']);
  const offline = read('js/domain/offline.js');
  // 114 surahs + 604 mushaf pages, and nothing that scales with the hadith
  // corpus. translations/hadith/tafsir/words must stay OUT of this set.
  for (const heavy of ['translationUrls', 'hadithUrls', 'tafsirUrls', 'wordsUrls']) {
    assert.equal(
      Object.values(ESSENTIAL_GROUPS_TEST).includes(heavy),
      false,
      `${heavy} must not be an auto-downloaded essential`
    );
    assert.ok(offline.includes(heavy), `${heavy} builder still exists`);
  }
});

test('the default is ON, so an un-upgraded install still gets the corpus', () => {
  assert.equal(
    DEFAULT_SETTINGS.offlineEssentialsAuto,
    true,
    'default must be on: an absent key must not read as "no"'
  );
  // A settings blob written by an older version has no key at all. That must
  // sanitize to true, not to undefined/false.
  const fromOld = sanitizeSettings({ ...DEFAULT_SETTINGS, offlineEssentialsAuto: undefined });
  assert.equal(fromOld.offlineEssentialsAuto, true, 'missing key sanitizes to the default');
  // The house rule for every boolean here is "boolean or fall back to the
  // default". For a setting that spends bandwidth that resolves the SAFE
  // way: a junk value reads as ON, so we download rather than silently
  // leaving a reader with a dead Qur'an and no explanation.
  assert.equal(
    sanitizeSettings({ offlineEssentialsAuto: 0 }).offlineEssentialsAuto,
    true,
    'junk falls back to the default, which is the safe direction'
  );
  assert.equal(sanitizeSettings({ offlineEssentialsAuto: false }).offlineEssentialsAuto, false);
  assert.equal(sanitizeSettings({ offlineEssentialsAuto: true }).offlineEssentialsAuto, true);
});

test('every guard that would spend bandwidth unasked reports a reason', () => {
  const done = { offline: { quran: { done: 9, total: 9 }, mushaf: { done: 8, total: 8 } } };
  assert.equal(essentialsAutoBlocker(done, true), 'complete', 'already downloaded');
  assert.equal(
    essentialsAutoBlocker({ ...done, offlineEssentialsAuto: false }, true),
    'opted-out',
    'reader said no'
  );
  assert.equal(essentialsAutoBlocker({}, false), 'offline', 'no connection to spend');
  assert.equal(essentialsAutoBlocker({}, true), null, 'nothing blocks a first run');
});

test('a partly-finished batch is retried, a finished one is not', () => {
  const partial = { offline: { quran: { done: 40, total: 228 }, mushaf: { done: 0, total: 0 } } };
  assert.equal(
    essentialsAutoBlocker(partial, true),
    null,
    'a half-finished download must resume, not be treated as done'
  );
  // done > total is a corrupt row; treating it as complete would strand the
  // reader with a permanently "downloaded" lie.
  const corrupt = { offline: { quran: { done: 999, total: 228 }, mushaf: { done: 8, total: 8 } } };
  assert.notEqual(essentialsAutoBlocker(corrupt, true), 'complete', 'absurd counts are not "done"');
});

test('boot starts the batch, and a failure there cannot stop the app opening', () => {
  const boot = read('js/app/boot.js');
  assert.ok(boot.includes('maybeAutoDownloadEssentials'), 'boot triggers the essentials batch');
  // The dynamic import sits in its own try/catch. Offline reading is a
  // promise, never a boot dependency: an unhandled rejection on this path
  // would leave a blank screen instead of the app.
  const at = boot.indexOf("import('./offlineJobs.js')");
  assert.ok(at > 0, 'the engine is imported lazily, not at module load');
  const after = boot.slice(at, at + 700);
  assert.match(after, /catch\s*\([^)]*\)\s*\{/, 'a catch guards the lazy import');
  assert.match(
    after,
    /essentials auto-download unavailable/,
    'and it reports rather than swallowing the reason'
  );
  assert.equal(/essentials auto-download unavailable[\s\S]{0,120}throw/.test(after), false);
});

test('the batch runs through the tolerant engine, never install-time addAll', () => {
  // addAll is all-or-nothing: folding 1,436 corpus files into the shell
  // install would let one flaky fetch fail the whole app. The essentials
  // must reuse the per-file, per-group-counted batch engine instead.
  const sw = read('sw.js');
  assert.equal(
    /addAll\([^)]*quran/i.test(sw),
    false,
    'the service worker must not addAll the corpus'
  );
  // The check is on the APP_SHELL literal itself, not on the few thousand
  // characters of source that follow it: the shell's own precache list is what
  // an install waits on, and that list must never grow a corpus path.
  const shellLiteral = /const APP_SHELL = \[([\s\S]*?)\n\];/.exec(sw)?.[1] || '';
  assert.ok(shellLiteral.length > 0, 'the APP_SHELL literal must be findable');
  // Two metadata files and the mushaf line grid are the written exception:
  // every audio tap and every mushaf open needs them before anything can
  // render, and DATA_CACHE is where the batch below evicts the oldest entries.
  // The grid joined them in 5.17.348 because a page cannot be drawn without it
  // at all. Everything else stays out of the install path, which is what this
  // test guards. The exception's shape is pinned by
  // tests/precache-audio-meta.test.js.
  const dataEntries = [...shellLiteral.matchAll(/'(data\/[^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(
    dataEntries,
    ['data/quran-meta.json', 'data/mushaf-meta.json', 'data/mushaf/lines.json'],
    'only the two metadata files and the grid may sit inside the APP_SHELL literal'
  );
  const jobs = read('js/app/offlineJobs.js');
  assert.ok(jobs.includes('runOfflineBatch'), 'reuses the counted batch engine');
});

test('the reader can see it, and turn it off, in both languages', () => {
  const view = read('js/views/offline.js');
  assert.ok(view.includes('offline-toggle-essentials-auto'), 'a real switch, not a hidden default');
  const handlers = read('js/app/handlers/offline.js');
  assert.ok(
    handlers.includes('offline-toggle-essentials-auto'),
    'the switch resolves to a handler'
  );
  for (const lang of ['en', 'ar']) {
    const i18n = read(`js/core/i18n/${lang}.js`);
    for (const key of [
      'offline.essentialsLabel',
      'offline.essentialsBody',
      'offline.essentialsOff',
    ]) {
      assert.ok(i18n.includes(`'${key}'`), `${lang} is missing ${key}`);
    }
  }
});

test('the essentials switch is structurally primary, before storage-meter details', () => {
  const view = read('js/views/offline.js');
  const essentials = view.indexOf('class="offline-essentials offline-essentials--primary"');
  const meter = view.indexOf('${meter}');
  const audio = view.indexOf('${audioMeter}');
  const cache = view.indexOf('${cacheSlider}');
  assert.ok(essentials >= 0, 'primary essentials surface is emitted');
  assert.ok(essentials < meter, 'essentials must appear before meter details');
  assert.ok(essentials < audio, 'essentials must appear before audio details');
  assert.ok(essentials < cache, 'essentials must appear before cache details');
  assert.match(
    read('assets/css/deslopify.css'),
    /offline-essentials--primary[\s\S]*border-inline-start: 3px solid var\(--color-primary\)/
  );
});

test('the essentials card says it once, beside the switch it describes', () => {
  const view = read('js/views/offline.js');
  const hits = view.split("t('offline.essentialsBody'").length - 1;
  assert.equal(
    hits,
    1,
    'the paragraph renders once, in the row label beside the switch, not also above the toggle'
  );
});

test('neither storage line asks the reader for a quota the browser invented', () => {
  for (const lang of ['en', 'ar']) {
    const src = read(`js/core/i18n/${lang}.js`);
    for (const key of ['offline.storageMeter', 'settings.dataStorage']) {
      const line = src.split('\n').find((l) => l.trim().startsWith(`'${key}'`));
      assert.ok(line, `${lang} is missing ${key}`);
      assert.ok(
        !line.includes('{quota}'),
        `${lang} ${key} still shows a denominator: quota is a per-origin budget, not free space`
      );
      assert.ok(line.includes('{used}'), `${lang} ${key} lost the number it exists to show`);
    }
  }
});

/**
 * (2027-01-01) THE DESCRIPTION RENDERS IN BOTH STATES, AND THAT IS THE POINT.
 *
 * The card used to swap its whole sentence with the switch: on, the reader got
 * the description and the ~8 MB figure; off, the state where the reader is
 * actually deciding, got a status line and no figure. The guard above counts
 * renderings in the source and was satisfied by that, because the state lost
 * its text entirely rather than duplicating it. So this case renders the view
 * with the switch off and asks for the number.
 */
function offlineState(over = {}, lang = 'en') {
  return {
    settings: { language: lang, ...over.settings },
    reminders: [],
    profiles: [],
    activeProfile: 'main',
    statistics: { totalRecitations: 0 },
    favorites: [],
    history: [],
    collections: [],
    backupMeta: { lastBackupAt: null, lastAutoBackupAt: null, lastAutoBackupBytes: null },
    offlineJobs: { running: false, group: null, done: 0, total: 0, failed: 0, quota: null },
  };
}

test('the description and its size render in both states of the switch', () => {
  for (const lang of ['en', 'ar']) {
    for (const auto of [true, false]) {
      const html = renderOffline(offlineState({ settings: { offlineEssentialsAuto: auto } }, lang));
      const [before, after] = t('offline.essentialsBody', lang, { size: '@@SIZE@@' }).split(
        '@@SIZE@@'
      );
      assert.ok(before && after, `${lang}: the description has a size placeholder to find`);
      const occurrences = html.split(before).length - 1;
      assert.equal(occurrences, 1, `${lang}, auto=${auto}: the description renders exactly once`);
      assert.ok(
        html.includes(before) && html.includes(after),
        `${lang}, auto=${auto}: the size is there`
      );
      const status = auto ? t('offline.essentialsOn', lang) : t('offline.essentialsOff', lang);
      assert.ok(html.includes(status), `${lang}, auto=${auto}: the row says which state it is in`);
      const other = auto ? t('offline.essentialsOff', lang) : t('offline.essentialsOn', lang);
      assert.ok(!html.includes(other), `${lang}, auto=${auto}: the row says one state, not both`);
    }
  }
});
