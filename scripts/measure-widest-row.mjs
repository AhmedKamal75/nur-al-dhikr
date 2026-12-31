/**
 * scripts/measure-widest-row.mjs — the widest natural row of each mushaf page, in ems.
 *
 * (2026-12-28, 5.17.377) The fit sizes the type per page, so page 339 sets at
 * 21.10px and page 538 at 14.70-15.83px — two facing pages of one printed book
 * at different sizes. Whether ONE size can serve the whole book is a question
 * about the data, not the engine: the widest natural row of every page, in ems,
 * against the column's own em width.
 *
 * USAGE (workspace box, playwright available):
 *   PORT=8481 FROM=1 TO=40 OUT=/tmp/em1.jsonl node scripts/measure-widest-row.mjs
 *
 * Each page is measured at whatever scale the fit settled on, and the result is
 * divided by that page's font-size, so the em figure is scale-invariant and
 * comparable across pages. THE RELOAD IS LOAD-BEARING: #/mushaf?page=n is an SPA
 * hash, and a goto alone leaves the browser on the previous page — a run without
 * it reported 410 rows over 604 pages and only 31 distinct pages.
 *
 * Each row is measured where it lives, with its kashida and residual spacing
 * lifted for the read and restored in the same synchronous pass.
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { appendFileSync } from 'node:fs';
const PORT = Number(process.env.PORT);
const FROM = Number(process.env.FROM);
const TO = Number(process.env.TO);
const OUT = process.env.OUT;
const server = spawn(
  'python3',
  [
    '-c',
    `from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler; ThreadingHTTPServer(('127.0.0.1', ${PORT}), SimpleHTTPRequestHandler).serve_forever()`,
  ],
  { cwd: '/tmp/rel', stdio: 'ignore' }
);
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
await ctx.route('**/sw.js', (r) => r.abort()).catch(() => {});
const page = await ctx.newPage();
for (let n = FROM; n <= TO; n += 1) {
  try {
    await page.goto(`http://127.0.0.1:${PORT}/#/mushaf?page=${n}`, {
      waitUntil: 'domcontentloaded',
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.mushaf-page__text', { timeout: 20000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(350);
    const out = await page.evaluate(() => {
      const text = document.querySelector('.mushaf-page__text');
      const fs = parseFloat(getComputedStyle(text).fontSize);
      const rows = [...document.querySelectorAll('.mushaf-line')];
      let best = { em: 0, line: -1, words: '', px: 0 };
      rows.forEach((row, i) => {
        if (!row.querySelector('.qword')) return;
        const saved = { ws: row.style.wordSpacing, words: [] };
        for (const q of row.querySelectorAll('.qword')) {
          if (q.dataset.clean) {
            saved.words.push([q, q.textContent]);
            q.textContent = q.dataset.clean;
          }
        }
        row.style.wordSpacing = 'normal';
        const els = [...row.children].filter((e) => e.getBoundingClientRect().width > 0);
        let w = 0;
        if (els.length) {
          const rs = els.map((e) => e.getBoundingClientRect());
          w = Math.max(...rs.map((r) => r.right)) - Math.min(...rs.map((r) => r.left));
        }
        for (const [q, t] of saved.words) q.textContent = t;
        row.style.wordSpacing = saved.ws;
        const em = w / fs;
        if (em > best.em)
          best = {
            em: +em.toFixed(3),
            line: i,
            words: row.textContent.trim().split(/\s+/).slice(0, 6).join(' '),
            px: +w.toFixed(1),
          };
      });
      return { p: 0, fs: +fs.toFixed(2), boxEm: +(text.clientWidth / fs).toFixed(3), ...best };
    });
    out.p = n;
    appendFileSync(OUT, JSON.stringify(out) + '\n');
  } catch (e) {
    appendFileSync(OUT, JSON.stringify({ p: n, error: String(e).slice(0, 120) }) + '\n');
  }
}
await browser.close();
server.kill();
