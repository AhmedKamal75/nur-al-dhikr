/**
 * reader-reveal-under-scroll-lock.spec.js — the reader ends up on the verse, and
 * stays where the reader puts it.
 *
 * WHAT IS A GUARD HERE AND WHAT IS NOT
 * "a state change after landing does not drag the reader back" is the guard: it
 * fails on main's reader code, and it fails on the first version of this fix,
 * because arriving cleared the intent and the next state change re-armed it from
 * `?ay=` still in the URL.
 *
 * The other cases here (a palette pick ends at the verse in both languages, a
 * direct deep link lands with and without reduce motion) pin the outcome the
 * reader owes. They pass on main's code too — every path reachable from main
 * already recovers there, measured with the retry removed — so they are not
 * proof that the retry is needed and must not be read as such. The biting
 * reproduction for the reveal itself is tests/e2e/palette-reference-jump.spec.js,
 * which arrives with the palette's reference row (C47): on main's reader code it
 * fails 2/2 with scrollY 0 in both languages; with the retry in place it passes
 * 2/2 with the verse in viewport.
 */
import { test, expect } from './fixtures.js';

const AYAH = '#ayah-255';
const HASH = '#/quran/2?ay=255';
const NOTE = { '2:255': 'the throne verse, for a test of the reveal' };
const FOLLOW = '[data-action="recite-follow-toggle"]';

async function boot(page, lang = 'en', { reduceMotion = true } = {}) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(
    ({ language, ayahNotes, motion }) => {
      localStorage.setItem(
        'nurAlDhikr:v2:state',
        JSON.stringify({
          settings: { language, themeMode: 'dark', reduceMotion: motion },
          ayahNotes,
        })
      );
    },
    { language: lang, ayahNotes: NOTE, motion: reduceMotion }
  );
  await page.goto('#/home');
  await expect(page.locator('[data-action="open-palette"]')).toBeVisible({ timeout: 30000 });
}

const scrollNow = (page) => page.evaluate(() => Math.round(window.scrollY));

/**
 * Wait until the page has stopped moving, instead of waiting a fixed 1200 ms
 * and hoping. A smooth scroll on a loaded runner can still be in flight when a
 * fixed wait expires, and the assertion then reports a product failure for a
 * timing assumption — which is how this spec failed at phone-landscape in the
 * 5.17.293 matrix (the verse was in viewport, then "viewport ratio 0" at the
 * re-check 1200 ms later).
 *
 * Settled means the scroll position has not changed across several animation
 * frames, or the browser fired `scrollend`, with a hard ceiling so a page that
 * never settles still fails the assertion rather than hanging here.
 */
async function waitForScrollSettle(page, { frames = 8, timeout = 15000 } = {}) {
  await page.evaluate(
    ({ frames, timeout }) =>
      new Promise((resolve) => {
        const started = performance.now();
        let last = window.scrollY;
        let stable = 0;
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          window.removeEventListener('scrollend', finish);
          resolve();
        };
        window.addEventListener('scrollend', finish, { once: true });
        const tick = () => {
          if (done) return;
          const y = window.scrollY;
          stable = y === last ? stable + 1 : 0;
          last = y;
          if (stable >= frames || performance.now() - started > timeout) return finish();
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    { frames, timeout }
  );
}

for (const lang of ['en', 'ar']) {
  test(`a palette pick ends at the verse (${lang}) @geometry`, async ({ page }) => {
    test.setTimeout(90000);
    await boot(page, lang);
    await page.locator('[data-action="open-palette"]').click();
    const input = page.locator('#palette-input');
    await expect(input).toBeVisible();
    // The real lock, taken by the real modal.
    await expect(page.locator('body')).toHaveClass(/modal-open/);
    await input.fill('throne');
    const row = page.locator('#palette-results a[data-ay="255"][data-id="2"]').first();
    await expect(row).toBeVisible({ timeout: 15000 });
    await row.click();
    await expect(page).toHaveURL(/#\/quran\/2\?ay=255/);
    await expect(page.locator(AYAH)).toBeInViewport({ timeout: 15000 });
    const landed = await page.evaluate(() => {
      const r = document.getElementById('ayah-255').getBoundingClientRect();
      return { y: Math.round(window.scrollY), top: Math.round(r.top) };
    });
    expect(landed.y, 'the page must have scrolled to the verse').toBeGreaterThan(1000);
    expect(landed.top, 'the verse card sits at the top of the viewport').toBeLessThan(200);
  });
}

for (const reduceMotion of [true, false]) {
  test(`a direct deep link lands on the verse (reduce motion ${reduceMotion ? 'on' : 'off'})`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await boot(page, 'en', { reduceMotion });
    await page.goto(HASH);
    await expect(page.locator(AYAH)).toBeVisible({ timeout: 30000 });
    await expect(page.locator(AYAH)).toBeInViewport({ timeout: 15000 });
    // Smooth scrolling settles later than the instant jump; wait for the page
    // to stop moving rather than for a fixed delay. The assertion below is
    // unchanged: after landing, the verse stays on screen.
    await waitForScrollSettle(page);
    await expect(page.locator(AYAH)).toBeInViewport();
    const top = await page.evaluate(() =>
      Math.round(document.getElementById('ayah-255').getBoundingClientRect().top)
    );
    expect(top, 'the verse card sits at the top of the viewport').toBeLessThan(200);
    expect(await scrollNow(page), 'the page must have scrolled to the verse').toBeGreaterThan(1000);
  });
}

test('a state change after landing does not drag the reader back @state', async ({ page }) => {
  test.setTimeout(90000);
  await boot(page);
  await page.goto(HASH);
  await expect(page.locator(AYAH)).toBeInViewport({ timeout: 30000 });
  // The reader moves away from the verse they landed on.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  expect(await scrollNow(page)).toBe(0);
  // One ordinary state change in the same view and the same URL: the follow
  // toggle. `?ay=255` is still in the hash when the view re-renders.
  await page.locator(FOLLOW).first().click();
  await page.waitForTimeout(1800);
  expect(await scrollNow(page), 'a re-render must not drag the reader back').toBe(0);
  await expect(page.locator(AYAH)).not.toBeInViewport();
});

test('a NAVIGATE for the reference already in the URL lands again @state', async ({ page }) => {
  test.setTimeout(90000);
  await boot(page);
  await page.goto(HASH);
  await expect(page.locator(AYAH)).toBeInViewport({ timeout: 30000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  expect(await scrollNow(page)).toBe(0);
  // What a palette pick does for a reference that is already the current URL:
  // the router refuses an identical hash on purpose, so the handler dispatches
  // the navigation itself. A NAVIGATE that reaches the reducer is a fresh
  // request for the target, even at the same URL.
  await page.evaluate(async () => {
    const { store, actions } = await import('/js/core/state.js');
    store.dispatch(actions.navigate('quran', { id: '2', ay: '255' }));
  });
  await expect(page.locator(AYAH)).toBeInViewport({ timeout: 10000 });
  expect(await scrollNow(page), 'a same-URL NAVIGATE must land again').toBeGreaterThan(1000);
});
