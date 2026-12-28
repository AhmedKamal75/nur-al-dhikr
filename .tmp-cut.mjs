import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 8099;
const server = spawn('python3', ['-c', `from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler; ThreadingHTTPServer(('127.0.0.1', ${PORT}), SimpleHTTPRequestHandler).serve_forever()`], { cwd: '/tmp/rel', stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(`http://127.0.0.1:${PORT}/#/mushaf?page=538`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.mushaf-page__text', { timeout: 30000 });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(1800);
const probe = async (label) => {
  const m = await page.evaluate(() => {
    const t = document.querySelector('.mushaf-page__text');
    const rows = [...t.querySelectorAll('.mushaf-line')];
    const b = t.getBoundingClientRect();
    const first = rows[0].getBoundingClientRect();
    const cs = getComputedStyle(t);
    return {
      blockX: +b.x.toFixed(1), blockW: +b.width.toFixed(1), measure: t.clientWidth,
      pad: cs.paddingInline, inlineSize: cs.inlineSize,
      rowX: +first.x.toFixed(1), rowW: +first.width.toFixed(1),
      sheetX: +document.querySelector('.mushaf-page').getBoundingClientRect().x.toFixed(1),
      type: +parseFloat(cs.fontSize).toFixed(2),
    };
  });
  console.log(label, JSON.stringify(m));
};
await probe('before');
await page.addStyleTag({ content: `.mushaf-book { --mushaf-text-inset: 16px !important; }` });
await page.waitForTimeout(500);
await probe('inset16');
await browser.close(); server.kill();
