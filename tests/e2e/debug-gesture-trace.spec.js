/**
 * The instrument records the gesture it exists for.
 *
 * The reviewer proved the old guard dead: the recording was deleted from
 * mushafSwipe.js, the name left in a comment, and eight of eight tests passed,
 * because the test read the file's text instead of driving the code. This spec
 * drives a real touch drag and reads the app's own snapshot - the same record
 * the panel shows and the reader exports.
 */
import { test, expect } from './fixtures.js';

test('a real drag is recorded by the app, with the four parts and the app as source @state', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('#/mushaf?page=4');
  await expect(page.locator('.mushaf-book')).toBeVisible({ timeout: 20000 });
  await page.evaluate(async () => {
    const { ensureMushafNavigationPages } = await import('/js/app/lazyData.js');
    await ensureMushafNavigationPages(3);
    await ensureMushafNavigationPages(5);
  });
  // The instrument installs at boot, before the app does anything else.
  await expect
    .poll(async () => page.evaluate(() => typeof window.__nurPerf?.snapshot === 'function'), {
      timeout: 10000,
    })
    .toBe(true);
  // (2026-12-30) THE RING KEEPS SLOW WORK, NOT ALL WORK. A first move that is
  // fast is exactly what 5.17.393 set out to produce, and a fast mark is not
  // kept unless the record is verbose: the spec was asking the instrument for a
  // number it only stores above 100ms. The switch is turned on here, so the four
  // parts are recorded whether the gesture is slow or quick; the assertions are
  // unchanged.
  await page.evaluate(() => {
    window.__nurPerf.setVerbose(true);
    window.__nurPerf.reset();
  });

  const client = await page.context().newCDPSession(page);
  const y = 420;
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: 80, y }],
  });
  for (const x of [100, 140, 180, 220]) {
    await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    await page.waitForTimeout(40);
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(1500);

  const snapshot = await page.evaluate(() => window.__nurPerf.snapshot());
  const names = snapshot.entries.map((entry) => entry.name);
  for (const name of [
    'mushafSwipe.firstMove',
    'mushafSwipe.surfaces',
    'mushafSwipe.paint',
    'mushafSwipe.commit',
  ]) {
    expect(names, `the app recorded ${name}`).toContain(name);
  }
  const firstMove = snapshot.entries.find((entry) => entry.name === 'mushafSwipe.firstMove');
  expect(firstMove.source, 'recorded by the app, not by the harness').toBe('app');
  expect(firstMove.ms).toBeGreaterThan(0);
  expect(firstMove.page).toBe(4);
  // And the snapshot is where a reader's numbers come from, so the slowest
  // operation is there even if its entry has rotated out of the ring.
  expect(snapshot.slowest).toBeTruthy();
});
