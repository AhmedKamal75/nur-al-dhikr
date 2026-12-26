import { chromium } from 'playwright';
const b = await chromium.launch();
for (const face of ['amiriQuran', 'scheherazade']) {
  const page = await b.newPage({ viewport: { width: 390, height: 900 } });
  await page.addInitScript((f) => localStorage.setItem('nurAlDhikr:v2:state', JSON.stringify({ settings: { language: 'en', reduceMotion: true, mushafPrefs: { font: f } } })), face);
  await page.goto('http://127.0.0.1:8899/#/mushaf?page=552', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1300);
  await page.evaluate(() => document.fonts.ready);
  const m = await page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:nowrap;';
    document.body.appendChild(probe);
    const lines = [...document.querySelectorAll('.mushaf-line')].filter((l) => !/banner|basmala/.test(l.className));
    const meas = lines[0].clientWidth;
    let mx = 0;
    for (const el of lines) {
      const cs = getComputedStyle(el);
      probe.style.fontFamily = cs.fontFamily; probe.style.fontSize = cs.fontSize;
      probe.style.wordSpacing = '0px'; probe.style.direction = 'rtl';
      probe.textContent = el.textContent;
      mx = Math.max(mx, probe.scrollWidth / meas);
    }
    probe.remove();
    return { worst: +mx.toFixed(3), fs: getComputedStyle(lines[0]).fontSize, pageH: Math.round(document.querySelector('.mushaf-page').getBoundingClientRect().height) };
  });
  console.log(face, JSON.stringify(m));
  await page.close();
}
await b.close();
