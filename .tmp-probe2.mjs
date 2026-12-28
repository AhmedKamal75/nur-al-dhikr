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
await page.waitForTimeout(1800);
await page.locator('[data-action="mushaf-toggle-fullscreen"]').first().click({ timeout: 10000 });
await page.waitForTimeout(1200);
const btn = page.locator('.mushaf-fs-controls [data-action="mushaf-open-settings"]').first();
for (let i = 0; i < 6; i += 1) { await page.mouse.move(180 + i * 3, 400 + i); try { await btn.click({ timeout: 2500 }); break; } catch (e) { if (i === 5) throw e; } }
await page.waitForSelector('[data-bind="mushaf-font-scale"]', { timeout: 10000 });
await page.waitForTimeout(600);
const setScale = async (v) => page.evaluate((val) => { const el = document.querySelector('[data-bind="mushaf-font-scale"]'); if (!el) return 'missing'; el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return el.value; }, v);
console.log('first', await setScale('2.0'));
await page.waitForTimeout(900);
console.log('second', await setScale('2.0'));
await page.waitForTimeout(1200);
await page.locator('.modal-overlay [data-action="modal-close"]').first().click({ timeout: 10000 }).catch(() => {});
await page.waitForTimeout(900);
const out = await page.evaluate(() => {
  const wrap = document.querySelector('.mushaf-page-wrap');
  const pg = document.querySelector('.mushaf-page');
  const r = (n) => { const b = n.getBoundingClientRect(); return { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) }; };
  return {
    wrap: { ...r(wrap), scrollW: wrap.scrollWidth, clientW: wrap.clientWidth, scrollH: wrap.scrollHeight, clientH: wrap.clientHeight, scrollLeft: Math.round(wrap.scrollLeft), scrollTop: Math.round(wrap.scrollTop), alignItems: getComputedStyle(wrap).alignItems },
    page: { ...r(pg), ratio: +(pg.getBoundingClientRect().height / pg.getBoundingClientRect().width).toFixed(4), zoom: getComputedStyle(pg).getPropertyValue('--mushaf-page-zoom') },
    font: getComputedStyle(pg.querySelector('.mushaf-page__text')).fontSize,
    lineH: getComputedStyle(pg.querySelector('.mushaf-line')).lineHeight,
    lines: pg.querySelectorAll('.mushaf-line').length,
    overflow: pg.querySelector('.mushaf-page__text').scrollHeight - pg.querySelector('.mushaf-page__text').clientHeight,
    body: document.body.className,
    alignSelf: getComputedStyle(pg).alignSelf,
    marginInline: getComputedStyle(pg).marginInline,
    number: r(pg.querySelector('.mushaf-page__number')),
    cartouche: r(pg.querySelector('.mushaf-page__surah-cartouche')),
    juz: r(pg.querySelector('.mushaf-page__juz-medallion')),
  };
});
console.log(JSON.stringify(out, null, 1));
await page.screenshot({ path: '/downloads/mushaf-538-after-zoom2-360x800.png' });
await browser.close(); server.kill();
