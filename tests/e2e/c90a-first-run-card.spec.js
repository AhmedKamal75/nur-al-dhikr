/**
 * e2e/c90a-first-run-card.spec.js — the first screen a new reader meets.
 *
 * (C90a) Home's no-location prayer region used to be six «—:—» cells beside
 * an inline "set your location" action: six empty columns reading as six
 * broken things. It is now one card — the app's own no-location sentence, a
 * button that fires the browser's location prompt, and a visible way out for
 * a reader who would rather pick a city.
 *
 * What this spec pins, all of it at the tap rather than at the render:
 *   1. the card: no cells, no placeholder, no clock time, both languages;
 *   2. boot asks for nothing — zero getCurrentPosition calls, no modal;
 *   3. grant + tap: the six real times land, the title row does not move,
 *      the page does not scroll;
 *   4. a refused permission answers with the unblock steps and never calls
 *      getCurrentPosition (Playwright cannot show the OS prompt, so a stubbed
 *      permissions.query is the only way this branch is ever exercised);
 *   5. a timeout/unavailable position answers with a toast, NOT the
 *      "access was blocked" modal it used to show;
 *   6. double tap: exactly one getCurrentPosition;
 *   7. the city link lands on the Prayer view's no-location block, chips and
 *      all;
 *   8. both controls are 44px taps at 320 in both languages.
 */
import { test, expect } from './fixtures.js';
import { en } from '../../js/core/i18n/en.js';
import { ar } from '../../js/core/i18n/ar.js';

const KEY = 'nurAlDhikr:v2:state';
const COPY = { en, ar };

const TUNIS = { latitude: 36.8065, longitude: 10.1815 };

/** Seed a fresh install: no saved location, chosen language. */
const seed = (language) => {
  // The page cannot see this module's constants, so the key is written out.
  localStorage.setItem(
    'nurAlDhikr:v2:state',
    JSON.stringify({ settings: { language, prayer: { latitude: null, longitude: null } } })
  );
};

/**
 * Count getCurrentPosition calls from the page itself, before any app code
 * runs. `real` is the browser's own implementation, so a granted tap still
 * produces a real fix; only the call is counted.
 */
const spyOnGeolocation = () => {
  window.__geo = 0;
  const real = navigator.geolocation;
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (...args) => {
        window.__geo += 1;
        return real.getCurrentPosition(...args);
      },
    },
  });
};

/** Replace the Permissions API answer, keeping everything else real. */
const stubPermission = (state) => (permissionState) => {
  Object.defineProperty(navigator, 'permissions', {
    configurable: true,
    value: { query: async () => ({ state: permissionState }) },
  });
  window.__permissionState = permissionState;
};

/** A getCurrentPosition that always fails with `code`. */
const stubFailure = (code) => (errorCode) => {
  window.__geo = 0;
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (_ok, fail) => {
        window.__geo += 1;
        setTimeout(() => fail({ code: errorCode, message: 'stubbed' }), 0);
      },
    },
  });
};

async function openHome(page, lang) {
  await page.addInitScript(seed, lang);
  await page.goto('./#/home');
  await expect(page.locator('.home-prayer-ribbon')).toBeVisible({ timeout: 20000 });
}

const card = (page) => page.locator('.home-prayer-ribbon--setup');

test.describe('the card itself', () => {
  for (const lang of ['ar', 'en']) {
    test(`390, ${lang}: one card, no cells, no placeholder, no clock time @state`, async ({
      page,
    }) => {
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.setViewportSize({ width: 390, height: 844 });
      await openHome(page, lang);
      const copy = COPY[lang];

      await expect(card(page)).toHaveCount(1);
      await expect(page.locator('.home-prayer-ribbon__cell')).toHaveCount(0);
      await expect(page.locator('.home-prayer-ribbon__cells')).toHaveCount(0);
      const text = await card(page).innerText();
      expect(text).not.toContain('—:—');
      expect(text).not.toMatch(/\d{1,2}:\d{2}/);

      // The line is the app's existing no-location sentence, in this language.
      await expect(card(page).locator('.home-prayer-ribbon__setup')).toHaveText(
        copy['prayer.locationNeeded']
      );
      // The title row is still the section's first child.
      await expect(card(page).locator('.home-prayer-ribbon__title')).toHaveText(
        new RegExp(copy['home.prayerRibbon'].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      );
      expect(errors).toEqual([]);
    });
  }

  test('the card is never taller than the six-cell variant it replaced @geometry', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openHome(page, 'en');
    const height = (await card(page).boundingBox()).height;
    // The variant it replaced measured 174px at 390 in English; the card is
    // ~151. Assert the upper bound that matters: no new fold is spent.
    expect(height).toBeLessThan(174);
    expect(height).toBeGreaterThan(100);
  });

  test('primary fires the existing action; the city link is visible beside it', async ({
    page,
  }) => {
    await openHome(page, 'en');
    const button = card(page).locator('button[data-action="prayer-request-location"]');
    await expect(button).toHaveText(en['home.useMyLocation']);
    const link = card(page).locator('a[data-action="navigate"]');
    await expect(link).toHaveText(en['home.chooseCity']);
    await expect(link).toHaveAttribute('href', '#/prayer');
  });
});

test('boot asks for nothing: zero getCurrentPosition calls, no modal', async ({ page }) => {
  await page.addInitScript(spyOnGeolocation);
  await openHome(page, 'en');
  await page.waitForTimeout(2000);
  expect(await page.evaluate(() => window.__geo)).toBe(0);
  await expect(page.locator('.modal-overlay')).toHaveCount(0);
});

test('grant + tap: six real times, the title row does not move, the page does not scroll @geometry', async ({
  page,
}) => {
  await page.addInitScript(spyOnGeolocation);
  await page.setViewportSize({ width: 390, height: 844 });
  await openHome(page, 'en');
  await page.context().grantPermissions(['geolocation']);
  await page.context().setGeolocation(TUNIS);

  const sectionBefore = await card(page).boundingBox();
  const titleBefore = (await page.locator('.home-prayer-ribbon__title').boundingBox()).y;
  const titleHeightBefore = (await page.locator('.home-prayer-ribbon__title').boundingBox()).height;
  const heightBefore = sectionBefore.height;

  await card(page).locator('button[data-action="prayer-request-location"]').click();

  await expect(page.locator('.home-prayer-ribbon__cell')).toHaveCount(6, { timeout: 20000 });
  expect(await page.evaluate(() => window.__geo)).toBe(1);
  const times = await page.locator('.home-prayer-ribbon__time').allInnerTexts();
  expect(times).toHaveLength(6);
  for (const t of times) expect(t).toMatch(/\d{1,2}:\d{2}/);

  // Three assertions, each naming a different way this could break. A pixel
  // tolerance was the wrong instrument: the same shift measured 1.1px at the
  // desktop matrix viewport and 2.5px at phone, because it scales with the
  // device scale, which is a property of the instrument and not of the card.
  const sectionAfter = await page.locator('.home-prayer-ribbon').boundingBox();
  const titleAfter = (await page.locator('.home-prayer-ribbon__title').boundingBox()).y;
  const titleHeightAfter = (await page.locator('.home-prayer-ribbon__title').boundingBox()).height;
  // 1. The title keeps its place inside its own section: it is the section's
  //    first child, so this offset cannot move unless the section's own
  //    layout breaks.
  //
  // 0.5px was still too fine for a fractional layout: the desktop matrix tier
  // measured 0.7913px here on 2026-12-20 while the same tree passed the release
  // gate at the same viewport, which is the instrument reporting a subpixel
  // rounding difference rather than a card that moved. 1.5px still catches what
  // this is for — a re-wrapped title or a reflowed section moves this offset by
  // a line height, not by a fraction of one.
  expect(Math.abs(titleAfter - sectionAfter.y - (titleBefore - sectionBefore.y))).toBeLessThan(1.5);
  // 2. The title keeps its own height, which is what catches the mechanism
  //    behind the old pixel drift: the page gaining a scrollbar, the layout
  //    above the card reflowing, and the title re-wrapping. The head's height
  //    is NOT an invariant here: the with-times head carries the next-prayer
  //    line and the setup head does not, so it legitimately grows.
  expect(Math.abs(titleHeightAfter - titleHeightBefore)).toBeLessThan(1.5);
  // 3. Nothing scrolled. The card grows downward; the reader's place is kept.
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const heightAfter = (await page.locator('.home-prayer-ribbon').boundingBox()).height;
  expect(heightAfter).toBeGreaterThan(heightBefore);
});

test('refused permission: the guidance modal opens and getCurrentPosition is never called', async ({
  page,
}) => {
  await page.addInitScript(spyOnGeolocation);
  await page.addInitScript(stubPermission(), 'denied');
  await openHome(page, 'en');

  await card(page).locator('button[data-action="prayer-request-location"]').click();

  await expect(page.locator('.modal-overlay')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#modal-title-location-help')).toBeVisible();
  expect(await page.evaluate(() => window.__geo)).toBe(0);
  // And the button comes back, not stuck on "Locating…".
  // Two close buttons inside one modal: the header X and the body's Close.
  await page.locator('.modal-overlay [data-action="modal-close"]').first().click();
  await expect(card(page).locator('button[data-action="prayer-request-location"]')).toHaveText(
    en['home.useMyLocation']
  );
});

for (const [code, name] of [
  [2, 'position unavailable'],
  [3, 'timeout'],
]) {
  test(`${name} (code ${code}): a toast, not the "access was blocked" modal`, async ({ page }) => {
    await page.addInitScript(stubPermission(), 'granted');
    await page.addInitScript(stubFailure(), code);
    await openHome(page, 'en');

    await card(page).locator('button[data-action="prayer-request-location"]').click();

    await expect(page.locator('.toast')).toContainText(en['home.locationFailed'], {
      timeout: 10000,
    });
    await expect(page.locator('.modal-overlay')).toHaveCount(0);
    await expect(page.locator('#modal-title-location-help')).toHaveCount(0);
    expect(await page.evaluate(() => window.__geo)).toBe(1);
  });
}

test('double tap: exactly one getCurrentPosition', async ({ page }) => {
  await page.addInitScript(stubPermission(), 'granted');
  // A fix that never arrives, so the first call is still in flight.
  await page.addInitScript(() => {
    window.__geo = 0;
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: () => {
          window.__geo += 1;
        },
      },
    });
  });
  await openHome(page, 'en');
  const button = card(page).locator('button[data-action="prayer-request-location"]');
  await button.click();
  // The button is disabled while it works; a second tap is what a fast
  // double-tap delivers, so dispatch it rather than letting the attribute
  // swallow the test.
  await page.evaluate(() => {
    const el = document.querySelector(
      '.home-prayer-ribbon--setup button[data-action="prayer-request-location"]'
    );
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__geo)).toBe(1);
});

test('the city link lands on the Prayer view no-location block, chips and all', async ({
  page,
}) => {
  await openHome(page, 'en');
  await card(page).locator('a[data-action="navigate"]').click();
  await expect(page).toHaveURL(/#\/prayer$/);
  await expect(page.locator('.missing-data--location-missing')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.city-group').first()).toBeVisible();
  // The city groups are closed disclosures; the chips are one tap inside.
  await page.locator('.city-group summary').first().click();
  await expect(page.locator('.chip-row').first()).toBeVisible();
});

test.describe('320: both controls are 44px taps', () => {
  for (const lang of ['ar', 'en']) {
    test(`${lang} @geometry`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await openHome(page, lang);
      const button = card(page).locator('button[data-action="prayer-request-location"]');
      const link = card(page).locator('a[data-action="navigate"]');
      // 44 is the touch minimum; the boxes measure 43.99997 through the
      // matrix's device scale, so the comparison carries half a pixel.
      expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(43.5);
      expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(43.5);
      // Nothing wrapped into a second row of controls.
      expect((await link.boundingBox()).y).toBeLessThan(
        (await card(page).boundingBox()).y + (await card(page).boundingBox()).height
      );
    });
  }
});
