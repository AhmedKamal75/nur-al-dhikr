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
 * asserted on the rendered page - present, non-empty, at least the minimum size, at
 * least the minimum ink. A cell that is there but unreadable counts as missing.
 *
 * The table is the source: change the doc and the check changes with it.
 */
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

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
    });
  }
  return rows;
}

test.use({
  viewport: { width: 576, height: 1280 },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true,
});
test.setTimeout(120000);

test('every row of the page-header checklist is present and readable', async ({ page }) => {
  const rows = checklistRows();
  // The parser asserts its own coverage: an empty table is not a pass.
  expect(rows.length, 'the checklist has rows').toBeGreaterThanOrEqual(5);
  for (const row of rows) expect(row.selector, `row ${row.n} names a selector`).toBeTruthy();

  const pages = [...new Set(rows.flatMap((row) => row.pages))];
  const failures = [];
  for (const pageNumber of pages) {
    await page.goto(`#/mushaf?page=${pageNumber}`);
    await page.waitForSelector('.mushaf-page__strip', { timeout: 25000 });
    await page.waitForTimeout(3500);
    for (const row of rows.filter((r) => r.pages.includes(pageNumber))) {
      const state = await page.evaluate((selector) => {
        const el = document.querySelector(selector);
        if (!el) return { present: false };
        const cs = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        const colour = cs.color;
        const alphaMatch = /rgba?\(([^)]+)\)/.exec(colour);
        const parts = alphaMatch ? alphaMatch[1].split(',').map((v) => Number(v.trim())) : [];
        return {
          present: true,
          text: el.textContent.trim(),
          px: parseFloat(cs.fontSize),
          alpha: parts.length === 4 ? parts[3] : 1,
          visible:
            cs.display !== 'none' && cs.visibility !== 'hidden' && box.width > 0 && box.height > 0,
        };
      }, row.selector);

      const problems = [];
      if (!state.present) problems.push('not in the DOM');
      else {
        if (!state.visible) problems.push('present but not visible');
        if (!state.text) problems.push('empty');
        if (!(state.px >= row.minPx)) problems.push(`${state.px}px < ${row.minPx}px`);
        if (!(state.alpha >= row.minInk)) problems.push(`ink ${state.alpha} < ${row.minInk}`);
      }
      const verdict = problems.length ? 'FAIL' : 'pass';
      console.log(
        `${verdict}  page ${pageNumber}  row ${row.n} ${row.cell}: ${problems.length ? problems.join('; ') : `"${state.text}" ${state.px}px ink ${state.alpha}`}`
      );
      if (problems.length)
        failures.push(`page ${pageNumber} row ${row.n} ${row.cell}: ${problems.join('; ')}`);
    }
  }
  expect(failures, `checklist rows failing:\n${failures.join('\n')}`).toEqual([]);
});
