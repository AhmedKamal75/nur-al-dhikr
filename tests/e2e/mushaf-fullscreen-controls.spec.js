/**
 * mushaf-fullscreen-controls.spec.js — a recitation on the fullscreen book always has controls on screen.
 *
 * (2026-12-31, Main) The reader who starts a recitation on the fullscreen book could neither pause it,
 * skip it nor stop it without leaving the view: the windowed player bar is display:none there by design
 * (assets/css/layout.css:1018), the pill exception needs .player-bar--min (assets/css/components.css:2448),
 * and the fullscreen console's own controls never reached the DOM. This spec starts a session with a
 * trusted click and then walks the ways a reader changes its shape - the page's play button, minimize,
 * restore - and demands, at every stop, a visible pause or stop control and a visible next control.
 *
 * A SYNTHETIC el.click() INSIDE evaluate IS NOT A USER GESTURE: it starts no session, and every surface
 * then looks absent for a reason that has nothing to do with the app. Playwright's own click is used
 * here for that reason, and it is why this was invisible for weeks.
 */
import { test, expect } from './fixtures.js';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const VISIBLE = `(sel) => {
  const el = document.querySelector(sel);
  if (!el) return false;
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
}`;

const PAUSE = ['[data-action="recite-pause-toggle"]', '[data-action="player-toggle"]'];
const STOP = ['[data-action="recite-stop"]', '[data-action="player-close"]'];
const NEXT = ['[data-action="recite-ayah-next"]', '[data-action="player-next"]'];

async function anyVisible(page, selectors) {
  const flags = await page.evaluate(
    ([sels, fn]) => {
      // eslint-disable-next-line no-eval
      const visible = eval(fn);
      return sels.map((s) => visible(s));
    },
    [selectors, VISIBLE]
  );
  return flags.some(Boolean);
}

async function expectControls(page, where, { next: wantNext = true } = {}) {
  const pause = await anyVisible(page, [...PAUSE, ...STOP]);
  const next = await anyVisible(page, NEXT);
  const dump = await page.evaluate(async () => {
    const { store } = await import('/js/core/state/store.js');
    const s = store.getState();
    const bar = document.getElementById('playerbar');
    return {
      playerMin: s.ui?.playerMin ?? null,
      reciteActive: s.surahPlayback?.active ?? null,
      playing: s.player?.playing ?? null,
      barClasses: bar ? bar.className : 'no-bar',
      barDisplay: bar ? getComputedStyle(bar).display : 'no-bar',
    };
  });
  // eslint-disable-next-line no-console
  console.log(`CONTROLS ${where} ` + JSON.stringify({ pause, next, ...dump }));
  expect(pause, `no visible pause or stop control ${where}: ${JSON.stringify(dump)}`).toBe(true);
  // The minimized pill is deliberately slim (play/pause, restore, quit): next is one tap away, so the
  // demand there is that the way back exists, not that every control survives the minimization.
  if (wantNext) {
    expect(next, `no visible next control ${where}: ${JSON.stringify(dump)}`).toBe(true);
  } else {
    const restore = await anyVisible(page, ['#playerbar [data-action="player-min-toggle"]']);
    expect(restore, `the pill has no restore control ${where}: ${JSON.stringify(dump)}`).toBe(true);
  }
}

test('a session started on the fullscreen book keeps controls through minimize and restore', async ({
  page,
}) => {
  await page.goto('/#/mushaf?p=2');
  await page.waitForSelector('.mushaf-page-wrap');
  await page.waitForTimeout(2000);
  expect(await page.evaluate(() => document.body.classList.contains('is-mushaf-fullscreen'))).toBe(
    true
  );

  await page.locator('[data-action="surah-play"]').first().click();
  await page.waitForTimeout(2000);
  await expectControls(page, 'after start');

  // the reader minimizes: the console yields and the pill takes over.
  const min = page.locator('.mushaf-fs-console [data-action="player-min-toggle"]').first();
  if (await min.count()) {
    await min.click();
    await page.waitForTimeout(1200);
    await expectControls(page, 'after minimize', { next: false });

    const restore = page.locator('#playerbar [data-action="player-min-toggle"]').first();
    if (await restore.count()) {
      await restore.click();
      await page.waitForTimeout(1200);
      await expectControls(page, 'after restore');
    }
  }

  // and it ends: nothing is left playing with no way out.
  const stop = page.locator('[data-action="recite-stop"], [data-action="player-close"]').first();
  if (await stop.count()) {
    await stop.click();
    await page.waitForTimeout(800);
    const left = await page.evaluate(async () => {
      const { store } = await import('/js/core/state/store.js');
      const s = store.getState();
      return { active: s.surahPlayback?.active === true, playing: s.player?.playing === true };
    });
    // eslint-disable-next-line no-console
    console.log('CONTROLS after stop ' + JSON.stringify(left));
    expect(left.active || left.playing, 'the session kept running after stop').toBe(false);
  }
});
