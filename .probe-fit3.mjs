import { chromium } from 'playwright';
const face = process.argv[2];
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 390, height: 900 } });
await page.addInitScript((f) => localStorage.setItem('nurAlDhikr:v2:state', JSON.stringify({ settings: { language: 'en', reduceMotion: true, mushafPrefs: { font: f } } })), face);
await page.goto('http://127.0.0.1:8899/#/mushaf?page=1', { waitUntil: 'networkidle' });
await page.waitForTimeout(1300);
await page.evaluate(() => document.fonts.ready);
const res = await page.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;';
  document.body.appendChild(probe);
  const ratios = []; let widest = { r: 0 }, measure = 0, fs = '';
  for (let n = 1; n <= 604; n++) {
    location.hash = `#/mushaf?page=${n}`;
    await sleep(65);
    let lines = [];
    for (let t = 0; t < 5; t++) { lines = [...document.querySelectorAll('.mushaf-line')]; if (lines.length) break; await sleep(55); }
    if (!lines.length) continue;
    const meas = lines[0].clientWidth; measure = meas; fs = getComputedStyle(lines[0]).fontSize;
    for (const el of lines) {
      if (/banner|basmala/.test(el.className)) continue;
      const cs = getComputedStyle(el);
      probe.style.fontFamily = cs.fontFamily; probe.style.fontSize = cs.fontSize;
      probe.style.wordSpacing = '0px'; probe.style.direction = 'rtl';
      probe.textContent = el.textContent;
      const r = probe.scrollWidth / meas;
      ratios.push(r);
      if (r > widest.r) widest = { r: +r.toFixed(3), page: n };
    }
  }
  probe.remove(); ratios.sort((x, y) => x - y);
  const q = (p) => +ratios[Math.min(ratios.length - 1, Math.floor(ratios.length * p))].toFixed(3);
  return { measure, fs, widest, p10: q(.1), p50: q(.5), p90: q(.9), p99: q(.99) };
});
console.log(face, JSON.stringify(res));
await b.close();
