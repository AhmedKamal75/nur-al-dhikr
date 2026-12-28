import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 8099, W = 360, H = 800;
const server = spawn('python3', ['-c', `from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler; ThreadingHTTPServer(('127.0.0.1', ${PORT}), SimpleHTTPRequestHandler).serve_forever()`], { cwd: '/tmp/rel', stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(`http://127.0.0.1:${PORT}/#/mushaf?page=538`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.mushaf-page__text', { timeout: 30000 });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(1500);
await page.addStyleTag({
  content: `
  .mushaf-page__band--l, .mushaf-page__band--r { display: none !important; }
  body.is-mushaf-fullscreen .mushaf-line { line-height: var(--sweep-pitch, 8.05cqw) !important; }
  body.is-mushaf-fullscreen .mushaf-lines { justify-content: flex-start !important; }
  .mushaf-book { --mushaf-text-inset: var(--sweep-inset, 8px) !important; }
  .mushaf-page { padding-inline: 0 !important; }
  .mushaf-page__text { padding-inline: 2px !important; }
  `,
});
const base = 0.0322 * W;
const FACES = {
  scheherazade: "'Scheherazade New', 'Amiri Quran', 'Traditional Arabic', serif",
  amiriQuran: "'Amiri Quran', 'Amiri', 'Traditional Arabic', serif",
};
const shot = async (faceName, size, pitch) => {
  await page.evaluate(([f, s]) => {
    const wrap = document.querySelector('.mushaf-page-wrap');
    wrap.style.setProperty('--mushaf-font-family', f);
    const t = document.querySelector('.mushaf-page__text');
    t.style.setProperty('font-family', f);
    t.style.setProperty('--mushaf-fit-scale', String(s));
    document.querySelector('.mushaf-page').style.setProperty('--sweep-pitch', '8.05cqw');
  }, [FACES[faceName], size / base]);
  await page.waitForTimeout(500);
  await page.evaluate((p) => document.querySelector('.mushaf-page').style.setProperty('--sweep-pitch', `${p}px`), pitch);
  await page.waitForTimeout(400);
  const m = await page.evaluate(() => {
    const t = document.querySelector('.mushaf-page__text');
    const rows = [...t.querySelectorAll('.mushaf-line')];
    const c = document.createElement('canvas').getContext('2d');
    const natural = (row) => {
      const cs = getComputedStyle(row);
      c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      return c.measureText(row.textContent).width;
    };
    const widths = rows.map(natural);
    const foot = document.querySelector('.mushaf-page__footer').getBoundingClientRect();
    const last = rows[rows.length - 1].getBoundingClientRect();
    return {
      type: +parseFloat(getComputedStyle(t).fontSize).toFixed(2),
      measure: t.clientWidth,
      longest: +Math.max(...widths).toFixed(1),
      shortest: +Math.min(...widths).toFixed(1),
      over: +(Math.max(...widths) - t.clientWidth).toFixed(1),
      rows: rows.length,
      lastBottom: +last.bottom.toFixed(1),
      footTop: +foot.top.toFixed(1),
    };
  });
  const label = `${faceName}-${m.type}px-${pitch}px-pitch`;
  console.log(`${label} ${JSON.stringify(m)}`);
  await page.screenshot({ path: `/downloads/face-538-${label}.png` });
};
await shot('amiriQuran', 16.0, 36.0);
await page.evaluate(() => document.querySelector('.mushaf-book').style.setProperty('--sweep-inset', '20px'));
await page.waitForTimeout(400);
await shot('amiriQuran', 15.2, 34.2);
await browser.close(); server.kill();
