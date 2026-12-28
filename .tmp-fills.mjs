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
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(1500);
await page.addStyleTag({
  content: `
  .mushaf-page__band--l, .mushaf-page__band--r { display: none !important; }
  body.is-mushaf-fullscreen .mushaf-line { line-height: var(--sweep-pitch, 8.05cqw) !important; }
  body.is-mushaf-fullscreen .mushaf-lines { justify-content: flex-start !important; }
  .mushaf-book { --mushaf-text-inset: 8px !important; }
  .mushaf-page { padding-inline: 0 !important; }
  .mushaf-page__text { padding-inline: 2px !important; }
  `,
});
await page.waitForTimeout(400);

const FACES = {
  scheherazade: "'Scheherazade New', 'Amiri Quran', 'Traditional Arabic', serif",
  amiriQuran: "'Amiri Quran', 'Amiri', 'Traditional Arabic', serif",
  amiri: "'Amiri', 'Traditional Arabic', serif",
};

const setFace = (family) => page.evaluate((f) => {
  document.querySelector('.mushaf-page-wrap').style.setProperty('--mushaf-font-family', f);
  document.querySelector('.mushaf-page__text').style.setProperty('font-family', f);
}, family);

const setScale = (s) => page.evaluate((v) => {
  document.querySelector('.mushaf-page__text').style.setProperty('--mushaf-fit-scale', String(v));
}, s);

const read = () => page.evaluate(() => {
  const t = document.querySelector('.mushaf-page__text');
  const rows = [...t.querySelectorAll('.mushaf-line')];
  // THE NATURAL WIDTH, from canvas with the row's own computed font: a Range over
  // a justified nowrap row returns the justified box (the measure), which is why
  // the first pass read every row at 0.988 for every face.
  const c = document.createElement('canvas').getContext('2d');
  const ink = (row) => {
    const cs = getComputedStyle(row);
    c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    return +c.measureText(row.textContent).width.toFixed(2);
  };
  return {
    measure: t.clientWidth,
    type: +parseFloat(getComputedStyle(t).fontSize).toFixed(3),
    face: getComputedStyle(t).fontFamily.split(',')[0],
    inks: rows.map(ink),
    rows: rows.length,
  };
});

const base = 0.0322 * W; // px of type at scale 1 (3.22cqw)
for (const [name, family] of Object.entries(FACES)) {
  await setFace(family);
  await setScale(1);
  await page.waitForTimeout(500);
  const ref = await read();
  const maxInk = Math.max(...ref.inks);
  const sizeAtMeasure = +(ref.type * (ref.measure / maxInk)).toFixed(2);
  await setScale(sizeAtMeasure / base);
  await page.waitForTimeout(500);
  const at = await read();
  const fills = at.inks.map((i) => +(i / at.measure).toFixed(3));
  const sorted = [...fills].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  console.log(
    `FACE ${name} (${at.face}): type-at-scale-1 ${ref.type}px, longest ink ${maxInk} of ${ref.measure} -> longest reaches the measure at ${sizeAtMeasure}px; at that size fills = ${JSON.stringify(fills)}; median fill ${median}, median deficit ${(1 - median).toFixed(3)}`
  );
}
await browser.close(); server.kill();
