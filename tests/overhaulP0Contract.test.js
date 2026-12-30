import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(path, 'utf8');

test('P0 fullscreen controls leave the viewport when idle but exit remains reachable', async () => {
  const css = await read('assets/css/quran.css');
  // (v5.17.388) The exit button's markup moved to views/mushafPlayer.js with the
  // fit door, because mushafReader.js has a hard line budget and the control is
  // worth a file. The contract is unchanged: the fullscreen surface still emits
  // an exit button with that class and that action.
  const reader =
    (await read('js/views/mushafReader.js')) + (await read('js/views/mushafPlayer.js'));
  const idle = css.slice(css.indexOf('body.mushaf-fs-idle .mushaf-fs-controls'));
  assert.match(idle, /opacity:\s*0;/);
  assert.match(idle, /visibility:\s*hidden;/);
  assert.match(idle, /translateY\(calc\(100%/);
  assert.match(css, /\.mushaf-fs-exit\s*\{/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*pointer-events:\s*auto;/);
  assert.match(reader, /class="icon-btn mushaf-fs-exit" data-action="mushaf-toggle-fullscreen"/);
});

test('P0 location denial has recovery guidance and manual city fallback', async () => {
  const handler = await read('js/app/handlers/location.js');
  const forms = await read('js/app/forms.js');
  const en = await read('js/core/i18n/en.js');
  const ar = await read('js/core/i18n/ar.js');
  assert.match(handler, /locationPermissionGuidanceHTML/);
  assert.match(handler, /select\[name="cityPreset"\]/);
  assert.match(forms, /name="cityPreset"/);
  assert.match(forms, /CITY_PRESETS/);
  for (const source of [en, ar]) {
    assert.match(source, /locationHelpTitle/);
    assert.match(source, /locationHelpStep1/);
    assert.match(source, /useManualLocation/);
  }
});

test('P0 Mushaf navigation routes only through the awaitable page-ready guard', async () => {
  const quran = await read('js/app/handlers/quran.js');
  const events = await read('js/app/events.js');
  assert.match(quran, /export async function navigateMushafPage/);
  assert.match(quran, /ensureMushafNavigationPages\(dest\)/);
  assert.match(quran, /mushafNavigationIntent/);
  assert.match(events, /navigateMushafPage\(toNext \? 'next' : 'prev'\)/);
  assert.match(events, /initMushafSwipe\(\)/);
  const swipe = await read('js/app/mushafSwipe.js');
  assert.match(swipe, /navigateMushafPage\(turn,/);
  assert.match(swipe, /ensureMushafNavigationPages\(dest\)/);
  assert.match(quran, /'mushaf-jump-page': async/);
  assert.match(quran, /ensureMushafNavigationPages\(dest\)/);
  assert.match(quran, /ensureMushafNavigationPages\(page\)/);
  const lazy = await read('js/app/lazyData.js');
  const modal = await read('js/ui/modal.js');
  assert.match(lazy, /invalidateLazyFetches/);
  assert.match(lazy, /getModalGeneration/);
  assert.match(modal, /export function getModalGeneration/);
});
