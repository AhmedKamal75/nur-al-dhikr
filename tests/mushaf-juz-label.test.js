/**
 * tests/mushaf-juz-label.test.js — (v5.17.314) a medallion with nothing to name.
 *
 * The rendered-language sweep caught «الجزء undefined · ١/٨ تقريبًا» in the
 * mushaf page's juz medallion on the tablet matrix. A facing page whose
 * document has not arrived yet renders as pending paper, and the label
 * formatted that absent juz straight into the string, so a reader
 * mid-recitation saw the word "undefined" printed into the page margin.
 *
 * The rule this pins: absence is not a value. With no juz to name, the label
 * is empty and the caller renders no medallion at all — not an empty box, not
 * a dash where a number belongs.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { juzLabelFor } from '../js/views/mushafReader.js';
import { mushafPageArticle } from '../js/views/mushafPageArticle.js';

const ROOT = new URL('..', import.meta.url).pathname;
const src = (p) => readFileSync(`${ROOT}${p}`, 'utf8');

const META = { juzFirstPage: [1, 22, 42] };

describe('juzLabelFor: a label only when there is something to name', () => {
  test('no juz at all renders nothing, in both languages', () => {
    for (const lang of ['ar', 'en']) {
      assert.equal(juzLabelFor(META, 3, undefined, lang), '', `${lang}: undefined juz`);
      assert.equal(juzLabelFor(META, 3, null, lang), '', `${lang}: null juz`);
      assert.equal(juzLabelFor(META, 3, NaN, lang), '', `${lang}: NaN juz`);
      assert.equal(juzLabelFor(META, 3, 'not a number', lang), '', `${lang}: junk juz`);
    }
  });

  test('a real juz still names itself, and never the word undefined', () => {
    const en = juzLabelFor(META, 23, 2, 'en');
    assert.match(en, /2/);
    // (2026-12-26) The head carries the juz and nothing derived: the eighth and
    // its "approx." mark came off the page, so there is no fraction to match.
    // The eighth lives in the hizb drawer, where a reader asks that question.
    assert.ok(!en.includes('/'), `label carries a fraction: ${en}`);
    assert.ok(!en.includes('undefined'), `label leaked "undefined": ${en}`);
    const ar = juzLabelFor(META, 23, 2, 'ar');
    assert.ok(!ar.includes('undefined'), `Arabic label leaked "undefined": ${ar}`);
    assert.match(ar, /[٠-٩]/, 'Arabic label uses Arabic-Indic digits');
  });

  test('the page article renders the juz only when the label exists', () => {
    // (2026-12-31, Main) THE OUTPUT, NOT THE FILE. This read mushafReader.js as text and broke when
    // the page article moved to its own module without any behaviour changing. The rule it pins is
    // the same one: the band's juz cell is rendered only when there is a label to put in it, and an
    // absent juz never reaches the markup as a word.
    const base = {
      pageNum: 23,
      doc: { chapters: [{ number: 36, titleAr: 'fixture', verseCount: 83 }] },
      dir: null,
      fsAnim: null,
      prefs: { pageFlipAnimation: false },
      pageStyleVars: '',
      fontAttr: '',
      rowsHTML: '<div class="mushaf-lines"></div>',
      gridFailed: false,
      lang: 'ar',
    };
    const withJuz = mushafPageArticle({ ...base, juzLabel: '2' });
    const without = mushafPageArticle({ ...base, juzLabel: '' });
    assert.match(withJuz, /class="mushaf-page__strip-juz"/, 'a real juz renders its cell');
    assert.ok(!/strip-juz/.test(without), 'a page with no juz renders no juz cell at all');
    assert.ok(!/undefined/.test(withJuz), 'the label leaked the word undefined');
    assert.ok(!/undefined/.test(without), 'an absent label leaked the word undefined');
  });
});
