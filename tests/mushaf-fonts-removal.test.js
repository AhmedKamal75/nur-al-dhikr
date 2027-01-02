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
import { OFFLINE_GROUPS } from '../js/domain/offline.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { actions, store } from '../js/core/state.js';
import { initialState } from '../js/core/state/initial.js';
import { clickHandlers } from '../js/app/handlers/offline.js';
import { renderOffline, rowAction } from '../js/views/offline.js';
import { formatBytes } from '../js/core/utils.js';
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
            ? new Response('0123456789', { headers: { 'Content-Length': '10' } })
            : undefined,
        delete: async (req) => set.delete(String(req?.url ?? req)),
        put: async () => {},
      };
      opened.push(handle);
      return handle;
    },
    delete: async (name) => entries.delete(name),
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

  const res = await clickHandlers['offline-remove-fonts-confirm']({});

  assert.deepEqual(caches.left(MUSHAF_FONT_CACHE), [], 'the face bucket is empty');
  // The freed size the toast reports is the BUCKET'S OWN BYTES, read from the
  // stored bodies - not the row's declared figure, which is a constant that goes
  // wrong the day the cut changes.
  assert.equal(res.bytes, 30, 'three stored faces of ten bytes each');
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
    .split('<div class="offline-row"')
    .find((chunk) => chunk.includes('data-group="mushafFonts"'));
  assert.ok(row, 'the faces row is on the screen');
  assert.doesNotMatch(row, /Downloaded before/, `no evicted sentence after a removal: ${row}`);
  // What the row says instead is the same thing every group with nothing on the
  // device says - the count of what is missing - and it must not claim to be
  // downloaded. (The evicted sentence is reserved for a row that still records a
  // finished download, which is why the stored row is deleted with the bytes.)
  // Main's ruling: a removal lands on the not-downloaded state, not on a count
  // of missing files and not on the evicted sentence.
  assert.match(row, /Not downloaded/i, `the row says not downloaded: ${row}`);
  assert.doesNotMatch(row, /\d+ of \d+/, 'and carries no count of missing files');
});

test('a removal with nothing there is a no-op, not an error', async () => {
  stubCaches({ [MUSHAF_FONT_CACHE]: [] });
  const res = await removeMushafFonts();
  assert.equal(res.removed, false, 'nothing to free means nothing to report');
  assert.equal(res.bytes, 0);
  assert.equal(res.reason, 'not-downloaded');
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

test('the row has three states and they say three different things', () => {
  const base = initialState();
  const row = (probe, offline) => {
    const html = renderOffline({
      ...base,
      settings: { ...base.settings, offline },
      offlineProbe: probe,
    });
    return html
      .split('<div class="offline-row"')
      .find((chunk) => chunk.includes('data-group="mushafFonts"'));
  };
  const never = row({ mushafFonts: { total: 604, present: 0 } }, {});
  const gone = row(
    { mushafFonts: { total: 604, present: 0 } },
    {
      mushafFonts: { done: 604, total: 604, at: 1 },
    }
  );
  const partial = row({ mushafFonts: { total: 604, present: 300 } }, {});

  assert.match(never, /Not downloaded/i, 'never downloaded says so');
  assert.doesNotMatch(never, /\d+ of \d+/, 'and is not a count of missing files');
  assert.match(gone, /Downloaded before/i, 'was downloaded and is gone says that');
  assert.doesNotMatch(gone, /\d+ of \d+/, 'and is not a count either');
  assert.match(
    partial,
    /\d+ of \d+/,
    'a real partial download keeps the count, where it is the honest answer'
  );
});

test('the button follows the state it sits beside, for every row', () => {
  // Never downloaded says Download, not Repair: a reader looking at "Not
  // downloaded" and a Repair button is told he broke something he never touched.
  assert.equal(rowAction({ total: 604, present: 0 }, undefined), 'download');
  // Downloaded and gone says Repair, because that is the state with something
  // to mend.
  assert.equal(rowAction({ total: 604, present: 0 }, { done: 604, total: 604, at: 1 }), 'repair');
  // A real partial download is a repair.
  assert.equal(rowAction({ total: 604, present: 300 }, undefined), 'repair');
  // Here already: nothing to fetch.
  assert.equal(rowAction({ total: 604, present: 604 }, undefined), 'none');
  // No probe at all is not evidence of a gap: offer the download.
  assert.equal(rowAction(null, undefined), 'download');
});

test('the rendered rows agree with that rule', () => {
  const base = initialState();
  const html = (probe, offline) =>
    renderOffline({ ...base, settings: { ...base.settings, offline }, offlineProbe: probe });
  const rowOf = (out, group) =>
    out.split('<div class="offline-row"').find((c) => c.includes(`data-offline-row="${group}"`));

  const never = rowOf(html({ mushafFonts: { total: 604, present: 0 } }, {}), 'mushafFonts');
  assert.match(never, /Download/, 'never downloaded offers a download');
  assert.doesNotMatch(never, /Repair/, 'and never says repair');

  const gone = rowOf(
    html(
      { mushafFonts: { total: 604, present: 0 } },
      { mushafFonts: { done: 604, total: 604, at: 1 } }
    ),
    'mushafFonts'
  );
  assert.match(gone, /Repair/, 'downloaded and gone offers a repair');

  const partial = rowOf(html({ mushafFonts: { total: 604, present: 300 } }, {}), 'mushafFonts');
  assert.match(partial, /Repair/, 'a partial download offers a repair');

  const here = rowOf(
    html(
      { mushafFonts: { total: 604, present: 604 } },
      { mushafFonts: { done: 604, total: 604, at: 1 } }
    ),
    'mushafFonts'
  );
  assert.doesNotMatch(
    here,
    /data-action="offline-download-group"/,
    'a complete row offers no download'
  );
});

test('the essentials sentence carries the same figure the rows carry', () => {
  const base = initialState();
  const en = renderOffline({
    ...base,
    settings: { ...base.settings, language: 'en', offline: {} },
  });
  // (2 Jan 2027, Main) Read the rows; do not add their numbers here by hand. A
  // test that copies the table is a second table, and it reds at the next
  // re-measure instead of following it.
  const essentialsMB = OFFLINE_GROUPS.filter((g) => g.id === 'quran' || g.id === 'mushaf').reduce(
    (n, g) => n + (Number(g.sizeMB) || 0),
    0
  );
  const sum = formatBytes(essentialsMB * 1024 * 1024, 'en');
  assert.ok(
    en.includes(`(about ${sum})`),
    `the sentence states the rows' own sum (${sum}), not a number typed into the string`
  );
  assert.doesNotMatch(en, /\(about 3 MB\)/, 'the old hardcoded 3 MB is gone');
});
