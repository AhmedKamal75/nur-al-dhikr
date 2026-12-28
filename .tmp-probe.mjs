import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 8099;
const server = spawn('python3', ['-c', `from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler; ThreadingHTTPServer(('127.0.0.1', ${PORT}), SimpleHTTPRequestHandler).serve_forever()`], { cwd: '/tmp/rel', stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
await page.goto(`http://127.0.0.1:${PORT}/#/mushaf?page=538`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.mushaf-page__text', { timeout: 30000 });
await page.waitForTimeout(1800);
await page.locator('[data-action="mushaf-toggle-fullscreen"]').first().click({ timeout: 10000 });
await page.waitForTimeout(1200);
const btn = page.locator('.mushaf-fs-controls [data-action="mushaf-open-settings"]').first();
for (let i = 0; i < 6; i += 1) { await page.mouse.move(180 + i * 3, 400 + i); try { await btn.click({ timeout: 2500 }); break; } catch (e) { if (i === 5) throw e; } }
await page.waitForSelector('[data-bind="mushaf-font-scale"]', { timeout: 10000 });
await page.evaluate(() => { const el = document.querySelector('[data-bind="mushaf-font-scale"]'); el.value = '2.0'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
await page.waitForTimeout(1500);
const out = await page.evaluate(() => {
  const wrap = document.querySelector('.mushaf-page-wrap');
  const pg = document.querySelector('.mushaf-page');
  const cw = getComputedStyle(wrap), cp = getComputedStyle(pg);
  return {
    body: document.body.className,
    wrap: { alignItems: cw.alignItems, display: cw.display, flexDirection: cw.flexDirection, justifyContent: cw.justifyContent, overflowX: cw.overflowX, scrollW: wrap.scrollWidth, clientW: wrap.clientWidth, rect: wrap.getBoundingClientRect().toJSON() },
    page: { marginInline: cp.marginInline, width: cp.width, flex: cp.flex, offsetLeft: pg.offsetLeft, zoom: cp.getPropertyValue('--mushaf-page-zoom'), rect: pg.getBoundingClientRect().toJSON() },
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close(); server.kill();
