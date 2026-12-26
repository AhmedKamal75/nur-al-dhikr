/**
 * tests/quran-face-coverage.test.js — a face offered for Qur'an text must be
 * able to set every mark that text uses.
 *
 * WHY THIS EXISTS
 * The reader offered Amiri Quran, whose cmap has no U+065E. data/quran uses that
 * mark 1,807 times across 1,241 of 6,350 verses in all 114 surahs. Nothing caught
 * it, because the option's font stack is "'Amiri Quran', 'Amiri', ..." — the mark
 * was drawn by Amiri from the next slot down and the page looked right. A test of
 * the stack passes; only a per-face test sees the hole.
 *
 * WHAT IT ASSERTS
 *   1. Every face QURAN_TEXT_FONTS offers is a face we ship and have measured in
 *      scripts/font-coverage.json. An option nobody measured is not offered.
 *   2. Every codepoint of the surah-reader corpus is in that face's coverage.
 *
 * It reads the artifact rather than the font files, so the gate needs no fontTools;
 * `python3 scripts/font-coverage.py` regenerates it and its own test keeps it honest.
 *
 * WHAT IT DOES NOT PROVE: that a face draws a mark well, only that it has one. The
 * render canary is the visual half.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { QURAN_TEXT_FONTS } from '../js/core/config/views.js';

const ROOT = new URL('..', import.meta.url).pathname;
const artifact = JSON.parse(readFileSync(`${ROOT}scripts/font-coverage.json`, 'utf8'));
const reader = artifact.surfaces['surah-reader'];
const corpus = Object.keys(reader.corpusArabic);

/** The artifact's face name for a config entry, by the file it points at. */
function artifactFaceFor(entry) {
  const family = String(entry.family || '');
  const first = (family.match(/'([^']+)'/) || [])[1] || '';
  return { name: first, face: artifact.faces[first] };
}

describe("every face offered for Qur'an text can set every mark of that text", () => {
  test('the corpus and the artifact are the same corpus', () => {
    assert.equal(reader.corpus, 'data/quran', 'the surah-reader surface is measured on data/quran');
    assert.ok(corpus.length > 0, 'the artifact records the reader corpus codepoints');
  });

  test('no offered face is unmeasured', () => {
    const unmeasured = QURAN_TEXT_FONTS.filter((e) => !artifactFaceFor(e).face).map((e) => e.id);
    assert.deepEqual(
      unmeasured,
      [],
      "these options are offered for Qur'an text but are not a face we ship and measured, " +
        'so nothing can say whether they can set the text: ' +
        unmeasured.join(', ')
    );
  });

  for (const entry of QURAN_TEXT_FONTS) {
    const { name, face } = artifactFaceFor(entry);
    if (!face) continue;
    test(`${entry.id} covers every codepoint of the reader corpus`, () => {
      const covered = new Set(face.arabicCovered);
      const missing = corpus.filter((cp) => !covered.has(cp));
      const detail = missing.map((cp) => `${cp} x${reader.corpusArabic[cp]}`).join(', ');
      assert.deepEqual(
        missing,
        [],
        `${name} is offered for Qur'an text but has no glyph for ${missing.length} of the ` +
          `corpus's codepoints: ${detail}`
      );
    });
  }
});
