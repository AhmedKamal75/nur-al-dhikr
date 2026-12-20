/**
 * tests/dates-era-label.test.js — (C84) the era suffix is a word, not a constant.
 *
 * Two places wrote "AH" into a template by hand: the Ramadan header and the
 * calendar event dialog. An Arabic reader expects «هـ» after a Hijri year and a
 * Latin reader expects "AH", so the era has to follow the interface language
 * rather than the source file. Both now use the `calendar.ah` key the calendar
 * and the home hero already carried.
 *
 * The rendered pair is proven in the browser, but the Ramadan hero only renders
 * during Ramadan, so this pins the source: no hand-written "AH" comes back, and
 * both sites read the key.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { ar } from '../js/core/i18n/ar.js';
import { en } from '../js/core/i18n/en.js';

const ROOT = new URL('..', import.meta.url).pathname;
const src = (p) => readFileSync(`${ROOT}${p}`, 'utf8');

describe('the Hijri era suffix', () => {
  test('the key is the era word in each language, and they differ', () => {
    assert.equal(en['calendar.ah'], 'AH');
    assert.equal(ar['calendar.ah'], 'هـ');
    assert.notEqual(ar['calendar.ah'], en['calendar.ah'], 'AR must not fall back to EN');
  });

  test('no file writes the era by hand any more', () => {
    for (const file of ['js/views/ramadan.js', 'js/ui/calendarModals.js']) {
      const text = src(file);
      assert.ok(
        !/\$\{[^}]*year\}\s+AH/.test(text),
        `${file} still formats a Hijri year with a literal AH`
      );
      assert.match(text, /t\('calendar\.ah', lang\)/, `${file} does not read the era key`);
    }
  });
});
