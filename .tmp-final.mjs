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
await page.waitForTimeout(1800);
// ONLY the ornaments off and the measure knob - the page's own padding path stays
await page.addStyleTag({
  content: `
  .mushaf-page__band--l, .mushaf-page__band--r { display: none !important; }
  .mushaf-book { --mushaf-text-inset: 8px !important; }
  body.is-mushaf-fullscreen .mushaf-line { line-height: var(--sweep-pitch, 8.05cqw) !important; }
  `,
});
const base = 0.0322 * W;
const FACES = {
  scheherazade: "'Scheherazade New', 'Amiri Quran', 'Traditional Arabic', serif",
  amiriQuran: "'Amiri Quran', 'Amiri', 'Traditional Arabic', serif",
};
const shoot = async (name, face, size, pitch, centred) => {
  await page.evaluate(([f, s, p, c]) => {
    const wrap = document.querySelector('.mushaf-page-wrap');
    wrap.style.setProperty('--mushaf-font-family', f);
    const t = document.querySelector('.mushaf-page__text');
    t.style.setProperty('font-family', f);
    t.style.setProperty('--mushaf-fit-scale', String(s));
    document.querySelector('.mushaf-page').style.setProperty('--sweep-pitch', `${p}px`);
    const lines = document.querySelector('.mushaf-lines');
    lines.style.setProperty('justify-content', c ? 'center' : 'flex-start', 'important');
    lines.style.setProperty('block-size', '100%');
    lines.style.setProperty('display', 'flex');
    lines.style.setProperty('flex-direction', 'column');
  }, [FACES[face], size / base, pitch, centred]);
  await page.waitForTimeout(600);
  const m = await page.evaluate(() => {
    const t = document.querySelector('.mushaf-page__text');
    const rows = [...t.querySelectorAll('.mushaf-line')];
    const c = document.createElement('canvas').getContext('2d');
    const nat = (row) => {
      const cs = getComputedStyle(row);
      c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      return c.measureText(row.textContent).width;
    };
    const widths = rows.map(nat);
    const blockRect = t.getBoundingClientRect();
    const sheet = document.querySelector('.mushaf-page').getBoundingClientRect();
    const first = rows[0].getBoundingClientRect();
    const last = rows[rows.length - 1].getBoundingClientRect();
    const foot = document.querySelector('.mushaf-page__footer').getBoundingClientRect();
    const head = document.querySelector('.mushaf-page__head').getBoundingClientRect();
    return {
      type: +parseFloat(getComputedStyle(t).fontSize).toFixed(2),
      measure: t.clientWidth,
      blockX: +blockRect.x.toFixed(1),
      blockW: +blockRect.width.toFixed(1),
      fills: widths.map((w) => +(w / t.clientWidth).toFixed(3)),
      longest: +Math.max(...widths).toFixed(1),
      blockTop: +first.top.toFixed(1),
      blockBottom: +last.bottom.toFixed(1),
      headBottom: +head.bottom.toFixed(1),
      footTop: +foot.top.toFixed(1),
      rows: rows.length,
    };
  });
  const label = `${name}-${m.type}px-${pitch}px`;
  console.log(`${label} ${JSON.stringify(m)}`);
  await page.screenshot({ path: `/downloads/cand-538-${label}.png` });
};
await shoot('a-amiriQuran', 'amiriQuran', 16.0, 36.0, false);
await shoot('b-scheherazade', 'scheherazade', 15.3, 34.4, false);
await shoot('c-amiriQuran-centred', 'amiriQuran', 16.0, 36.0, true);
await browser.close(); server.kill();
