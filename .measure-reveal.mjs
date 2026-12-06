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
