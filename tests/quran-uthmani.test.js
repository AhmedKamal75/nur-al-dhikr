/**
 * quran-uthmani.test.js — the text the page draws must be the canonical Uthmani text.
 *
 * (2026-12-31, Main) The Qur'an is the one thing in this app that must never be wrong, and until now
 * it was the one thing with no guard on it: nothing in the tree would have gone red if a letter of
 * `data/mushaf` changed. This holds the property instead, over the whole book - 6,236 ayahs, no
 * sample - against the canonical Uthmani snapshot in `tests/fixtures/quran-uthmani-canonical.json`.
 *
 * WHAT IS ASSERTED, AND WHAT IS DELIBERATELY NOT. The comparison is on the letter skeleton: the
 * letters of each ayah, in order, with the marks, the kashida and the carrier forms folded away by
 * the three folds named below. A difference in a LETTER fails. A difference in a mark, in the
 * kashida tatweel, or in how a hamza carrier is encoded does not, because those are the page's
 * rendering conventions rather than its text, and a guard that goes red for kashida is a guard
 * someone turns off within the week.
 *
 * THE THREE FOLDS, NAMED RATHER THAN TUNED. A fold widened until a failure disappears is the check
 * measuring itself, so the ranges are written out and nothing else is folded:
 *   1. Tatweel U+0640 and every combining mark and waqf sign are dropped - U+064B..U+065F,
 *      U+0670, U+06D6..U+06ED, U+08D3..U+08FF, U+0610..U+061A - so kashida padding and the
 *      print's small-meem and waqf signs are invisible to the check.
 *   2. A combining hamza (U+0654, U+0655) counts as the standalone hamza U+0621, because the page
 *      seats it as a mark where the canonical text writes it as a letter.
 *   3. The alef carriers and the final-ya shape fold to one letter each: U+0622, U+0623, U+0625 to
 *      U+0627, and U+0649, U+0624, U+0626 to U+064A. These are shapes of the same letter, not
 *      different letters.
 *   4. The SEAT of a superscript alef: an alef maqsura U+0649 immediately before U+0670 is dropped,
 *      because the canonical text seats the superscript alef on a yeh where the page seats it on a
 *      tatweel, and both print the same mark in the same place. This fold exists for exactly two
 *      ayahs in the book, 12:39 and 12:41 ("يَٰصَىٰحِبَىِ"); with it removed those two go red, which
 *      is the honest state of the question - it is the one place where our stream is one seat
 *      character short of the canonical one.
 *
 * THE BASMALA IS NOT PART OF AYAH 1. Two canonical editions prefix it to the first ayah of each
 * surah and the page draws it separately, so it is stripped before comparing - otherwise the check
 * reports 113 failures that are not differences.
 *
 * THE FAILURE NAMES THE PLACE. A count is what made an earlier 3,603-place disagreement between two
 * of our own data files look like a crisis when not one word of it was a spelling difference; so a
 * failure here names the surah, the ayah, the position in the ayah, and the two codepoints.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url);
const CANON = JSON.parse(
  readFileSync(new URL('./fixtures/quran-uthmani-canonical.json', import.meta.url), 'utf8')
);

const MARKS = new Set();
for (const [from, to] of [
  [0x064b, 0x065f],
  [0x06d6, 0x06ed],
  [0x08d3, 0x08ff],
  [0x0610, 0x061a],
]) {
  for (let c = from; c <= to; c += 1) MARKS.add(String.fromCodePoint(c));
}
MARKS.add('\u0670'); // superscript alef
MARKS.add('\u0640'); // tatweel, the kashida padding
MARKS.delete('\u0654'); // combining hamza, folded to a letter below
MARKS.delete('\u0655');

const CARRIERS = new Map([
  ['\u0622', '\u0627'],
  ['\u0623', '\u0627'],
  ['\u0625', '\u0627'],
  ['\u0649', '\u064a'],
  ['\u0624', '\u0648'],
  ['\u0626', '\u064a'],
]);

/**
 * The letters of an ayah, in order: the four folds above and nothing else.
 * `seatFold` exists so the test below can ask which ayahs would change verdict without fold 4 -
 * a fold that absorbs a known difference has to be visible, not buried.
 */
function skeleton(text, { seatFold = true } = {}) {
  let s = seatFold ? text.replace(/\u0649(?=[\u064b-\u065f\u0670]*\u0670)/g, '') : text;
  s = s.replace(/\u0654/g, '\u0621').replace(/\u0655/g, '\u0621');
  s = [...s].filter((ch) => !MARKS.has(ch)).join('');
  s = [...s].map((ch) => CARRIERS.get(ch) || ch).join('');
  return [...s].filter((ch) => /[\u0621-\u064a]/.test(ch)).join('');
}

// The basmala as the canonical editions write it: the alef wasla U+0671 is dropped by the fold, so
// its skeleton is this and not the plain spelling of the same words.
const BASMALA = 'بسمللهلرحمنلرحيم';

/** Strip a basmala the canonical edition prefixed to ayah 1; the page draws it separately. */
function withoutBasmala(text) {
  let run = '';
  for (let i = 0; i < text.length; i += 1) {
    run += skeleton(text[i]);
    if (run === BASMALA) return text.slice(i + 1).trim();
    if (!BASMALA.startsWith(run)) return text;
  }
  return text;
}

/** Every ayah the page draws, keyed "surah:ayah", assembled from the page files themselves. */
function pageAyahs() {
  const dir = new URL('../data/mushaf/', import.meta.url);
  const ayahs = new Map();
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    const page = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    for (const chapter of page.chapters || []) {
      for (const verse of chapter.verses || []) {
        ayahs.set(`${chapter.number}:${verse.number}`, verse.text);
      }
    }
  }
  return ayahs;
}

/** The first place two skeletons part company, as a readable sentence. */
function firstDifference(surah, ayah, canonical, drawn) {
  const a = skeleton(canonical);
  const b = skeleton(drawn);
  let at = 0;
  while (at < a.length && at < b.length && a[at] === b[at]) at += 1;
  const show = (s) => s.slice(Math.max(0, at - 8), at + 9);
  const cp = (ch) =>
    ch === undefined ? 'nothing' : `"${ch}" (U+${ch.codePointAt(0).toString(16).toUpperCase()})`;
  return (
    `${surah}:${ayah} letter ${at + 1} of the ayah: canonical has ${cp(a[at])} ` +
    `where the page draws ${cp(b[at])}\n` +
    `    canonical: ...${show(a)}...\n` +
    `    the page : ...${show(b)}...`
  );
}

test('the page carries every ayah of the Qur’an, once, in its own surah', () => {
  const drawn = pageAyahs();
  assert.equal(drawn.size, 6236, 'the mushaf pages must hold 6,236 ayahs');

  const counts = new Map();
  for (const key of drawn.keys()) {
    const surah = key.split(':')[0];
    counts.set(surah, (counts.get(surah) || 0) + 1);
  }
  assert.equal(counts.size, 114, 'every surah must be drawn');

  const wrong = [];
  for (const [surah, ayahs] of Object.entries(CANON.surahs)) {
    const expected = Object.keys(ayahs).length;
    const got = counts.get(surah) || 0;
    if (got !== expected)
      wrong.push(`${surah}: canonical has ${expected} ayahs, the page draws ${got}`);
  }
  assert.deepEqual(wrong, [], `surah ayah counts disagree:\n  ${wrong.join('\n  ')}`);
});

test('every ayah the page draws is the canonical Uthmani text, letter for letter', () => {
  const drawn = pageAyahs();
  const failures = [];
  for (const [surah, ayahs] of Object.entries(CANON.surahs)) {
    for (const [ayah, canonical] of Object.entries(ayahs)) {
      const text = drawn.get(`${surah}:${ayah}`);
      if (text === undefined) {
        failures.push(`${surah}:${ayah} is in the canonical text but no page draws it`);
        continue;
      }
      const expected = surah === '1' ? canonical.trim() : withoutBasmala(canonical.trim());
      if (skeleton(expected) !== skeleton(text.trim())) {
        failures.push(firstDifference(surah, ayah, expected, text.trim()));
      }
    }
  }
  assert.deepEqual(
    failures.slice(0, 8),
    [],
    `${failures.length} ayah(s) differ from the canonical text in a letter:\n  ${failures
      .slice(0, 8)
      .join('\n  ')}`
  );
});

test('fold 4 - the superscript alef seat - is needed by exactly two ayahs, 12:39 and 12:41', () => {
  // The fold absorbs a real difference between our stream and the canonical one, so it is pinned
  // rather than trusted: the set of ayahs whose verdict changes when the fold is switched off must be
  // exactly these two. A third ayah needing it turns this red, which is the point - the exception
  // stays visible in the suite instead of living inside a fold nobody reads.
  const drawn = pageAyahs();
  const needing = [];
  for (const [surah, ayahs] of Object.entries(CANON.surahs)) {
    for (const [ayah, canonical] of Object.entries(ayahs)) {
      const text = drawn.get(`${surah}:${ayah}`);
      if (text === undefined) continue;
      const expected = surah === '1' ? canonical.trim() : withoutBasmala(canonical.trim());
      const folded = skeleton(expected) === skeleton(text.trim());
      const unfolded =
        skeleton(expected, { seatFold: false }) === skeleton(text.trim(), { seatFold: false });
      if (folded && !unfolded) needing.push(`${surah}:${ayah}`);
    }
  }
  assert.deepEqual(
    needing,
    ['12:39', '12:41'],
    `the superscript-alef seat fold is needed by ${needing.length} ayah(s): ${needing.join(', ')}`
  );
});

test('the canonical snapshot names where it came from', () => {
  const provenance = CANON._provenance;
  assert.ok(provenance, 'the fixture must carry its provenance');
  assert.equal(provenance.ayahs, 6236);
  assert.ok(provenance.fetched, 'the fetch date must be recorded');
  assert.ok(Array.isArray(provenance.sources) && provenance.sources.length >= 1);
  for (const source of provenance.sources) {
    assert.ok(source.api && source.path, 'each source must name the api and the path it came from');
  }
  assert.equal(Object.keys(CANON.surahs).length, 114);
});
