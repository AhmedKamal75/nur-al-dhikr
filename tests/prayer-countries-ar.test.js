/**
 * tests/prayer-countries-ar.test.js — the Arabic country rows cover the
 * asset exactly, and each row says how its name was obtained.
 *
 * WHY THIS EXISTS. The country notes a reader sees are English in the Arabic
 * build. data/prayer-countries-ar.json carries all 28 rows in Arabic, and it is
 * data with no renderer yet — so the invariant that keeps it true while it
 * waits is this test: the rows and the asset's rows are the same set, in both
 * directions, and each row's country is the country the asset names.
 *
 * THE VOCABULARY IS A CLAIM, NOT A LABEL. `name_status` says what was done to
 * produce the Arabic, and only three things were ever done:
 *   - asset-name      the body's own Arabic, taken from the asset's
 *                     authority.name_native, NOT verified against the body;
 *   - transliterated  rendered into Arabic from the body's own Latin, Turkish,
 *                     Indonesian, Malay or Bengali name;
 *   - no-single-body  the asset itself says there is no single national body,
 *                     so the Arabic says that rather than inventing one.
 * "Official" was the first vocabulary and it is a claim nobody made: an
 * authority's endorsement is not something the asset records.
 */
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const read = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));

const asset = read('android/app/src/main/assets/prayer-countries.json');
const arabic = read('data/prayer-countries-ar.json');

const STATUSES = new Set(['asset-name', 'transliterated', 'no-single-body']);

describe('the Arabic country rows cover the asset exactly', () => {
  const assetCodes = new Set(asset.rows.map((r) => r.iso2));
  const arabicCodes = new Set(Object.keys(arabic.countries));

  test('every iso2 the asset carries has a row', () => {
    const missing = [...assetCodes].filter((c) => !arabicCodes.has(c));
    assert.deepEqual(missing, [], `asset countries with no Arabic row: ${missing.join(', ')}`);
  });

  test('no row exists for an iso2 the asset does not carry', () => {
    const extra = [...arabicCodes].filter((c) => !assetCodes.has(c));
    assert.deepEqual(extra, [], `Arabic rows for countries the asset lacks: ${extra.join(', ')}`);
  });

  test('each row is the country the asset names', () => {
    for (const row of asset.rows) {
      const mine = arabic.countries[row.iso2];
      assert.equal(mine.country_en, row.country_en, `${row.iso2} names the wrong country`);
      assert.ok(mine.authority_name_ar.trim(), `${row.iso2} has no Arabic name`);
    }
  });

  test('every row says what was done to its name, in the three-value vocabulary', () => {
    for (const [code, row] of Object.entries(arabic.countries)) {
      assert.ok(STATUSES.has(row.name_status), `${code}: unexpected status ${row.name_status}`);
      assert.ok(!/official|unresolved/.test(row.name_status), `${code}: retired vocabulary`);
    }
    const counts = Object.values(arabic.countries).reduce((acc, r) => {
      acc[r.name_status] = (acc[r.name_status] || 0) + 1;
      return acc;
    }, {});
    assert.deepEqual(counts, { 'asset-name': 16, transliterated: 10, 'no-single-body': 2 });
  });

  test('a name taken from the asset is the asset’s own bytes', () => {
    // Not a retyped copy: for the sixteen, the Arabic must BE the asset's
    // authority.name_native, character for character.
    const rows = new Map(asset.rows.map((r) => [r.iso2, r]));
    let checked = 0;
    for (const [code, row] of Object.entries(arabic.countries)) {
      if (row.name_status !== 'asset-name') continue;
      const own = rows.get(code)?.authority?.name_native;
      assert.ok(own, `${code} claims an asset name the asset does not carry`);
      assert.equal(row.authority_name_ar, own, `${code}: the Arabic is not the asset’s own`);
      checked++;
    }
    assert.equal(checked, 16, 'sixteen names are the asset’s own');
  });

  test('the two no-single-body rows say so rather than naming a body', () => {
    const rows = new Map(asset.rows.map((r) => [r.iso2, r]));
    for (const [code, row] of Object.entries(arabic.countries)) {
      if (row.name_status !== 'no-single-body') continue;
      // The asset marks these two with the literal string "none" in
      // authority.name_native and type "none", so the Arabic row saying there
      // is no single body is the asset's own position, not an invention.
      const own = rows.get(code)?.authority;
      assert.ok(
        !own?.name_native || own.name_native === 'none' || own.type === 'none',
        `${code}: the asset names a body`
      );
      assert.ok(row.authority_name_ar.length > 0);
    }
  });
});
