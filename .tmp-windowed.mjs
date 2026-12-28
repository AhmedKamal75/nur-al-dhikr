import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 8099;
const server = spawn('python3', ['-c', `from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler; ThreadingHTTPServer(('127.0.0.1', ${PORT}), SimpleHTTPRequestHandler).serve_forever()`], { cwd: '/tmp/rel', stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
await page.goto(`http://127.0.0.1:${PORT}/#/mushaf?page=1`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.mushaf-page__text', { timeout: 30000 });
await page.waitForTimeout(1500);
await page.locator('[data-action="mushaf-toggle-fullscreen"]').first().click();
await page.waitForTimeout(1200);
const out = await page.evaluate(() => {
  const wrap = document.querySelector('.mushaf-page-wrap');
  const book = document.querySelector('.mushaf-book');
  const pg = document.querySelector('.mushaf-page');
  const r = (n) => { const b = n.getBoundingClientRect(); return { w: +b.width.toFixed(2), h: +b.height.toFixed(2), x: +b.x.toFixed(2) }; };
  return {
    body: document.body.className,
    wrap: { ...r(wrap), clientW: wrap.clientWidth, scrollW: wrap.scrollWidth },
    book: { ...r(book), clientW: book.clientWidth },
    page: r(pg),
    pageStyle: { width: getComputedStyle(pg).width, box: getComputedStyle(pg).boxSizing, border: getComputedStyle(pg).borderInlineWidth, padding: getComputedStyle(pg).paddingInline },
    bookStyle: { width: getComputedStyle(book).width, gap: getComputedStyle(book).gap, pad: getComputedStyle(book).paddingInline },
    wrapStyle: { pad: getComputedStyle(wrap).paddingInline, overflow: getComputedStyle(wrap).overflow },
    doc: { scrollH: document.scrollingElement.scrollHeight, clientH: document.scrollingElement.clientHeight, clientW: document.scrollingElement.clientWidth },
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill();
