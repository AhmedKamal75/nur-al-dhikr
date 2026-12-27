/**
 * tests/composite-page-word-counts.test.js — a composite page's taps resolve to
 * the right words, and the two sources that say which words they are agree.
 *
 * Pages 538 and 537 ship as the printed page itself: the Complex's own glyph
 * font, its frame, its medallions, and a selectable text layer whose spans are
 * real words (scripts/build-mushaf-composite.mjs writes them). A tap on one of
 * those spans opens a word study, so the span has to name a word of the corpus
 * exactly — and a count alone cannot prove that. A layer whose every word is
 * shifted by one still has the right number of words on it.
 *
 * So this test asserts three things:
 *   1. every word span resolves to exactly one (surah, ayah, index), and no key
 *      appears twice;
 *   2. the resolved set is EXACTLY the corpus's words for the verses on that
 *      page — no gap, no duplicate, no extra;
 *   3. the verse the page's own layer carries (data-verse, from the bundle's
 *      data-v) equals the verse the line grid gives that word. Two independent
 *      sources agreeing is evidence; one source restating itself is not.
 *
 * The third check is the one that matters most in this repository: the grid's
 * word numbering disagreed with the print's by one word from 37:130 onward, and
 * that cost 154 pages before anybody noticed. A page whose layer and grid
 * disagree must not ship.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { MUSHAF_COMPOSITE_PAGES } from '../js/data/mushafComposite.js';

const ROOT = new URL('..', import.meta.url);
const lines = JSON.parse(readFileSync(new URL('data/mushaf/lines.json', ROOT), 'utf8')).pages;

const NUMERAL = /^[\u0660-\u0669]+$/;
const verses = new Map();
function verseText(surah, ayah) {
  if (!verses.has(surah)) {
    const doc = JSON.parse(readFileSync(new URL(`data/quran/${surah}.json`, ROOT), 'utf8'));
    verses.set(surah, new Map(doc.ayahs.map((a) => [a.number, a.text])));
  }
  return verses.get(surah).get(ayah);
}
const unitCount = (s, a) =>
  verseText(s, a)
    .split(/\s+/)
    .filter((t) => /[\u0621-\u064a]/.test(t)).length;

/** The corpus words the page's grid puts on that page, as (surah, ayah, unit). */
function corpusKeysOnPage(page) {
  const keys = [];
  for (const line of lines[String(page)] || []) {
    if (line.t !== 'ayah' || !line.r) continue;
    for (const [s, a, from, to] of line.r) {
      for (let u = from; u <= to; u++) keys.push(`${s}:${a}:${u}`);
    }
  }
  return keys;
}

/** The verse the grid gives each word of the page, in reading order. */
function gridVerseOrder(page) {
  const out = [];
  for (const line of lines[String(page)] || []) {
    if (line.t !== 'ayah' || !line.r) continue;
    for (const [s, a, from, to] of line.r) {
      for (let u = from; u <= to; u++) out.push(`${s}:${a}`);
    }
  }
  return out;
}

for (const [page, markup] of Object.entries(MUSHAF_COMPOSITE_PAGES)) {
  const words = [...markup.matchAll(/<span class="qword"[^>]*>/g)].map((m) => m[0]);
  const medallions = [...markup.matchAll(/mushaf-composite__medallion/g)].length;

  test(`page ${page}: every word span resolves to exactly one corpus word, and the set is the page's`, () => {
    const keys = [];
    for (const tag of words) {
      const s = /data-surah="(\d+)"/.exec(tag);
      const a = /data-ayah="(\d+)"/.exec(tag);
      const i = /data-i="(\d+)"/.exec(tag);
      assert.ok(s && a && i, `a word span is missing its tap attributes: ${tag.slice(0, 80)}`);
      assert.equal(
        /data-action="word-tap"/.test(tag),
        true,
        `a word span is not tappable: ${tag.slice(0, 80)}`
      );
      assert.ok(
        Number(i[1]) >= 1 && Number(i[1]) <= unitCount(Number(s[1]), Number(a[1])),
        `word ${s[1]}:${a[1]}:${i[1]} is outside that verse (it has ${unitCount(Number(s[1]), Number(a[1]))} words)`
      );
      keys.push(`${s[1]}:${a[1]}:${i[1]}`);
    }
    assert.equal(new Set(keys).size, keys.length, 'a corpus word is claimed by two spans');
    const expected = corpusKeysOnPage(page);
    assert.deepEqual(
      [...keys].sort(),
      [...expected].sort(),
      `page ${page}: the layer's words are not exactly the page's words ` +
        `(${keys.length} resolved, ${expected.length} expected)`
    );
  });

  test(`page ${page}: the layer's own verse agrees with the grid, word for word`, () => {
    const layerVerses = words.map((tag) => /data-verse="([^"]+)"/.exec(tag)?.[1]);
    const gridVerses = gridVerseOrder(page);
    assert.equal(
      layerVerses.length,
      gridVerses.length,
      'word counts differ between layer and grid'
    );
    const bad = layerVerses
      .map((v, k) => ({ k, v, g: gridVerses[k] }))
      .filter(({ v, g }) => v !== g);
    assert.deepEqual(
      bad.slice(0, 5),
      [],
      `page ${page}: the layer and the grid disagree about which verse a word is in ` +
        `(first ${bad.length} shown, of ${bad.length})`
    );
  });

  test(`page ${page}: medallions are counted and are not words`, () => {
    assert.ok(medallions > 0, 'the page carries medallions');
    const asWords = [...markup.matchAll(/<span class="qword"[^>]*>([^<]*)<\/span>/g)].filter((m) =>
      NUMERAL.test(m[1].trim())
    );
    assert.deepEqual(
      asWords.map((m) => m[1]),
      [],
      'a medallion was made into a word tap'
    );
  });
}

test('every composite page has a line grid', () => {
  for (const page of Object.keys(MUSHAF_COMPOSITE_PAGES)) {
    assert.ok(existsSync(new URL('data/mushaf/lines.json', ROOT)), 'the grid file exists');
    assert.ok((lines[page] || []).length, `page ${page} has no grid lines`);
  }
});
