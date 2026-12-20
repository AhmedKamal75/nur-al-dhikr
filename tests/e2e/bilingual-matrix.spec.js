/**
 * e2e/bilingual-matrix.spec.js — the gate that makes rule 8/9 enforceable.
 *
 * AGENTS.md rule 9 ("no slop ships in either language") was, until this spec,
 * a promise with nothing behind it. The evidence, measured:
 *
 *   - Every overflow/clipping assertion in this repo ran in ENGLISH.
 *     `type-scale-200.spec.js:31` hardcodes `language: 'en'` inside the
 *     overflow test itself.
 *   - The ONE Arabic geometry assertion, `routes-extended.spec.js:90`,
 *     covered 6 of 34 routes, at one viewport, and measured only `#main`.
 *   - `overhaul-routes.spec.js` already rendered 33 routes × 2 languages and
 *     asserted ZERO geometry — only "not empty, no console error".
 *
 * So Arabic overflow could not fail this build, which is exactly why the slop
 * the owner kept seeing kept landing: nothing was red, so nothing stopped it.
 *
 * This spec closes the axes that were missing, on top of the sweep that
 * already existed:
 *
 *   routes   × {en, ar} × {fontScale 1, 2}   (4 contexts, 172 probes)
 *   regions  #main + #topbar + #bottomnav + #playerbar + #immersive-chrome
 *
 * (B170) 43 routes: the census's 35 plus the eight in EXTRA_ROUTES. Those
 * numbers are derived, not remembered — the census grew to 35 while this
 * header still said 33 and 132, and a count nobody re-derives is read as a
 * measurement. The same pass fixed the width: the contexts below were built
 * with `browser.newContext()` and no viewport, so this sweep — the one built
 * to catch Arabic overflow at 200% — was measuring Playwright's default
 * 1280×720, a desktop width, while the phone, landscape and tablet tiers live
 * under EVIDENCE_MATRIX, which the gate does not enter. It now measures the
 * phone tier's own device (Pixel 5), because that is the width where Arabic at
 * 200% actually overflows and the only width the gate ever sees. The other
 * three tiers stay the evidence job's business.
 *
 * The 200% axis is not decoration: Arabic glyphs are taller and wider than
 * Latin at the same nominal size, so a layout that survives EN at 200% is not
 * evidence about AR at 200%. Measuring one language and generalising is the
 * exact inference rule 8 forbids.
 *
 * ENFORCEMENT IS DEFERRED BY ONE RELEASE (owner ruling 2026-10-02). This spec
 * ships as an instrument: it measures everything, writes a committed report,
 * and prints findings, but does not fail. That is a deliberate, temporary
 * state — a gate switched on before its findings are triaged blocks everyone
 * with a backlog nobody has read. Flip it with:
 *
 *     GEOMETRY_ENFORCE=1 npx playwright test bilingual-matrix --project=chromium
 *
 * The measurement is identical either way; only the verdict differs.
 */
import { test, expect } from './fixtures.js';
import { devices } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { STORAGE_KEY } from '../../js/core/config/app.js';
import { locatedPrayer, emptyStateWords, locatedStateProbe } from './_seed.js';
import {
  probeLayout,
  formatDefects,
  verdict,
  ENFORCING,
  CHROME_SELECTORS,
  settleEntrance,
} from './_geometry.js';

/**
 * Record exactly which tree produced this report.
 *
 * A committed evidence file that does not say what it measured is a floating
 * claim: it drifts from the code silently and is trusted long after it stopped
 * being true. AGENTS.md §9 treats "a commit message and the run disagree" as
 * the unforgivable error, so the report carries its own provenance — and
 * `dirty` names the case where the sweep ran against a working tree that was
 * still moving, which is the normal condition when two agents share a
 * checkout.
 */
function provenance() {
  const git = (...args) => {
    try {
      return execFileSync('git', args, { cwd: process.cwd(), encoding: 'utf8' }).trim();
    } catch {
      return null;
    }
  };
  const dirty = (git('status', '--porcelain', 'js', 'assets') || '').split('\n').filter(Boolean);
  return {
    head: git('rev-parse', '--short', 'HEAD'),
    measuredPathsDirty: dirty,
    measuredPathsDirtyCount: dirty.length,
  };
}

const census = JSON.parse(
  readFileSync(path.join(process.cwd(), 'evidence/overhaul-e2e/route-census.json'), 'utf8')
);

/**
 * The census covers 33 of the 34 routes in VIEWS: `tajweed-course` is absent,
 * which left the study flagship — the surface most likely to break under
 * Arabic at 200%, being long-form prose — permanently unmeasured. Added here
 * explicitly rather than by regenerating the census, because regenerating it
 * is a separate change with its own evidence file and this spec must not
 * silently depend on that having happened.
 */
const EXTRA_ROUTES = [
  { view: 'tajweed-course', path: '#/tajweed-course' },
  { view: 'search', path: '#/search?q=Allah' },
  { view: 'category', path: '#/category/morning' },
  // (B170) The census paths are BARE, so each of these views was measured in
  // its index state and never in the state a reader reaches in one tap: the
  // surah reader with text, a book of hadith cards, a real mushaf page, a
  // lesson, a kids surah. The ids are the corpus's own (data/hadith/index.json
  // for the book, js/domain/tajweedCourse.js for the stage), not invented.
  { view: 'quran', path: '#/quran/36' },
  { view: 'hadith-book', path: '#/hadith/bukhari' },
  { view: 'mushaf-page', path: '#/mushaf?page=100' },
  { view: 'tajweed-lesson', path: '#/tajweed-course/madd' },
  { view: 'kids-surah', path: '#/kids/112' },
];

const ROUTES = [...census.routes, ...EXTRA_ROUTES];

/** Two axes the sweep deliberately pins rather than derives. */
const LANGS = ['en', 'ar'];
/** 1 is the default; 2 is the WCAG 1.4.4 ceiling the app itself allows. */
const SCALES = [1, 2];

const REPORT_DIR = path.join(process.cwd(), 'evidence/bilingual-matrix');

/**
 * Seed language + type scale before any app code runs.
 *
 * Derived from the app's own STORAGE_KEY rather than the literal
 * 'nurAlDhikr:v2:state' that `type-scale-200.spec.js:22` pins — if the schema
 * version moves, that pin goes stale silently and the sweep measures a
 * default-EN page while believing it measured Arabic. This is rule 6: derive
 * from the single source of truth.
 */
async function seed(page, { lang, scale }) {
  await page.addInitScript(
    ([key, language, fontScale, prayer]) => {
      const seedState = () => {
        try {
          const raw = window.localStorage.getItem(key);
          const state = raw ? JSON.parse(raw) : {};
          state.settings = {
            ...(state.settings || {}),
            language,
            fontScale,
            // (B170) without a location every prayer surface renders its
            // "needs your location" half, so the numbers a reader looks at
            // five times a day were the one thing this sweep never saw.
            prayer: { ...(state.settings?.prayer || {}), ...prayer },
          };
          window.localStorage.setItem(key, JSON.stringify(state));
        } catch {
          /* the app seeds its own state; the probe is best-effort */
        }
      };
      seedState();
      window.addEventListener('DOMContentLoaded', seedState);
    },
    [STORAGE_KEY, lang, scale, locatedPrayer(lang)]
  );
}

test.describe('bilingual layout integrity', () => {
  test('routes × {en, ar} × {fontScale 1, 2}: no sideways overflow, no silent clipping', async ({
    browser,
  }, testInfo) => {
    test.setTimeout(900000); // 132 route renders; the sweep is not cheap by design

    const cells = [];
    const defects = [];
    // (B170) What is behind a closed disclosure. Every geometry cell above
    // measures the page as the reader first meets it, so a `<details>` that
    // starts closed has never been measured at all — the qibla page's
    // declination row, the About page's secondary material, the hadith
    // narrator panel. These findings are RECORDED and not enforced: a closed
    // panel is a place this sweep cannot see, so a fix for one belongs in its
    // own branch with its own measurement, not folded into the branch that
    // built the instrument (AGENTS.md: an instrument branch does not fix what
    // its instrument finds).
    const disclosures = [];

    for (const lang of LANGS) {
      for (const fontScale of SCALES) {
        // (B170) the phone tier's device, not Playwright's 1280×720 default.
        const context = await browser.newContext({ ...devices['Pixel 5'] });
        const page = await context.newPage();
        await seed(page, { lang, scale: fontScale });

        await page.goto('#/home');
        await expect(page.locator('#main')).not.toBeEmpty({ timeout: 30000 });

        // Prove the seed took, so a broken probe cannot masquerade as a pass:
        // if the page is not actually in Arabic at 200%, every measurement
        // below is of English and the report is worthless.
        const applied = await page.evaluate(
          ([key]) => ({
            lang: document.documentElement.getAttribute('lang'),
            dir: document.documentElement.getAttribute('dir'),
            scale: getComputedStyle(document.documentElement)
              .getPropertyValue('--font-scale')
              .trim(),
            persisted: (() => {
              try {
                return JSON.parse(window.localStorage.getItem(key) || '{}').settings?.fontScale;
              } catch {
                return null;
              }
            })(),
          }),
          [STORAGE_KEY]
        );
        expect(
          applied.lang,
          `seed failed: expected lang=${lang}, got ${applied.lang}. A sweep that silently ` +
            `measures the wrong language is worse than no sweep.`
        ).toBe(lang);
        expect(applied.dir).toBe(lang === 'ar' ? 'rtl' : 'ltr');

        // (B170) The location seed has to be proven the same way: a seed that
        // silently does not take would sweep the empty state again and report
        // clean on it. #/prayer is where the fact is unambiguous — the empty
        // state's own sentence, or a clock the located state computed.
        await page.goto('#/prayer');
        await expect(page.locator('#main')).not.toBeEmpty({ timeout: 30000 });
        // (v5.17.318) A non-empty #main is not a rendered view: the boot screen
        // ("Nur al-Dhikr Loading…") is non-empty too, and on the gate's second
        // run this proof sampled it and called a good seed failed — twice, on
        // two legs, for two languages. Wait on the app's own settled marker,
        // then poll the probe rather than deciding on one reading.
        await settleEntrance(page).catch(() => {});
        let located = await page.evaluate(locatedStateProbe, emptyStateWords(lang));
        const seedDeadline = Date.now() + 15000;
        while (Date.now() < seedDeadline && (located.emptyState || !located.hasClock)) {
          await page.waitForTimeout(150);
          located = await page.evaluate(locatedStateProbe, emptyStateWords(lang));
        }
        expect(
          located.emptyState,
          `location seed failed at ${lang}: #/prayer still renders the "needs your location" ` +
            `state, so the prayer surfaces would be swept empty. Saw: ${located.sample}`
        ).toBe(false);
        expect(
          located.hasClock,
          `location seed failed at ${lang}: #/prayer shows no prayer time. Saw: ${located.sample}`
        ).toBe(true);

        for (const route of ROUTES) {
          await page.goto(route.path);
          await expect(page.locator('#main'), `${lang} ${route.path}`).not.toBeEmpty({
            timeout: 30000,
          });
          // (v5.17.318) The same rule as the seed proof: measure a settled view,
          // never the entrance frame or the boot screen, both of which are laid
          // out and would report clean.
          await settleEntrance(page).catch(() => {});
          await page.waitForTimeout(150); // let the patch layer settle before measuring

          const result = await probeLayout(page);
          const label = `${lang} @${fontScale} ${route.path}`;
          cells.push({
            lang,
            fontScale,
            route: route.view,
            path: route.path,
            viewport: result.viewport,
            slack: result.slack,
            overflowCount: result.overflowCount,
            hardClipCount: result.hardClipCount,
            softClipCount: result.softClipCount,
          });

          if (result.slack > 1 || result.overflowCount > 0 || result.hardClipCount > 0) {
            defects.push(...formatDefects(label, result));
          }

          // One disclosure at a time, opened, measured, closed. Worst cell only
          // (Arabic at 200%): the widest text in the direction that reflows,
          // and 43 extra passes rather than 172 so the sweep stays affordable.
          if (lang === 'ar' && fontScale === SCALES[SCALES.length - 1]) {
            const count = await page.locator('#main details').count();
            cells[cells.length - 1].disclosures = count;
            for (let i = 0; i < count; i++) {
              const opened = await page.evaluate((idx) => {
                const el = document.querySelectorAll('#main details')[idx];
                if (!el) return false;
                el.open = true;
                return true;
              }, i);
              if (!opened) break;
              await page.waitForTimeout(80);
              const inside = await probeLayout(page);
              if (
                inside.slack > 1 ||
                inside.overflowCount > 0 ||
                inside.hardClipCount > 0 ||
                inside.softClipCount > 0
              ) {
                disclosures.push({
                  lang,
                  fontScale,
                  route: route.view,
                  path: route.path,
                  disclosure: i,
                  slack: inside.slack,
                  overflowCount: inside.overflowCount,
                  hardClipCount: inside.hardClipCount,
                  softClipCount: inside.softClipCount,
                  defects: formatDefects(
                    `${lang} @${fontScale} ${route.path} details#${i}`,
                    inside
                  ),
                });
              }
              await page.evaluate((idx) => {
                const el = document.querySelectorAll('#main details')[idx];
                if (el) el.open = false;
              }, i);
            }
          }
        }

        await context.close();
      }
    }

    // Non-vacuity: the sweep must have actually measured the full matrix. A
    // gate that measures nothing and passes is the failure mode AGENTS.md §9
    // calls unforgivable, so the shape of the measurement is asserted, not
    // assumed.
    expect(cells.length, 'every route × lang × scale cell was probed').toBe(
      ROUTES.length * LANGS.length * SCALES.length
    );
    expect(new Set(cells.map((c) => c.lang)).size, 'both languages were exercised').toBe(2);
    for (const lang of LANGS) {
      expect(
        cells.filter((c) => c.lang === lang).length,
        `${lang} covered every route at every scale`
      ).toBe(ROUTES.length * SCALES.length);
    }
    for (const cell of cells) {
      expect(cell.viewport, `${cell.path} measured a real viewport`).toBeGreaterThan(200);
    }

    mkdirSync(REPORT_DIR, { recursive: true });
    // One file per project/viewport. The EVIDENCE_MATRIX run executes this
    // test 4 times concurrently, and a single shared path means three of the
    // four reports are silently overwritten — the evidence would look
    // complete while describing one viewport, which is precisely the kind of
    // unverified claim this gate exists to prevent.
    writeFileSync(
      path.join(REPORT_DIR, `layout-report.${testInfo.project.name}.json`),
      `${JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          project: testInfo.project.name,
          viewport: cells[0]?.viewport ?? null,
          provenance: provenance(),
          enforced: ENFORCING,
          regions: CHROME_SELECTORS,
          matrix: { routes: ROUTES.length, langs: LANGS, scales: SCALES, cells: cells.length },
          totals: {
            slackCells: cells.filter((c) => c.slack > 1).length,
            overflowOffenders: cells.reduce((n, c) => n + c.overflowCount, 0),
            hardClipOffenders: cells.reduce((n, c) => n + c.hardClipCount, 0),
            softClipCells: cells.filter((c) => c.softClipCount > 0).length,
          },
          defects,
          disclosures,
          cells,
        },
        null,
        2
      )}\n`
    );

    // The disclosure pass speaks even when it is clean, because a pass that
    // only prints when it finds something is indistinguishable from a pass
    // that did not run.
    const disclosureLines = disclosures.flatMap((d) => d.defects);
    console.log(
      `\n[geometry] closed disclosures: ${disclosures.length} finding(s) across ` +
        `${cells.filter((c) => c.disclosures).length} route(s) at ar@${SCALES[SCALES.length - 1]}` +
        (disclosureLines.length ? `\n${disclosureLines.join('\n')}` : '')
    );
    testInfo.attach('closed-disclosures', {
      body: disclosureLines.length
        ? disclosureLines.join('\n')
        : 'no findings inside closed disclosures',
      contentType: 'text/plain',
    });

    testInfo.attach('geometry-summary', {
      body: defects.length ? defects.join('\n') : 'no defects found',
      contentType: 'text/plain',
    });

    verdict(defects, testInfo);
  });

  /**
   * (v5.17.311) The five controls the 200% sweep found, asserted as properties.
   *
   * The sweep's own records named them and nothing else: the hadith "Download
   * for offline · N MB" button on phone, chromium and tablet, settings' "Restore
   * ALL content to defaults" and "Show the introduction again", the quiz's
   * "Duas from Islamic Literature" chip, and the three search chips' `chip__sub`
   * lines. Each was wider than the viewport and cut by its section's
   * `overflow-x: hidden`, so the page did not scroll sideways and nothing looked
   * broken until a reader lost the end of the sentence.
   *
   * These assertions are properties, not pixel positions: the control fits the
   * viewport, and its own text fits the control. A font change, a padding change
   * or a re-worded label moves every number here and none of the verdicts - the
   * failure this guards against is a label that overflows its box, which no
   * amount of re-measuring makes acceptable.
   */
  test('the five controls the sweep found fit their box and their viewport at 200%', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120000);
    const targets = [
      { path: '#/hadith', selector: 'button.btn', text: 'Download for offline' },
      // Both settings buttons live inside collapsed accordions. A reader opens
      // one to reach them, so the test opens them too - measuring a button
      // nobody can see would prove nothing either way.
      {
        path: '#/settings',
        selector: 'button.btn',
        text: 'Restore ALL content to defaults',
        openDetails: true,
      },
      {
        path: '#/settings',
        selector: 'button.btn',
        text: 'Show the introduction again',
        openDetails: true,
      },
      { path: '#/quiz', selector: 'button.chip', text: 'Duas from Islamic Literature' },
      // The roots tier renders only once the roots index has loaded, and the
      // index loads when a reader visits Roots. Without that prelude the chips
      // are absent and this target would fail as "not found" rather than as a
      // geometry defect - a false red is as bad as a false green.
      {
        path: '#/search?q=Allah',
        prelude: '#/roots',
        selector: 'span.chip__sub',
        text: 'family',
      },
    ];
    await seed(page, { lang: 'en', scale: 2 });
    const seen = [];
    const findings = [];

    for (const target of targets) {
      if (target.prelude) {
        await page.goto(target.prelude);
        await expect(page.locator('#main')).not.toBeEmpty({ timeout: 30000 });
        await page.waitForTimeout(2500); // let the roots index land
      }
      await page.goto(target.path);
      await expect(page.locator('#main'), target.path).not.toBeEmpty({ timeout: 30000 });
      if (target.openDetails) {
        // (v5.17.311) Open the accordion the way a reader does - a click on its
        // summary. Setting the `open` attribute directly worked locally and
        // failed on the 4-viewport leg at three viewports: these details are
        // `data-open-controlled`, the app owns the attribute, and its next
        // render put it back. A test that writes state the app owns is testing
        // its own write.
        const host = page
          .locator('#main details')
          .filter({ has: page.locator(target.selector, { hasText: target.text }) })
          .first();
        if ((await host.count()) && (await host.getAttribute('open')) === null) {
          await host.locator('summary').first().click();
          await expect(host).toHaveAttribute('open', '', { timeout: 5000 });
        }
      }
      const control = page.locator(target.selector, { hasText: target.text }).first();
      await expect(control, `${target.text} on ${target.path}`).toBeVisible({ timeout: 15000 });

      const measured = await control.evaluate((el) => {
        // A chip's sub-line lives inside the chip, so the chip is the box that
        // has to fit the viewport; the sub-line only has to fit the chip.
        const box = el.closest('.chip, .btn') ?? el;
        const rect = box.getBoundingClientRect();
        const cs = getComputedStyle(box);
        // Where the text actually ends, and where the nearest ancestor that
        // clips it stops. Comparing those two is the difference between "the
        // label ran off the screen" and "the label ran into its own padding",
        // which is empty space and costs a reader nothing.
        const range = document.createRange();
        range.selectNodeContents(box);
        const textRight = range.getBoundingClientRect().right;
        let cut = null;
        for (let p = box.parentElement; p; p = p.parentElement) {
          const ox = getComputedStyle(p).overflowX;
          if (ox === 'hidden' || ox === 'clip') {
            cut = Math.round(p.getBoundingClientRect().right);
            break;
          }
        }
        return {
          right: Math.round(Math.max(rect.right, textRight)),
          textRight: Math.round(textRight),
          cut,
          viewport: document.documentElement.clientWidth,
          whiteSpace: cs.whiteSpace,
          lines: Math.round(rect.height / parseFloat(cs.lineHeight || '1')),
        };
      });
      seen.push({ target: target.text, ...measured });

      // Collected rather than thrown one at a time, so GEOMETRY_ENFORCE=0 can
      // print every finding and let the run through. An escape hatch that only
      // covers the sweep and not the assertions beside it is a comment, not a
      // hatch - measured, not assumed: with the .btn fix reverted and
      // GEOMETRY_ENFORCE=0, the sweep passed with `enforced: false` and THIS
      // test still reddened.
      if (measured.right > measured.viewport + 1) {
        findings.push(
          `${target.text} on ${target.path} reaches ${measured.right}px, past the ` +
            `${measured.viewport}px viewport (white-space: ${measured.whiteSpace})`
        );
      }
      if (measured.whiteSpace === 'nowrap') {
        findings.push(
          `${target.text} on ${target.path} is nowrap: a label that may not wrap has ` +
            `nowhere to go but off the screen at double size`
        );
      }
      if (measured.cut !== null && measured.textRight > measured.cut + 1) {
        findings.push(
          `${target.text} on ${target.path} ends at ${measured.textRight}px inside a ` +
            `clipping ancestor that stops at ${measured.cut}px - the label is cut`
        );
      }
    }

    // Non-vacuity: five controls were measured, not fewer because a selector
    // stopped matching. A gate that quietly measures nothing is the failure
    // this file exists to prevent.
    expect(seen.length, 'all five controls were measured').toBe(targets.length);
    testInfo.attach('wrapping-controls', {
      body: JSON.stringify(seen, null, 1),
      contentType: 'application/json',
    });
    verdict(findings, testInfo);
  });
});
