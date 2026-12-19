/**
 * e2e/deep-link-during-prefetch.spec.js — GUARD, not a reproduction.
 *
 * A deep link to an ayah must land that ayah on screen even while the app is
 * warming its study corpus in the background. This is the scenario two releases
 * failed on: 5.17.293 reddened at phone-landscape and 5.17.295 at phone on
 * `reader-reveal-under-scroll-lock.spec.js`, and the trace of the second one
 * showed the reader at 2:285 with a "Downloading 721 files" toast over it — the
 * card had been resolved 32 times at viewport ratio 0 while the corpus
 * downloaded.
 *
 * It is a guard because it does not reproduce that failure here: it passes on a
 * quiet machine at 1x, 4x and 6x CPU throttle and with three throttled workers
 * in parallel. The CI artifact remains evidence of the state, not of the
 * sequence. Do not read a green run here as proof the sequence is understood.
 *
 * The prefetch is switched ON explicitly in this spec's seed, which is the
 * opposite of what every other spec wants; see fixtures.js for why that matters.
 */
import { test, expect } from './fixtures.js';

const AYAH = '#ayah-255';
const HASH = '#/quran/2?ay=255';
const NOTE = { '2:255': 'the throne verse' };

test('a deep link lands the verse while the corpus prefetch is running @geometry', async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 390, height: 844 });
  const cdp = await page.context().newCDPSession(page);
  // A loaded runner is the condition the failures happened under.
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.addInitScript(
    ({ ayahNotes }) => {
      localStorage.setItem(
        'nurAlDhikr:v2:state',
        JSON.stringify({
          settings: {
            language: 'en',
            themeMode: 'dark',
            reduceMotion: false,
            // Explicit, so the fixtures.js merge keeps it: this spec is the one
            // place that wants the background prefetch on.
            offlineEssentialsAuto: true,
          },
          ayahNotes,
        })
      );
    },
    { ayahNotes: NOTE }
  );
  await page.goto('#/home');
  await expect(page.locator('[data-action="open-palette"]')).toBeVisible({ timeout: 90000 });

  // The prefetch must actually be fetching before the deep link, or this is just
  // the quiet-page case that already passes. Counted from the network rather than
  // from the toast, because the toast is a rendering detail and the requests are
  // the thing that loads the runner.
  let corpusRequests = 0;
  page.on('request', (request) => {
    // Counted either way: the prefetch asks for the sibling .gz only when the
    // reader has opted into compressed downloads, and this guard is about the
    // corpus loading, not about which file name carries it.
    if (/\/data\/quran\/\d+\.json(\.gz)?$/.test(request.url())) corpusRequests += 1;
  });
  for (let i = 0; i < 60 && corpusRequests < 20; i += 1) await page.waitForTimeout(500);
  expect(corpusRequests, 'the corpus prefetch is running').toBeGreaterThan(19);

  await page.goto(HASH);
  await expect(page.locator(AYAH)).toBeVisible({ timeout: 30000 });
  await expect(page.locator(AYAH)).toBeInViewport({ timeout: 15000 });
  const top = await page.evaluate(() =>
    Math.round(document.getElementById('ayah-255').getBoundingClientRect().top)
  );
  expect(top, 'the verse card sits near the top of the viewport').toBeLessThan(200);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
});
