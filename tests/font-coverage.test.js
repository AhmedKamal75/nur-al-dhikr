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

/** Recomputed from a corpus, never read from the artifact: the requirement is
 *  what the Qur'an uses, and a stale list would quietly shrink it. */
function corpusArabic(directory) {
  const seen = new Set();
  const dir = join(ROOT, directory);
  for (const file of readdirSync(dir)) {
    if (!/^\d+\.json$/.test(file)) continue;
    const doc = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    const texts = doc.ayahs
      ? (doc.ayahs || []).map((a) => a.text || '')
      : (doc.chapters || []).flatMap((ch) => (ch.verses || []).map((v) => v.text || ''));
    for (const text of texts) {
      for (const ch of text) {
        const cp = ch.codePointAt(0);
        if (isArabic(cp)) seen.add(cp);
      }
    }
  }
  return [...seen].sort((a, b) => a - b);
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
      const corpus = corpusArabic(record.corpus);
      const missing = corpus.filter((cp) => !covered.has(hex(cp)));
      assert.deepEqual(
        missing.map(hex),
        [],
        `${surface} (${record.corpus}) renders with ${face}, which cannot draw: ` +
          missing.map((cp) => `${hex(cp)} ${String.fromCodePoint(cp)}`).join(', ')
      );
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
