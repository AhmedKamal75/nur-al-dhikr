import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
  'phone-landscape': { width: 844, height: 390 },
  tablet: { width: 1024, height: 768 },
};

const ROUTES = [
  '#/home',
  '#/library',
  '#/category',
  '#/mood',
  '#/focus',
  '#/search',
  '#/favorites',
  '#/collections',
  '#/collection',
  '#/statistics',
  '#/tasbih',
  '#/prayer',
  '#/qibla',
  '#/checklist',
  '#/quiz',
  '#/calendar',
  '#/ramadan',
  '#/zakat',
  '#/audio',
  '#/quran',
  '#/roots',
  '#/hadith',
  '#/mushaf',
  '#/settings',
  '#/about',
  '#/editor',
  '#/mutashabihat',
  '#/journal',
  '#/certificate',
  '#/garden',
  '#/ambient',
  '#/kids',
  '#/offline',
  '#/tajweed-course',
  '#/my-notes',
];

const which = process.argv[2];
const vp = VIEWPORTS[which];
if (!vp) {
  console.error('usage: node .sweep.mjs desktop|phone|phone-landscape|tablet');
  process.exit(2);
}

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8099';
const out = `/tmp/sweep/${which}`;
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: vp, locale: 'en-US' });
const page = await context.newPage();

let current = [];
page.on('console', (m) => {
  if (m.type() === 'error') current.push(m.text().slice(0, 300));
});
page.on('pageerror', (e) => current.push(String(e).slice(0, 300)));

// One boot, then hash navigation: a full reload per route costs more than the
// bash call allows. Deep-link-only behaviour is covered by the e2e suite; this
// sweep is a visual record of every route's rendered state.
await page.goto(`${BASE}/`, { waitUntil: 'load', timeout: 30000 });
await page.waitForFunction(
  () => (document.getElementById('main')?.innerText ?? '').trim().length > 0,
  null,
  { timeout: 20000 }
);

const manifest = [];
let failed = 0;
let blank = 0;
let consoleErrors = 0;

for (const route of ROUTES) {
  current = [];
  await page.evaluate((r) => {
    window.location.hash = r;
  }, route);
  await page
    .waitForFunction(
      () => (document.getElementById('main')?.innerText ?? '').trim().length > 0,
      null,
      { timeout: 15000 }
    )
    .catch(() => {});
  await page.waitForTimeout(500);
  const info = await page
    .evaluate(() => {
      const main = document.getElementById('main');
      const rect = main?.getBoundingClientRect();
      return {
        textLen: (main?.innerText ?? '').trim().length,
        height: Math.round(rect?.height ?? 0),
        scrollH: Math.round(document.documentElement.scrollHeight),
        title: document.title,
      };
    })
    .catch(() => ({ textLen: 0, height: 0, scrollH: 0, title: '' }));
  const name = route.replace(/[#/]/g, '_') || '_home';
  const file = path.join(out, `${name}.png`);
  await page.screenshot({ path: file }).catch(() => {});
  const isBlank = info.textLen === 0 && info.height < 60;
  if (isBlank) blank += 1;
  if (current.length) consoleErrors += current.length;
  if (isBlank) failed += 1;
  manifest.push({ route, file, blank: isBlank, ...info, errors: current.slice(0, 5) });
}

await browser.close();
const summary = { viewport: which, vp, routes: ROUTES.length, failed, blank, consoleErrors };
fs.writeFileSync(
  path.join(out, `manifest-${which}.json`),
  `${JSON.stringify({ ...summary, entries: manifest }, null, 2)}\n`
);
console.log(JSON.stringify(summary));
