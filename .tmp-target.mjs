import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 8099;
const server = spawn('python3', ['-c', `from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler; ThreadingHTTPServer(('127.0.0.1', ${PORT}), SimpleHTTPRequestHandler).serve_forever()`], { cwd: '/tmp/rel', stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
await page.goto(`http://127.0.0.1:${PORT}/#/mushaf?page=42&s=2&ay=255`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.mushaf-page__text', { timeout: 30000 });
await page.waitForTimeout(2500);
const m = await page.evaluate(() => {
  const t = document.querySelector('.mushaf-ayah--target[data-surah="2"][data-ayah="255"]');
  const sheet = document.querySelector('.mushaf-page');
  const wrap = document.querySelector('.mushaf-page-wrap');
  const r = (n) => { const b = n && n.getBoundingClientRect(); return b ? { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) } : null; };
  return {
    fs: document.body.classList.contains('is-mushaf-fullscreen'),
    target: r(t),
    targetTag: t ? t.tagName + '.' + String(t.className) : null,
    sheet: r(sheet),
    wrap: r(wrap),
    wrapScroll: wrap ? { top: Math.round(wrap.scrollTop), h: wrap.scrollHeight, ch: wrap.clientHeight } : null,
    docScroll: { y: Math.round(window.scrollY), h: document.scrollingElement.scrollHeight, ch: document.scrollingElement.clientHeight },
    targetCount: document.querySelectorAll('.mushaf-ayah--target').length,
    visible: t ? getComputedStyle(t).visibility : null,
  };
});
console.log(JSON.stringify(m, null, 1));
await page.screenshot({ path: '/downloads/target-42.png' });
await browser.close(); server.kill();
