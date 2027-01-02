/**
 * The 604 printed-page faces have a bucket, a list and a row of their own.
 *
 * (2026-12-30) Ahmed photographed the same page looking right online and like a
 * different page offline, while the app said «Downloaded ✓»: the mushaf group
 * completed on 605 JSON files and not one face was on the device. These hold the
 * four things that make the claim true, in the order they can break.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { OFFLINE_GROUPS, mushafFontUrls } from '../js/domain/offline.js';
import { MUSHAF_FONT_CACHE, MUSHAF_GLYPH_FONT_URL } from '../js/core/config/quran.js';
import { ESSENTIAL_GROUPS_TEST } from '../js/app/offlineJobs.js';

const ROOT = join(import.meta.dirname, '..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

test('the worker and the app name the same bucket', () => {
  const sw = read('sw.js');
  const inWorker = sw.match(/const MUSHAF_FONT_CACHE = '([^']+)'/)?.[1];
  assert.equal(
    inWorker,
    MUSHAF_FONT_CACHE,
    'sw.js cannot import the config, so the two strings must match by hand and by this test'
  );
});

test('the face list is the renderer\u2019s own URL builder, 604 of them', () => {
  const urls = mushafFontUrls();
  assert.equal(urls.length, 604);
  assert.equal(urls[0], MUSHAF_GLYPH_FONT_URL(1));
  assert.equal(urls[603], MUSHAF_GLYPH_FONT_URL(604));
  assert.equal(new Set(urls).size, 604, 'no page may be listed twice');
});

test('the faces are their own row, and they do not start on their own', () => {
  const group = OFFLINE_GROUPS.find((g) => g.id === 'mushafFonts');
  assert.ok(group, 'mushafFonts must be an offline group');
  // (2 Jan 2027) 95, not 94: re-measured as a device delta on a fresh profile
  // with service workers allowed - 94.06 MiB stored - and the row is a ceiling,
  // so it rounds up. tests/offline-group-sizes.test.js holds the measurement.
  assert.equal(
    group.sizeMB,
    95,
    'the row quotes the MEASURED device delta of the 604 faces (94.06 MiB), rounded up'
  );
  assert.ok(
    !ESSENTIAL_GROUPS_TEST.includes('mushafFonts'),
    'about 80MB never starts without the reader tapping for it'
  );
});

test('the worker keeps the faces across a release and serves them cache-first', () => {
  const sw = read('sw.js');
  assert.match(
    sw,
    /k !== MUSHAF_FONT_CACHE/,
    'activate deletes every cache that is not the shell or the data cache: the faces must be spared'
  );
  assert.match(
    sw,
    /url\.hostname === MUSHAF_FONT_HOST[\s\S]{0,120}cacheFirstCrossOrigin\(request, MUSHAF_FONT_CACHE\)/,
    'the face host must be answered from its own bucket'
  );
  assert.match(
    sw,
    /cacheName !== DATA_CACHE \|\| !\(await clearMarkerActive\(\)\)/,
    'clearing study data must not stop the faces being stored'
  );
});

test('the mushaf row is only done when the faces are here too', () => {
  const view = read('js/views/offline.js');
  assert.match(
    view,
    /group\.id === 'mushaf'[\s\S]{0,320}probe\.mushafFonts/,
    'the mushaf row must consult the faces before it says it is downloaded'
  );
  assert.match(
    view,
    /offline\.wasDownloadedMissing/,
    'a row that was downloaded and is no longer on the device must say that, not "missing all"'
  );
});

/**
 * (2026-12-30, verdict fa18e628) The face bucket is all or nothing.
 *
 * putWithEviction drops the FIRST third of a cache's keys, and in this bucket
 * that is pages 1..202 - al-Fatiha and al-Baqarah, the pages every reader opens.
 * There is no LRU order to use: the Cache API keeps no access times. So a face
 * put that cannot fit empties the bucket instead, and the row reads
 * not-downloaded rather than promising a page set with holes in it.
 */
test('a face put is all or nothing, never an eviction from the front of the mushaf', () => {
  const sw = read('sw.js');
  assert.match(
    sw,
    /if \(cacheName === MUSHAF_FONT_CACHE\) await putFace\(cache, request, response\.clone\(\)\);/,
    'the face bucket writes through putFace'
  );
  assert.match(
    sw,
    /async function putFace\(cache, request, response\)[\s\S]{0,400}await Promise\.all\(keys\.map\(\(k\) => cache\.delete\(k\)\)\)/,
    'and a put that cannot fit empties the bucket instead of keeping the front third'
  );
});
