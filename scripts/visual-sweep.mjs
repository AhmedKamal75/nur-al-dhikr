/**
 * scripts/visual-sweep.mjs — the four-viewport visual sweep, with the three
 * things a sweep needs to be coverage rather than a screenshot generator.
 *
 * It was written after a sheet reported "32 of 32 rendered" while one of those
 * 32 was the home page with an error toast on it: `#/athkar` is not a view
 * (`VIEWS.LIBRARY` is reached at `#/library`), the app fell back to home, and
 * the run counted the fallback as a pass.
 *
 * So, before the first capture: every hash is checked against VIEWS and the run
 * aborts naming any it does not have. During each capture: the landed view is
 * compared with the one requested, and a fallback is a failure carrying both
 * hashes. And on every capture: any toast text is written into the run's own
 * output, because a toast is a string the app renders and belongs in the run
 * rather than in someone's memory of a screen.
 *
 * Usage: serve the repo on 127.0.0.1:8081, then
 *   node scripts/visual-sweep.mjs [outDir]
 */
import { chromium } from '/tmp/c80/node_modules/playwright/index.mjs';
const VP = { phone: [390, 844], tablet: [834, 1112], desktop: [1440, 900], landscape: [844, 390] };
const ROUTES = [
  ['home', '#/home'],
  ['library', '#/library'],
  ['quran', '#/quran'],
  ['mushaf', '#/mushaf?s=2&ay=255'],
  ['hadith', '#/hadith'],
  ['prayer', '#/prayer'],
  ['journal', '#/journal'],
  ['settings', '#/settings'],
];
const browser = await chromium.launch({ args: ['--no-proxy-server'] });
// Every hash must name a view the app actually has. Typed routes from memory is
// how #/athkar got into a sheet as a home-page fallback with a toast on it.
{
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:8081/index.html#/home', { waitUntil: 'load' });
  const known = await page.evaluate(async () =>
    Object.values((await import('./js/core/config/views.js')).VIEWS)
  );
  await ctx.close();
  const bad = ROUTES.filter(([, h]) => !known.includes(h.replace('#/', '').split('?')[0]));
  if (bad.length) {
    console.log('UNKNOWN ROUTES: ' + bad.map(([n, h]) => `${n}=${h}`).join(' '));
    process.exit(2);
  }
  console.log(`routes checked against VIEWS: ${ROUTES.length} of ${ROUTES.length} known`);
}
const out = [];
for (const [vp, [w, h]] of Object.entries(VP)) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
    locale: 'ar-EG',
  });
  const page = await ctx.newPage();
  await page.addInitScript(() =>
    localStorage.setItem('nurAlDhikr:v2:state', JSON.stringify({ settings: { language: 'ar' } }))
  );
  for (const [name, hash] of ROUTES) {
    try {
      await page.goto(`http://127.0.0.1:8081/index.html${hash}`, { waitUntil: 'load' });
      await page.waitForFunction(() => document.documentElement.dataset.booted === 'true', null, {
        timeout: 20000,
      });
      await page.waitForTimeout(1600);
      const state = await page.evaluate(() => ({
        view: document.body.dataset.view || document.documentElement.dataset.view || null,
        hash: location.hash,
        toast: [...document.querySelectorAll('.toast, [role="status"]')]
          .map((e) => e.textContent.trim())
          .filter(Boolean)
          .join(' | '),
      }));
      const want = hash.replace('#/', '').split('?')[0];
      const landed = state.hash.replace('#/', '').split('?')[0];
      if (landed !== want) {
        out.push(`${vp}-${name} WRONG-VIEW want=${want} landed=${landed} toast=${state.toast}`);
        continue;
      }
      if (state.toast) {
        out.push(`${vp}-${name} toast: ${state.toast}`);
      }
      await page.screenshot({ path: `/tmp/sweep2/${vp}-${name}.png` });
      out.push(`${vp}-${name} ok view=${landed}`);
    } catch (e) {
      out.push(`${vp}-${name} FAIL ${String(e).slice(0, 70)}`);
    }
  }
  await ctx.close();
}
console.log(out.join('\n'));
await browser.close();
