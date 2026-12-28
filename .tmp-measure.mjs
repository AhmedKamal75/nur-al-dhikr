import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const PORT = 8099;
const W = Number(process.env.W || 360);
const H = Number(process.env.H || 800);
const PAGE = process.env.PAGE || '538';
const TAG = `${W}x${H}`;

const server = spawn('python3', ['-c', `from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler; ThreadingHTTPServer(('127.0.0.1', ${PORT}), SimpleHTTPRequestHandler).serve_forever()`], { cwd: '/tmp/rel', stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

const snap = async (label) => {
  const m = await page.evaluate(() => {
    const r = (n) => (n ? n.getBoundingClientRect() : null);
    const box = (n) => {
      const b = r(n);
      return b ? { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) } : null;
    };
    const pg = document.querySelector('.mushaf-page');
    const wrap = pg && pg.closest('.mushaf-page-wrap');
    const book = document.querySelector('.mushaf-book');
    const text = pg && pg.querySelector('.mushaf-page__text');
    const lines = pg ? [...pg.querySelectorAll('.mushaf-line')] : [];
    const cs = text ? getComputedStyle(text) : null;
    const lineCs = lines[0] ? getComputedStyle(lines[0]) : null;
    return {
      fs: document.body.classList.contains('is-mushaf-fullscreen'),
      manual: document.body.classList.contains('is-mushaf-manual'),
      page: box(pg),
      ratio: pg ? +(r(pg).height / r(pg).width).toFixed(4) : null,
      wrap: box(wrap),
      book: box(book),
      bookParent: box(book && book.parentElement),
      text: box(text),
      font: cs ? cs.fontSize : null,
      textOverflow: text ? text.scrollHeight - text.clientHeight : null,
      lineHeight: lineCs ? lineCs.lineHeight : null,
      lineCount: lines.length,
      firstLine: box(lines[0]),
      lastLine: box(lines[lines.length - 1]),
      head: box(pg && pg.querySelector('.mushaf-page__head')),
      number: box(pg && pg.querySelector('.mushaf-page__number')),
      cartouche: box(pg && pg.querySelector('.mushaf-page__surah-cartouche')),
      juz: box(pg && pg.querySelector('.mushaf-page__juz-medallion')),
      controls: box(document.querySelector('[data-fs-controls]')),
      fitScale: wrap ? wrap.style.getPropertyValue('--mushaf-fit-scale') : null,
      fontScale: pg ? getComputedStyle(pg).getPropertyValue('--mushaf-font-scale').trim() : null,
      doc: {
        scrollH: document.scrollingElement.scrollHeight,
        clientH: document.scrollingElement.clientHeight,
        scrollW: document.scrollingElement.scrollWidth,
        clientW: document.scrollingElement.clientWidth,
        scrollY: Math.round(window.scrollY),
      },
      vw: window.innerWidth,
      vh: window.innerHeight,
    };
  });
  console.log(`[${TAG}] ${label} ${JSON.stringify(m)}`);
  await page.screenshot({ path: `/downloads/mushaf-${PAGE}-${label}-${TAG}.png` });
  return m;
};

try {
  await page.goto(`http://127.0.0.1:${PORT}/#/mushaf?page=${PAGE}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.mushaf-page__text', { timeout: 30000 });
  await page.waitForTimeout(2500);
  await snap('1-landing');

  const slider = page.locator('[data-bind="mushaf-font-scale"]').first();
  if (await slider.count()) {
    const before = await snap('2a-before-step');
    await page.evaluate(() => {
      const el = document.querySelector('[data-bind="mushaf-font-scale"]');
      el.value = String(Math.min(Number(el.max || 3), Number(el.value || 1) + 0.05));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForTimeout(1200);
    const after = await snap('2b-after-step');
    console.log(`[${TAG}] STEP font ${before.font} -> ${after.font}, pageH ${before.page && before.page.h} -> ${after.page && after.page.h}`);
  } else {
    console.log(`[${TAG}] no windowed slider`);
  }

  await page.locator('[data-action="mushaf-toggle-fullscreen"]').first().click({ timeout: 10000 });
  await page.waitForTimeout(1800);
  await snap('3-fullscreen');
  console.log(`[${TAG}] errors ${JSON.stringify(errors.slice(0, 4))}`);
} catch (e) {
  console.log(`[${TAG}] FAILED ${String(e).slice(0, 300)}`);
  console.log(`[${TAG}] errors ${JSON.stringify(errors.slice(0, 4))}`);
} finally {
  await browser.close();
  server.kill();
}
