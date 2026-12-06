import { chromium } from 'playwright';

const cases = [
  [320, 1.35, 'en'],
  [320, 1.35, 'ar'],
  [360, 1.0, 'en'],
  [360, 1.0, 'ar'],
  [390, 1.35, 'ar'],
  [390, 1.0, 'en'],
];

const browser = await chromium.launch();
for (const [width, fontScale, lang] of cases) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript(
    ([l, s]) => {
      localStorage.setItem(
        'nurAlDhikr:v2:state',
        JSON.stringify({
          settings: {
            language: l,
            themeMode: 'dark',
            fontScale: s,
            prayer: {
              method: 'MWL',
              asr: 'Standard',
              latitude: 30.0444,
              longitude: 31.2357,
              timezone: 'Africa/Cairo',
              locationName: 'Cairo',
            },
          },
        })
      );
    },
    [lang, fontScale]
  );
  await page.goto('http://127.0.0.1:8123/#/home');
  await page.locator('.home-prayer-ribbon__name').first().waitFor({ timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  const out = await page.evaluate(() => {
    const cells = document.querySelector('.home-prayer-ribbon__cells');
    const names = [...document.querySelectorAll('.home-prayer-ribbon__name')];
    return {
      stacked: cells.classList.contains('home-prayer-ribbon__cells--stacked'),
      cols: getComputedStyle(cells).gridTemplateColumns,
      names: names.map((n) => {
        const range = document.createRange();
        range.selectNodeContents(n);
        const rects = [...range.getClientRects()];
        return {
          text: n.textContent,
          clientW: n.clientWidth,
          scrollW: n.scrollWidth,
          lines: rects.length,
          rows: new Set(rects.map((r) => Math.round(r.top))).size,
        };
      }),
    };
  });
  console.log(
    `${width}/${fontScale}/${lang}: stacked=${out.stacked} cols=${out.cols}`,
    JSON.stringify(out.names.map((n) => `${n.text}:${n.clientW}/${n.scrollW}:l${n.lines}`))
  );
  await ctx.close();
}
await browser.close();
