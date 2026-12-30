import { test, expect } from './fixtures.js';
// This spec genuinely exercises the service worker, so it opts back in to the
// suite-wide block in playwright.config.js, like the other offline specs.
test.use({ serviceWorkers: 'allow' });
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
test.setTimeout(180000);

const BUCKET = 'nur-mushaf-fonts-v1';

const bucketFaces = (page) =>
  page.evaluate(async (name) => {
    const cache = await caches.open(name);
    const keys = await cache.keys();
    return keys.map((r) => r.url).filter((u) => /woff2$/.test(u));
  }, BUCKET);

const drawn = (page, page_no) =>
  page.evaluate((n) => {
    const host = document.querySelector('#main .mushaf-glyph-host');
    const lines = [...document.querySelectorAll('#main .mushaf-glyph-host .mushaf-line')];
    return {
      page: document.querySelector('#main .mushaf-book')?.dataset.mushafPage ?? null,
      ready: host?.dataset.ready ?? null,
      lines: lines.length,
      firstLineH: lines[0] ? +lines[0].getBoundingClientRect().height.toFixed(1) : 0,
      family: [...document.fonts]
        .map((f) => f.family.replace(/["']/g, ''))
        .filter((f) => f === `qcf-v2-p${n}`),
      faceStatus:
        [...document.fonts].find((f) => f.family.replace(/["']/g, '') === `qcf-v2-p${n}`)?.status ??
        null,
    };
  }, page_no);

test('a downloaded face draws the printed page with the network off', async ({ page, context }) => {
  await page.goto('#/mushaf?page=4');
  await page.waitForSelector('.mushaf-book', { timeout: 30000 });
  // The worker has to be controlling before the face request can be stored.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForSelector('.mushaf-book', { timeout: 30000 });
  await page.waitForTimeout(6000);
  const faces = await bucketFaces(page);
  console.log('BUCKET', JSON.stringify(faces.slice(0, 4)), 'count', faces.length);
  expect(faces.length, 'the visible page\u2019s face is in its own bucket').toBeGreaterThan(0);

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 40000 });
  await page.waitForSelector('.mushaf-book', { timeout: 40000 });
  await page.waitForTimeout(5000);
  const off = await drawn(page, 4);
  console.log('OFFLINE', JSON.stringify(off));
  expect(off.ready, 'the printed page is drawn with no network').toBe('1');
  expect(off.lines, 'the printed lines are there').toBeGreaterThan(10);
  expect(off.firstLineH, 'and they have height').toBeGreaterThan(10);
  await context.setOffline(false);
});

test('a face that is not on the device does not claim to be printed', async ({ page, context }) => {
  await page.goto('#/mushaf?page=4');
  await page.waitForSelector('.mushaf-book', { timeout: 30000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForSelector('.mushaf-book', { timeout: 30000 });
  await page.waitForTimeout(6000);
  // Remove the face behind the app's back, keeping the page's own data, so the
  // only thing missing is the face.
  const removed = await page.evaluate(async (name) => {
    const cache = await caches.open(name);
    const keys = (await cache.keys()).filter((r) => /p4\.woff2$/.test(r.url));
    for (const k of keys) await cache.delete(k);
    return keys.length;
  }, BUCKET);
  console.log('REMOVED', removed);
  expect(removed, 'the face was there to remove').toBeGreaterThan(0);
  // The face is also in Chrome's own HTTP cache, which would serve it without a
  // network round trip and hide the state under test. Empty it too.
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.clearBrowserCache');
  await cdp.detach();
  const left = await page.evaluate(async (name) => {
    const cache = await caches.open(name);
    return (await cache.keys()).map((r) => r.url).filter((u) => /p4\.woff2$/.test(u));
  }, BUCKET);
  console.log('LEFT_IN_BUCKET', JSON.stringify(left));

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 40000 });
  await page.waitForSelector('.mushaf-book', { timeout: 40000 });
  await page.waitForTimeout(5000);
  const off = await drawn(page, 4);
  const shape = await page.evaluate(() => {
    const host = document.querySelector('#main .mushaf-glyph-host');
    const text = document.querySelector('#main .mushaf-lines:not(.mushaf-lines--glyph)');
    return {
      hostHidden: host ? host.hasAttribute('hidden') : null,
      hostReady: host?.dataset.ready ?? null,
      textVisible: text ? !text.hasAttribute('hidden') : false,
      textLines: text ? text.children.length : 0,
    };
  });
  console.log('NOFACE', JSON.stringify({ off, shape }));
  expect(shape.hostReady, 'the page does not claim to be printed').not.toBe('1');
  expect(shape.textVisible, 'and the reader gets the text instead').toBe(true);
  await context.setOffline(false);
});

test('a download the browser took back says it was downloaded before', async ({ page }) => {
  // The record has to come from a real download: a seeded row that does not
  // match what the app writes would prove nothing about what the app writes.
  await page.goto('#/offline');
  const row = page.locator('.offline-row', { has: page.locator('[data-group="mushaf"]') });
  await expect(row).toHaveCount(1);
  await row.locator('[data-action="offline-download-group"]').click();

  const stored = await page.waitForFunction(
    () => {
      for (const k of Object.keys(localStorage)) {
        try {
          const v = JSON.parse(localStorage.getItem(k));
          const o = v?.settings?.offline?.mushaf ?? v?.offline?.mushaf ?? null;
          if (o && o.total > 0 && o.done >= o.total) return o;
        } catch {
          /* not our record */
        }
      }
      return false;
    },
    null,
    { timeout: 90000, polling: 500 }
  );
  const record = await stored.jsonValue();
  console.log('STORED', JSON.stringify(record));

  // Take the downloaded page data back the way the browser would, behind the
  // app's back, leaving the stored row intact.
  const gone = await page.evaluate(async () => {
    const names = (await caches.keys()).filter((n) => n.endsWith('-data'));
    let n = 0;
    for (const name of names) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) {
        if (/mushaf|pages\/|page-\d+|lines/i.test(req.url)) {
          await cache.delete(req);
          n += 1;
        }
      }
    }
    return { names, n };
  });
  console.log('EVICTED', JSON.stringify(gone));
  expect(gone.n, 'the downloaded pages were there to take back').toBeGreaterThan(0);

  await page.reload();
  await page.waitForSelector('.offline-row', { timeout: 30000 });
  const row2 = page.locator('.offline-row', { has: page.locator('[data-group="mushaf"]') });
  await expect
    .poll(async () => (await row2.locator('.offline-row__status').innerText()).trim(), {
      timeout: 30000,
    })
    .toMatch(/كانت محمّلة قبل كده|Downloaded before/);
  const status = (await row2.locator('.offline-row__status').innerText()).trim();
  console.log('ROW', status);
  expect(status).not.toMatch(/604|of 605|missing/i);
});
