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
await page.waitForTimeout(2200);
await page.addStyleTag({
  content: `
  .mushaf-page__band--l, .mushaf-page__band--r { display: none !important; }
  body.is-mushaf-fullscreen .mushaf-line { line-height: var(--sweep-pitch, 8.05cqw) !important; }
  body.is-mushaf-fullscreen .mushaf-lines { justify-content: flex-start !important; }
  `,
});
// stop the fit engine from re-fitting while the sweep sets its own scale
await page.evaluate(() => { window.__sweep = true; });

const read = () => page.evaluate(() => {
  const t = document.querySelector('.mushaf-page__text');
  const rows = [...t.querySelectorAll('.mushaf-line')];
  const head = document.querySelector('.mushaf-page__head');
  const foot = document.querySelector('.mushaf-page__footer');
  return {
    measure: t.clientWidth,
    widest: Math.max(...rows.map((r) => r.scrollWidth)),
    rows: rows.length,
    type: +parseFloat(getComputedStyle(t).fontSize).toFixed(2),
    firstTop: +rows[0].getBoundingClientRect().top.toFixed(1),
    lastBottom: +rows[rows.length - 1].getBoundingClientRect().bottom.toFixed(1),
    headBottom: +head.getBoundingClientRect().bottom.toFixed(1),
    footTop: +foot.getBoundingClientRect().top.toFixed(1),
    overflow: t.scrollHeight - t.clientHeight,
  };
});

for (const inset of [8, 16, 24, 27]) {
  // a stylesheet, not inline styles: the renderer patches the sheet and an inline
  // style on a patched node is gone before the measurement reads it
  await page.evaluate((px) => {
    let el = document.getElementById('sweep-inset');
    if (!el) {
      el = document.createElement('style');
      el.id = 'sweep-inset';
      document.head.appendChild(el);
    }
    el.textContent = `.mushaf-book { --mushaf-text-inset: ${px}px !important; }
      .mushaf-page { padding-inline: 0 !important; }
      .mushaf-page__text { padding-inline: 2px !important; }`;
    document.querySelector('.mushaf-page-wrap').style.setProperty('--mushaf-fit-scale', '1');
  }, inset);
  await page.waitForTimeout(350);
  const at1 = await read();
  const scale = at1.measure / at1.widest;      // the widest row exactly fills the measure
  // the scale goes on the TEXT node: the wrap's style attribute is rewritten by the
  // renderer's template on the next patch, and the sweep must not race a render
  await page.evaluate((s) => {
    document.querySelector('.mushaf-page__text').style.setProperty('--mushaf-fit-scale', String(s));
  }, scale);
  await page.waitForTimeout(300);
  let m = await read();
  const pitch = Math.floor(((m.footTop - m.firstTop) / m.rows) * 100) / 100 - 0.5;
  await page.evaluate((p) => document.querySelector('.mushaf-page').style.setProperty('--sweep-pitch', `${p}px`), pitch);
  await page.waitForTimeout(250);
  m = await read();
  const label = `inset${inset}-${m.type.toFixed(2)}px-type-${pitch.toFixed(2)}px-pitch`;
  console.log(`${label} ${JSON.stringify({ measure: m.measure, widest: m.widest, fits: m.widest <= m.measure + 1, type: m.type, pitch, rows: m.rows, firstTop: m.firstTop, lastBottom: m.lastBottom, footTop: m.footTop, overflow: m.overflow })}`);
  await page.screenshot({ path: `/downloads/sweep-538-${label}.png` });
}
await browser.close(); server.kill();
