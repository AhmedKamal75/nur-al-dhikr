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

/** Recomputed from the corpus, never read from the artifact: the requirement is
 *  what the Qur'an uses, and a stale list would quietly shrink it. */
function corpusArabicCodepoints() {
  const seen = new Set();
  // The verse corpus: what the surah reader draws.
  const verseDir = join(ROOT, 'data/quran');
  for (const file of readdirSync(verseDir)) {
    if (!/^\d+\.json$/.test(file)) continue;
    const doc = JSON.parse(readFileSync(join(verseDir, file), 'utf8'));
    for (const ayah of doc.ayahs || []) {
      for (const ch of ayah.text || '') {
        const cp = ch.codePointAt(0);
        if (isArabic(cp)) seen.add(cp);
      }
    }
  }
  // The page corpus: what the mushaf reader draws, and what the native app
  // draws byte for byte. A different encoding of the same text, so a face that
  // serves the mushaf has to be measured against THIS one, not the other.
  const pageDir = join(ROOT, 'data/mushaf');
  for (const file of readdirSync(pageDir)) {
    if (!/^\d+\.json$/.test(file)) continue;
    const doc = JSON.parse(readFileSync(join(pageDir, file), 'utf8'));
    for (const chapter of doc.chapters || []) {
      for (const ayah of chapter.verses || []) {
        for (const ch of ayah.text || '') {
          const cp = ch.codePointAt(0);
          if (isArabic(cp)) seen.add(cp);
        }
      }
    }
  }
  return [...seen].sort((a, b) => a - b);
}

/** The family the reader gets without choosing one: the first name in the
 *  DEFAULT face's stack. DEFAULT_MUSHAF_FONT, not MUSHAF_FONTS[0] - the order of
 *  the list is a menu order, and the face a reader never chose is the one that
 *  has to be able to draw everything. */
function primaryFaceName() {
  const face = MUSHAF_FONTS.find((f) => f.id === DEFAULT_MUSHAF_FONT);
  assert.ok(face, `DEFAULT_MUSHAF_FONT "${DEFAULT_MUSHAF_FONT}" is not in MUSHAF_FONTS`);
  return face.family
    .split(',')[0]
    .trim()
    .replace(/^['"]|['"]$/g, '');
}

describe('every mark in the Qur’an has a glyph in the face that draws it', () => {
  const corpus = corpusArabicCodepoints();

  test('the corpus and the artifact are both readable', () => {
    assert.ok(corpus.length > 50, `corpus codepoints: ${corpus.length}`);
    assert.ok(Object.keys(artifact.faces).length >= 3, 'faces recorded');
  });

  test('the primary mushaf face covers every Arabic codepoint the corpus uses', () => {
    const face = primaryFaceName();
    const record = artifact.faces[face];
    assert.ok(record, `no coverage recorded for the primary face "${face}"`);
    const covered = new Set(record.arabicCovered);
    const missing = corpus.filter(
      (cp) => !covered.has(`U+${cp.toString(16).toUpperCase().padStart(4, '0')}`)
    );
    assert.deepEqual(
      missing.map((cp) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`),
      [],
      `the primary face "${face}" cannot draw: ${missing.map((cp) => String.fromCodePoint(cp)).join(' ')}`
    );
  });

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

  test('no face in the artifact has quietly disappeared from the tree', () => {
    for (const [name, record] of Object.entries(artifact.faces)) {
      assert.ok(
        readFileSync(join(ROOT, record.file)).length > 0,
        `${name}: ${record.file} is empty`
      );
    }
  });
});
