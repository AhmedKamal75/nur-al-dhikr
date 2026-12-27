/**
 * tests/precache-audio-meta.test.js — the one /data/ entry, pinned.
 *
 * Every tap that starts a surah awaits quran-meta and mushaf-meta before the
 * playback engine can build a session, and the mushaf cannot render without
 * mushaf-meta, so on a cold cache those two files stand between a reader and
 * the app. They ship in SHELL_CACHE, deliberately, and the /data/ handler
 * falls back to them.
 *
 * They are NOT seeded into DATA_CACHE, and this file pins the reason: that
 * cache is where the offline-essentials batch writes ~1,400 corpus files, and
 * putWithEviction drops the oldest third of it on a quota failure, so a seed
 * written at install is exactly what the batch evicts first.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const sw = readFileSync(path.join(root, 'sw.js'), 'utf8');
const quranConfig = readFileSync(path.join(root, 'js/core/config/quran.js'), 'utf8');

const shellLiteral = /const APP_SHELL = \[([\s\S]*?)\n\];/.exec(sw)?.[1] || '';
const note = sw.slice(
  sw.indexOf('/data/*.json is intentionally NOT precached'),
  sw.indexOf("self.addEventListener('install'")
);
const swr =
  /async function staleWhileRevalidate\(request, event\) \{([\s\S]*?)\n\}/.exec(sw)?.[1] || '';

describe('precache: the two audio metadata files, and nothing else', () => {
  test('they are in the APP_SHELL literal and still the URLs the app fetches', () => {
    const dataEntries = [...shellLiteral.matchAll(/'(data\/[^']+)'/g)].map((m) => m[1]);
    // (2026-12-26, 5.17.348) The grid joins them by the same rule: a mushaf page
    // cannot be drawn without it, it is 63 KB gzipped, and DATA_CACHE is where
    // the offline batch writes ~1,400 files and evicts the oldest third.
    assert.deepEqual(dataEntries, [
      'data/quran-meta.json',
      'data/mushaf-meta.json',
      'data/mushaf/lines.json',
    ]);
    for (const url of dataEntries) {
      assert.ok(quranConfig.includes(`'${url}'`), `${url} must still be the URL the app fetches`);
    }
  });

  test('the exception stays small: no other data path sneaks into the shell', () => {
    const dataEntries = [...shellLiteral.matchAll(/'(data\/[^']+)'/g)].map((m) => m[1]);
    assert.ok(dataEntries.length <= 3, 'the /data/* rule is not to be widened by stealth');
  });

  test('the /data/ handler falls back to the shell copy on a DATA_CACHE miss', () => {
    assert.ok(swr, 'staleWhileRevalidate must be findable');
    assert.ok(
      /let cached = await cache\.match\(request\)/.test(swr),
      'the DATA_CACHE hit must stay the first answer'
    );
    assert.ok(
      /if \(!cached\)[\s\S]*caches\.open\(SHELL_CACHE\)[\s\S]*shell\.match\(request\)/.test(swr),
      'a miss must consult SHELL_CACHE'
    );
    // The fallback must be assigned to `cached`, so the existing
    // `cached || networkFetch` order still decides what is served — the shell
    // copy can never shadow fresh bytes in DATA_CACHE.
    assert.ok(/cached = fromShell/.test(swr), 'the shell copy must become the fallback answer');
  });

  test('no install-time DATA_CACHE seed survives', () => {
    assert.equal(
      /caches\.open\(DATA_CACHE\)[\s\S]{0,200}quran-meta/.test(sw),
      false,
      'a DATA_CACHE seed is the bug: the download batch evicts the oldest entries first'
    );
    // (2026-12-27) install now takes over as soon as the precache completes
    // (the cache contract), so the statement carries a tail. What this test is
    // about is unchanged: install waits on the SHELL precache, which is what
    // carries the two audio metadata files.
    assert.ok(
      /event\.waitUntil\(precacheShell\(\)\.then\(\(\) => self\.skipWaiting\(\)\)\)/.test(sw),
      'install waits on the shell, which now carries the two files, then takes over'
    );
  });

  test('the note says why SHELL and not DATA, and what that costs at release', () => {
    assert.ok(note.includes('putWithEviction'), 'it must name the eviction mechanism');
    assert.ok(/oldest third/.test(note), 'it must say what gets dropped');
    assert.ok(/SHELL_CACHE/.test(note) && /DATA_CACHE/.test(note), 'it must name both caches');
    assert.ok(/version bump/.test(note), 'it must say a change to either file forces a bump');
    assert.ok(/quran-meta/.test(note) && /mushaf-meta/.test(note), 'it must name both files');
  });
});
