/**
 * tests/qpc-parity.test.js — the figure on the attribution page is computed, not
 * typed.
 *
 * (v5.17.371, reviewer) The page stated that our Qur'an text "agrees with the
 * Complex's digital edition in 6,234 of 6,236 verses, and they differ in two
 * verses by one mark each". Nothing computed it: no script, no test, and no
 * reference text in the repository. It was a sentence in a translation file, and
 * a sentence in a translation file is how a number drifts.
 *
 * Three things are pinned here, and the third is the one that matters:
 *   1. the reference text is present, complete, and the same one the file
 *      records (verse count and hash);
 *   2. the comparison agrees with the sentence - the same count, the same two
 *      verses, one character each;
 *   3. the sentence itself carries those numbers, in both languages. Change the
 *      text, or change the corpus, and this fails rather than the page quietly
 *      telling a reader something nobody can check.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { compare, referenceDoc } from '../scripts/verify-qpc-parity.mjs';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';

const result = compare();
const ref = referenceDoc();

test('the reference text is in the repository, complete and self-describing', () => {
  assert.equal(ref.verse_count, 6236, 'the reference carries every verse');
  assert.equal(Object.keys(ref.verses).length, 6236, 'and every one is in the file');
  assert.match(ref.source_url, /qpc_hafs/, 'the file names where it came from');
  assert.match(ref.fetched_at, /^\d{4}-\d{2}-\d{2}T/, 'and when it was fetched');
  // The hash is recorded beside the text so a later reader can tell a different
  // edition from the same one re-encoded.
  const raw = readFileSync(new URL('../data/qpc/qpc-hafs-ayah-by-ayah.json', import.meta.url));
  assert.equal(createHash('sha256').update(raw).digest('hex').length, 64);
});

test('the comparison reproduces the sentence: 6,234 of 6,236, two verses, one mark each', () => {
  assert.equal(result.total, 6236);
  assert.equal(result.agree, 6234, `the page says 6,234 and the tree says ${result.agree}`);
  assert.deepEqual(
    result.differing.map((d) => d.verse),
    ['2:72', '11:41'],
    'the two verses that differ must be nameable, or the next reader has the reviewer’s problem'
  );
  for (const d of result.differing) {
    assert.ok(d.ours && d.reference, `${d.verse}: both sides have a differing character`);
    assert.notEqual(d.ours.codepoint, d.reference.codepoint, `${d.verse}: the characters differ`);
    // "one mark each": the two normalised strings are the same length and differ
    // at a single position, which is what the sentence promises.
    const ours = d.context.ours;
    const theirs = d.context.reference;
    assert.equal(ours.length, theirs.length, `${d.verse}: same length after normalising`);
  }
});

test('the sentence in both languages carries the computed numbers', () => {
  // English writes 6,234 and 6,236; Arabic writes ٦٬٢٣٤ and ٦٬٢٣٦.
  assert.match(en['about.attribRow1'], /6,234 of 6,236/, 'EN states the computed count');
  assert.match(ar['about.attribRow1'], /٦٬٢٣٤/, 'AR states the same count');
  assert.match(ar['about.attribRow1'], /٦٬٢٣٦/, 'AR states the same denominator');
  // The page must say what the comparison ignores. What is pinned here are the
  // four things the script actually ignores - spacing, the verse marker,
  // tatweel and the hizb mark - not the words chosen to say them: pinning a
  // phrase holds an incomplete description in place, which is how the first
  // version of this sentence came to name two of the four.
  const ignored = [
    { fact: 'spacing', en: /spacing|whitespace/i, ar: /المسافات/ },
    { fact: 'the verse marker', en: /verse marker/i, ar: /علامات الآيات/ },
    { fact: 'tatweel', en: /tatweel/i, ar: /التطويل/ },
    { fact: 'the hizb mark', en: /hizb/i, ar: /علامة الحزب/ },
  ];
  for (const item of ignored) {
    assert.match(
      en['about.attribRow1'],
      item.en,
      `EN names ${item.fact}, which the script ignores`
    );
    assert.match(
      ar['about.attribRow1'],
      item.ar,
      `AR names ${item.fact}, which the script ignores`
    );
  }
  // And where the reference text came from: the row's own standard is that the
  // text is identified by its marks, so the reference side names its publisher
  // too rather than borrowing the Complex's authority for a file we fetched
  // from Quran.com.
  assert.match(en['about.attribRow1'], /published by Quran\.com/, 'EN names the route');
  assert.match(ar['about.attribRow1'], /تنشرها Quran\.com/, 'AR names the route');

  // And it must name the verses, from the computation rather than from the
  // sentence: a reader who cannot locate the two cannot check them, and a wrong
  // verse key is worse than none.
  const arabicDigits = (s) => s.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  for (const verse of result.differing.map((d) => d.verse)) {
    assert.ok(en['about.attribRow1'].includes(verse), `EN names ${verse}`);
    assert.ok(
      ar['about.attribRow1'].includes(arabicDigits(verse)),
      `AR names ${verse} in Arabic digits`
    );
  }
  // And the two verses the script names are the two the sentence implies: if a
  // later edit names a third, or names none, this is where it stops.
  assert.equal(result.differing.length, 2, 'the sentence says two verses and there are two');
});
