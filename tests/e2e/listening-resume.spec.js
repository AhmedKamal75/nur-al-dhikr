import { test, expect } from '@playwright/test';

/**
 * listening-resume.spec.js (C37) — "Continue listening" on Home.
 *
 * A recent, valid record shows one row; it never autoplays on launch; the
 * tap starts the recitation at the saved ayah. A stale or hostile record
 * shows nothing. Run in EN and AR.
 */
test.use({ viewport: { width: 390, height: 844 } });

// (v5.17.228) Two full app boots per test plus a latched tap. At CI's four
// workers the default 30s budget was hit during page.goto (2 of 3 runs at
// #130's head) while the same file passed serially. The budget is per-file;
// every assertion keeps its own timeout, so a real failure still fails.
test.setTimeout(60_000);

function seed({ lang, listening }) {
  return ({ lang: l, listening: rec }) => {
    const now = Date.now();
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: l, themeMode: 'light', reduceMotion: true },
        lastPosition: rec ? { listening: { ...rec, updatedAt: now - rec.ageMs } } : {},
      })
    );
  };
}

const HOUR = 3600 * 1000;

for (const lang of ['en', 'ar']) {
  test(`shows the row, never autoplays, and the tap resumes at the saved ayah (${lang})`, async ({
    page,
  }) => {
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    // verse audio is irrelevant here: keep the network out of it
    // (also the mp3quran hosts: when verse audio fails, the first-ayah fallback
    // in boot.js streams the full surah from there)
    await page.route(/everyayah|cdn\.islamic|verses?\/|mp3quran|quranicaudio/, (r) => r.abort());
    await page.addInitScript(seed({}), {
      lang,
      listening: { surah: 2, from: 3, ayah: 5, positionSec: 4, ageMs: HOUR },
    });
    await page.goto('./#/home');
    const row = page.locator('.panel--resume [data-action="surah-play"]');
    await expect(row).toBeVisible({ timeout: 20000 });
    await expect(row).toContainText('5');
    expect(
      await page.evaluate(async () => {
        const { store } = await import('/js/core/state.js');
        return store.getState().surahPlayback?.active === true;
      }),
      'nothing plays on launch'
    ).toBe(false);
    // Verse audio is aborted above, so playback starts at the saved ayah and
    // stops again on the first failed fetch: `active` is true for roughly
    // 0.1 to 0.5 seconds depending on load (meta fetches before the start).
    // Sampling with a poll can miss that window (it did, in CI), so latch the
    // FIRST occurrence from inside the page before the tap: the store state
    // and what the reader sees (the recitation bar's ayah counter).
    await page.evaluate(async () => {
      const { store } = await import('/js/core/state.js');
      window.__firstActive = null;
      window.__firstCounter = null;
      const seeCounter = (root) => {
        const el = root.querySelector?.('.player-bar--recite .player-bar__ayah-counter');
        if (el && window.__firstCounter === null) {
          window.__firstCounter = el.textContent.trim();
          // presence is not paint: record the rendered width too
          window.__firstCounterWidth = el.getBoundingClientRect().width;
        }
      };
      new MutationObserver((muts) => {
        for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) seeCounter(n);
      }).observe(document.body, { childList: true, subtree: true });
      seeCounter(document);
      store.subscribe(() => {
        const sp = store.getState().surahPlayback;
        if (sp?.active && window.__firstActive === null) {
          window.__firstActive = `${sp.surah}:${sp.ayah}`;
        }
      });
    });
    await row.click();
    await expect
      .poll(() => page.evaluate(() => window.__firstActive), { timeout: 20000 })
      .toBe('2:5');
    await expect
      .poll(() => page.evaluate(() => window.__firstCounter), { timeout: 20000 })
      .toBe('5 / 286');
    expect(
      await page.evaluate(() => window.__firstCounterWidth),
      'the counter is painted, not just in the DOM'
    ).toBeGreaterThan(0);
    expect(pageErrors).toEqual([]);
  });

  test(`a stale or hostile record shows no row (${lang})`, async ({ page }) => {
    for (const listening of [
      { surah: 2, from: 1, ayah: 5, positionSec: 0, ageMs: 30 * 24 * HOUR },
      { surah: 999, from: 1, ayah: 5, positionSec: 0, ageMs: HOUR },
    ]) {
      await page.addInitScript(seed({}), { lang, listening });
      await page.goto('./#/home');
      await expect(page.locator('.panel--resume')).toBeAttached({ timeout: 20000 });
      await expect(page.locator('[data-action="surah-play"][data-from]')).toHaveCount(0);
      await page.evaluate(() => localStorage.clear());
    }
  });
}
