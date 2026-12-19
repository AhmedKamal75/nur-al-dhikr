/**
 * tests/units-join-nbsp.test.js — a number and its unit do not break apart.
 *
 * The served 311 build showed the English download label as
 * "Download for offline · 12.4" / "MB": the button wraps its label now, which
 * was the fix, but the line broke between the number and the unit it belongs
 * to. Arabic never did that, which is why the sweep's own records (English
 * only) never showed it.
 *
 * The app's convention for keeping two words together is U+00A0 in the string,
 * already used by several i18n values. These assertions pin it at the two
 * places a count or a size is joined to its unit, so the rule holds for every
 * surface that prints a size, not for the one button that showed it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatBytes } from '../js/core/utils.js';
import { t } from '../js/core/i18n.js';

const NBSP = '\u00a0';

test('formatBytes joins every tier with a non-breaking space', () => {
  const samples = [
    [0, 'B'],
    [512, 'B'],
    [2048, 'KB'],
    [12966431, 'MB'],
    [2 * 1024 * 1024 * 1024, 'GB'],
  ];
  for (const [bytes] of samples) {
    for (const lang of ['en', 'ar']) {
      const out = formatBytes(bytes, lang);
      assert.ok(out, `${bytes} ${lang} produced nothing`);
      assert.ok(
        out.includes(NBSP),
        `${bytes} ${lang} -> ${JSON.stringify(out)}: number and unit are not joined by U+00A0`
      );
      // The unit itself must not be preceded by a breakable space.
      assert.doesNotMatch(
        out,
        / [^\s]/,
        `${bytes} ${lang} -> ${JSON.stringify(out)}: a plain space precedes the unit`
      );
    }
  }
});

test('the clock units do not break between the number and the unit', () => {
  for (const lang of ['en', 'ar']) {
    for (const key of ['units.h', 'units.m']) {
      const out = t(key, lang, { n: lang === 'ar' ? '١٢' : '12' });
      assert.ok(
        out.includes(NBSP),
        `${key} ${lang} -> ${JSON.stringify(out)}: no U+00A0 between number and unit`
      );
      assert.doesNotMatch(out, / /, `${key} ${lang} -> ${JSON.stringify(out)}: contains a space`);
    }
  }
});
