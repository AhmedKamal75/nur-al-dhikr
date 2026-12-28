import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const PORT = 8099, W = 360, H = 800;
const server = spawn('python3', ['-c', `from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler; ThreadingHTTPServer(('127.0.0.1', ${PORT}), SimpleHTTPRequestHandler).serve_forever()`], { cwd: '/tmp/rel', stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(`http://127.0.0.1:${PORT}/#/mushaf?page=538`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.mushaf-page__text', { timeout: 30000 });
// THE FONT FIRST: rows measured against a fallback face are every number wrong
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(1500);
await page.addStyleTag({
  content: `
  .mushaf-page__band--l, .mushaf-page__band--r { display: none !important; }
  body.is-mushaf-fullscreen .mushaf-line { line-height: var(--sweep-pitch, 8.05cqw) !important; }
  body.is-mushaf-fullscreen .mushaf-lines { justify-content: flex-start !important; }
  `,
});

const read = () => page.evaluate(() => {
  const t = document.querySelector('.mushaf-page__text');
  const rows = [...t.querySelectorAll('.mushaf-line')];
  const head = document.querySelector('.mushaf-page__head');
  const foot = document.querySelector('.mushaf-page__footer');
  const sheet = document.querySelector('.mushaf-page').getBoundingClientRect();
  const ink = (row) => {
    const r = document.createRange();
    r.selectNodeContents(row);
    return r.getBoundingClientRect().width;
  };
  return {
    measure: t.clientWidth,
    widestInk: +Math.max(...rows.map(ink)).toFixed(1),
    rows: rows.length,
    type: +parseFloat(getComputedStyle(t).fontSize).toFixed(2),
    pitch: +parseFloat(getComputedStyle(rows[0]).lineHeight).toFixed(2),
    firstTop: +rows[0].getBoundingClientRect().top.toFixed(1),
    lastBottom: +rows[rows.length - 1].getBoundingClientRect().bottom.toFixed(1),
    headBottom: +head.getBoundingClientRect().bottom.toFixed(1),
    footTop: +foot.getBoundingClientRect().top.toFixed(1),
    sheet: { w: +sheet.width.toFixed(1), h: +sheet.height.toFixed(1) },
    overflow: t.scrollHeight - t.clientHeight,
  };
});

const out = [];
for (const inset of [8, 16, 24, 27]) {
  await page.evaluate((px) => {
    let el = document.getElementById('sweep-inset');
    if (!el) { el = document.createElement('style'); el.id = 'sweep-inset'; document.head.appendChild(el); }
    el.textContent = `.mushaf-book { --mushaf-text-inset: ${px}px !important; }
      .mushaf-page { padding-inline: 0 !important; }
      .mushaf-page__text { padding-inline: 2px !important; }`;
    // clear the sweep's pitch before re-fitting: the engine's height solve would
    // otherwise measure the tall rows it made and shrink the type to fit them
    document.querySelector('.mushaf-page').style.removeProperty('--sweep-pitch');
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('orientationchange'));
  }, inset);
  // wait for the engine to COMMIT at the new measure, on the painted page
  await page
    .waitForFunction(() => {
      const w = document.querySelector('.mushaf-page-wrap');
      return w && w.dataset.mushafFit === 'committed';
    }, { timeout: 8000 })
    .catch(() => {});
  await page.waitForTimeout(700);
  let m = await read();
  // the pitch that fills the height: set it, read where the last row lands, and
  // correct until it clears the foot band - geometry first, then the page's own
  // answer, because a row's box is not always its line-height
  let pitch = Math.floor(((m.footTop - m.firstTop) / m.rows) * 100) / 100;
  for (let pass = 0; pass < 4; pass += 1) {
    await page.evaluate((p) => document.querySelector('.mushaf-page').style.setProperty('--sweep-pitch', `${p}px`), pitch);
    await page.waitForTimeout(200);
    const probe = await read();
    const over = probe.lastBottom - (probe.footTop - 2);
    if (over <= 0) break;
    pitch = Math.floor((pitch - over / (probe.rows - 1)) * 100) / 100;
  }
  await page.waitForTimeout(200);
  m = await read();
  const label = `inset${inset}-${m.type.toFixed(2)}px-type-${pitch.toFixed(2)}px-pitch`;
  out.push({ inset, ...m, pitch });
  console.log(`${label} ${JSON.stringify({ type: m.type, pitch, measure: m.measure, widestInk: m.widestInk, fits: m.widestInk <= m.measure + 1, rows: m.rows, firstTop: m.firstTop, lastBottom: m.lastBottom, footTop: m.footTop, overflow: m.overflow })}`);
  await page.screenshot({ path: `/downloads/sweep-538-${label}.png` });
}
await browser.close(); server.kill();
