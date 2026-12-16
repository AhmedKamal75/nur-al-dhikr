/**
 * tests/offline-data-cache-rule.test.js — v5.17.285.
 *
 * The probe, the enumeration and the clear each decided what a data cache was,
 * and the clear was the strict one: any cache the probe measured under another
 * name would have been invisible to the delete. These hold the three to one
 * rule, with the accepted name derived from sw.js rather than typed in.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { isDataCacheName } from '../js/app/dataCache.js';
import { dataCacheName, swVersion } from './helpers/dataCacheName.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

test('the rule accepts the app’s own data cache, this version and older ones', () => {
  assert.equal(isDataCacheName(dataCacheName()), true, 'the current cache');
  assert.equal(
    isDataCacheName(dataCacheName('nur-al-dhikr-v5.17.283')),
    true,
    'an older version a reader who has not reloaded still holds'
  );
  assert.equal(isDataCacheName(`${swVersion()}-shell`), false, 'the shell precache is not data');
  assert.equal(isDataCacheName('app-v1-data'), false, 'a name the app never writes');
  assert.equal(isDataCacheName('nur-al-dhikr-v5.17.284'), false, 'no suffix, not data');
  assert.equal(isDataCacheName(undefined), false);
  assert.equal(isDataCacheName(null), false);
});

test('the probe, the enumeration and the clear all ask the same rule', () => {
  const probe = read('js/app/offlineProbe.js');
  const jobs = read('js/app/offlineJobs.js');
  assert.ok(probe.includes('isDataCacheName'), 'the probe uses the shared rule');
  assert.equal(
    jobs.match(/isDataCacheName\(/g).length,
    2,
    'the clear and the enumeration both use it'
  );
  for (const [file, source] of [
    ['js/app/offlineProbe.js', probe],
    ['js/app/offlineJobs.js', jobs],
  ]) {
    assert.equal(
      /endsWith\('-data'\)/.test(source),
      false,
      `${file} must not carry its own looser suffix test`
    );
    assert.equal(
      /nur-al-dhikr\.\*-data\$/.test(source),
      false,
      `${file} must not carry its own inline prefix test`
    );
  }
});
