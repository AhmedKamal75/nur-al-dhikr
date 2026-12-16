/**
 * tests/c76-offline-compressed-confirm.test.js — C76.
 *
 * "Store downloads compressed" used to clear the reader's downloaded study
 * text the instant it was touched, with no confirmation and nothing to undo.
 * These pin the decision that guards it, the probe that decides whether there
 * is anything to lose (and that a probe which cannot run asks rather than
 * assumes), the flip's own effects, and the switch's disabled state during a
 * batch.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { actions, store } from '../js/core/state.js';
import { initialState } from '../js/core/state/initial.js';
import {
  applyCompressedMode,
  changeHandlers,
  compressedModeDecision,
  downloadedTextPresent,
} from '../js/app/handlers/offline.js';
import { renderOffline } from '../js/views/offline.js';
import { dataCacheName } from './helpers/dataCacheName.mjs';

function stubCaches(map) {
  const deleted = [];
  globalThis.caches = {
    keys: async () => Object.keys(map),
    open: async (key) => ({ keys: async () => (map[key] || []).map((url) => ({ url })) }),
    delete: async (key) => {
      deleted.push(key);
      return true;
    },
  };
  return deleted;
}

test('a flip only clears when the mode actually changes', () => {
  assert.equal(compressedModeDecision({ on: true, current: true, downloaded: true }), 'noop');
  assert.equal(compressedModeDecision({ on: false, current: false, downloaded: true }), 'noop');
  assert.equal(compressedModeDecision({ on: false, current: true, downloaded: false }), 'apply');
  assert.equal(compressedModeDecision({ on: true, current: false, downloaded: false }), 'apply');
  assert.equal(
    compressedModeDecision({ on: true, current: false, downloaded: true }),
    'confirm',
    'a real change with text on the device asks first'
  );
  assert.equal(
    compressedModeDecision({ on: true, current: false, downloaded: null }),
    'confirm',
    'a probe that could not run asks: an unavailable check is not evidence of nothing'
  );
});

test('the probe tells present from empty, and says unknown when it cannot look', async () => {
  stubCaches({ [dataCacheName()]: ['data/quran/1.json'] });
  assert.equal(await downloadedTextPresent(), true, 'a populated text cache is text to lose');

  stubCaches({ [dataCacheName()]: [] });
  assert.equal(await downloadedTextPresent(), false, 'an empty cache has nothing to lose');

  stubCaches({ 'nur-al-dhikr-audio': ['a.mp3'] });
  assert.equal(await downloadedTextPresent(), false, 'audio is not study text');

  delete globalThis.caches;
  assert.equal(await downloadedTextPresent(), null, 'no Cache API is unknown, not empty');

  globalThis.caches = {
    keys: async () => {
      throw new Error('denied');
    },
  };
  assert.equal(await downloadedTextPresent(), null, 'a failed read is unknown, not empty');
  delete globalThis.caches;
});

test('a confirmed flip writes the mode, drops the text corpus and keeps audio', async () => {
  const deleted = stubCaches({
    [dataCacheName()]: ['data/quran/1.json'],
    'nur-al-dhikr-audio': ['a.mp3'],
  });
  store.dispatch(
    actions.updateSettings({ compressedDownloads: true, offline: { quran: { total: 116 } } })
  );
  await applyCompressedMode(false, 'en');
  const settings = store.getState().settings;
  assert.equal(settings.compressedDownloads, false, 'the mode is what the reader chose');
  assert.deepEqual(deleted, [dataCacheName()], 'only the text corpus cache is dropped');
  assert.deepEqual(settings.offline, {}, 'the progress rows are reset with the files');
  delete globalThis.caches;
});

test('the switch is disabled while a download batch is running', () => {
  const base = initialState();
  const html = (running) =>
    renderOffline({ ...base, offlineJobs: { running }, settings: { ...base.settings } });
  assert.match(
    html(true),
    /data-action="offline-toggle-compressed"[^>]*disabled/,
    'a batch in flight greys the switch out, so the dialog case cannot be reached from the UI'
  );
  assert.doesNotMatch(
    html(false),
    /data-action="offline-toggle-compressed"[^>]*disabled/,
    'an idle screen leaves it live'
  );
});

test('a flip carrying the mode the app is already in does nothing at all', async () => {
  const deleted = stubCaches({ [dataCacheName()]: ['data/quran/1.json'] });
  store.dispatch(actions.updateSettings({ compressedDownloads: true }));
  const handler = changeHandlers.find((h) => h.sel.includes('offline-toggle-compressed')).run;
  const el = { checked: true };
  await handler({}, el);
  assert.equal(store.getState().settings.compressedDownloads, true, 'the mode is untouched');
  assert.deepEqual(deleted, [], 'nothing is cleared');
  assert.equal(el.checked, true, 'the switch is put back where the app already is');
  delete globalThis.caches;
});
