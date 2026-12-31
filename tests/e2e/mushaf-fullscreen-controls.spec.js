/**
 * mushaf-fullscreen-controls.spec.js — a recitation on the fullscreen book always has controls on screen.
 *
 * (2026-12-31, Main) The reader who starts a recitation on the fullscreen book could neither pause it,
 * skip it nor stop it without leaving the view: the windowed player bar is display:none there by
 * design (assets/css/layout.css:1018), the pill exception needs .player-bar--min
 * (assets/css/components.css:2448), and the fullscreen console's own controls never reached the DOM.
 * The cause was the render key: the console reads the player, the minimized flag and the settings the
 * page draws, and none of it was in the key, so the pass that would have mounted them was skipped.
 *
 * EVERY STAGE IS ASSERTED, NOT GUARDED. An earlier version wrapped minimize, restore and stop in
 * `if (await control.count())`, which meant a head with no restore control skipped the stage and
 * passed - the same shape as a test that asserts a feature exists instead of that it works. The
 * session is also asserted to have STARTED before any of it, so a head that starts nothing cannot
 * pass by having nothing to strand.
 *
 * A SYNTHETIC el.click() INSIDE evaluate IS NOT A USER GESTURE: it starts no session, and every
 * surface then looks absent for a reason that has nothing to do with the app. Playwright's own click
 * is used throughout, and that harness detail is why this was invisible for weeks.
 */
import { test, expect } from './fixtures.js';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

async function visibleCount(page, selectors) {
  return page.evaluate((sels) => {
    const visible = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
    };
    return sels.filter(visible).length;
  }, selectors);
}

async function sessionState(page) {
  return page.evaluate(async () => {
    const { store } = await import('/js/core/state/store.js');
    const s = store.getState();
    return {
      reciteActive: s.surahPlayback?.active === true,
      playing: s.player?.playing === true,
      playerMin: s.ui?.playerMin ?? null,
    };
  });
}

async function expectControls(page, where, { next: wantNext }) {
  const pause = await visibleCount(page, [
    '[data-action="recite-pause-toggle"]',
    '[data-action="player-toggle"]',
    '[data-action="recite-stop"]',
    '[data-action="player-close"]',
  ]);
  const next = await visibleCount(page, [
    '[data-action="recite-ayah-next"]',
    '[data-action="player-next"]',
  ]);
  const restore = await visibleCount(page, ['#playerbar [data-action="player-min-toggle"]']);
  const dump = { pause, next, restore, ...(await sessionState(page)) };
  // eslint-disable-next-line no-console
  console.log(`CONTROLS ${where} ` + JSON.stringify(dump));
  expect(
    pause,
    `no visible pause or stop control ${where}: ${JSON.stringify(dump)}`
  ).toBeGreaterThan(0);
  if (wantNext) {
    // The console: pause, next and a way out.
    expect(next, `no visible next control ${where}: ${JSON.stringify(dump)}`).toBeGreaterThan(0);
  } else {
    // The minimized pill is deliberately slim - play/pause, restore, quit - so the demand is that
    // the way back exists. Next is one tap away once the console is restored, which is the next stage.
    expect(restore, `the pill has no restore control ${where}: ${JSON.stringify(dump)}`).toBe(1);
  }
}

test('a session started on the fullscreen book keeps controls through minimize, restore and stop', async ({
  page,
}) => {
  await page.goto('/#/mushaf?p=2');
  await page.waitForSelector('.mushaf-page-wrap');
  await page.waitForTimeout(2000);
  expect(await page.evaluate(() => document.body.classList.contains('is-mushaf-fullscreen'))).toBe(
    true
  );

  // A real click, and the session must actually start: without this, every assertion below could
  // pass on a page that never started anything.
  await page.locator('[data-action="surah-play"]').first().click();
  await page.waitForTimeout(2000);
  const started = await sessionState(page);
  expect(started.reciteActive || started.playing, 'the trusted click started no session').toBe(
    true
  );
  await expectControls(page, 'after start', { next: true });

  // minimize: the console yields and the pill takes over.
  const min = page.locator('.mushaf-fs-console [data-action="player-min-toggle"]');
  expect(await min.count(), 'the console has no minimize control').toBeGreaterThan(0);
  await min.first().click();
  await page.waitForTimeout(1200);
  await expectControls(page, 'after minimize', { next: false });

  // restore: the console comes back with next.
  const restore = page.locator('#playerbar [data-action="player-min-toggle"]');
  expect(await restore.count(), 'the pill has no restore control').toBeGreaterThan(0);
  await restore.first().click();
  await page.waitForTimeout(1200);
  await expectControls(page, 'after restore', { next: true });

  // and it ends: nothing keeps playing with no way out.
  const stop = page.locator('[data-action="recite-stop"], [data-action="player-close"]').first();
  expect(await stop.count(), 'no stop control to end the session with').toBeGreaterThan(0);
  await stop.click();
  await page.waitForTimeout(800);
  const left = await sessionState(page);
  // eslint-disable-next-line no-console
  console.log('CONTROLS after stop ' + JSON.stringify(left));
  expect(left.reciteActive || left.playing, 'the session kept running after stop').toBe(false);
});
