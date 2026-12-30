import { test, expect } from './fixtures.js';
test.use({ serviceWorkers: 'allow' });
test.setTimeout(170000);

// (2026-12-30, verdict on 1fa9ebc3 point 5) The hint promises «ولو وقف بيكمل من
// حيث ما وقف». This kills a real batch partway and restarts it: the pages it
// asks for after the restart must be ones it does not already hold.
test('a stopped faces download carries on from where it left off', async ({ page }) => {
  const faces = [];
  page.on('request', (r) => {
    const u = r.url();
    if (/woff2$/.test(u) && /static\.qurancdn\.com/.test(u)) faces.push(u);
  });

  await page.goto('#/offline');
  await page.locator('.view--offline details, .view--offline summary').first().click();
  const row = page.locator('.offline-row', { has: page.locator('[data-group="mushafFonts"]') });
  await expect(row).toHaveCount(1, { timeout: 20000 });

  const bucket = () =>
    page.evaluate(async () => {
      const names = (await caches.keys()).filter((n) => n.startsWith('nur-mushaf-fonts-'));
      let keys = 0;
      let bytes = 0;
      for (const name of names) {
        const cache = await caches.open(name);
        for (const req of await cache.keys()) {
          keys += 1;
          try {
            const hit = await cache.match(req);
            if (hit) bytes += (await hit.clone().blob()).size;
          } catch {
            /* a body that will not read is not a key that is missing */
          }
        }
      }
      return { names, keys, bytes };
    });

  await row.locator('[data-action="offline-download-group"]').click();
  await page.waitForTimeout(9000);
  await page.locator('[data-action="offline-stop"]').first().click();
  await page.waitForTimeout(1500);
  const before = await bucket();
  console.log('BEFORE', JSON.stringify(before));

  const held = await page.evaluate(async () => {
    const names = (await caches.keys()).filter((n) => n.startsWith('nur-mushaf-fonts-'));
    const out = [];
    for (const name of names) {
      const cache = await caches.open(name);
      for (const req of await cache.keys()) out.push(req.url);
    }
    return out;
  });

  faces.length = 0;
  await row.locator('[data-action="offline-download-group"]').click();
  await page.waitForTimeout(7000);
  const after = await bucket();
  const second = [...new Set(faces)];
  const repeated = second.filter((u) => held.includes(u));
  console.log('AFTER', JSON.stringify(after));
  console.log(
    'SECOND_RUN',
    JSON.stringify({ requested: second.length, repeated: repeated.length })
  );
  await page
    .locator('[data-action="offline-stop"]')
    .first()
    .click()
    .catch(() => {});

  expect(before.keys, 'the first run stored something before it was stopped').toBeGreaterThan(0);
  expect(after.keys, 'the second run added to what was already there').toBeGreaterThan(before.keys);
  expect(after.bytes, 'and the bytes only grew').toBeGreaterThan(before.bytes);
  expect(
    repeated.length,
    `the second run asked for ${repeated.length} pages it already held - it restarted instead of carrying on`
  ).toBe(0);
});
