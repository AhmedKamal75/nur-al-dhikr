/**
 * e2e/overhaul-orthography.spec.js — (ORTH-01) deterministic Mushaf
 * orthography sweep: real Chromium, real fonts, 4 viewports.
 *
 * Loads the actual Mushaf reader page and asserts measurable layout
 * health (no horizontal overflow of the reading column, page element
 * present and visible) at each viewport × tajweed-coloring state, and
 * saves screenshots to evidence/overhaul-orth/ for human review of
 * Madd collisions / mark stacking (which no DOM assertion can certify).
 */
import { test, expect } from './fixtures.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const VIEWPORTS = [
  { name: 'mobile-portrait', width: 390, height: 844 },
  { name: 'mobile-landscape', width: 844, height: 390 },
  { name: 'tablet', width: 1024, height: 768 },
  { name: 'desktop', width: 1440, height: 900 },
];

test('ORTH-01 mushaf orthography sweep: no overflow, screenshots kept', async ({ browser }) => {
  const dir = path.join(process.cwd(), 'evidence', 'overhaul-orth');
  mkdirSync(dir, { recursive: true });
  const report = [];
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    for (const tajweed of [false, true]) {
      test.setTimeout(120000);
      await page.goto('#/mushaf?page=1');
      // Wait for the lazy Mushaf page to actually render (not just the shell).
      await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
      // Toggle tajweed coloring through the real Mushaf sheet, the same path a
      // user takes: open the sheet, then the switch inside it.
      //
      // (2026-12-28) TWO OPENERS, because the page has two modes since 5.17.375.
      // The mushaf opens FULLSCREEN on a phone - that release's whole point - and
      // the fullscreen bar's opener is mushaf-open-settings; the windowed topbar
      // keeps mushaf-more. This spec waited for mushaf-more at 390x844 and timed
      // out there, which is what a stale selector looks like: the control was
      // never missing, it is drawn by the other bar. The bar also auto-fades, so
      // a tap on the page brings it back first - which is what a reader does.
      if (await page.locator('body.mushaf-fs-idle').count()) {
        await page.mouse.click(Math.round(vp.width / 2), Math.round(vp.height / 2));
      }
      await page
        .locator('[data-action="mushaf-open-settings"], [data-action="mushaf-more"]')
        .first()
        .click({ timeout: 15000 });
      // (2026-12-28) The sheet is a `.modal` now, not `.mushaf-sheet`: the
      // settings panel is the app's one modal, and this spec's prefix was the
      // second half of the same stale assumption as the opener above.
      const toggle = page.locator(
        '.modal [data-action="toggle-mushaf-pref"][data-key="tajweedColoring"]'
      );
      await expect(toggle, 'tajweed toggle renders').toBeAttached({ timeout: 15000 });
      const toggleHandle = await toggle.elementHandle();
      const switchTrack = page.locator('.modal [data-key="tajweedColoring"] + .switch__track');
      if ((await toggle.isChecked()) === tajweed) await switchTrack.click();
      await switchTrack.click();
      if (tajweed) await expect(toggle).toBeChecked();
      else await expect(toggle).not.toBeChecked();
      await expect(toggle).toBeFocused();
      expect(
        await toggleHandle.evaluate((node) => node.isConnected && document.activeElement === node)
      ).toBe(true);
      await page.keyboard.press('Escape');
      await page.goto('#/mushaf?page=1');
      await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
      const overflow = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        pages: document.querySelectorAll('.mushaf-page').length,
      }));
      const shot = `mushaf-${vp.name}-tajweed-${tajweed ? 'on' : 'off'}.png`;
      await page.screenshot({ path: path.join(dir, shot), fullPage: false });
      report.push({ viewport: vp.name, tajweed, ...overflow, shot });
      expect(
        overflow.scrollW,
        `${vp.name} tajweed=${tajweed}: no horizontal overflow`
      ).toBeLessThanOrEqual(overflow.innerW + 1);
    }
    expect(pageErrors, `${vp.name} uncaught: ${pageErrors.join('\n')}`).toEqual([]);
    await context.close();
  }
  writeFileSync(
    path.join(dir, 'orthography-report.json'),
    `${JSON.stringify({ generatedAt: new Date().toISOString(), report }, null, 2)}\n`
  );
});
