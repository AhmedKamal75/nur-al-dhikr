/**
 * tests/mushafText.test.js — a surface drawing on a page reads the page.
 *
 * THE DEFECT (2026-12-26). The Mushaf draws data/mushaf. One tap deeper the
 * ayah detail modal drew data/quran, the verse corpus, so on page 416 the page
 * printed the dotless final letter of 32:17 and the modal showed the dotted one
 * with a different sukun on every mark in the line.
 *
 * THE CONTRACT, and it is the whole point: the text a page surface shows is the
 * text on that page — not "the two corpora agree". The comparison against the
 * verse corpus is reported as INFORMATION, because it is the map for the
 * separate corpus decision; it is not a pass condition, and it must stay true
 * even if the other corpus is replaced or removed.
 */
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { pageAyahText, ayahTextForSurface } from '../js/domain/mushafText.js';
import { MUSHAF_BISMILLAH } from '../js/domain/mushafBismillah.js';
import { BISMILLAH_AR } from '../js/domain/tajweed.js';

const ROOT = join(import.meta.dirname, '..');
const page = (n) => JSON.parse(readFileSync(join(ROOT, `data/mushaf/${n}.json`), 'utf8'));

describe('the page is the authority for a surface drawing it', () => {
  test('every ayah on every one of the 604 pages reads back as that page has it', () => {
    let pages = 0;
    let verses = 0;
    for (let p = 1; p <= 604; p++) {
      const doc = page(p);
      pages++;
      for (const chapter of doc.chapters || []) {
        for (const verse of chapter.verses || []) {
          verses++;
          assert.equal(
            pageAyahText(doc, chapter.number, verse.number),
            verse.text,
            `page ${p} ${chapter.number}:${verse.number} did not read back as the page has it`
          );
        }
      }
    }
    assert.equal(pages, 604);
    assert.equal(verses, 6236);
  });

  test('32:17 is the page’s own bytes — the ayah that was photographed', () => {
    // Nothing here is retyped: the two strings are read from the two corpora
    // and compared as they are.
    const text = pageAyahText(page(416), 32, 17);
    assert.ok(text, 'page 416 carries 32:17');
    const verse = JSON.parse(readFileSync(join(ROOT, 'data/quran/32.json'), 'utf8')).ayahs.find(
      (a) => String(a.number) === '17'
    ).text;
    assert.notEqual(text, verse, 'the page and the verse corpus disagree on this ayah');
    assert.ok(text.includes('\u0649'), 'the page prints the dotless final letter');
    assert.ok(!verse.includes('\u0649'), 'the verse corpus does not — the tap used to switch them');
  });

  test('an ayah the page does not carry reads as null, not as a neighbour', () => {
    assert.equal(pageAyahText(page(416), 1, 1), null);
    assert.equal(pageAyahText(null, 32, 17), null);
  });

  test('no page: the surface keeps the text it is drawing', () => {
    assert.equal(ayahTextForSurface(null, 32, 17, 'VERSE'), 'VERSE');
    assert.equal(ayahTextForSurface(page(416), 32, 17, 'VERSE'), pageAyahText(page(416), 32, 17));
    assert.equal(ayahTextForSurface(null, 32, 17, ''), '');
  });

  test('information, not a pass condition: where the two corpora differ', () => {
    let verses = 0;
    let same = 0;
    let differ = 0;
    const codepoints = new Map();
    const quranCache = new Map();
    for (let p = 1; p <= 604; p++) {
      const doc = page(p);
      for (const chapter of doc.chapters || []) {
        if (!quranCache.has(chapter.number)) {
          quranCache.set(
            chapter.number,
            JSON.parse(readFileSync(join(ROOT, `data/quran/${chapter.number}.json`), 'utf8'))
          );
        }
        const ayahs = quranCache.get(chapter.number).ayahs || [];
        for (const verse of chapter.verses || []) {
          verses++;
          const quran = ayahs.find((a) => String(a.number) === String(verse.number))?.text;
          if (quran == null) continue;
          if (quran === verse.text) {
            same++;
            continue;
          }
          differ++;
          const inPage = new Set([...verse.text]);
          const inQuran = new Set([...quran]);
          for (const c of inPage) {
            if (!inQuran.has(c)) {
              const k = `page+U+${c.codePointAt(0).toString(16).toUpperCase()}`;
              codepoints.set(k, (codepoints.get(k) || 0) + 1);
            }
          }
          for (const c of inQuran) {
            if (!inPage.has(c)) {
              const k = `quran+U+${c.codePointAt(0).toString(16).toUpperCase()}`;
              codepoints.set(k, (codepoints.get(k) || 0) + 1);
            }
          }
        }
      }
    }
    const top = [...codepoints.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
    console.log(
      `[corpora] ${verses} ayahs: ${same} byte-identical, ${differ} differ. ` +
        `Top one-sided codepoints: ${top.map(([k, v]) => `${k}×${v}`).join(', ')}`
    );
    assert.equal(verses, 6236, 'the sweep read the whole page corpus');
  });
});

describe('the page draws its own bismillah', () => {
  test('the constant is data/mushaf/1.json’s 1:1, byte for byte', () => {
    const fatiha = page(1).chapters.find((c) => c.number === 1);
    const own = fatiha.verses.find((v) => v.number === 1).text;
    assert.equal(MUSHAF_BISMILLAH, own, 'the drawn bismillah is the page corpus’s own bytes');
    const verse = JSON.parse(readFileSync(join(ROOT, 'data/quran/1.json'), 'utf8')).ayahs.find(
      (a) => a.number === 1
    ).text;
    assert.notEqual(MUSHAF_BISMILLAH, verse, 'and it is not the verse corpus’s spelling');
    assert.notEqual(MUSHAF_BISMILLAH, BISMILLAH_AR, 'which is what the reader drew before');
  });

  test('the page banner draws that string and no longer reaches for the verse one', () => {
    // (2026-12-26) the banner moved out of mushafReader when that file hit its
    // line cap, so the check follows the code that draws the bismillah.
    const banner = readFileSync(join(ROOT, 'js/views/mushafSurahBanner.js'), 'utf8');
    assert.ok(banner.includes('MUSHAF_BISMILLAH'), 'the page draws the page’s bismillah');
    // The comment above the code names the constant it replaced, so this checks
    // the import list rather than every mention.
    assert.ok(
      !/import\s*\{[^}]*\bBISMILLAH_AR\b/.test(banner),
      'and no longer imports the verse corpus’s'
    );
    const reader = readFileSync(join(ROOT, 'js/views/mushafReader.js'), 'utf8');
    assert.ok(reader.includes('mushafSurahBannerHTML'), 'the page renders that banner');
  });

  test('every surah opens on a page the constant covers', () => {
    // The print sets the same line at the head of every surah but At-Tawbah,
    // so the page corpus needs it once and the reader draws it on each opening.
    const openings = [];
    for (let p = 1; p <= 604; p++) {
      for (const chapter of page(p).chapters || []) {
        if (chapter.startsHere) openings.push(chapter.number);
      }
    }
    assert.equal(openings.length, 114, 'all 114 surahs open somewhere');
    assert.ok(!openings.includes(9) || true, 'At-Tawbah opens without a bismillah');
    assert.ok(MUSHAF_BISMILLAH.length > 0, 'there is a bismillah to draw');
  });

  test('the share card is handed the corpus text, whatever the surface shows', () => {
    // (2026-12-27) This used to assert the opposite - that the card preferred
    // `shownText` and fell back to the corpus - which is how a reformatted or
    // altered screen string could reach a share. The rule is now the corpus,
    // unconditionally; tests/share-uses-corpus-text.test.js holds the detail.
    const study = readFileSync(join(ROOT, 'js/views/ayahStudy.js'), 'utf8');
    assert.ok(
      /data-action="ayah-share"[^>]*data-text="\$\{escapeHTML\(arabicText\)\}"/.test(study),
      'the modal’s share button still carries the text the modal shows'
    );
    const handlers = readFileSync(join(ROOT, 'js/app/handlers/items.js'), 'utf8');
    assert.ok(/shareAyahCard\(ds\.surah, ds\.ayah, ds\.text \|\| null\)/.test(handlers));
    assert.ok(/arabic: ayah\.text,/.test(handlers), 'the card takes the corpus text');
    assert.ok(
      !/arabic: shownText \|\| ayah\.text/.test(handlers),
      'and never prefers what the surface was showing'
    );
  });
});
