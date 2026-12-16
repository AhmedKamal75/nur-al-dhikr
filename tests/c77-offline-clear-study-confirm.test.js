/**
 * tests/c77-offline-clear-study-confirm.test.js — C77.
 *
 * "Clear downloaded study data" used to erase on one tap. These pin the
 * decision that guards the tap, and the confirm-time re-check of the running
 * flag, which the button's disabled state cannot cover: the essentials batch
 * can start on its own 15 seconds after boot.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { actions, store } from '../js/core/state.js';
import { initialState } from '../js/core/state/initial.js';
import { clearStudyDecision, clickHandlers } from '../js/app/handlers/offline.js';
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

/** closeModal touches the DOM; this is the smallest tree it can walk. */
function stubDom() {
  const el = () => ({
    querySelector: () => null,
    querySelectorAll: () => [],
    appendChild() {},
    removeChild() {},
    remove() {},
    setAttribute() {},
    removeAttribute() {},
    addEventListener() {},
    removeEventListener() {},
    classList: { add() {}, remove() {}, contains: () => false },
    style: {},
    focus() {},
    children: [],
    innerHTML: '',
  });
  globalThis.document = {
    getElementById: () => el(),
    querySelector: () => el(),
    querySelectorAll: () => [],
    createElement: () => el(),
    addEventListener() {},
    removeEventListener() {},
    body: el(),
    documentElement: el(),
    activeElement: null,
  };
  globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
}

test('a tap asks only when there is something to lose', () => {
  assert.equal(
    clearStudyDecision({ downloaded: true, running: false }),
    'confirm',
    'text on the device asks first'
  );
  assert.equal(
    clearStudyDecision({ downloaded: null, running: false }),
    'confirm',
    'a probe that could not run asks: an unavailable check is not evidence of nothing'
  );
  assert.equal(
    clearStudyDecision({ downloaded: false, running: false }),
    'noop',
    'nothing downloaded means no dialog and no claim'
  );
  assert.equal(
    clearStudyDecision({ downloaded: true, running: true }),
    'noop',
    'a batch owns the cache, so a tap during one does nothing'
  );
  assert.equal(
    clearStudyDecision({ downloaded: null, running: true }),
    'noop',
    'an unknown probe during a batch still does nothing'
  );
});

test('the clear button is disabled while a batch is running', () => {
  const base = initialState();
  const html = (running) =>
    renderOffline({ ...base, offlineJobs: { running }, settings: { ...base.settings } });
  assert.match(
    html(true),
    /data-action="offline-clear-study"[^>]*disabled/,
    'a batch in flight greys the button out, so the tap case cannot be reached from the UI'
  );
  assert.doesNotMatch(
    html(false),
    /data-action="offline-clear-study"[^>]*disabled/,
    'an idle screen leaves it live'
  );
});

test('a batch that starts while the dialog is open is not cleared', async () => {
  stubDom();
  const deleted = stubCaches({ [dataCacheName()]: ['data/quran/1.json'] });
  store.dispatch({ type: 'OFFLINE_PROGRESS_SET', progress: { running: true, total: 10 } });
  assert.equal(store.getState().offlineJobs?.running, true, 'the fixture really is mid-batch');
  await clickHandlers['offline-clear-study-confirmed']({});
  assert.deepEqual(deleted, [], 'the confirm-time re-check refuses to clear mid-batch');
  delete globalThis.caches;
  delete globalThis.document;
});
