import { test, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import {
  installC42Probe,
  reportC42Probe,
  markTap,
  startStampHistory,
  stampHistory,
} from './c42-probe.js';

/**
 * (v5.17.253, C42) the recently-listened list and the saved second.
 *
 * The list lives on the audio view, where the approved scope put it: a
 * bounded, newest-first set of the places the reader stopped at, each
 * carrying its own saved second. Home keeps the single Continue listening
 * head row and nothing else, so the third test pins that shape down.
 */
test.use({ viewport: { width: 390, height: 844 } });

function seedList() {
  return ({ records }) => {
    const now = Date.now();
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', themeMode: 'light', reduceMotion: true },
        lastPosition: {
          listening: records.map((r, i) => ({ ...r, updatedAt: now - (i + 1) * 60_000 })),
        },
      })
    );
  };
}

test('the audio view lists the recent places, newest first, each with its saved second', async ({
  page,
}, testInfo) => {
  await installC42Probe(page);
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  await page.route(/everyayah|cdn\.islamic|verses?\/|mp3quran|quranicaudio/, (r) => r.abort());
  await page.addInitScript(seedList(), {
    records: [
      { surah: 2, from: 1, ayah: 5, positionSec: 4 },
      { surah: 3, from: 1, ayah: 9, positionSec: 12 },
      { surah: 4, from: 1, ayah: 2, positionSec: 0 },
    ],
  });
  await page.goto('./#/audio');
  const panel = page.locator('.panel--recent');
  await expect(panel).toContainText(/Recently listened/i, { timeout: 20000 });
  const rows = panel.locator('[data-action="surah-play"]');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toHaveAttribute('data-surah', '2');
  await expect(rows.nth(0)).toHaveAttribute('data-position', '4');
  await expect(rows.nth(1)).toHaveAttribute('data-surah', '3');
  await expect(rows.nth(1)).toHaveAttribute('data-position', '12');
  await expect(rows.nth(2)).toHaveAttribute('data-surah', '4');
  await expect(rows.nth(2)).not.toHaveAttribute('data-position', /.+/);
  expect(
    await page.evaluate(async () => {
      const { store } = await import('/js/core/state.js');
      return store.getState().surahPlayback?.active === true;
    }),
    'the list never autoplays'
  ).toBe(false);
  expect(pageErrors).toEqual([]);
  // B167 probe: prints on green too, so a pass shows the fetch state it passed in.
  await reportC42Probe(page, testInfo, 'list-rendered');
});

test('tapping a listed place on the audio view starts its surah at that ayah', async ({
  page,
}, testInfo) => {
  await installC42Probe(page);
  await page.route(/everyayah|cdn\.islamic|verses?\/|mp3quran|quranicaudio/, (r) => r.abort());
  await page.addInitScript(seedList(), {
    records: [
      { surah: 2, from: 1, ayah: 5, positionSec: 4 },
      { surah: 3, from: 1, ayah: 9, positionSec: 12 },
    ],
  });
  await page.goto('./#/audio');
  const second = page.locator('.panel--recent [data-action="surah-play"]').nth(1);
  await expect(second).toHaveAttribute('data-surah', '3', { timeout: 20000 });
  // The session this tap starts is torn down within a few hundred milliseconds
  // because the audio CDN is aborted on purpose above, so asking what the stamp
  // IS at one instant samples a window that can be missed. Record it from the
  // moment of the tap and ask what it ever was.
  await startStampHistory(page);
  await second.click();
  await markTap(page);
  let history = [];
  try {
    await expect
      .poll(
        async () => {
          history = await stampHistory(page);
          return history.includes('3:9:true');
        },
        { timeout: 10000, intervals: [50, 100, 200] }
      )
      .toBe(true);
    // Not "something happened": the recorded history must contain this exact
    // surah and ayah, which is the tap being accepted and the engine starting.
    assert.ok(
      history.includes('3:9:true'),
      `the tap must start 3:9 with the session live; recorded history was ${JSON.stringify(history)}`
    );
  } finally {
    // The probe speaks on both outcomes: a red names what the stamp was
    // waiting on, a green shows how much room the tap had.
    await reportC42Probe(page, testInfo, 'after-tap');
  }
});

test('a cold Home names the surah on the listening row, not its number', async ({
  page,
}, testInfo) => {
  await installC42Probe(page);
  await page.route(/everyayah|cdn\.islamic|mp3quran|quranicaudio/, (r) => r.abort());
  await page.addInitScript(seedList(), {
    records: [{ surah: 2, from: 1, ayah: 5, positionSec: 4 }],
  });
  // straight to Home: nothing else in the session has opened the reader, so
  // the name can only come from the meta this view warms for itself.
  await page.goto('./#/home');
  const row = page.locator('.panel--resume [data-action="surah-play"]');
  await expect(row).toContainText(/Al-Baqarah/, { timeout: 20000 });
  await expect(row).toContainText(/ayah\u00a05/i);
  await expect(row).not.toContainText(/Surah 2/);
});

test('Home keeps the head row alone, however long the list is', async ({ page }) => {
  await page.route(/everyayah|cdn\.islamic|verses?\/|mp3quran|quranicaudio/, (r) => r.abort());
  await page.addInitScript(seedList(), {
    records: [
      { surah: 2, from: 1, ayah: 5, positionSec: 4 },
      { surah: 3, from: 1, ayah: 9, positionSec: 12 },
      { surah: 4, from: 1, ayah: 2, positionSec: 0 },
      { surah: 5, from: 1, ayah: 3, positionSec: 7 },
    ],
  });
  await page.goto('./#/home');
  const rows = page.locator('.panel--resume [data-action="surah-play"]');
  await expect(rows).toHaveCount(1, { timeout: 20000 });
  await expect(rows.nth(0)).toHaveAttribute('data-surah', '2');
  await expect(rows.nth(0)).toHaveAttribute('data-position', '4');
  await expect(page.locator('.panel--resume')).not.toContainText(/Recently listened/i);
});
