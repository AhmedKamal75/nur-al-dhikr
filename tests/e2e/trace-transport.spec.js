import { test, expect } from '@playwright/test';

/**
 * (2026-12-30, the transport head) THE ARRIVAL TEST, and it is the mechanism rather than a
 * promise: a line written in the WORKER thread arrives in the page's ring, and the page
 * reading only its own snapshot reports that channel as arrived.
 *
 * It fails for the right reason: the assertion is not "the ring has a line" - the page
 * writes plenty of its own - but that the line carries source=channel and the channel's id,
 * which only a line that travelled over the transport with this session's token can.
 *
 * Mutants it must catch (each run by hand and shown red before this head was reported):
 *   - the worker stops reporting: no channel line, and the panel names the channel as not
 *     arrived;
 *   - the ring drops an arrived line: the same;
 *   - the page writes a line carrying the worker's NAME itself: the ring refuses it without
 *     this session's token, so the channel still reads not arrived.
 */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
test.setTimeout(120000);

test('a line written in the worker arrives in the page ring', async ({ page }) => {
  await page.goto('#/settings');
  await page.waitForSelector('#settings-sec-developer', { timeout: 25000 });
  // The log on, the way a reader turns it on.
  await page.evaluate(() => window.__nurPerf.setVerbose(true));

  const before = await page.evaluate(
    () => window.__nurPerf.snapshot().entries.filter((e) => e.source === 'channel').length
  );
  expect(before, 'nothing from a channel before the worker runs').toBe(0);

  // The real worker, through the real path the app uses, with the token boot handed it.
  await page.evaluate(async () => {
    const mod = await import('/js/core/jsonParseWorker.js');
    const big = JSON.stringify({ rows: Array.from({ length: 4000 }, (_, i) => ({ i })) });
    await mod.parseTextOffThread(big);
  });
  await page.waitForTimeout(800);

  const after = await page.evaluate(() => {
    const snapshot = window.__nurPerf.snapshot();
    return {
      channelLines: snapshot.entries.filter((e) => e.source === 'channel'),
      hasToken: snapshot.entries.some((e) => e.token !== undefined),
    };
  });
  expect(after.channelLines.length, 'the worker line arrived').toBeGreaterThan(0);
  expect(after.channelLines[0].channel).toBe('worker');
  expect(after.channelLines[0].name).toBe('jsonParse');
  expect(after.channelLines[0].ms).toBeGreaterThanOrEqual(0);
  expect(after.hasToken, 'the session token is not stored in the ring').toBe(false);

  // And the panel, reading only the ring, says the worker arrived.
  await page.evaluate(() => document.querySelector('[data-action="debug-open"]').click());
  await page.waitForSelector('[data-debug-channels]', { timeout: 10000 });
  const state = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-debug-channels] .debug-panel__channel')];
    return rows.map((row) => row.textContent.replace(/\s+/g, ' ').trim());
  });
  expect(state.join(' | ')).toMatch(/worker\s*arrived/);
  expect(state.join(' | ')).toMatch(/service worker\s*not arrived/);
});
