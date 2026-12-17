import { test, expect } from './fixtures.js';
for (const language of ['en', 'ar'])
  test(`lazy resources recover and stale study stays closed (${language})`, async ({
    page,
  }, testInfo) => {
    test.slow();
    await page.addInitScript(
      (language) =>
        localStorage.setItem(
          'nurAlDhikr:v2:state',
          JSON.stringify({
            settings: {
              language,
              reduceMotion: true,
              themeMode: 'dark',
              compressedDownloads: false,
            },
          })
        ),
      language
    );
    let failMeta = true;
    await page.route('**/data/quran-meta.json', (r) =>
      failMeta ? r.fulfill({ status: 503, body: 'unavailable' }) : r.continue()
    );
    await page.goto('#/quran');
    const retry = page.locator('[data-action="retry-load"][data-key="quran-meta"]');
    await expect(retry).toBeVisible({ timeout: 20000 });
    await page.screenshot({ path: testInfo.outputPath(`meta-error-${language}.png`) });
    failMeta = false;
    await retry.click();
    await expect(page.locator('.surah-tile').first()).toBeVisible({ timeout: 20000 });
    await page.screenshot({ path: testInfo.outputPath(`meta-recovered-${language}.png`) });
    // Fail both root tiers so the empty/error surface offers the real retry.
    let failRoots = true;
    await page.route('**/data/quran-roots*.json', (r) =>
      failRoots ? r.fulfill({ status: 404, body: 'missing' }) : r.continue()
    );
    await page.goto('#/roots');
    const rootsRetry = page.locator('[data-action="retry-load"][data-key="quran-roots"]');
    await expect(rootsRetry).toBeVisible({ timeout: 20000 });
    await page.screenshot({ path: testInfo.outputPath(`roots-error-${language}.png`) });
    // Use the real cooldowns recorded by the failed requests. A fixed jump can
    // freeze the clock before the last cooldown expires on a slow runner.
    const cooldownTarget = await page.evaluate(async () => {
      const { rt } = await import('/js/app/rt.js');
      const cooldowns = [
        rt.quranMetaCooldownUntil,
        rt.quranRootsCooldownUntil,
        rt.quranRootsFullCooldownUntil,
      ].filter((value) => typeof value === 'number' && value > 0);
      return Math.max(Date.now(), ...cooldowns) + 1000;
    });
    failRoots = false;
    await page.clock.install();
    await page.clock.pauseAt(cooldownTarget);
    // Expiry makes a retry eligible; it does not schedule one. Re-enter Roots
    // to trigger the ordinary lazy load. Do not click Retry: that clears the
    // cooldown and would skip what this test checks. The old seed silently
    // re-enabled essentials prefetch, whose progress updates supplied an
    // unrelated state change that sometimes triggered recovery after the jump.
    await page.goto('#/home');
    await page.goto('#/roots');
    await expect(page.locator('.root-tile').first()).toBeVisible({ timeout: 20000 });
    await page.screenshot({ path: testInfo.outputPath(`roots-recovered-${language}.png`) });
    // Deferred study meta resolves after invalidation and modal generation change.
    await page.evaluate(async () => {
      const { store, actions } = await import('/js/core/state.js');
      const lazy = await import('/js/app/lazyData.js');
      store.dispatch(actions.setQuranMeta(null));
      lazy.invalidateLazyFetches();
    });
    let release;
    const gate = new Promise((r) => (release = r));
    await page.route('**/data/quran-meta.json', async (r) => {
      await gate;
      await r.continue();
    });
    // (v5.17.233) Wait for the request, not for the app's latch.
    // rt.quranMetaFetchStarted is a UI hint that stateSub cleared on every store
    // notification while the slice was empty, so polling it measured the guard
    // rather than the fetch. The network request is the fact, and it is observed
    // from outside the app, so it cannot race. Armed BEFORE the study opens:
    // waitForRequest only sees requests issued after the call.
    // (transport sweep) Match the load, not one file name: the compressed probe
    // asks for quran-meta.json.gz first when it is on, and a glob for the plain
    // file would only resolve because the fallback follows the 404.
    const metaRequest = page.waitForRequest(/\/data\/quran-meta\.json(\.gz)?$/, { timeout: 20000 });
    await page.evaluate(() => {
      window.studyPromise = import('/js/app/lazyData.js').then((m) => m.openAyahStudy(1, 1));
    });
    await metaRequest;
    await page.evaluate(async () => {
      const lazy = await import('/js/app/lazyData.js');
      lazy.invalidateLazyFetches();
      const { closeModal } = await import('/js/ui/modal.js');
      closeModal();
    });
    release();
    await page.evaluate(() => window.studyPromise);
    await expect(page.locator('#modal-title-mushaf-ayah')).toHaveCount(0);
  });
