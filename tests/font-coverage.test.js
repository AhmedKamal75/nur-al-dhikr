/**
 * tests/font-coverage.test.js — every mark the Qur'an uses has a glyph in the
 * face that draws it.
 *
 * On 2026-12-25 a reader reported tashkeel and tajweed faults in Surah As-Sajdah
 * and Surah Al-Waqi'ah. The corpus was not the fault, and the renderer inserts
 * nothing: the mushaf's DEFAULT face, Amiri Quran, has no glyph for U+065E, and
 * the corpus uses that mark 1,807 times across 97 surahs - including both surahs
 * he read. The mark was drawn by a fallback face at a different weight and
 * position from the letters around it, which reads as bad tashkeel and is not in
 * the data. No check of the data could have found it.
 *
 * TWO ASSERTIONS, and the second is what keeps the first honest:
 *
 *   1. Every Arabic codepoint the corpus uses is covered by the PRIMARY mushaf
 *      face - the first family in MUSHAF_FONTS[0], the face a reader who never
 *      opens the typeface sheet is reading.
 *   2. The recorded SHA-256 of each shipped face still matches the file. The
 *      coverage numbers come from `python3 scripts/font-coverage.py`, which needs
 *      fontTools; the gate does not, so the measurement is an artifact. This is
 *      the assertion that stops the artifact from becoming a stale transcript of
 *      a font nobody has any more.
 *   3. The corpus counts the artifact records are the counts in the corpus today.
 *      Assertion 2 guards the fonts; nothing guarded the other half of the same
 *      artifact, so an edit that added marks to a page left the gate green and
 *      the enumerated exception below silently wider than the one written down.
 *
 * A face that covers every codepoint is the only kind that can be primary. The
 * alternative is a fallback drawing one mark in another face, on 1,807
 * occasions, which is a rendering defect no matter how few characters it is.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { DEFAULT_MUSHAF_FONT, MUSHAF_FONTS } from '../js/core/config/views.js';
import { MUSHAF_BISMILLAH } from '../js/domain/mushafBismillah.js';
import { BISMILLAH_AR } from '../js/domain/tajweed.js';

const ROOT = new URL('..', import.meta.url).pathname;
const artifact = JSON.parse(readFileSync(join(ROOT, 'scripts/font-coverage.json'), 'utf8'));

const ARABIC_RANGES = [
  [0x0600, 0x06ff],
  [0x0750, 0x077f],
  [0x08a0, 0x08ff],
  [0xfb50, 0xfdff],
  [0xfe70, 0xfeff],
];
const isArabic = (cp) => ARABIC_RANGES.some(([lo, hi]) => cp >= lo && cp <= hi);

/** Codepoint -> occurrence count, recomputed from a corpus and never read from
 *  the artifact: the requirement is what the Qur'an uses, and a stale transcript
 *  would quietly shrink the list or widen an exception. Counts, not just the set
 *  of codepoints - a set can prove a mark is present but not how often, and the
 *  exception below is a count. */
function corpusArabicCounts(directory, surface) {
  const counts = {};
  const dir = join(ROOT, directory);
  for (const file of readdirSync(dir)) {
    if (!/^\d+\.json$/.test(file)) continue;
    const doc = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    const texts = doc.ayahs
      ? (doc.ayahs || []).map((a) => a.text || '')
      : (doc.chapters || []).flatMap((ch) => (ch.verses || []).map((v) => v.text || ''));
    // Everything the surface renders besides the verses. The reader prints the
    // surah's name in its header and the basmala; the page prints a banner per
    // surah and its own basmala. A corpus built from verse text alone is one
    // codepoint narrower than the surface: the reader's «آل عمران» draws U+0622,
    // and a face without it would pass a verse-only gate and box the header.
    if (surface === 'surah-reader') {
      if (doc.nameAr) texts.push(doc.nameAr);
      texts.push(BISMILLAH_AR);
    } else if (surface === 'mushaf-page') {
      for (const ch of doc.chapters || []) if (ch.titleAr) texts.push(ch.titleAr);
      texts.push(MUSHAF_BISMILLAH);
    }
    for (const text of texts) {
      for (const ch of text) {
        const cp = ch.codePointAt(0);
        if (!isArabic(cp)) continue;
        const key = `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
        counts[key] = (counts[key] || 0) + 1;
      }
    }
  }
  return counts;
}

/** The face a surface draws with, resolved from the code rather than trusted
 *  from the artifact - a check that measures a face the app does not use is the
 *  defect this file exists to catch, one layer down. */
function faceForSurface(surface) {
  if (surface === 'mushaf-page') {
    const face = MUSHAF_FONTS.find((f) => f.id === DEFAULT_MUSHAF_FONT);
    assert.ok(face, `DEFAULT_MUSHAF_FONT "${DEFAULT_MUSHAF_FONT}" is not in MUSHAF_FONTS`);
    return face.family
      .split(',')[0]
      .trim()
      .replace(/^['"]|['"]$/g, '');
  }
  if (surface === 'surah-reader') {
    const css = readFileSync(join(ROOT, 'assets/css/variables.css'), 'utf8');
    const block = /--font-arabic:\s*([\s\S]*?);/.exec(css);
    assert.ok(block, 'assets/css/variables.css declares --font-arabic');
    return block[1]
      .split(',')[0]
      .trim()
      .replace(/^['"]|['"]$/g, '');
  }
  throw new Error(`unknown surface ${surface}`);
}

/**
 * THE ONE ENUMERATED EXCEPTION, and why it is written down rather than allowed.
 *
 * Amiri Quran, the face that makes a page read like a printed mushaf, cannot draw
 * U+065E. That mark occurs once in the whole page corpus: 2:156, the word
 * مُّصِيبَةٞ, where it falls back to Amiri - its own design sibling, so the word
 * still reads correctly, in a slightly different hand.
 *
 * The alternative was measured and rejected: swapping the default to a face that
 * covers the mark made every page draw about a fifth smaller at the same size and
 * line-height (bismillah 218px against 254.8, ٱللَّهِ 26 against 41) and pushed the
 * page 114-171px longer, which is a reader raising fontScale to get back what he
 * already had. One word in 604 pages is not worth the whole mushaf's size.
 *
 * An exception written down and counted is a different thing from a hole. This
 * table names the surface, the face, the codepoint and the exact count; the test
 * fails if a NEW codepoint appears, if the count GROWS, or if the face named here
 * is not the face that surface actually draws.
 */
// (2026-12-27) EMPTY, and that is the finding, not a relaxation. The one gap
// recorded here was U+065E on the mushaf page: Amiri Quran has no glyph for it
// and the corpus uses it once, so a fallback face drew that mark at a different
// weight - the defect that started the tashkeel complaint on 25 December. The
// mushaf's default face is now Scheherazade New, which has the glyph, and the
// generator reports the surface COVERS ALL 72 codepoints. An exception that no
// longer applies is deleted, never left standing.
const KNOWN_GAPS = {};

describe('every surface’s face can draw every mark its own corpus uses', () => {
  const surfaces = artifact.surfaces;

  test('both surfaces are recorded, with a corpus and a face each', () => {
    assert.deepEqual(Object.keys(surfaces).sort(), ['mushaf-page', 'surah-reader']);
    for (const [name, record] of Object.entries(surfaces)) {
      assert.ok(record.corpus, `${name} names its corpus`);
      assert.ok(record.face, `${name} names its face`);
      assert.ok(Object.keys(record.corpusArabic).length > 50, `${name} corpus read`);
    }
  });

  for (const [surface, record] of Object.entries(surfaces)) {
    test(`${surface}: ${record.face} covers every codepoint in ${record.corpus}`, () => {
      // The face comes from the CODE, not from the artifact: the check has to
      // measure the face the surface actually draws with, and it has to read the
      // corpus that surface actually draws.
      const face = faceForSurface(surface);
      assert.equal(
        face,
        record.face,
        `${surface} draws with ${face}, artifact recorded ${record.face}`
      );

      const coverage = artifact.faces[face];
      assert.ok(coverage, `no coverage recorded for ${face}`);
      const covered = new Set(coverage.arabicCovered);
      const hex = (cp) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
      // The counts come from the corpus, and the artifact's own counts must
      // match them. Without this the comparison below could only ever confirm
      // the artifact against itself: the artifact is regenerated by hand, and
      // assertion 2 guards the fonts, not the corpora.
      const counts = corpusArabicCounts(record.corpus, surface);
      assert.deepEqual(
        counts,
        record.corpusArabic,
        `${surface}: the recorded corpusArabic for ${record.corpus} is stale - it no longer ` +
          'counts what the corpus counts; run: python3 scripts/font-coverage.py'
      );
      const corpus = Object.keys(counts)
        .map((cpHex) => parseInt(cpHex.slice(2), 16))
        .sort((a, b) => a - b);
      const missing = corpus.filter((cp) => !covered.has(hex(cp)));

      const gap = KNOWN_GAPS[surface];
      const allowed = gap && gap.face === face ? gap.missing : {};
      const unexplained = missing.filter((cp) => !(hex(cp) in allowed));
      assert.deepEqual(
        unexplained.map(hex),
        [],
        `${surface} (${record.corpus}) renders with ${face}, which cannot draw: ` +
          unexplained.map((cp) => `${hex(cp)} ${String.fromCodePoint(cp)}`).join(', ') +
          ' - a gap not enumerated in KNOWN_GAPS'
      );

      // The exception is counted, not merely tolerated: a gap whose occurrence
      // count grew is a new defect wearing the old one's name.
      for (const [cpHex, expected] of Object.entries(allowed)) {
        assert.equal(
          counts[cpHex],
          expected,
          `${surface}: ${cpHex} occurs ${counts[cpHex]} times in ${record.corpus}, ` +
            `the exception records ${expected}`
        );
      }
      // And an exception that no longer applies must be deleted, not left standing.
      if (gap) {
        assert.equal(
          gap.face,
          face,
          `${surface}: the exception names ${gap.face}, the surface draws ${face}`
        );
      }
    });
  }

  test('every recorded face is the file that was measured', () => {
    for (const [name, record] of Object.entries(artifact.faces)) {
      const bytes = readFileSync(join(ROOT, record.file));
      const digest = createHash('sha256').update(bytes).digest('hex');
      assert.equal(
        digest,
        record.sha256,
        `${record.file} changed since the coverage was measured; run: python3 scripts/font-coverage.py`
      );
    }
  });
});
