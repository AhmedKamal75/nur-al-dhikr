/**
 * tests/en-count-agreement.test.js — (v5.17.307) counts agree with their number,
 * in both languages.
 *
 * The Arabic interface went through the count table in 5.17.301, so a counted
 * noun there agrees with its number. Two things were still wrong:
 *
 *   - English frames shaped '{n} pages' are right for 3 and wrong for 1, and
 *     eleven keys were reachable with n = 1 — "1 pages today" on the Home strip.
 *   - Two Arabic frames kept their own noun while the call site had already
 *     passed a counted phrase, so the noun rendered twice: «٣ صلوات صلاة هذا
 *     الشهر» on the prayer screen and «٣ عيّنات عيّنة» in the gap panel.
 *
 * The rule that sorts them is per slot, not per key:
 *
 *   - Label-first — a noun, then the number («صفحات اليوم: {n}»). The number
 *     stays bare, so nothing can agree wrongly and no phrase may be passed.
 *   - Inline — the number sits inside a clause and the frame carries its own
 *     noun. The noun comes OUT of the frame and the counted phrase goes in.
 *
 * So the guard walks both dictionaries. An English value with a plural word
 * straight after {n} must be a count row, an inline key, or a proven exception.
 * An Arabic value for an inline key must have lost its noun, and rendering it
 * with a phrase must not print that noun twice.
 *
 * An exception without a proof does not go in the list.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { t } from '../js/core/i18n.js';
import { prayerCount, sampleCount, dayCount, noteCount } from '../js/core/i18n/plural.js';

function entries(file) {
  const src = readFileSync(new URL(file, import.meta.url), 'utf8');
  const out = new Map();
  const re = /'([\w.]+)'\s*:\s*'((?:[^'\\]|\\.)*)'/g;
  let m;
  while ((m = re.exec(src))) out.set(m[1], m[2].replace(/\\u00B7/g, '·'));
  return out;
}
const EN = entries('../js/core/i18n/en.js');
const AR = entries('../js/core/i18n/ar.js');

/** Words ending in s that are not plurals of a counted noun. */
const NOT_A_PLURAL = new Set([
  'this',
  'that',
  'his',
  'its',
  'was',
  'is',
  'us',
  'as',
  'has',
  'does',
  'goes',
  'less',
  'always',
  'towards',
  'afterwards',
  'across',
  'unless',
  'yes',
  'plus',
  'perhaps',
  'sometimes',
  'else',
  'needs',
  'means',
  'remains',
  'seconds',
  'minutes',
  // (v5.17.318) A unit abbreviation, not a plural word: `units.s` is "{n} s"
  // beside "units.h" and "units.m", and the guard's own rule is the `s` at the
  // end, so the one abbreviation that ends in s has to be named. The token is
  // exact, so no frame that writes an actual plural after {n} is exempted here.
  's',
]);

/** A plural word straight after {n}: "pages", "entries", "surahs". */
const pluralAfterN = (value) => {
  const m = /\{n\}\s+([a-z]+)\b/.exec(value);
  if (!m) return null;
  const word = m[1];
  if (NOT_A_PLURAL.has(word)) return null;
  return /s$/.test(word) ? word : null;
};
const PLURAL_AFTER_N = { test: (v) => pluralAfterN(v) !== null };

/**
 * Inline keys: the frame carries no noun, the phrase goes in. `stem` is the
 * Arabic noun the frame must have given up, and `feed` is what the call sites
 * pass. A stem appearing twice in a rendered string is the bug this guards.
 */
const INLINE = {
  'plog.monthCount': { stem: 'صلا', feed: (n, lang) => prayerCount(n, lang) },
  'stats.gapSamples': { stem: 'عيّن', feed: (n, lang) => sampleCount(n, lang) },
  'home.invite.ramadanBodyNear': { stem: 'الأيام', feed: (n, lang) => dayCount(n, lang) },
  'notes.count': { stem: 'ملاحظ', feed: (n, lang) => noteCount(n, lang) },
};

/** Exceptions, each with the reason its number cannot be 1. */
const EXCEPTIONS = {
  'audio.downloadMany':
    'only returned when the pending count is above ten (domain/audioBatch.js), and the Arabic number sits in parentheses agreeing with nothing',
  'audio.echoPauseOpt': 'only ever receives 3, 8 or 15 seconds',
};

test('no English frame puts a plural word straight after {n}', () => {
  const offenders = [];
  for (const [key, value] of EN) {
    if (key.startsWith('count.')) continue;
    if (!PLURAL_AFTER_N.test(value)) continue;
    if (INLINE[key] || EXCEPTIONS[key]) continue;
    offenders.push(`${key}: '${value}'`);
  }
  assert.deepEqual(offenders, [], 'English frames that can still say "1 pages"');
});

test('every inline English frame is bare enough to take a phrase', () => {
  for (const key of Object.keys(INLINE)) {
    const value = EN.get(key);
    assert.ok(value, `${key} missing from en.js`);
    assert.ok(value.includes('{n}'), `${key} has no {n}: '${value}'`);
    assert.ok(!PLURAL_AFTER_N.test(value), `${key} still pluralises: '${value}'`);
  }
});

test('every inline Arabic frame gave its noun up', () => {
  for (const [key, { stem }] of Object.entries(INLINE)) {
    const value = AR.get(key);
    assert.ok(value, `${key} missing from ar.js`);
    assert.ok(
      !value.includes(stem),
      `${key} keeps its own noun («${stem}») and will render it twice: '${value}'`
    );
  }
});

test('no inline frame prints its noun twice when fed a phrase', () => {
  const offenders = [];
  for (const [key, { stem, feed }] of Object.entries(INLINE)) {
    for (const n of [1, 3, 11]) {
      for (const lang of ['ar', 'en']) {
        const rendered = t(key, lang, { n: feed(n, lang) });
        const count = rendered.split(stem).length - 1;
        if (lang === 'ar' && count > 1) offenders.push(`${key} ar n=${n}: '${rendered}'`);
        if (lang === 'en' && /\b1 [a-z]+s\b/.test(rendered))
          offenders.push(`${key} en n=${n}: '${rendered}'`);
      }
    }
  }
  assert.deepEqual(offenders, [], 'counted phrases rendered against frames that disagree');
});

test('every exception carries a reason rather than a shrug', () => {
  for (const [key, proof] of Object.entries(EXCEPTIONS)) {
    assert.ok(proof && proof.length > 20, `${key} needs a proof, not a note`);
  }
});
