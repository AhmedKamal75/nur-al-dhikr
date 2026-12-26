/**
 * tests/catalog-counts.test.js — the number the About page states about the
 * library is counted from the data, and it is counted HERE a second time.
 *
 * The sentence used to read "41 dua categories" and nothing in the tree
 * produced 41: the figure outlived the data it counted. Two rules follow, and
 * both are asserted below:
 *
 *  1. THE NUMBER IS DERIVED. js/core/config/counts.js is generated from
 *     data/catalog.json by scripts/catalog-counts.mjs. This test does not
 *     import that script's logic — it walks the catalogue with its own loop, so
 *     a bug in the generator cannot agree with itself.
 *
 *  2. THE SENTENCE FOLLOWS. Both languages carry {n} and no digits, and the
 *     rendered row shows the derived figure in the reader's own numerals.
 */
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { DUA_CATEGORY_COUNT, DUA_CATEGORY_LIBRARIES } from '../js/core/config/counts.js';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';
import { t } from '../js/core/i18n.js';
import { digits } from '../js/core/i18n/plural.js';

const ROOT = join(import.meta.dirname, '..');
const read = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));

/** Counted independently of the generator: same rule, separate loop. */
function countFromData() {
  const catalog = read('data/catalog.json');
  const libraries = [];
  let total = 0;
  for (const entry of catalog.libraries || []) {
    if (entry.enabled === false) continue;
    const doc = read(entry.file);
    const name = doc?.metadata?.name?.en || '';
    if (!name.toLowerCase().includes('dua')) continue;
    libraries.push(entry.id);
    total += (doc.categories || []).length;
  }
  return { total, libraries };
}

describe('the dua category count is derived from the data', () => {
  test('the generated constant is what the catalogue actually holds', () => {
    const counted = countFromData();
    assert.equal(
      DUA_CATEGORY_COUNT,
      counted.total,
      `js/core/config/counts.js says ${DUA_CATEGORY_COUNT}, the data holds ${counted.total} — run node scripts/catalog-counts.mjs --write`
    );
    assert.deepEqual([...DUA_CATEGORY_LIBRARIES].sort(), counted.libraries.sort());
  });

  test('the rule is stated where the number is produced', () => {
    const source = readFileSync(join(ROOT, 'scripts/catalog-counts.mjs'), 'utf8');
    assert.ok(/declared English name/.test(source), 'the definition is written down');
    assert.ok(/contains "Dua"/.test(source), 'and says exactly what it matches');
  });

  test('the About sentence carries a placeholder, not a number', () => {
    for (const [lang, dict] of [
      ['en', en],
      ['ar', ar],
    ]) {
      const sentence = dict['about.gd.library'];
      assert.ok(sentence.includes('{n}'), `${lang} carries {n}`);
      assert.ok(!/[0-9٠-٩]/.test(sentence), `${lang} carries no hand-written figure: ${sentence}`);
    }
  });

  test('both languages render the derived figure in their own numerals', () => {
    const n = DUA_CATEGORY_COUNT;
    const renderedEn = t('about.gd.library', 'en', { n: digits(n, 'en') });
    const renderedAr = t('about.gd.library', 'ar', { n: digits(n, 'ar') });
    assert.ok(renderedEn.includes(String(n)), `English shows ${n}: ${renderedEn}`);
    assert.ok(
      renderedAr.includes(digits(n, 'ar')),
      `Arabic shows ${digits(n, 'ar')}: ${renderedAr}`
    );
    assert.ok(!renderedEn.includes('{n}') && !renderedAr.includes('{n}'), 'no placeholder leaks');
  });
});
