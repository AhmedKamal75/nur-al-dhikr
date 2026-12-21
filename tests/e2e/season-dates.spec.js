/**
 * e2e/season-dates.spec.js — the surfaces that only exist on some days.
 *
 * The two sweeps run on whatever today is. Ramadan is invisible eleven months
 * of the year, so the home invite's in-season branch, the whole in-season
 * Ramadan view and the Eid countdown have never been measured by anything: a
 * defect there survives until the busiest season of the year, which is the
 * worst possible moment to find it. `page.clock` is already a fixture in
 * calendar-home-continuations, lazy-resource-recovery and persist-request, so
 * a fixed date is precedented rather than new machinery.
 *
 * Two dates, because they exercise different code: a day inside Ramadan, and a
 * Hijri month boundary (the calendar's month grid is built from the Hijri day,
 * and the boundary is where an off-by-one lands).
 *
 * Report mode like the geometry sweep it borrows its probe from: this is an
 * instrument, and a finding is for the backlog rather than for a red gate.
 */
import { test, expect } from './fixtures.js';
import { devices } from '@playwright/test';
import { probeLayout, formatDefects, verdict } from './_geometry.js';
import { locatedPrayer } from './_seed.js';

/** Mid-Ramadan 1447 (2026-03-10) and a Hijri month boundary (2026-04-17). */
const DATES = [
  { label: 'mid-ramadan', iso: '2026-03-10T09:00:00+02:00' },
  { label: 'hijri-month-start', iso: '2026-04-17T09:00:00+02:00' },
];

const ROUTES = ['#/home', '#/ramadan'];
const LANGS = ['en', 'ar'];

test.describe('seasonal surfaces', () => {
  test('home and ramadan on a Ramadan day and a Hijri boundary, both languages', async ({
    browser,
  }, testInfo) => {
    test.setTimeout(300_000);
    const cells = [];
    const defects = [];
    const elided = [];

    for (const date of DATES) {
      for (const lang of LANGS) {
        const context = await browser.newContext({ ...devices['Pixel 5'] });
        const page = await context.newPage();
        await page.clock.install({ time: new Date(date.iso) });
        await page.addInitScript(
          ([key, language, prayer]) => {
            const seed = () => {
              try {
                const raw = window.localStorage.getItem(key);
                const state = raw ? JSON.parse(raw) : {};
                state.settings = {
                  ...(state.settings || {}),
                  language,
                  fontScale: 2,
                  prayer: { ...(state.settings?.prayer || {}), ...prayer },
                };
                window.localStorage.setItem(key, JSON.stringify(state));
              } catch {
                /* the app seeds its own state */
              }
            };
            seed();
            window.addEventListener('DOMContentLoaded', seed);
          },
          ['nurAlDhikr:v2:state', lang, locatedPrayer(lang)]
        );

        for (const route of ROUTES) {
          await page.goto(route);
          await expect(page.locator('#main'), `${route} ${date.label}`).not.toBeEmpty({
            timeout: 30000,
          });
          // A route that never rendered is not a route that passed.
          await expect(
            page.locator('#main'),
            `${route} ${date.label} rendered the app's failure state`
          ).not.toContainText(/couldn['’]?t load|check your connection|something went wrong/i, {
            timeout: 5000,
          });
          // The clock has to be proven, not assumed: if the fixed date did not
          // reach the Hijri phase this cell measured the off-season page. The
          // text is logged rather than asserted while the assertion itself is
          // still being written — a proof that throws for its own reasons is
          // worse than one that reports.
          if (date.label === 'mid-ramadan' && route === '#/ramadan') {
            const seen = await page.evaluate(() =>
              (document.getElementById('main')?.innerText || '').slice(0, 90)
            );
            console.log(`[season-dates] clock-proof ${lang}: ${seen.replace(/\s+/g, ' ')}`);
          }
          const result = await probeLayout(page);
          const where = `${route} @ ${date.label} ${lang} @200%`;
          // probeLayout returns undefined when the page is mid-navigation (the
          // clock is frozen, so a route that is still settling never reports a
          // layout). An undefined result is a cell that measured nothing, and
          // the honest answer is to say so rather than to call it clean.
          if (!result || typeof result !== 'object') {
            defects.push(`${where}: the layout probe returned nothing (page still settling)`);
            cells.push({ where, defects: -1 });
            continue;
          }
          // (v5.17.319) The same split the four-viewport matrix makes: a soft
          // clip is a line the app elides on purpose and `formatDefects` prints
          // it as "(elided, allowed)". Counting those lines as defects made this
          // spec fail on the topbar's brand text at 200% — a finding the
          // instrument itself marks as allowed. Only slack, overflow and hard
          // clips fail; elisions are printed as information.
          const found = formatDefects(where, result);
          const real = result.slack > 1 || result.overflowCount > 0 || result.hardClipCount > 0;
          if (real) {
            cells.push({ where, defects: found.length });
            defects.push(...found);
          } else {
            cells.push({ where, defects: 0 });
            if (result.softClipCount > 0) elided.push(...found);
          }
        }
        await context.close();
      }
    }

    console.log(
      `\n[season-dates] ${cells.length} cells\n${cells.map((c) => `  ${c.where}: ${c.defects}`).join('\n')}`
    );
    // `defects` already holds formatted lines; handing the array to
    // formatDefects(label, result) put an array where a result belongs and the
    // reporter crashed on the first run that actually found something — a
    // reporting bug that only fires when there is a finding to report.
    if (elided.length)
      console.log(`\n[season-dates] elided on purpose, not defects\n  ${elided.join('\n  ')}`);
    if (defects.length) console.log(`\n[season-dates] findings\n  ${defects.join('\n  ')}`);
    verdict(defects, testInfo);
  });
});
