/**
 * e2e/rendered-language.spec.js — Arabic that is actually Arabic.
 *
 * AGENTS.md rule 9 says no slop ships in either language. The bilingual sweep
 * enforces the GEOMETRY half of that: Arabic wraps and does not overflow. It
 * says nothing about the words, so a screen can pass it while printing «0/5»
 * in Latin on an Arabic home page — which it did, on every release since the
 * worship row landed.
 *
 * Two ways a string escapes a key-parity test, and both are in the wild here:
 *
 *   - a count with no key: `0/5` interpolated straight into the template. The
 *     i18n parity test compares KEYS, and there is no key to compare.
 *   - an attribute: `title` and `aria-label` are invisible text. A body-text
 *     sweep cannot see them, and a screen reader is the only reader who does.
 *
 * So this sweep walks both: visible text nodes, and title / aria-label / alt /
 * placeholder. It flags Latin letters (three or more in a run) and Latin
 * digits, minus the allow-list in `_language.js`.
 *
 * REPORT MODE, like the geometry sweep and for the same reason: a gate
 * switched on before its findings are triaged blocks everyone with a backlog
 * nobody has read. The committed report is the triage. Flip it with:
 *
 *     LANGUAGE_ENFORCE=1 npx playwright test rendered-language --project=chromium
 */
import { test, expect } from './fixtures.js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { STORAGE_KEY } from '../../js/core/config/app.js';
import { locatedPrayer, emptyStateWords, locatedStateProbe } from './_seed.js';
import { TRANSLATION_EDITIONS } from '../../js/core/config/quran.js';
import {
  ALLOW,
  ALLOW_LITERALS,
  reciterLiterals,
  editionLiterals,
  EXEMPTIONS,
  ALLOW_SELECTORS,
  ENFORCING,
  languageProbe,
  formatFindings,
  verdict,
} from './_language.js';

/**
 * The routes that render counts and attributes: the census the geometry sweep
 * already walks, plus two anchors. `#/hadith` and `#/prayer` scanned clean
 * when this instrument was written and are pinned here so they stay that way
 * — a clean route that is not in the fixture list is a route that will drift
 * back to Latin with nothing watching.
 */
const EXTRA_ROUTES = [
  { view: 'hadith', path: '#/hadith' },
  { view: 'prayer', path: '#/prayer' },
  // (B170) the census paths are bare, so the index state of each of these was
  // measured and the state a reader reaches in one tap was not. Ids are the
  // corpus's own.
  { view: 'quran-surah', path: '#/quran/36' },
  { view: 'hadith-book', path: '#/hadith/bukhari' },
  { view: 'mushaf-page', path: '#/mushaf?page=100' },
  { view: 'tajweed-lesson', path: '#/tajweed-course/madd' },
  { view: 'kids-surah', path: '#/kids/112' },
];

const reciters = JSON.parse(readFileSync(path.join(process.cwd(), 'data/reciters.json'), 'utf8'));

const census = JSON.parse(
  readFileSync(path.join(process.cwd(), 'evidence/overhaul-e2e/route-census.json'), 'utf8')
);
const ROUTES = [...census.routes, ...EXTRA_ROUTES];

const REPORT_DIR = path.join(process.cwd(), 'evidence/rendered-language');

/** The literal list is the hand-kept one plus the corpus's reciter names. */
const LITERALS = [
  ...ALLOW_LITERALS,
  ...reciterLiterals(reciters.reciters || []),
  ...editionLiterals(TRANSLATION_EDITIONS),
];

/** Record what tree this report measured, so the file cannot drift silently. */
function provenance() {
  const git = (...args) => {
    try {
      return execFileSync('git', args, { cwd: process.cwd(), encoding: 'utf8' }).trim();
    } catch {
      return null;
    }
  };
  const dirty = (git('status', '--porcelain', 'js') || '').split('\n').filter(Boolean);
  return { head: git('rev-parse', '--short', 'HEAD'), measuredPathsDirtyCount: dirty.length };
}

/** Seed the language before any app code runs, from the app's own key. */
async function seedArabic(page) {
  await page.addInitScript(
    ([key, language, prayer]) => {
      const seedState = () => {
        try {
          const raw = window.localStorage.getItem(key);
          const state = raw ? JSON.parse(raw) : {};
          state.settings = {
            ...(state.settings || {}),
            language,
            fontScale: 1,
            // (B170) without a location the prayer surfaces render their
            // "needs your location" half in both languages, so the numbers a
            // reader looks at five times a day were never in front of this
            // sweep either.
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
    [STORAGE_KEY, 'ar', locatedPrayer('ar')]
  );
}

test.describe('rendered language', () => {
  test('Arabic routes: no Latin letters or Latin digits outside the allow-list', async ({
    page,
  }, testInfo) => {
    test.setTimeout(900000); // one render per route; the sweep is not cheap by design

    await seedArabic(page);
    await page.goto('#/home');
    await expect(page.locator('#main')).not.toBeEmpty({ timeout: 30000 });

    // Prove the seed took. A probe that silently measures English would report
    // a clean Arabic sweep, which is worse than no sweep at all.
    const applied = await page.evaluate(() => ({
      lang: document.documentElement.getAttribute('lang'),
      dir: document.documentElement.getAttribute('dir'),
    }));
    expect(applied.lang, 'seed failed: the sweep is not rendering Arabic').toBe('ar');
    expect(applied.dir).toBe('rtl');

    // (B170) Prove the location seed took, on the surface where the fact is
    // unambiguous: the empty state's own sentence absent, a clock present. A
    // seed that silently fails would sweep the empty prayer state and report a
    // clean Arabic page for it.
    await page.goto('#/prayer');
    await expect(page.locator('#main')).not.toBeEmpty({ timeout: 30000 });
    // (2026-12-21, the evidence-matrix leg fix) A READ, NOT A WAIT, until now - and on a loaded runner the read
    // landed on the app's own loading line: run 50780208807, phone, "location seed
    // failed: #/prayer shows no prayer time. Saw: ۞ Nūr al-Dhikr جارٍ التحميل…". The
    // guard's own lesson, two lines up, is that a non-empty #main is not a rendered
    // view; the guard was reading once, immediately after asserting exactly that.
    // It polls for the state it wants now, and still fails with the sample it saw.
    let located = await page.evaluate(locatedStateProbe, emptyStateWords('ar'));
    await expect
      .poll(
        async () => {
          located = await page.evaluate(locatedStateProbe, emptyStateWords('ar'));
          return located.hasClock && !located.emptyState;
        },
        { timeout: 30000, message: 'the location seed must render a prayer time' }
      )
      .toBe(true);
    expect(
      located.emptyState,
      `location seed failed: #/prayer still renders the "needs your location" state. Saw: ${located.sample}`
    ).toBe(false);
    expect(
      located.hasClock,
      `location seed failed: #/prayer shows no prayer time. Saw: ${located.sample}`
    ).toBe(true);

    const cells = [];
    const findings = [];
    const exempted = [];

    for (const route of ROUTES) {
      await page.goto(route.path);
      await expect(page.locator('#main'), route.path).not.toBeEmpty({ timeout: 30000 });
      // (B170) a non-empty #main is not a rendered route. A module that fails
      // to load leaves the app's own failure screen, which is non-empty and has
      // no text to flag: on 2026-12-20 a duplicate import in js/views/hadith.js
      // made this sweep report 0 findings across 42 routes while the hadith
      // page was showing an error. A sweep that goes green because the page
      // never rendered is the failure mode this instrument exists to prevent.
      await expect(
        page.locator('#main'),
        `${route.path} rendered the app's failure state, so this route measured nothing`
      ).not.toContainText(/couldn['\u2019]?t load|check your connection|something went wrong/i, {
        timeout: 5000,
      });
      // (C94) `#main` being non-empty is not "the render finished": the label
      // loop that localizes the hidden file inputs (renderer.js:1295) runs
      // later in the same render, after the view HTML is in place. A fixed
      // 200ms of hope was enough locally and not enough on a loaded runner —
      // the phone tier read three English aria-labels on #/home on 2026-12-20
      // while the same tree passed the desktop tier. The app already marks when
      // a view has settled; wait for that instead of for a duration.
      await page
        .waitForFunction(
          () => !document.querySelector('#main')?.hasAttribute('data-view-enter'),
          null,
          { timeout: 5000 }
        )
        .catch(() => {});
      // (B170) The live countdowns are not in the view's HTML: a ticker patches
      // them into the DOM on its own clock, so a sweep that reads at render time
      // reads the "—" placeholder and measures nothing. On 2026-12-20 the home
      // ribbon's countdown was still "6h 54m" in the Arabic interface while this
      // sweep reported 0 findings across 42 routes, because it never saw the
      // element after the ticker wrote it. The placeholder leaving is the app's
      // own marker that the live layer has painted.
      await page
        .waitForFunction(
          () => {
            const hooks = document.querySelectorAll(
              '[data-home-countdown],[data-prayer-countdown],[data-ramadan-countdown],[data-ambient-countdown]'
            );
            return [...hooks].every((el) => {
              const text = (el.textContent || '').trim();
              return text && text !== '\u2014' && text !== '-';
            });
          },
          null,
          { timeout: 5000 }
        )
        .catch(() => {});
      await page.waitForTimeout(120); // let the patch layer settle

      const result = await page.evaluate(languageProbe, {
        allow: ALLOW.map(({ name, pattern }) => ({
          name,
          source: pattern.source,
          flags: pattern.flags,
        })),
        literals: LITERALS,
        allowSelectors: ALLOW_SELECTORS,
        exemptions: EXEMPTIONS.map(({ selector, reason, clearsWhen }) => ({
          selector,
          reason,
          clearsWhen,
        })),
        letterRun: '[A-Za-z]{3,}',
        digitRun: '[0-9]+',
      });

      const v = verdict(result.findings, { route: route.path, lang: 'ar' });
      cells.push({
        route: route.view,
        path: route.path,
        findings: result.findings.length,
        exempted: result.exempted.length,
      });
      for (const f of result.findings) findings.push({ route: route.view, path: route.path, ...f });
      for (const f of result.exempted) exempted.push({ route: route.view, path: route.path, ...f });

      if (result.findings.length) {
        testInfo.annotations.push({
          type: 'rendered-language',
          description: `${route.path}: ${result.findings.length} finding(s)`,
        });
        console.log(`\n[rendered-language] ${route.path}\n${formatFindings(result.findings)}`);
      }
      if (!v.ok) expect(v.ok, v.message).toBe(true);
    }

    mkdirSync(REPORT_DIR, { recursive: true });
    const report = {
      provenance: provenance(),
      generatedAt: new Date().toISOString(),
      enforcing: ENFORCING,
      routes: ROUTES.length,
      cells,
      totalFindings: findings.length,
      totalExempted: exempted.length,
      findings,
      exempted,
      allowList: {
        patterns: ALLOW.map((r) => ({ name: r.name, pattern: r.pattern.source })),
        literals: LITERALS,
        allowSelectors: ALLOW_SELECTORS,
        exemptions: EXEMPTIONS,
        allowSelectors: ALLOW_SELECTORS,
      },
    };
    writeFileSync(path.join(REPORT_DIR, 'report.json'), JSON.stringify(report, null, 2) + '\n');

    // The summary a reader gets from the run itself, not from opening the file.
    const byRoute = cells.filter((c) => c.findings).map((c) => `${c.path} (${c.findings})`);
    console.log(
      `\n[rendered-language] ${findings.length} finding(s) across ${ROUTES.length} routes; ` +
        `${exempted.length} exempted.\n` +
        (byRoute.length
          ? `routes with findings: ${byRoute.join(', ')}\n`
          : 'no route has a finding.\n') +
        `report: evidence/rendered-language/report.json`
    );
  });
});
