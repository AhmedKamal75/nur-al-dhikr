/**
 * offline-gzip.test.js — compressed downloads (v5.3.0): transparent
 * .json.gz fetching with plain fallback, the storage-mode toggle, and
 * the packaging script.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { mkdtempSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { fetchJSON } from '../js/app/net.js';
import { actions, store } from '../js/core/state.js';
import { sanitizeSettings } from '../js/core/config.js';
import { clearTextCache } from '../js/app/offlineJobs.js';
import { applyCompressedMode, changeHandlers } from '../js/app/handlers/offline.js';

// (v5.17.17) The storage switches are change handlers, not click handlers: a
// click-dispatched checkbox has its native toggle cancelled by preventDefault,
// which is why this toggle shipped inert. resolve() reaches them by the same
// sel the delegated listener matches on.
const resolve = (action) => {
  const entry = changeHandlers.find((h) => h.sel.includes(`[data-action="${action}"]`));
  assert.ok(entry, `no change handler owns ${action}`);
  return entry.run;
};
import { renderOffline } from '../js/views/offline.js';
import { initialState } from '../js/core/state/initial.js';
// No static import of scripts/: shipped archives may omit scripts/
// (ARCHITECTURE.md packaging rule). The packaging test below loads it
// dynamically and skips gracefully when absent.

const DOC = { ok: true, ayahs: [{ number: 1 }] };
const gzBytes = () => gzipSync(Buffer.from(JSON.stringify(DOC)));

function stubFetch(handler) {
  const real = globalThis.fetch;
  globalThis.fetch = handler;
  return () => {
    globalThis.fetch = real;
  };
}

function prefOn() {
  store.dispatch(actions.updateSettings({ compressedDownloads: true }));
}

function prefOff() {
  store.dispatch(actions.updateSettings({ compressedDownloads: false }));
}

test('gzip: decodes .json.gz served as application/gzip', async () => {
  prefOn();
  const seen = [];
  const restore = stubFetch(async (url) => {
    seen.push(String(url));
    return new Response(gzBytes(), { headers: { 'Content-Type': 'application/gzip' } });
  });
  try {
    assert.deepEqual(await fetchJSON('data/x.json'), DOC);
    assert.deepEqual(seen, ['data/x.json.gz']);
  } finally {
    restore();
    prefOff();
  }
});

test('gzip: pre-decoded body under a .gz URL still parses', async () => {
  prefOn();
  const restore = stubFetch(async () => new Response(JSON.stringify(DOC)));
  try {
    // A host that gunzips for us (Content-Encoding): decode attempt fails
    // on plain JSON and the original body is used instead.
    assert.deepEqual(await fetchJSON('data/x.json.gz'), DOC);
  } finally {
    restore();
    prefOff();
  }
});

test('gzip: missing .gz (404) falls back to plain', async () => {
  prefOn();
  const seen = [];
  const restore = stubFetch(async (url) => {
    seen.push(String(url));
    if (String(url).endsWith('.gz')) return new Response('nope', { status: 404 });
    return new Response(JSON.stringify(DOC), {
      headers: { 'Content-Type': 'application/json' },
    });
  });
  try {
    assert.deepEqual(await fetchJSON('data/x.json'), DOC);
    assert.deepEqual(seen, ['data/x.json.gz', 'data/x.json']);
  } finally {
    restore();
    prefOff();
  }
});

test('gzip: genuine failures still throw (no masking)', async () => {
  prefOn();
  const restore = stubFetch(async (url) =>
    String(url).endsWith('.gz')
      ? new Response('x', { status: 500 })
      : new Response('x', { status: 500 })
  );
  try {
    await assert.rejects(fetchJSON('data/x.json'), /500/);
  } finally {
    restore();
    prefOff();
  }
});

test('gzip: pref off fetches plain once', async () => {
  prefOff();
  const seen = [];
  const restore = stubFetch(async (url) => {
    seen.push(String(url));
    return new Response(JSON.stringify(DOC));
  });
  try {
    assert.deepEqual(await fetchJSON('data/x.json'), DOC);
    assert.deepEqual(seen, ['data/x.json']);
  } finally {
    restore();
  }
});

test('gzip: setting sanitizes to boolean, default off since v5.17.297', () => {
  // The probe costs a 404 per data file on this deployment, where `.gz` is
  // gitignored and Pages compresses at transport anyway, so a fresh install
  // no longer pays it. An explicit choice is still honoured in both
  // directions: opting in turns the probe on, opting out keeps it off.
  assert.equal(sanitizeSettings({}).compressedDownloads, false);
  assert.equal(sanitizeSettings({ compressedDownloads: true }).compressedDownloads, true);
  assert.equal(sanitizeSettings({ compressedDownloads: false }).compressedDownloads, false);
  // A non-boolean is not a choice, so it falls back to the default, which
  // is now off. Only an explicit boolean moves the setting.
  assert.equal(sanitizeSettings({ compressedDownloads: 'yes' }).compressedDownloads, false);
  assert.equal(initialState().settings.compressedDownloads, false);
});

test('gzip: every catalog library ships a .json.gz sibling (opt-in path gate)', () => {
  // A reader who opts in fetches url + '.gz' first: a missing sibling costs
  // a wasted 404 round-trip per library (the plain fallback still works, so
  // this is a packaging gate, not a correctness one). It gates the opt-in
  // path only, since v5.17.297 no longer probes by default.
  const root = new URL('..', import.meta.url).pathname;
  const catalog = JSON.parse(readFileSync(join(root, 'data/catalog.json'), 'utf8'));
  const missing = (catalog.libraries || [])
    .map((l) => l.file)
    .filter((f) => f && !existsSync(join(root, `${f}.gz`)));
  assert.deepEqual(missing, [], `libraries without a prebuilt .json.gz: ${missing.join(', ')}`);
});

test('gzip: toggle flips pref, wipes data caches, resets statuses', async () => {
  globalThis.document = { getElementById: () => null };
  const deleted = [];
  globalThis.caches = {
    keys: async () => ['nur-al-dhikr-v9-data', 'nur-al-dhikr-v9-shell', 'other'],
    delete: async (k) => {
      deleted.push(k);
      return true;
    },
  };
  prefOff();
  try {
    // (C76) The switch asks before it clears anything, so the flip itself is
    // the confirmed half's work. The ask, the restore and the Cancel/Escape
    // paths need a real DOM and are pinned in
    // tests/e2e/offline-compressed-confirm.spec.js.
    await applyCompressedMode(true, 'en');
    assert.equal(store.getState().settings.compressedDownloads, true);
    assert.deepEqual(deleted, ['nur-al-dhikr-v9-data']);
    assert.deepEqual(store.getState().settings.offline, {});
    await applyCompressedMode(false, 'en');
    assert.equal(store.getState().settings.compressedDownloads, false);
  } finally {
    delete globalThis.document;
    delete globalThis.caches;
    prefOff();
  }
});

test('gzip: clearTextCache is a safe no-op without the Cache API', async () => {
  assert.equal(await clearTextCache(), 0);
});

test('gzip: view shows the storage-mode section with live state', () => {
  const s = initialState();
  s.settings.language = 'en';
  s.settings.compressedDownloads = true;
  const html = renderOffline(s);
  assert.ok(html.includes('data-action="offline-toggle-compressed"'));
  assert.ok(html.includes('checked'));
  // (v5.17.299) the compressed figure is generated from the groups and
  // formatted in the reader's language, so it is not a number typed into a
  // sentence and cannot disagree with the button beside it.
  // (2026-12-30) 118 MB, not 30: the 604 printed-page faces are 94 of it, measured
  // by summing the CDN's own Content-Length, and woff2 does not compress, so the
  // compressed figure carries them at full size. The other six groups' figures
  // were re-measured on disk the same day (hadith 12 -> 6, words 7 -> 5), which
  // is why this total moved from 123.
  assert.ok(html.includes('about 118 MB'));
});

test('gzip: compress-data script only zips JSON, recursively', async (t) => {
  let compressDir;
  try {
    ({ compressDir } = await import('../scripts/compress-data.mjs'));
  } catch {
    t.skip('scripts/ not shipped in this packaging');
    return;
  }
  const dir = mkdtempSync(join(tmpdir(), 'gz-'));
  const big = JSON.stringify({
    ayahs: Array.from({ length: 200 }, (_, i) => ({
      number: i,
      text: 'بِسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ',
    })),
  });
  writeFileSync(join(dir, 'a.json'), big);
  writeFileSync(join(dir, 'b.txt'), 'plain');
  const { files, raw, gz } = compressDir(dir);
  assert.equal(files, 1);
  assert.ok(raw > gz * 2, `expected real compression, got ${raw} -> ${gz}`);
  assert.ok(existsSync(join(dir, 'a.json.gz')));
  assert.ok(!existsSync(join(dir, 'b.txt.gz')));
});
