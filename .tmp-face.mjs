import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 8099;
const server = spawn('python3', ['-c', `from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler; ThreadingHTTPServer(('127.0.0.1', ${PORT}), SimpleHTTPRequestHandler).serve_forever()`], { cwd: '/tmp/rel', stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
const reqs = [];
page.on('requestfinished', (r) => { if (/\.ttf/.test(r.url())) reqs.push(r.url()); });
await page.goto(`http://127.0.0.1:${PORT}/#/mushaf?page=538`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.mushaf-page__text', { timeout: 30000 });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(2500);
const m = await page.evaluate(() => {
  const t = document.querySelector('.mushaf-page__text');
  const rows = [...t.querySelectorAll('.mushaf-line')];
  const c = document.createElement('canvas').getContext('2d');
  const cs0 = getComputedStyle(rows[0]);
  c.font = `${cs0.fontStyle} ${cs0.fontWeight} ${cs0.fontSize} ${cs0.fontFamily}`;
  const widest = Math.max(...rows.map((r) => c.measureText(r.textContent).width));
  return {
    family: cs0.fontFamily,
    loaded: document.fonts.check(`16px 'KFGQPC Hafs'`, 'بسم الله'),
    type: +parseFloat(getComputedStyle(t).fontSize).toFixed(2),
    measure: t.clientWidth,
    widest: +widest.toFixed(1),
    scale: document.querySelector('.mushaf-page-wrap').style.getPropertyValue('--mushaf-fit-scale'),
  };
});
console.log(JSON.stringify(m), 'ttf requests:', reqs.length, reqs[0] || '');
await browser.close(); server.kill();
