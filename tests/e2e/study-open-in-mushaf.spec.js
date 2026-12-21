import { test, expect } from './fixtures.js';
import { waitForSettledLayout } from './_settle.js';

const source = '#/quran/2?ay=255';
const note = 'The throne verse';
// The matcher admits both transport names on purpose: with the compressed
// probe on, the first request is mushaf-meta.json.gz, and a route or wait that
// named only the plain file would intercept nothing and then hang. What the
// test cares about is the load, not the file name it arrives under.
const META_REQUEST = /\/data\/mushaf-meta\.json(\.gz)?$/;
const metaUrl = META_REQUEST;
const dialogSelector = '.mushaf-ayah-detail';

test.beforeEach(async ({ page }) => {
  await page.addInitScript((note) => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', reduceMotion: true, compressedDownloads: false },
        ayahNotes: { '2:255': note },
      })
    );
  }, note);
});

async function openStudy(page) {
  await page.goto(source);
  await page.locator('#ayah-255 [data-action="tafsir-open"]').first().click();
  const dialog = page.locator(dialogSelector);
  await expect(dialog).toBeVisible();
  return dialog;
}

test('a cold map fills the reserved slot without moving controls and opens the marked ayah', async ({
  page,
}, testInfo) => {
  test.setTimeout(90000);
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  await page.route(metaUrl, async (route) => {
    await gate;
    await route.continue();
  });
  const mapRequest = page.waitForRequest((request) => META_REQUEST.test(request.url()));
  const dialog = await openStudy(page);
  await mapRequest;
  const slot = dialog.locator('[data-study-mushaf-slot]');
  const link = slot.getByRole('link', { name: 'Open in Mushaf' });
  await expect(link).toHaveCount(0);
  await expect(slot).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const geometry = () =>
    dialog.evaluate((el) =>
      ['.mushaf-ayah-detail__actions', '[data-study-mushaf-slot]', '.mushaf-ayah-detail__hifz'].map(
        (sel) => {
          const { x, y, width, height } = el.querySelector(sel).getBoundingClientRect();
          return [x, y, width, height];
        }
      )
    );
  await dialog.getByRole('button', { name: 'Copy link' }).focus();
  if (process.env.C80_SCREENSHOTS)
    await page.screenshot({ path: testInfo.outputPath('cold-slot.png') });
  const sizes = await geometry();
  expect(sizes[1][3]).toBeGreaterThan(0);
  release();
  await expect(link).toBeVisible();
  expect(await geometry()).toEqual(sizes);
  await expect(dialog.getByRole('button', { name: 'Copy link' })).toBeFocused();
  await expect(link).toHaveAttribute('href', '#/mushaf?page=42&s=2&ay=255');
  if (process.env.C80_SCREENSHOTS)
    await page.screenshot({ path: testInfo.outputPath('filled-slot.png') });
  const length = await page.evaluate(() => history.length);
  await link.click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/#\/mushaf\?page=42&s=2&ay=255$/);
  const target = page.locator('.mushaf-ayah--target[data-surah="2"][data-ayah="255"]');
  await expect(target).toBeInViewport({ timeout: 15000 });
  expect(await page.evaluate(() => history.length)).toBe(length + 1);
  await page.goBack();
  await expect(page).toHaveURL(/#\/quran\/2\?ay=255$/);
  await expect(dialog).toBeHidden();
});

test('a failed map leaves the reservation empty and the study controls available', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.route(metaUrl, (route) => route.fulfill({ status: 503, body: 'unavailable' }));
  const failed = page.waitForResponse(
    (response) => META_REQUEST.test(response.url()) && response.status() === 503
  );
  const dialog = await openStudy(page);
  await failed;
  await expect(dialog.locator('[data-study-mushaf-slot]')).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Open in Mushaf' })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Copy link' })).toBeVisible();
});

test('Study Mode opened over the Mushaf offers no link or reserved slot', async ({ page }) => {
  test.setTimeout(90000);
  // The modal reached from the Mushaf itself, by the route C81's own spec
  // uses: the ayah tap opens word study, and the ayah detail continues it.
  // Asserting the guard on the rendered modal is the point; the route that
  // reaches it has to work at every viewport, which a page-2 marker selector
  // does not.
  await page.goto('#/mushaf?page=2');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  const ayah = page.locator('[data-action="mushaf-ayah-tap"]').first();
  await expect(ayah).toBeVisible({ timeout: 20000 });
  await ayah.click();
  const wordStudy = page.locator('.modal').first();
  await expect(wordStudy).toBeVisible({ timeout: 20000 });
  await wordStudy.locator('[data-action="tafsir-open"]').first().click();
  const dialog = page.locator(dialogSelector);
  await expect(dialog).toBeVisible({ timeout: 20000 });
  await expect(dialog.locator('[data-study-mushaf-slot]')).toHaveCount(0);
  await expect(dialog.getByRole('link', { name: 'Open in Mushaf' })).toHaveCount(0);
});

/** (v5.17.303) Windows that survive a loaded runner. The 4-viewport leg runs
 *  four browsers at once, and this spec failed on two different runners at two
 *  different points in the same popup handshake. */
const POPUP_WINDOW = 30000;
const NO_POPUP_WINDOW = 1500;

test('a modified click on the link is left to the browser, and a plain click still goes', async ({
  page,
  context,
}) => {
  test.setTimeout(90000);
  const dialog = await openStudy(page);
  const link = dialog.getByRole('link', { name: 'Open in Mushaf' });
  await expect(link).toBeVisible();
  await waitForSettledLayout(page, dialogSelector);
  const before = page.url();
  // (v5.17.308) Assert what the app promises, not that the environment opened a
  // second page. Three reds on this spec were three shapes of one wait: a popup
  // within 10s, a popup still on about:blank, and no popup in 30s. The link is a
  // plain anchor with the destination in its href — a modified click opens a tab
  // natively, with no window.open call and no target attribute, so whether a tab
  // appears is the browser's business under contention, not the app's promise.
  const href = await link.getAttribute('href');
  expect(href, 'the link carries the mushaf destination').toContain('#/mushaf?page=42&s=2&ay=255');
  const popupPromise = context.waitForEvent('page', { timeout: POPUP_WINDOW }).catch(() => null);
  await link.click({ modifiers: ['Control'] });
  const popup = await popupPromise;
  expect(page.url(), 'the reader stays where they were').toBe(before);
  await expect(dialog, 'the dialog is still open').toBeVisible();
  if (popup) {
    // (v5.17.321) The third shape the comment above names, and the one the v5.17.308
    // change still threw on: a tab that opens and stays on about:blank, because
    // Chromium deferred the navigation under contention. Measured on run 50769746620,
    // tablet: the tab existed at about:blank for the whole 30s window while the app
    // had done everything it promises - the href was right and the reader had not
    // moved. Asserting the tab's destination is asserting the environment, which the
    // comment above already says is not the app's promise.
    const reached = await popup
      .waitForURL(/#\/mushaf\?page=42&s=2&ay=255/, { timeout: POPUP_WINDOW })
      .then(() => true)
      .catch(() => false);
    // The three shapes stay distinguishable in the log: a browser that refused the
    // tab, a browser that opened one and did nothing with it, and a browser that
    // navigated. They are different facts about the environment, and a single
    // "popup" annotation would make the next reader guess which one they had.
    test.info().annotations.push({
      type: reached ? 'popup-navigated' : 'popup-blank',
      description: reached
        ? 'the browser opened a tab and it reached the mushaf destination'
        : `the browser opened a tab and left it at ${popup.url()}; the href and the unmoved reader are the evidence`,
    });
    await popup.close();
  } else {
    test.info().annotations.push({
      type: 'popup-refused',
      description: 'the browser opened no tab; the href and the unmoved reader are the evidence',
    });
  }
  // The plain click stays in the app: no window opens, and the check is a
  // bounded window rather than an immediate absence.
  let extraPages = 0;
  const countPage = () => {
    extraPages += 1;
  };
  context.on('page', countPage);
  await link.click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/#\/mushaf\?page=42&s=2&ay=255$/);
  await page.waitForTimeout(NO_POPUP_WINDOW);
  context.off('page', countPage);
  expect(extraPages, 'the plain click opened no window').toBe(0);
});
