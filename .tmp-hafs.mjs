import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 8099, W = 360, H = 800;
const server = spawn('python3', ['-c', `from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler; ThreadingHTTPServer(('127.0.0.1', ${PORT}), SimpleHTTPRequestHandler).serve_forever()`], { cwd: '/tmp/rel', stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${PORT}/#/mushaf?page=538`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.mushaf-page__text', { timeout: 30000 });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(1500);
await page.addStyleTag({
  content: `
  @font-face {
    font-family: 'KFGQPC Hafs';
    src: url('/android/app/src/main/res/font/kfgqpc_hafs_uthmanic_v22.ttf') format('truetype');
    font-display: block;
  }
  .mushaf-page__band--l, .mushaf-page__band--r { display: none !important; }
  .mushaf-book { --mushaf-text-inset: 8px !important; }
  body.is-mushaf-fullscreen .mushaf-line { line-height: var(--sweep-pitch, 8.05cqw) !important; }
  `,
});
const loaded = await page.evaluate(async () => {
  await document.fonts.load("16px 'KFGQPC Hafs'", 'بسم الله الرحمن الرحيم');
  return document.fonts.check("16px 'KFGQPC Hafs'", 'بسم الله');
});
console.log('hafs loaded:', loaded);
const base = 0.0322 * W;
await page.evaluate((s) => {
  const t = document.querySelector('.mushaf-page__text');
  t.style.setProperty('font-family', "'KFGQPC Hafs'");
  t.style.setProperty('--mushaf-font-family', "'KFGQPC Hafs'");
  t.style.setProperty('--mushaf-fit-scale', String(s));
  const lines = document.querySelector('.mushaf-lines');
  lines.style.setProperty('display', 'flex');
  lines.style.setProperty('flex-direction', 'column');
  lines.style.setProperty('justify-content', 'center', 'important');
  lines.style.setProperty('block-size', '100%');
}, 1);
await page.waitForTimeout(600);
const at1 = await page.evaluate(() => {
  const t = document.querySelector('.mushaf-page__text');
  const rows = [...t.querySelectorAll('.mushaf-line')];
  const c = document.createElement('canvas').getContext('2d');
  const nat = (row) => {
    const cs = getComputedStyle(row);
    c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    return c.measureText(row.textContent).width;
  };
  const widths = rows.map(nat);
  return { type: +parseFloat(getComputedStyle(t).fontSize).toFixed(3), measure: t.clientWidth, family: getComputedStyle(t).fontFamily, widths: widths.map((w) => +w.toFixed(1)) };
});
console.log('at scale 1:', JSON.stringify(at1));
const size = +(at1.type * (at1.measure / Math.max(...at1.widths))).toFixed(2);
await page.evaluate(([s, p]) => {
  const t = document.querySelector('.mushaf-page__text');
  t.style.setProperty('--mushaf-fit-scale', String(s));
  document.querySelector('.mushaf-page').style.setProperty('--sweep-pitch', `${p}px`);
}, [size / base, +(size * 2.25).toFixed(2)]);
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
  const first = rows[0].getBoundingClientRect();
  const last = rows[rows.length - 1].getBoundingClientRect();
  const foot = document.querySelector('.mushaf-page__footer').getBoundingClientRect();
  const head = document.querySelector('.mushaf-page__head').getBoundingClientRect();
  return {
    type: +parseFloat(getComputedStyle(t).fontSize).toFixed(2),
    measure: t.clientWidth,
    fills: widths.map((w) => +(w / t.clientWidth).toFixed(3)),
    longest: +Math.max(...widths).toFixed(1),
    blockTop: +first.top.toFixed(1),
    blockBottom: +last.bottom.toFixed(1),
    headBottom: +head.bottom.toFixed(1),
    footTop: +foot.top.toFixed(1),
    rows: rows.length,
    family: getComputedStyle(t).fontFamily,
  };
});
console.log('AT MAX:', JSON.stringify(m));
await page.screenshot({ path: `/downloads/hafs-538-${m.type}px-${(m.type * 2.25).toFixed(2)}px-pitch.png` });
console.log('errors', JSON.stringify(errors.slice(0, 3)));
await browser.close(); server.kill();
