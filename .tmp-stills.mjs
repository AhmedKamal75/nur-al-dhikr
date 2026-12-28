import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 8099;
const server = spawn('python3', ['-c', `from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler; ThreadingHTTPServer(('127.0.0.1', ${PORT}), SimpleHTTPRequestHandler).serve_forever()`], { cwd: '/tmp/rel', stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

const m = async (label) => {
  const out = await page.evaluate(() => {
    const wrap = document.querySelector('.mushaf-page-wrap');
    const book = document.querySelector('.mushaf-book');
    const pg = document.querySelector('.mushaf-page');
    const text = pg && pg.querySelector('.mushaf-page__text');
    const r = (n) => { const b = n && n.getBoundingClientRect(); return b ? { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) } : null; };
    return {
      fullscreen: document.body.classList.contains('is-mushaf-fullscreen'),
      manual: document.body.classList.contains('is-mushaf-manual'),
      page: r(pg), book: r(book), wrap: r(wrap),
      ratio: pg ? +(pg.getBoundingClientRect().height / pg.getBoundingClientRect().width).toFixed(4) : null,
      font: text ? getComputedStyle(text).fontSize : null,
      pitch: pg ? getComputedStyle(pg.querySelector('.mushaf-line')).lineHeight : null,
      rows: pg ? pg.querySelectorAll('.mushaf-line').length : 0,
      clipped: text ? text.scrollHeight - text.clientHeight : null,
      chromeAbove: pg ? +pg.getBoundingClientRect().top.toFixed(1) : null,
      scroll: wrap ? { w: wrap.scrollWidth, cw: wrap.clientWidth, h: wrap.scrollHeight, ch: wrap.clientHeight, left: Math.round(wrap.scrollLeft), top: Math.round(wrap.scrollTop) } : null,
      cartouche: r(pg && pg.querySelector('.mushaf-page__surah-cartouche')),
      juz: r(pg && pg.querySelector('.mushaf-page__juz-medallion')),
      number: r(pg && pg.querySelector('.mushaf-page__number')),
      controls: r(document.querySelector('[data-fs-controls]')),
      docOverflowX: document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth,
      widest: (() => { const t = document.querySelector('.mushaf-page__text'); if (!t) return null; const rows = [...t.querySelectorAll('.mushaf-line')]; let w = 0; for (const r of rows) w = Math.max(w, r.scrollWidth, r.getBoundingClientRect().width); return { widestRow: +w.toFixed(1), measure: t.clientWidth, over: +(w - t.clientWidth).toFixed(1) }; })(),
      textBox: (() => { const t = document.querySelector('.mushaf-page__text'); if (!t) return null; const cs = getComputedStyle(t); const rows = [...t.querySelectorAll('.mushaf-line')]; const sum = rows.reduce((a, r) => a + r.getBoundingClientRect().height, 0); const last = rows[rows.length - 1]; return { clientH: t.clientHeight, scrollH: t.scrollHeight, rectH: +t.getBoundingClientRect().height.toFixed(1), rowsSum: +sum.toFixed(1), padB: cs.paddingBottom, lastMB: last ? getComputedStyle(last).marginBlockEnd : null, lastRect: last ? +last.getBoundingClientRect().bottom.toFixed(1) : null }; })(),
    };
  });
  console.log(`${label} ${JSON.stringify(out)}`);
  await page.screenshot({ path: `/downloads/after-${label}.png` });
  return out;
};

await page.goto(`http://127.0.0.1:${PORT}/#/mushaf?page=538`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.mushaf-page__text', { timeout: 30000 });
await page.waitForTimeout(2200);
await m('1-landing-360x800');

const btn = page.locator('.mushaf-fs-controls [data-action="mushaf-open-settings"]').first();
for (let i = 0; i < 6; i += 1) { await page.mouse.move(180 + i * 3, 400 + i); try { await btn.click({ timeout: 2500 }); break; } catch (e) { if (i === 5) throw e; } }
await page.waitForSelector('[data-bind="mushaf-font-scale"]', { timeout: 10000 });
const setScale = async (v) => page.evaluate((val) => { const el = document.querySelector('[data-bind="mushaf-font-scale"]'); if (!el) return 'missing'; el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return el.value; }, v);
await setScale('1.10'); await page.waitForTimeout(700); await setScale('1.10');
await page.waitForTimeout(900);
await page.locator('.modal-overlay [data-action="modal-close"]').first().click({ timeout: 10000 }).catch(() => {});
await page.waitForTimeout(800);
await m('2-one-step-360x800');
for (let i = 0; i < 6; i += 1) { await page.mouse.move(181 + i * 3, 401 + i); try { await btn.click({ timeout: 2500 }); break; } catch (e) { if (i === 5) throw e; } }
await page.waitForSelector('[data-bind="mushaf-font-scale"]', { timeout: 10000 });
await setScale('2.0'); await page.waitForTimeout(700); await setScale('2.0');
await page.waitForTimeout(600);
await page.locator('.modal-overlay [data-action="modal-close"]').first().click({ timeout: 10000 }).catch(() => {});
await page.waitForTimeout(800);
await m('3-zoom2-360x800');
console.log('errors', JSON.stringify(errors.slice(0, 3)));
await browser.close(); server.kill();
