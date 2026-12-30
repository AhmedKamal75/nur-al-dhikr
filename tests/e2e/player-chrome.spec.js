/**
 * e2e/player-chrome.spec.js — (v5.12.0) one player, every side: minimize /
 * restore keeps the session, Space / arrows / M drive it, and the bar
 * fades after 5s idle and returns on activity.
 */
import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures.js';

/**
 * A real, decodable silent MP3 keeps this chrome test independent of
 * third-party CDN uptime. It exercises the real media element and state
 * machine without embedding or playing Qur'an audio as test data. It MUST
 * be a genuine MP3: Chromium sniffs and plays WAV bytes served against an
 * .mp3 URL, but Firefox rejects them (MEDIA_ERR_DECODE), which collapses
 * the session for engine-specific reasons unrelated to the chrome contract.
 * Fixture: tests/e2e/fixtures/silence-120s.mp3 (ffmpeg anullsrc, 16kbps mono).
 */
const SILENT_MP3 = readFileSync(new URL('./fixtures/silence-120s.mp3', import.meta.url));

test('player chrome: minimize, keys, idle fade keep one session', async ({ page }) => {
  // (v5.17.2, matrix) fixed sleeps alone total ~9s plus long polls; triple
  // the budget for loaded matrix workers. Assertions unchanged.
  test.slow();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  // The chrome contract should not fail because a public streaming mirror
  // is down, CORS changes, or a CI browser cannot reach the CDN. Fulfill only
  // the known verse-audio hosts with silence; all app/data requests are real.
  const fulfillSilentMedia = (route) =>
    route.fulfill({
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store',
      },
      body: SILENT_MP3,
    });
  // (2026-12-29) THE STUB MISSED THE PATH THE APP ACTUALLY REQUESTS. Verse audio
  // is `cdn.islamic.network/quran/audio/…`; full-surah playback is
  // `cdn.islamic.network/quran/audio-surah/…` - a sibling segment the `audio/**`
  // glob does not match, so the surah request escaped to the real network and, on
  // a runner that could not reach it in time, no session started: this spec and
  // two others failed on `.player-bar--recite` being hidden after twenty seconds,
  // on every run, on heads from before 5.17.381. The app is fine; the stub was
  // looking at the wrong URL. Found 29 December.
  await page.route('https://cdn.islamic.network/quran/audio/**', fulfillSilentMedia);
  await page.route('https://cdn.islamic.network/quran/audio-surah/**', fulfillSilentMedia);
  await page.route('https://everyayah.com/data/**', fulfillSilentMedia);

  await page.goto('#/mushaf?page=2');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  await page.waitForTimeout(3000);
  const play = page.locator('[data-action="surah-play"][data-surah="2"]').first();
  await expect(play, 'the intended surah-play control is present').toBeVisible({
    timeout: 20000,
  });
  // Use real browser input: element.click() from page.evaluate() does not
  // grant transient user activation in Firefox/WebKit and media.play() may
  // be rejected, causing the correctly-failed session UI to disappear.
  await play.click();
  await expect(page.locator('.player-bar--recite')).toBeVisible({ timeout: 20000 });

  // Minimize → slim pill, session untouched.
  await page.locator('.player-bar--recite [data-action="player-min-toggle"]').first().click();
  await expect(page.locator('.player-bar--min')).toBeVisible({ timeout: 10000 });
  // Restore → full console back.
  await page.locator('.player-bar--min [data-action="player-min-toggle"]').click();
  await expect(page.locator('.player-bar--recite')).toBeVisible({ timeout: 10000 });

  // Drop focus to the page body so Space reaches the player drills, not
  // a focused control (which keeps its native activate, by design).
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  const counter = page.locator('.player-bar__ayah-counter').first();
  const before = await counter.textContent();
  // Space pauses and resumes.
  await page.keyboard.press(' ');
  await expect(
    page.locator('.player-bar--recite [data-action="recite-pause-toggle"]').first()
  ).toHaveAttribute('aria-label', /Play|تشغيل/, { timeout: 10000 });
  await page.keyboard.press(' ');
  // ArrowLeft steps to the next ayah (mushaf order).
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => counter.textContent(), { timeout: 15000 }).not.toBe(before);
  // M mutes (chip presses in).
  await page.keyboard.press('m');
  await expect(page.locator('[data-action="audio-mute-toggle"]').first()).toHaveAttribute(
    'aria-pressed',
    'true',
    { timeout: 10000 }
  );
  await page.keyboard.press('m');

  // Idle fade: 5s of quiet dims the bar; motion wakes it.
  await page.waitForTimeout(5600);
  await expect(page.locator('body.player-idle')).toBeAttached({ timeout: 5000 });
  await page.mouse.move(300, 300);
  await expect(page.locator('body.player-idle')).toHaveCount(0, { timeout: 5000 });
  expect(pageErrors).toEqual([]);
});

// (v5.17.210) closing a MINIMIZED player clears the flag: the next
// session opens with the full console, not the pill — playerMin mirrors
// chrome around live audio, and dead audio has nothing to minimize.
test('player chrome: close while minimized, then a fresh session opens full', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  const fulfillSilentMedia = (route) =>
    route.fulfill({
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store',
      },
      body: SILENT_MP3,
    });
  await page.route('https://cdn.islamic.network/quran/audio/**', fulfillSilentMedia);
  await page.route('https://everyayah.com/data/**', fulfillSilentMedia);

  await page.goto('#/mushaf?page=2');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  await page.waitForTimeout(3000);
  const play = page.locator('[data-action="surah-play"][data-surah="2"]').first();
  await expect(play, 'the intended surah-play control is present').toBeVisible({
    timeout: 20000,
  });
  await play.click();
  // (2026-12-30) FULLSCREEN ROUTE, FULLSCREEN CONSOLE. The windowed
  // `.player-bar--recite` is display:none on this route by design (c9e45f3f,
  // "the page is the landing state"); the chrome a reader gets is the fs console.
  // This test is about the SESSION surviving minimize/close/navigate, not about
  // which bar draws it.
  await expect(page.locator('.mushaf-fs-console')).toBeVisible({ timeout: 20000 });

  // Minimize, then close from the pill.
  await page.locator('.mushaf-fs-console [data-action="player-min-toggle"]').first().click();
  await expect(page.locator('.player-bar--min')).toBeVisible({ timeout: 10000 });
  await page.locator('.player-bar--min [data-action="recite-stop"]').first().click();
  await expect(page.locator('.player-bar--min')).toHaveCount(0, { timeout: 10000 });

  // A page turn must not resurrect anything (close-then-navigate).
  await page.goto('#/home');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  await expect(page.locator('.player-bar--min')).toHaveCount(0);

  // A fresh session opens with the full console, not the pill.
  await page.goto('#/mushaf?page=2');
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  await page.waitForTimeout(1500);
  await page.locator('[data-action="surah-play"][data-surah="2"]').first().click();
  await expect(page.locator('.mushaf-fs-console')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('.player-bar--min')).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
