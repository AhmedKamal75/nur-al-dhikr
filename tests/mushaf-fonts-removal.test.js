/**
 * tests/mushaf-fonts-removal.test.js — the faces a reader can take back, and
 * the toast that has to ask the row's question.
 *
 * (2026-12-30, verdict fa18e628) Blocker 1: nothing in the app deleted
 * MUSHAF_FONT_CACHE, so 94MB a reader tapped for could not be freed. Blocker 3:
 * the essentials toast said the mushaf was downloaded from the STORED row, so a
 * device with zero faces was told the printed page was ready. Both are held
 * here against the real handlers, the real view and the real state.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { actions, store } from '../js/core/state.js';
import { initialState } from '../js/core/state/initial.js';
import { clickHandlers } from '../js/app/handlers/offline.js';
import { renderOffline } from '../js/views/offline.js';
import {
  essentialsAutoBlocker,
  removeMushafFonts,
  ESSENTIAL_GROUPS_TEST,
} from '../js/app/offlineJobs.js';
import {
  MUSHAF_FONT_CACHE,
  MUSHAF_FONT_CACHE_PREFIX,
  MUSHAF_FONT_CUT,
  MUSHAF_GLYPH_FONT_BASE,
} from '../js/core/config/quran.js';

const ROOT = join(import.meta.dirname, '..');

function stubCaches(map) {
  const entries = new Map(Object.entries(map).map(([k, v]) => [k, new Set(v)]));
  const opened = [];
  globalThis.caches = {
    keys: async () => [...entries.keys()],
    open: async (name) => {
      if (!entries.has(name)) entries.set(name, new Set());
      const set = entries.get(name);
      const handle = {
        keys: async () => [...set].map((url) => ({ url })),
        match: async (req) =>
          set.has(String(req?.url ?? req))
            ? new Response('x', { headers: { 'Content-Length': '4' } })
            : undefined,
        delete: async (req) => set.delete(String(req?.url ?? req)),
        put: async () => {},
      };
      opened.push(handle);
      return handle;
    },
  };
  return {
    entries,
    left: (name) => [...(entries.get(name) || [])],
  };
}

function stubDom() {
  const el = () => ({
    querySelector: () => null,
    querySelectorAll: () => [],
    appendChild() {},
    insertBefore() {},
    removeChild() {},
    firstChild: null,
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

const FACE = 'https://static.qurancdn.com/fonts/quran/hafs/v2/woff2/p4.woff2';

beforeEach(() => {
  stubDom();
  globalThis.fetch = async () => new Response('{}', { status: 200 });
  store.dispatch(actions.updateSettings({ language: 'en', offline: {} }));
  store.dispatch(actions.setOfflineProbe(null));
  store.dispatch(
    actions.setOfflineProgress({ running: false, group: null, done: 0, total: 0, failed: 0 })
  );
});

test('the bucket name is the face cut, and the cut is in the URLs', () => {
  assert.equal(MUSHAF_FONT_CACHE, `${MUSHAF_FONT_CACHE_PREFIX}${MUSHAF_FONT_CUT}`);
  assert.ok(
    MUSHAF_GLYPH_FONT_BASE.includes(MUSHAF_FONT_CUT.replace('-', '/')),
    'the cut in the bucket name has to be a piece of the URL set, or a change to the URLs leaves the old bucket orphaned in a cache activate is told to keep'
  );
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  assert.ok(
    sw.includes(`'${MUSHAF_FONT_CACHE}'`),
    'the worker keeps the same bucket name the app writes'
  );
});

test('removing the faces frees the bucket and the row together', async () => {
  const caches = stubCaches({
    [MUSHAF_FONT_CACHE]: [FACE, `${FACE}?2`, `${FACE}?3`],
    'nur-al-dhikr-test-data': ['data/mushaf/4.json'],
  });
  store.dispatch(
    actions.updateSettings({
      offline: {
        mushaf: { done: 606, total: 606, at: 1 },
        mushafFonts: { done: 604, total: 604, at: 1 },
      },
    })
  );

  await clickHandlers['offline-remove-fonts-confirm']({});

  assert.deepEqual(caches.left(MUSHAF_FONT_CACHE), [], 'the face bucket is empty');
  const rows = store.getState().settings.offline;
  assert.equal(rows.mushafFonts, undefined, 'the row goes with the bytes');
  assert.ok(rows.mushaf, 'and the page data row is untouched');
  assert.deepEqual(
    caches.left('nur-al-dhikr-test-data'),
    ['data/mushaf/4.json'],
    'the page data itself is not what was removed'
  );

  // The row the reader sees is not-downloaded, NOT the evicted sentence: this
  // removal was asked for, and telling them the browser took it would be a lie.
  store.dispatch(actions.setOfflineProbe({ mushafFonts: { total: 604, present: 0 } }));
  const html = renderOffline(store.getState());
  const row = html
    .split('<div class="offline-row">')
    .find((chunk) => chunk.includes('data-group="mushafFonts"'));
  assert.ok(row, 'the faces row is on the screen');
  assert.doesNotMatch(row, /Downloaded before/, `no evicted sentence after a removal: ${row}`);
  // What the row says instead is the same thing every group with nothing on the
  // device says - the count of what is missing - and it must not claim to be
  // downloaded. (The evicted sentence is reserved for a row that still records a
  // finished download, which is why the stored row is deleted with the bytes.)
  assert.match(row, /missing|of 604|Not downloaded/i, `the row states the gap: ${row}`);
  assert.doesNotMatch(row, /Downloaded\b/, 'and does not claim to be downloaded');
});

test('a removal with nothing there is a no-op, not an error', async () => {
  stubCaches({ [MUSHAF_FONT_CACHE]: [] });
  const res = await removeMushafFonts();
  assert.deepEqual(res, { removed: false, bytes: 0, deleted: 0, reason: 'not-downloaded' });
});

test('the remove control appears only when there are faces to free', () => {
  const base = initialState();
  const withFaces = renderOffline({
    ...base,
    settings: { ...base.settings, offline: {} },
    offlineProbe: { mushafFonts: { total: 604, present: 3 } },
  });
  assert.match(
    withFaces,
    /data-action="offline-remove-fonts"/,
    'faces on the device offer removal'
  );
  const without = renderOffline({
    ...base,
    settings: { ...base.settings, offline: {} },
    offlineProbe: { mushafFonts: { total: 604, present: 0 } },
  });
  assert.doesNotMatch(
    without,
    /data-action="offline-remove-fonts"/,
    'nothing to free means no control'
  );
});

test('the essentials answer asks the faces, not the stored row', () => {
  const offline = {};
  for (const id of ESSENTIAL_GROUPS_TEST) offline[id] = { done: 5, total: 5, at: 1 };
  const settings = { offline };
  assert.equal(essentialsAutoBlocker(settings, true), 'complete', 'the stored rows say complete');
  assert.equal(
    essentialsAutoBlocker(settings, true, { total: 604, present: 0 }),
    'complete-no-faces',
    'and a device with no faces is not complete for the reader'
  );
  assert.equal(
    essentialsAutoBlocker(settings, true, { total: 604, present: 604 }),
    'complete',
    'faces here means the claim holds'
  );
});
