import { test, expect } from '@playwright/test';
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
    // Preserve exact cooldown: advance wall clock, do not bypass the adapter.
    // (v5.17.228) PAUSE at the target time; do not setSystemTime. A fake clock
    // left RUNNING keeps every due timer firing for the life of the page —
    // measured: Date.now advancing 31801 -> 33041 with the interval still
    // ticking, where pauseAt freezes at 31925 — so the page keeps doing timer
    // work while the test clicks it. The CI run at 81b73ac timed out here at
    // 90s ("element is not stable", then "element was detached from the DOM");
    // whether the running clock caused it is not established — that job uploads
    // no trace, and the failure does not reproduce off CI (workers=4, 8x CPU
    // throttle, every core saturated). pauseAt moves time to the same instant
    // and stops there, so the cooldown still elapses - but the jump itself
    // fires every timer that fell due in it, and the roots tiers' cooldowns
    // have expired by then, so the tiles can come back with no click at all
    // (trace of job 146003799515).
    // (v5.17.231) The paused instant is derived from the cooldowns this page has
    // actually set, not from a fixed offset: a fixed +31s is only past a 30s
    // cooldown when the failure is more than a second old. Measured on main
    // 3f1a3ff this spec failed 6 of 10 runs at :84 - quranMetaFetchStarted never
    // flipped - because the frozen instant was still inside the cooldown that
    // js/app/lazyData.js:202 set on the phase-1 failure, and a live cooldown
    // suppresses the next attempt. The spec must land after the cooldown
    // expires rather than reset it, which would skip the behaviour under test.
    const cooldownTarget = await page.evaluate(async () => {
      const { rt } = await import('/js/app/rt.js');
      const cooldowns = [
        rt.quranMetaCooldownUntil,
        rt.quranRootsCooldownUntil,
        rt.quranRootsFullCooldownUntil,
      ].filter((value) => typeof value === 'number' && value > 0);
      return Math.max(Date.now(), ...cooldowns) + 1000;
    });
    // (v5.17.231) Jumping the clock also fires the app's own due timers, and
    // the roots tier re-fetches by itself once its cooldown expires: the CI
    // trace at job 146003799515 shows both roots tiers returning 200 about
    // 100ms after the pause, which re-renders the view and detaches the retry
    // button mid-click ("element was detached from the DOM, retrying" for the
    // rest of the 90s budget). So the response is allowed BEFORE the jump, so a
    // timer the jump fires gets the recovered 200 instead of another 404; then
    // whatever the jump set in motion is allowed to settle before the recovery
    // assertion below.
    failRoots = false;
    await page.clock.install();
    await page.clock.pauseAt(cooldownTarget);
    await page.waitForLoadState('networkidle').catch(() => {});
    // (v5.17.233) No click. After the jump the roots tiers recover on their own
    // (their cooldowns have expired and the route is healthy), so a click would
    // not change what this proves: recovery once the cooldown has elapsed. The
    // Retry button itself is covered by retry-clears-tier-cooldown.spec.js,
    // which uses no fake clock. The click that used to sit here only papered
    // over the latch race this version fixes.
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
    const metaRequest = page.waitForRequest('**/data/quran-meta.json', { timeout: 20000 });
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
