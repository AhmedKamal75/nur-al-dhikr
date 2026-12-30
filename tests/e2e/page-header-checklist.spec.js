import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * (2026-12-30) HIS LIST, AS A CHECK.
 *
 * Ahmed gave the page header's contents twice and then found two of the five missing
 * from a branch that had been reviewed. His words: review the list, do not forget it.
 * So the list is docs/PAGE-HEADER-CHECKLIST.md, this spec reads it, and every row is
 * asserted on the rendered page.
 *
 * THE FIRST VERSION OF THIS CHECK ONLY ASKED FOR NON-EMPTY TEXT AT 14PX, and Main's NO
 * on 31474685 named it: any non-empty string at that size with full ink passed all five
 * rows - a wrong surah, a wrong count, a wrong page. It was a legibility check wearing a
 * content checklist's name. Now each row carries an `expected` rule, the rule is resolved
 * against the same page document the page was drawn from (data/mushaf/<page>.json), and
 * the cell's text must EQUAL it. A guard you have not seen fail is not a guard: the
 * verseCount+1 mutant is run against this spec and must come back red.
 *
 * Selectors are scoped to `.mushaf-page[data-page="N"]` because the reader keeps more
 * than one page article in the DOM; an unscoped selector can read a neighbour's cell.
 */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const EASTERN = '٠١٢٣٤٥٦٧٨٩';
const toEastern = (value) => String(value).replace(/[0-9]/g, (d) => EASTERN[Number(d)]);

function checklistRows() {
  const text = readFileSync(join(ROOT, 'docs/PAGE-HEADER-CHECKLIST.md'), 'utf8');
  const rows = [];
  for (const line of text.split('\n')) {
    if (!/^\|\s*\d+\s*\|/.test(line)) continue;
    const cells = line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
    rows.push({
      n: Number(cells[0]),
      cell: cells[1],
      mustShow: cells[2],
      where: cells[3],
      selector: cells[4].replace(/`/g, ''),
      minPx: Number(cells[5]),
      minInk: Number(cells[6]),
      pages: cells[7].split(',').map((p) => Number(p.trim())),
      rule: cells[8].replace(/`/g, '').trim(),
    });
  }
  return rows;
}

const pageDoc = (pageNumber) =>
  JSON.parse(readFileSync(join(ROOT, `data/mushaf/${pageNumber}.json`), 'utf8'));

/**
 * THE SECOND OPINION (Main's NO on be600122). The first version of this check resolved
 * every row against data/mushaf/<page>.json - the same document the page was drawn from -
 * so corrupting that document passed: with chapters[0].verseCount set to 30 the band
 * showed «آياتها ٣٠» and all fifteen rows went green. A check that compares a thing to
 * itself verifies the wiring, not the value. The three chapter rows are now resolved
 * against data/quran-meta.json - the corpus's own surah table, number, nameAr, ayahCount -
 * and the page document is cross-checked against it once per page, so a page document that
 * disagrees with the corpus fails before any row is compared.
 */
const quranMeta = () => JSON.parse(readFileSync(join(ROOT, 'data/quran-meta.json'), 'utf8'));

function chapterDrift(doc, pageNumber, meta) {
  const chapter = doc.chapters?.[0];
  if (!chapter) return [`page ${pageNumber}: the page document names no chapter`];
  const surah = meta.surahs.find((s) => s.number === chapter.number);
  if (!surah) return [`page ${pageNumber}: quran-meta.json has no surah ${chapter.number}`];
  const drift = [];
  if (chapter.titleAr !== surah.nameAr)
    drift.push(
      `page ${pageNumber}: the page document names surah ${chapter.number} "${chapter.titleAr}", quran-meta.json says "${surah.nameAr}"`
    );
  if (chapter.verseCount !== surah.ayahCount)
    drift.push(
      `page ${pageNumber}: the page document gives surah ${chapter.number} ${chapter.verseCount} ayat, quran-meta.json says ${surah.ayahCount}`
    );
  return drift;
}

/**
 * Resolve one row's `expected` rule against the page document. A token that stands for a
 * number is resolved in Arabic-Indic digits, because that is what the band shows; a
 * literal word in front of a token is part of the expected text.
 */
function expectedText(rule, doc, pageNumber, meta) {
  const chapter = doc.chapters?.[0];
  const surah = chapter ? meta.surahs.find((s) => s.number === chapter.number) : null;
  const token = (name) => {
    const surahField = /^surah\.(\w+)$/.exec(name);
    if (surahField) {
      // The value comes from the corpus, not from the document the page was drawn from.
      const allowed = { number: 'number', nameAr: 'nameAr', ayahCount: 'ayahCount' };
      const field = allowed[surahField[1]];
      if (!field || !surah)
        throw new Error(`the checklist names a surah field this spec cannot resolve: ${name}`);
      const value = surah[field];
      return typeof value === 'number' ? toEastern(value) : String(value ?? '');
    }
    if (name === 'page') return toEastern(pageNumber);
    if (name === 'juz') return toEastern(doc.juz);
    throw new Error(`the checklist names a rule this spec cannot resolve: ${name}`);
  };
  const parts = rule.split(/\s+/).filter(Boolean);
  return parts.map((part) => (/[a-z\[]/i.test(part) ? token(part) : part)).join(' ');
}

test.use({
  viewport: { width: 576, height: 1280 },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true,
});
test.setTimeout(120000);

test('every row of the page-header checklist shows what the page document says', async ({
  page,
}) => {
  const rows = checklistRows();
  // The parser asserts its own coverage: an empty or ruleless table is not a pass.
  expect(rows.length, 'the checklist has rows').toBeGreaterThanOrEqual(5);
  for (const row of rows) {
    expect(row.selector, `row ${row.n} names a selector`).toBeTruthy();
    expect(row.rule, `row ${row.n} names an expected rule`).toBeTruthy();
  }

  const pages = [...new Set(rows.flatMap((row) => row.pages))];
  const failures = [];
  const meta = quranMeta();
  expect(meta.surahs.length, 'quran-meta.json holds the surah table').toBe(114);
  for (const pageNumber of pages) {
    const doc = pageDoc(pageNumber);
    // The page document against the corpus, before any row is compared.
    failures.push(...chapterDrift(doc, pageNumber, meta));
    await page.goto(`#/mushaf?page=${pageNumber}`);
    await page.waitForSelector('.mushaf-page__strip', { timeout: 25000 });
    await page.waitForTimeout(3500);
    for (const row of rows.filter((r) => r.pages.includes(pageNumber))) {
      const expected = expectedText(row.rule, doc, pageNumber, meta);
      const state = await page.evaluate(
        ({ pageNumber, selector }) => {
          const matches = [
            ...document.querySelectorAll(`.mushaf-page[data-page="${pageNumber}"] ${selector}`),
          ].filter((el) => {
            const cs = getComputedStyle(el);
            const box = el.getBoundingClientRect();
            return cs.display !== 'none' && cs.visibility !== 'hidden' && box.width > 0;
          });
          if (matches.length === 0) return { count: 0 };
          const el = matches[0];
          const cs = getComputedStyle(el);
          const box = el.getBoundingClientRect();
          const alphaMatch = /rgba?\(([^)]+)\)/.exec(cs.color);
          const parts = alphaMatch ? alphaMatch[1].split(',').map((v) => Number(v.trim())) : [];
          return {
            count: matches.length,
            text: el.textContent.replace(/\s+/g, ' ').trim(),
            px: parseFloat(cs.fontSize),
            family: cs.fontFamily,
            alpha: parts.length === 4 ? parts[3] : 1,
            height: box.height,
          };
        },
        { pageNumber, selector: row.selector }
      );

      const problems = [];
      if (state.count === 0) problems.push('not in the DOM on this page, or not visible');
      else if (state.count > 1) problems.push(`${state.count} visible matches inside one page`);
      else {
        if (state.text !== expected)
          problems.push(`shows "${state.text}", the corpus says "${expected}"`);
        if (!(state.px >= row.minPx)) problems.push(`${state.px}px < ${row.minPx}px`);
        if (!(state.alpha >= row.minInk)) problems.push(`ink ${state.alpha} < ${row.minInk}`);
        if (!(state.height > 0)) problems.push('zero height');
      }
      const verdict = problems.length ? 'FAIL' : 'pass';
      console.log(
        `${verdict}  page ${pageNumber}  row ${row.n} ${row.cell}: ${
          problems.length
            ? problems.join('; ')
            : `"${state.text}" == "${expected}" ${state.px}px ink ${state.alpha}`
        }`
      );
      if (problems.length)
        failures.push(`page ${pageNumber} row ${row.n} ${row.cell}: ${problems.join('; ')}`);
    }
  }
  expect(failures, `checklist rows failing:\n${failures.join('\n')}`).toEqual([]);
});

/**
 * (2026-12-30, Main's NO on 31474685) ONE BAND, ONE FACE. The family was fixed on the
 * name alone, so the count, the number, the juz and the page still computed
 * -apple-system: a 25px band carrying naskh beside sans. The rule is not "the name has a
 * family", it is "every cell of the band is drawn in the face the page's own text is
 * drawn in", so this reads the body's face on the same page article and holds all five
 * cells to it.
 */
test('the band is drawn in the page face, all five cells', async ({ page }) => {
  const rows = checklistRows();
  const pages = [...new Set(rows.flatMap((row) => row.pages))];
  const failures = [];
  for (const pageNumber of pages) {
    await page.goto(`#/mushaf?page=${pageNumber}`);
    await page.waitForSelector('.mushaf-page__strip', { timeout: 25000 });
    await page.waitForTimeout(3500);
    const faces = await page.evaluate(
      ({ pageNumber, selectors }) => {
        const scope = `.mushaf-page[data-page="${pageNumber}"]`;
        const article = [...document.querySelectorAll(scope)].find(
          (el) => el.getBoundingClientRect().width > 0
        );
        if (!article) return { missing: true };
        const familyOf = (el) => getComputedStyle(el).fontFamily.replace(/\s+/g, ' ');
        const body = article.querySelector('.mushaf-page__text');
        return {
          body: body ? familyOf(body) : null,
          cells: selectors.map((selector) => {
            const el = article.querySelector(selector);
            return { selector, family: el ? familyOf(el) : null };
          }),
        };
      },
      { pageNumber, selectors: rows.map((r) => r.selector) }
    );
    if (faces.missing || !faces.body) {
      failures.push(`page ${pageNumber}: the page article or its text is not in the DOM`);
      continue;
    }
    for (const cell of faces.cells) {
      if (cell.family === null)
        failures.push(`page ${pageNumber} ${cell.selector}: not in the DOM`);
      else if (cell.family !== faces.body)
        failures.push(
          `page ${pageNumber} ${cell.selector}: "${cell.family}" is not the page's face "${faces.body}"`
        );
    }
    console.log(
      `face  page ${pageNumber}: body "${faces.body}" | cells ${
        failures.length ? 'differ' : 'all match'
      }`
    );
  }
  expect(failures, `band faces failing:\n${failures.join('\n')}`).toEqual([]);
});
