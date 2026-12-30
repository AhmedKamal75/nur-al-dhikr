/**
 * e2e/player-chrome.spec.js — (v5.12.0) one player, every side: minimize /
 * restore keeps the session, Space / arrows / M drive it, and the chrome
 * fades after a few seconds of quiet and comes back on the reader's gesture.
 *
 * (2026-12-30) REWRITTEN FOR THE FULLSCREEN ROUTE, and this is a change to what
 * the test measures, so it is stated rather than buried. The mushaf has landed
 * in fullscreen since c9e45f3f ("the page is the landing state"), and in that
 * mode the windowed `.player-bar--recite` is `display:none !important` by
 * design (layout.css) while the chrome a reader actually gets is
 * `.mushaf-fs-console`. The old body asserted the windowed bar, its
 * `body.player-idle` fade class, and a mouse move as the way back — three
 * things that are not true on this route. What replaces them is what a reader
 * on this route has:
 *
 *   - the console `.mushaf-fs-console`, which carries the same session controls;
 *   - the fade class `body.mushaf-fs-idle`, which is the fullscreen fade;
 *   - the handle `[data-action="mushaf-reveal-chrome"]` as the way back. It is
 *     the route the app documents and the one that works for a thumb and a
 *     mouse alike. A bare mouse move is NOT asserted here: it is meant to
 *     reveal (events.js says so in a comment) but it does not, because
 *     `chromeActivity` skips any event whose target is a verse glyph and the
 *     glyphs cover the page. That is an open app fault with its own ticket, and
 *     player-fs-min.spec.js is the spec that reports it. Asserting it here as
 *     well would double the report and hide which spec is doing the reporting.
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
  // The reader's way in: the handle in the furniture, which is drawn even while
  // the rest of the chrome is faded. Measured at 1280x720: one click on it takes
  // the controls from `visibility:hidden` to visible on the next frame.
  const handle = page.locator('[data-action="mushaf-reveal-chrome"]').first();
  await expect(handle, 'the fullscreen handle is drawn').toBeAttached({ timeout: 15000 });
  await handle.click();

  const play = page.locator('[data-action="surah-play"][data-surah="2"]').first();
  await expect(play, 'the intended surah-play control is present').toBeVisible({
    timeout: 20000,
  });
  // Use real browser input: element.click() from page.evaluate() does not
  // grant transient user activation in Firefox/WebKit and media.play() may
  // be rejected, causing the correctly-failed session UI to disappear.
  await play.click();
  const fsConsole = page.locator('.mushaf-fs-console').first();
  await expect(fsConsole, 'the fullscreen console is the chrome on this route').toBeVisible({
    timeout: 20000,
  });

  // Minimize → slim pill, session untouched.
  await fsConsole.locator('[data-action="player-min-toggle"]').first().click();
  await expect(page.locator('.player-bar--min')).toBeVisible({ timeout: 10000 });
  // Restore → full console back.
  await page.locator('.player-bar--min [data-action="player-min-toggle"]').click();
  await expect(fsConsole).toBeVisible({ timeout: 10000 });

  // Drop focus to the page body so Space reaches the player drills, not
  // a focused control (which keeps its native activate, by design).
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  const counter = fsConsole.locator('.rec-console-count').first();
  const before = (await counter.textContent())?.trim();
  // Space pauses and resumes.
  await page.keyboard.press(' ');
  await expect(fsConsole.locator('[data-action="recite-pause-toggle"]').first()).toHaveAttribute(
    'aria-label',
    /Play|تشغيل/,
    { timeout: 10000 }
  );
  await page.keyboard.press(' ');
  // ArrowLeft steps to the next ayah (mushaf order), and the console's own
  // counter is where a reader sees it.
  await page.keyboard.press('ArrowLeft');
  await expect
    .poll(async () => (await counter.textContent())?.trim(), { timeout: 15000 })
    .not.toBe(before);
  // M mutes (chip presses in). The chip itself lives in the console's "more"
  // group on this route, so its state is asserted rather than its box.
  await page.keyboard.press('m');
  await expect(page.locator('[data-action="audio-mute-toggle"]').first()).toHaveAttribute(
    'aria-pressed',
    'true',
    { timeout: 10000 }
  );
  await page.keyboard.press('m');

  // Idle fade: quiet fades the chrome to `mushaf-fs-idle`; the handle wakes it.
  await page.waitForTimeout(6000);
  await expect(page.locator('body.mushaf-fs-idle')).toBeAttached({ timeout: 5000 });
  await handle.click();
  await expect(page.locator('body.mushaf-fs-idle')).toHaveCount(0, { timeout: 5000 });
  await expect(fsConsole).toBeVisible({ timeout: 5000 });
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
