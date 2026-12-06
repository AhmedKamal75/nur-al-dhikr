/**
 * scripts/measure-reveal.mjs - does the mushaf reveal re-scroll cost frames?
 *
 * Not a test and not a gate: a measurement tool a human runs and reads. It loads
 * the mushaf at 2:255, waits for the target ayah, and samples 3.2s of frames
 * (an init-script rAF loop) plus CDP Performance layout and style-recalc counts,
 * at 4x and 6x CPU throttle on a 390x844 touch viewport.
 *
 * THE BLIND SPOT, in this file rather than only in a pull request body: after the
 * reveal the page is static, and a per-frame rect read costs nothing measurable
 * until something dirties the layout. Measured on 2026-12-06, every arm read the
 * same to the millisecond at both throttle levels - including the per-frame build
 * the cost was alleged against. So an "all arms equal" result from this harness
 * means THIS HARNESS CANNOT TELL THEM APART on a static page. It is not evidence
 * that the shapes cost the same. Any future performance claim needs a page that is
 * actually re-laying-out, not a rerun of this script.
 *
 * Usage: start a static server on the port below from the repository root
 *   python3 -m http.server 8099
 * then: node scripts/measure-reveal.mjs <label>
 * It prints JSON to stdout: {label, arms: [{rate, frames, mean, max, over50, layouts}]}.
 */
import { chromium } from '@playwright/test';

const label = process.argv[2] || 'run';
const out = { label, arms: [] };

const browser = await chromium.launch();

for (const rate of [4, 6]) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true,
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.__frames = [];
    let last = performance.now();
    const tick = (t) => {
      window.__frames.push(Math.round(t));
      last = t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await cdp.send('Performance.enable');

  await page.goto('http://127.0.0.1:8099/#/mushaf?s=2&ay=255', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.mushaf-ayah--target[data-surah="2"][data-ayah="255"]', {
    timeout: 20000,
  });
  const t0 = await page.evaluate(() => performance.now());
  const m0 = await cdp.send('Performance.getMetrics');
  await page.waitForTimeout(3200);
  const m1 = await cdp.send('Performance.getMetrics');
  const data = await page.evaluate(
    (start) => {
      const frames = window.__frames.filter((t) => t >= start);
      const deltas = [];
      for (let i = 1; i < frames.length; i++) deltas.push(frames[i] - frames[i - 1]);
      deltas.sort((a, b) => a - b);
      const at = (p) => (deltas.length ? deltas[Math.min(deltas.length - 1, Math.floor(deltas.length * p))] : null);
      return {
        frames: frames.length,
        meanMs: deltas.length ? +(deltas.reduce((a, b) => a + b, 0) / deltas.length).toFixed(2) : null,
        p50: at(0.5),
        p95: at(0.95),
        max: deltas.length ? deltas[deltas.length - 1] : null,
        over50ms: deltas.filter((d) => d > 50).length,
        over100ms: deltas.filter((d) => d > 100).length,
      };
    },
    t0
  );
  const get = (m, k) => (m.metrics.find((x) => x.name === k) || {}).value;
  const layouts = get(m1, 'LayoutCount') - get(m0, 'LayoutCount');
  const styles = get(m1, 'RecalcStyleCount') - get(m0, 'RecalcStyleCount');
  out.arms.push({ rate, ...data, layouts, styles });
  await ctx.close();
}

await browser.close();
console.log(JSON.stringify(out, null, 1));
