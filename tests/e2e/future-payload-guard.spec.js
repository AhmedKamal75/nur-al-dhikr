/**
 * future-payload-guard.spec.js — (v5.17.239, B127) the two surfaces and the
 * read-only promise, in a real browser, in both languages.
 *
 * The unit test pins the store's decision. This pins what a reader actually
 * sees and, more importantly, that the app really does not write over the
 * bytes: the payload is seeded before boot, a settings change goes through the
 * UI's own path, and the stored string is compared afterwards.
 *
 * Language: the payload cannot be read, so boot falls to a fresh install, which
 * honors the OS language once. The device locale is therefore the only thing
 * that decides the language here — the same path an Arabic-first reader takes.
 */
import { test, expect } from '@playwright/test';

import { APP_VERSION, SCHEMA_VERSION } from '../../js/core/config.js';
import { en } from '../../js/core/i18n/en.js';
import { ar } from '../../js/core/i18n/ar.js';

const STORAGE_KEY = 'nurAlDhikr:v2:state';
const dict = { en, ar };
const locale = { en: 'en-US', ar: 'ar-EG' };

/** A payload this build cannot read: one schema past it, with notes in it. */
const futurePayload = () =>
  JSON.stringify({
    schemaVersion: SCHEMA_VERSION + 1,
    appVersion: '9.9.9',
    settings: { language: 'en', themeMode: 'dark' },
    ayahNotes: { '2:255': 'a note only a newer shell can read' },
    duaJournal: [{ id: 'j1', ts: 1, date: '2026-12-07', text: 'kept', answered: false }],
  });

/**
 * B133: from 960px up, `#app` is a ROW (assets/css/layout.css:275) and the
 * status strip is mounted as its FIRST child (js/ui/staleBanner.js:113), so the
 * strip takes its own max-content width and `#main` (`flex:1`, basis 0) is
 * squeezed into what is left. Measured at 92a93dc, `#main` against a no-strip
 * baseline of 760 at 1024: stale 40.94, failed 40.94, recovery 40.94, future
 * 40.94, parse 46.08, compact 125.33. At 1440, baseline 1176: stale 57.59,
 * failed 144.98, future 328.09, recovery 334.05, parse 462.08, compact 541.33.
 * Document slack stays 0 everywhere, which is why no overflow probe sees it.
 *
 * The container is the subject of B133, not of this spec, so the gate measures
 * THE SUBJECT: the element these assertions are about, with the strip present.
 * Measured for `.view--my-notes` and `.view--settings` with the future strip:
 * 366px at 390, 810px at 844x390, 271px at 1440, 117px at 1280, and 0px at 1024.
 * A width of 0 is the only case where nothing inside the element can be read, so
 * it is the only case that skips: at 1280 the view is 117px wide inside a 168px
 * `#main` and these assertions pass there, which a `#main` floor of 320px had
 * silently taken away. The skip disappears by itself when B133 is fixed, and no
 * assertion loses coverage to a bug in the meantime.
 */
async function skipIfSubjectUnrenderable(page, selector) {
  await expect(page.locator('#stale-banner')).toHaveCount(1);
  // Two frames: the strip is inserted during a render, and the row squeeze
  // lands with it rather than with the insert.
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  );
  const { subject, main, baseline } = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const mainEl = document.getElementById('main');
    const strip = document.getElementById('stale-banner');
    const squeezed = Math.round(mainEl.getBoundingClientRect().width);
    // The same page without the strip, measured synchronously: nothing else
    // runs between the detach and the re-insert, so this is the width this
    // viewport would have if B133 were fixed, measured rather than assumed.
    const parent = strip.parentElement;
    const next = strip.nextSibling;
    strip.remove();
    const bare = Math.round(mainEl.getBoundingClientRect().width);
    parent.insertBefore(strip, next);
    return {
      subject: el ? Math.round(el.getBoundingClientRect().width) : 0,
      main: squeezed,
      baseline: bare,
    };
  }, selector);
  test.skip(
    subject === 0,
    `B133: ${selector} is ${subject}px wide inside #main's ${main}px ` +
      `(no-strip baseline ${baseline}px) at this viewport`
  );
}

async function seed(page) {
  const payload = futurePayload();
  await page.addInitScript(
    ([key, value]) => {
      if (localStorage.getItem(key) !== value) localStorage.setItem(key, value);
    },
    [STORAGE_KEY, payload]
  );
  await page.goto('/#/home');
  await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
  return payload;
}

for (const language of ['en', 'ar']) {
  test.describe(`${language}: a future payload`, () => {
    test.use({ locale: locale[language] });

    test('the strip says so, offers Reload only, and cannot be hidden', async ({ page }) => {
      await seed(page);
      const strip = page.locator('#stale-banner');
      await expect(strip).toBeVisible();
      await expect(strip).toContainText(dict[language]['stale.futureBody']);
      // Reload is the only thing to do, and hiding it is not one of the options.
      await expect(strip.locator('[data-stale-action="reload"]')).toHaveCount(1);
      await expect(strip.locator('[data-stale-action="hide"]')).toHaveCount(0);
    });

    test('the notes page explains instead of showing the empty state', async ({ page }) => {
      await seed(page);
      await page.goto('/#/my-notes');
      // Before any visibility check: in a collapsed column the view is hidden,
      // so the gate has to come first or it is the visibility assertion that
      // fails, on a container this spec is not about.
      await skipIfSubjectUnrenderable(page, '.view--my-notes');
      const view = page.locator('.view--my-notes');
      await expect(view).toBeVisible({ timeout: 10000 });

      await expect(view.locator('.view__title')).toHaveText(dict[language]['notes.futureTitle']);
      await expect(view.locator('.view__subtitle')).toHaveText(dict[language]['notes.futureHint']);
      // "No notes yet" would be a lie about notes that exist and cannot be read.
      await expect(view).not.toContainText(dict[language]['notes.emptyTitle']);
      await expect(view.locator('.my-notes__list')).toHaveCount(0);
    });
  });
}

/** Truncated JSON: no build can read this, whatever version wrote it. */
const CORRUPT = '{"schemaVersion":2,"ayahNotes":{"2:255":"a note';

test.describe('en: the parse path', () => {
  test.use({ locale: locale.en });

  test('the notice is a strip that stays until dismissed, and the app saves again after', async ({
    page,
  }) => {
    await page.addInitScript(
      ([key, value]) => {
        if (localStorage.getItem(key) !== value) localStorage.setItem(key, value);
      },
      [STORAGE_KEY, CORRUPT]
    );
    await page.goto('/#/home');
    await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });

    const strip = page.locator('#stale-banner');
    await expect(strip).toBeVisible();
    await expect(strip).toContainText(en['stale.parseBody']);
    // Dismissible, and nothing else: there is nothing to reload into.
    await expect(strip.locator('[data-stale-action="reload"]')).toHaveCount(0);
    const dismiss = strip.locator('[data-stale-action="hide"]');
    await expect(dismiss).toHaveCount(1);

    // It stays until the reader closes it, so a wait here cannot pass by luck.
    await expect(strip).toBeVisible({ timeout: 3000 });
    await dismiss.click();
    await expect(page.locator('#stale-banner')).toHaveCount(0);

    // And the app carries on saving, which is the whole point of not locking.
    await page.locator('[data-action="quick-language-toggle"]').first().click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    const stored = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
    expect(stored).not.toBe(CORRUPT);
    expect(() => JSON.parse(stored)).not.toThrow();
  });
});

test.describe('en: the future line', () => {
  test.use({ locale: locale.en });

  // This harness runs with no service worker, so it can prove the branch where
  // nothing is waiting and nothing else. The waiting-worker branch is the next
  // test, with a registration injected through the app's own runtime object.
  test('Reload says there is no update when nothing is waiting', async ({ page }) => {
    await seed(page);
    const before = page.url();
    await page.locator('#stale-banner [data-stale-action="reload"]').click();
    await expect(page.locator('.toast')).toContainText(en['stale.futureNoUpdate']);
    await expect(page.locator('#stale-banner')).toBeVisible();
    expect(page.url()).toBe(before);
  });

  test('Reload hands over to a waiting worker with the bare string sw.js listens for', async ({
    page,
  }) => {
    await seed(page);
    // sw.js: `if (event.data === 'SKIP_WAITING') self.skipWaiting()`. An object
    // falls through every branch of that listener, which is how this button was
    // a plain reload four seconds late while its own test stayed green.
    // The specifier has to be the app's own module URL. A query string added to
    // it later (a cache-buster, a version) would make this import a SECOND module
    // instance, and the test would inject a registration the app never reads and
    // still pass on its own fake.
    await page.evaluate(async () => {
      const { rt } = await import('/js/app/rt.js');
      window.__posted = null;
      rt.swRegistration = {
        waiting: { postMessage: (message) => (window.__posted = message) },
        update: async () => {},
      };
    });

    const before = page.url();
    await page.locator('#stale-banner [data-stale-action="reload"]').click();

    await expect
      .poll(() => page.evaluate(() => window.__posted), { timeout: 3000 })
      .toBe('SKIP_WAITING');
    const posted = await page.evaluate(() => ({
      value: window.__posted,
      type: typeof window.__posted,
    }));
    expect(posted.type, 'the worker listens for a string, not an object').toBe('string');
    // Nothing navigates: the reload waits for controllerchange.
    await expect(page.locator('#stale-banner')).toBeVisible();
    expect(page.url()).toBe(before);
  });

  test('reset is allowed, names what it erases, and takes the strip down', async ({ page }) => {
    await seed(page);
    await page.goto('/#/settings');
    // The subject here is the settings view the reset controls live in, not the
    // notes view: at 1024 it is 0px wide and the disclosure's summary is
    // outside the viewport, which is what the click timed out on.
    await skipIfSubjectUnrenderable(page, '.view--settings');
    const resetButton = page.locator('[data-action="reset-all-data"]');
    // The data group is a collapsed <details>: open it the way a reader does.
    const group = page.locator('details').filter({ has: resetButton });
    await group.locator('summary').first().click();
    await resetButton.scrollIntoViewIfNeeded();
    await resetButton.click();

    // Step one names the notes rather than asking the usual question.
    await expect(page.locator('.modal')).toContainText(en['settings.resetConfirmFuture']);
    await page.locator('[data-action="reset-all-future-step-two"]').click();

    // Step two's button says what it does, and it is not the generic confirm.
    const erase = page.locator('[data-action="confirm-reset-all"]');
    await expect(erase).toHaveText(en['settings.resetFutureErase']);
    await expect(page.locator('.modal')).toContainText(en['settings.resetConfirmFutureFinal']);
    await erase.click();

    // The app must never explain notes it no longer has.
    await expect(page.locator('#stale-banner')).toHaveCount(0);
    // The promise is "the newer build's payload and its rescue copy are gone",
    // not "nothing is stored": the app writes a fresh default snapshot straight
    // after the wipe, so asserting null is a race this test wins on a quiet
    // runner and loses under load.
    const after = await page.evaluate(
      (key) => ({
        stored: localStorage.getItem(key),
        futureKeys: Object.keys(localStorage).filter((k) => k.includes(':future:')),
      }),
      STORAGE_KEY
    );
    expect(after.futureKeys, 'no rescued copy may survive a reset').toEqual([]);
    if (after.stored !== null) {
      const fresh = JSON.parse(after.stored);
      expect(fresh.ayahNotes ?? {}, "the newer build's notes are gone").toEqual({});
      expect(fresh.appVersion).toBe(APP_VERSION);
    }
  });
});

test.describe('en: the bytes are never written over', () => {
  test.use({ locale: locale.en });

  test('a real settings change does not reach the stored payload', async ({ page }) => {
    const payload = await seed(page);

    // The app's own path: the language toggle dispatches a settings update,
    // which is a persisted slice and schedules a save. Wait for the language to
    // land in the document, then flush on pagehide — the same synchronous flush
    // the app uses when a tab closes — so the write would have happened if it
    // could.
    await page.locator('[data-action="quick-language-toggle"]').first().click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));

    const after = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
    expect(after, 'the stored bytes must still be the ones this build cannot read').toBe(payload);
  });
});
