/**
 * tests/egypt-esa-evidence.test.js - the confidence line's numbers, recomputed.
 *
 * The app tells an Egyptian reader that its times match the Egyptian
 * Authority's own table on 504 city-days, 3,024 times, never more than two
 * minutes apart. That sentence is the one claim in the product a reader can
 * check with a sum, so it has to be a record, not prose: this test pins the
 * committed comparison to what js/domain/prayer.js produces today, and pins
 * the sentence's numbers to the comparison.
 *
 * If the Egyptian method changes on purpose, re-run
 * `node qa/egypt-esa/compare-esa.mjs`, read the diff, and commit the new
 * compare.json. If it changes by accident, this goes red instead of the
 * sentence quietly becoming false.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildComparison, summarizeComparison, PRAYERS } from '../qa/egypt-esa/compare-esa.mjs';
import { lines } from '../qa/egypt-esa/confidence.mjs';

const read = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const published = read('../qa/egypt-esa/esa-published.json');
const archive = read('../qa/egypt-esa/esa-archive.json');
const committed = read('../qa/egypt-esa/compare.json');

const fresh = buildComparison(published.rows, archive.rows);
const summary = summarizeComparison(fresh);

test('the committed comparison is what the app engine produces today', () => {
  assert.deepEqual(
    fresh,
    committed,
    'js/domain/prayer.js no longer reproduces qa/egypt-esa/compare.json for the Egyptian method'
  );
});

test('the record is 504 city-days: 488 published plus 16 archived', () => {
  assert.equal(published.rows.length, 488);
  assert.equal(archive.rows.length, 16);
  assert.equal(summary.cityDays, 504);
  assert.equal(summary.comparisons, 3024);
  assert.equal(summary.comparisons, summary.cityDays * PRAYERS.length);
});

test('no prayer is ever more than two minutes from the Authority', () => {
  for (const p of PRAYERS) {
    assert.ok(summary.perPrayer[p].max_abs <= 2, `${p} max ${summary.perPrayer[p].max_abs} min`);
  }
  const atTwo = fresh.filter((r) => Math.abs(r.worst) === 2);
  assert.equal(atTwo.length, 2);
  assert.deepEqual(
    atTwo
      .map((r) => `${r.city} ${r.date} ${PRAYERS.find((p) => Math.abs(r.delta[p]) === 2)}`)
      .sort(),
    ['alex 2027-10-12 isha', 'matruh 2027-10-02 isha']
  );
});

test('both DST transitions are in the record and the offset flips across them', () => {
  const tzOn = (city, date) => fresh.find((r) => r.city === city && r.date === date).tz;
  assert.equal(tzOn('cairo', '2027-04-29'), 2);
  assert.equal(tzOn('cairo', '2027-04-30'), 3);
  assert.equal(tzOn('cairo', '2027-10-28'), 3);
  assert.equal(tzOn('cairo', '2027-10-29'), 2);
  // A cached offset would be an hour out on the far side of each change.
  for (const [city, date] of [
    ['cairo', '2027-04-30'],
    ['cairo', '2027-10-28'],
  ]) {
    const row = fresh.find((r) => r.city === city && r.date === date);
    assert.ok(Math.abs(row.worst) <= 2, `${city} ${date} is ${row.worst} min out`);
  }
});

test('the confidence line quotes the record, not typed numbers', () => {
  const { en, ar } = lines(summary);
  assert.ok(en.includes('504 city-days'), en);
  assert.ok(en.includes('3,024 times'), en);
  assert.ok(en.includes('2 minutes'), en);
  assert.ok(en.includes('4 months'), en);
  assert.ok(en.includes('4 archived days'), en);
  // The city count and the month count are the record's, not the sentence's.
  assert.equal(summary.cities.length, 4);
  assert.equal(summary.months.length, 4);
  assert.equal(summary.archivedDays.length, 4);
  assert.equal(summary.yearsServed.length, 1);
});

test('the Arabic sentence carries Arabic-Indic digits, like the Arabic screen', () => {
  const { ar } = lines(summary);
  assert.equal(/[0-9]/.test(ar), false, `Latin digits in the Arabic sentence: ${ar}`);
  assert.ok(ar.includes('٥٠٤'), ar);
  assert.ok(ar.includes('٣٠٢٤'), ar);
  assert.ok(ar.includes('دقيقتين'), ar);
});

test('the block carries its own limits, derived from the record', () => {
  const { limits } = lines(summary);
  assert.equal(limits.en.length, 3);
  assert.equal(limits.ar.length, 3);
  // The year the Authority actually served, and the years the archive covers.
  assert.ok(limits.en[0].includes(summary.yearsServed[0]), limits.en[0]);
  for (const y of [...new Set(summary.archivedDays.map((d) => d.slice(0, 4)))]) {
    assert.ok(limits.en[0].includes(y), limits.en[0]);
    assert.ok(limits.ar[0].includes(y.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])), limits.ar[0]);
  }
  assert.equal(/[0-9]/.test(limits.ar[0]), false, limits.ar[0]);
  // The two limits that are not about the archive are stated, in both languages.
  assert.ok(limits.en[1].includes('offset'), limits.en[1]);
  assert.ok(limits.en[2].includes('sighting'), limits.en[2]);
  assert.ok(limits.ar[1].includes('فرق التوقيت'), limits.ar[1]);
  assert.ok(limits.ar[2].includes('الرؤية'), limits.ar[2]);
});
