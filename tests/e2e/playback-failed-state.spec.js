import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

/**
 * playback-failed-state.spec.js (v5.17.225) — when "Playback failed" is on
 * screen the store must say stopped, and Retry with a working file must reach
 * playing. Before the fix the failed element's own unwind reported "playing"
 * right after the error handler had reverted it, so the toast sat over a
 * store (and bar) that still claimed playback.
 */
test.use({ viewport: { width: 390, height: 844 } });

const SILENCE = readFileSync(new URL('./fixtures/silence-120s.mp3', import.meta.url));
const AUDIO_HOSTS = /everyayah|cdn\.islamic|verses?\/|mp3quran|quranicaudio/;

test('after Playback failed the store is stopped; Retry with a working file plays', async ({
  page,
}) => {
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  await page.route(AUDIO_HOSTS, (r) => r.abort());
  await page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', themeMode: 'light', reduceMotion: true },
        lastPosition: {
          listening: {
            surah: 2,
            from: 3,
            ayah: 5,
            positionSec: 4,
            updatedAt: Date.now() - 3600000,
          },
        },
      })
    );
  });
  await page.goto('./#/home');
  const row = page.locator('.panel--resume [data-action="surah-play"]');
  await expect(row).toBeVisible({ timeout: 20000 });
  await row.click();

  const failed = page.locator('.toast', { hasText: /Playback failed/ });
  await expect(failed).toBeVisible({ timeout: 20000 });
  // The flip-back used to land a few ms after the toast: give it room, then
  // assert the settled state while the toast is still up.
  await page.waitForTimeout(1200);
  await expect(failed).toBeVisible();
  const playing = () =>
    page.evaluate(async () => {
      const { store } = await import('/js/core/state.js');
      return store.getState().player.playing;
    });
  expect(await playing(), 'store must be stopped while Playback failed is shown').toBe(false);

  // the file now loads: Retry must reach playing
  await page.unroute(AUDIO_HOSTS);
  await page.route(AUDIO_HOSTS, (r) =>
    r.fulfill({ status: 200, contentType: 'audio/mpeg', body: SILENCE })
  );
  await failed.getByRole('button', { name: /Retry/ }).click();
  await expect.poll(playing, { timeout: 20000 }).toBe(true);
  expect(pageErrors).toEqual([]);
});

test('the bar Play restarts a track whose load failed', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  await page.route(AUDIO_HOSTS, (r) => r.abort());
  await page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', themeMode: 'light', reduceMotion: true },
        lastPosition: {
          listening: {
            surah: 2,
            from: 3,
            ayah: 5,
            positionSec: 4,
            updatedAt: Date.now() - 3600000,
          },
        },
      })
    );
  });
  await page.goto('./#/home');
  const row = page.locator('.panel--resume [data-action="surah-play"]');
  await expect(row).toBeVisible({ timeout: 20000 });
  await row.click();
  const failed = page.locator('.toast', { hasText: /Playback failed/ });
  await expect(failed).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(1200);
  const playing = () =>
    page.evaluate(async () => {
      const { store } = await import('/js/core/state.js');
      return store.getState().player.playing;
    });
  expect(await playing(), 'the failed load left the store stopped').toBe(false);

  // (v5.17.227) The file now loads, and the reader taps the BAR's Play — not
  // the toast's Retry. On the dead element that tap used to do nothing at all.
  await page.unroute(AUDIO_HOSTS);
  await page.route(AUDIO_HOSTS, (r) =>
    r.fulfill({ status: 200, contentType: 'audio/mpeg', body: SILENCE })
  );
  await page.locator('.player-bar .player-bar__play').click();
  await expect.poll(playing, { timeout: 20000 }).toBe(true);
  expect(pageErrors).toEqual([]);
});
