import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 8099, W = 360, H = 800, PAGE = '538', TAG = `${W}x${H}`;
const server = spawn('python3', ['-c', `from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler; ThreadingHTTPServer(('127.0.0.1', ${PORT}), SimpleHTTPRequestHandler).serve_forever()`], { cwd: '/tmp/rel', stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
const snap = async (label) => {
  const m = await page.evaluate(() => {
    const box = (n) => { const b = n && n.getBoundingClientRect(); return b ? { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) } : null; };
    const pg = document.querySelector('.mushaf-page');
    const wrap = pg && pg.closest('.mushaf-page-wrap');
    const text = pg && pg.querySelector('.mushaf-page__text');
    const lines = pg ? [...pg.querySelectorAll('.mushaf-line')] : [];
    const cs = text ? getComputedStyle(text) : null;
    return {
      fs: document.body.classList.contains('is-mushaf-fullscreen'),
      manual: document.body.classList.contains('is-mushaf-manual'),
      page: box(pg), wrap: box(wrap), text: box(text),
      ratio: pg ? +(pg.getBoundingClientRect().height / pg.getBoundingClientRect().width).toFixed(4) : null,
      font: cs ? cs.fontSize : null,
      lineHeight: lines[0] ? getComputedStyle(lines[0]).lineHeight : null,
      lines: lines.length,
      textOverflow: text ? text.scrollHeight - text.clientHeight : null,
      firstLine: box(lines[0]), lastLine: box(lines[lines.length - 1]),
      head: box(pg && pg.querySelector('.mushaf-page__head')),
      number: box(pg && pg.querySelector('.mushaf-page__number')),
      cartouche: box(pg && pg.querySelector('.mushaf-page__surah-cartouche')),
      juz: box(pg && pg.querySelector('.mushaf-page__juz-medallion')),
      controls: box(document.querySelector('[data-fs-controls]')),
      fitScale: wrap ? wrap.style.getPropertyValue('--mushaf-fit-scale') : null,
      doc: { scrollH: document.scrollingElement.scrollHeight, clientH: document.scrollingElement.clientHeight, scrollY: Math.round(window.scrollY), scrollW: document.scrollingElement.scrollWidth, clientW: document.scrollingElement.clientWidth },
    };
  });
  console.log(`[${TAG}] ${label} ${JSON.stringify(m)}`);
  await page.screenshot({ path: `/downloads/mushaf-${PAGE}-${label}-${TAG}.png` });
  return m;
};
try {
  await page.goto(`http://127.0.0.1:${PORT}/#/mushaf?page=${PAGE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.mushaf-page__text', { timeout: 30000 });
  await page.waitForTimeout(2000);
  await page.locator('[data-action="mushaf-toggle-fullscreen"]').first().click({ timeout: 10000 });
  await page.waitForTimeout(1500);
  await snap('fs-landing');
  const btn = page.locator('.mushaf-fs-controls [data-action="mushaf-open-settings"]').first();
  for (let i = 0; i < 6; i += 1) {
    await page.mouse.move(180 + i * 3, 400 + i);
    try { await btn.click({ timeout: 2500 }); break; } catch (e) { if (i === 5) throw e; }
  }
  await page.waitForSelector('[data-bind="mushaf-font-scale"]', { timeout: 10000 });
  const range = await page.evaluate(() => { const el = document.querySelector('[data-bind="mushaf-font-scale"]'); return { min: el.min, max: el.max, step: el.step, value: el.value }; });
  console.log(`[${TAG}] slider ${JSON.stringify(range)}`);
  for (const v of ['1', '1.05', '1.1', '1.2', '1.5', '2.0']) {
    await page.evaluate((val) => { const el = document.querySelector('[data-bind="mushaf-font-scale"]'); el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, v);
    await page.waitForTimeout(900);
    await snap(`zoom-${v}`);
  }
  const probe = await page.evaluate(() => {
    const c = document.querySelector('[data-fs-controls]');
    const chain = [];
    let n = c;
    while (n && n !== document.documentElement) {
      const cs = getComputedStyle(n);
      chain.push({ tag: n.tagName, cls: String(n.className || '').split(' ').slice(0, 2).join('.'), pos: cs.position, transform: cs.transform !== 'none', contain: cs.contain, containerType: cs.containerType, overflow: cs.overflow, filter: cs.filter !== 'none' });
      n = n.parentElement;
    }
    const wrap = document.querySelector('.mushaf-page-wrap');
    return { chain, wrap: wrap ? { scrollW: wrap.scrollWidth, clientW: wrap.clientWidth, scrollH: wrap.scrollHeight, clientH: wrap.clientHeight, scrollLeft: wrap.scrollLeft, scrollTop: wrap.scrollTop, overflowX: getComputedStyle(wrap).overflowX } : null, dir: getComputedStyle(document.documentElement).direction };
  });
  console.log(`[${TAG}] CONTROLS ${JSON.stringify(probe)}`);
  console.log(`[${TAG}] errors ${JSON.stringify(errors.slice(0, 3))}`);
} catch (e) {
  console.log(`[${TAG}] FAILED ${String(e).slice(0, 300)}`);
} finally { await browser.close(); server.kill(); }
