/**
 * tests/android-assets-parity.test.js — the native bundle is a copy, and nothing kept it honest.
 *
 * `android/app/src/main/assets/` carries its own copy of libraries that also live
 * in `data/`. They are identical today. Nothing in the build regenerates them, so
 * the first edit to one side would reach a reader through the other and no test
 * would notice.
 *
 * The invariant: for every data file the native app bundles, the copy is
 * identical to its source. Files that exist only in the bundle are allowed — the
 * direction that matters is data -> asset, because data is what gets edited.
 *
 * Measured 12:07: adhkar.json 168 items, identical; mushaf/ 604 surah files,
 * identical; the bundle also carries `mushaf/lines.json` and
 * `prayer-countries.json`, which have no counterpart in `data/` and no generator
 * in the repository.
 *
 * Generating the asset at build time is the better fix and is a later change.
 * This test is what holds until then.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const ASSETS = join(ROOT, 'android/app/src/main/assets');

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));

describe('the native bundle matches the data it copies', () => {
  test('adhkar.json is identical to data/adhkar.json', () => {
    const source = join(ROOT, 'data/adhkar.json');
    const asset = join(ASSETS, 'adhkar.json');
    assert.ok(existsSync(asset), 'the bundle no longer carries adhkar.json');
    assert.deepEqual(
      readJson(asset),
      readJson(source),
      'android/app/src/main/assets/adhkar.json has drifted from data/adhkar.json',
    );
  });

  test('every mushaf surah file in data/ is in the bundle, unchanged', () => {
    const sourceDir = join(ROOT, 'data/mushaf');
    const assetDir = join(ASSETS, 'mushaf');
    assert.ok(existsSync(assetDir), 'the bundle no longer carries mushaf/');
    const sources = readdirSync(sourceDir).filter((f) => f.endsWith('.json'));
    assert.ok(sources.length > 0, 'data/mushaf holds no JSON files');
    const drifted = [];
    const missing = [];
    for (const file of sources) {
      const asset = join(assetDir, file);
      if (!existsSync(asset)) {
        missing.push(file);
        continue;
      }
      try {
        assert.deepEqual(readJson(asset), readJson(join(sourceDir, file)));
      } catch {
        drifted.push(file);
      }
    }
    assert.deepEqual(missing, [], `surah files absent from the bundle: ${missing.join(', ')}`);
    assert.deepEqual(drifted, [], `surah files that differ from data/: ${drifted.join(', ')}`);
  });
});
