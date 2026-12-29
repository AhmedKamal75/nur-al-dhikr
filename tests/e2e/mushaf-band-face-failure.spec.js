/**
 * e2e/mushaf-band-face-failure.spec.js — (5.17.378) THE BAND DOES NOT DEPEND ON
 * THE NAME FACE.
 *
 * Main's rule, from a screen recording of the live release on a phone where the
 * surah-name face had not arrived: the juz and the folio must never depend on
 * that face. The face gates the cartouche cell only; when it is absent the cell
 * shows the plain name, and if even that is absent the cell shows nothing while
 * the juz and the folio still draw. A strip that disappears because a font is
 * late is worse than a strip with a plain name in it.
 *
 * The name face is a runtime CDN fetch, so this is a state a reader on a poor
 * connection gets. The spec blocks that fetch and asserts the band survives.
 */
import { test, expect } from './fixtures.js';

const bandOf = (page) =>
  page.evaluate(() => {
    const strip = document.querySelector('.mushaf-page__strip');
    if (!strip) return null;
    const cell = (sel) => {
      const el = strip.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: el.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height) };
    };
    return { juz: cell('.mushaf-page__strip-juz'), folio: cell('.mushaf-page__strip-page') };
  });

test('the juz and the folio draw even when the surah-name face never arrives', async ({ page }) => {
  await page.route('**/sura_names.woff2', (route) => route.abort('failed'));
  await page.goto('/#/mushaf?page=543', { waitUntil: 'load' });
  await page.waitForTimeout(4000);

  const band = await bandOf(page);
  expect(band, 'the page carries its band').not.toBeNull();

  // Both carry ink: a cell with text and no width would be an empty box.
  expect(band.juz && band.juz.text.length > 0, `juz missing: ${JSON.stringify(band)}`).toBe(true);
  expect(band.juz.w, 'the juz cell has width').toBeGreaterThan(0);
  expect(band.folio && band.folio.text.length > 0, `folio missing: ${JSON.stringify(band)}`).toBe(
    true
  );
  expect(band.folio.w, 'the folio cell has width').toBeGreaterThan(0);
});
