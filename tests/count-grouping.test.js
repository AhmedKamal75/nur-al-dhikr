/**
 * tests/count-grouping.test.js — a counted quantity is grouped.
 *
 * The collections list is where a reader meets five-digit numbers: «٧٥٨٠ حديثًا»
 * on the Bukhari tile, «٣٤٢٣٩ حديثًا» over the grid. Counting digits is the
 * reader's work; the separator is the interface's. The Arabic separator is
 * U+066C, the one the attribution rows already use, not a Latin comma.
 *
 * Below a thousand nothing changes, and the digits themselves stay what the
 * interface's numerals are: Latin in English, Arabic-Indic in Arabic.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { countedPhrase, groupCount } from '../js/core/i18n/plural.js';

describe('a grouped count', () => {
  test('groups four and five digit numbers in English', () => {
    assert.equal(countedPhrase('hadith', 7580, 'en'), '7,580 hadiths');
    assert.equal(countedPhrase('hadith', 34239, 'en'), '34,239 hadiths');
    assert.equal(countedPhrase('chapter', 1234, 'en'), '1,234 chapters');
  });

  test('groups with the Arabic thousands separator in Arabic', () => {
    assert.equal(countedPhrase('hadith', 7580, 'ar'), '٧٬٥٨٠ حديثًا');
    assert.equal(countedPhrase('hadith', 34239, 'ar'), '٣٤٬٢٣٩ حديثًا');
    assert.equal(countedPhrase('item', 34239, 'ar'), '٣٤٬٢٣٩ عنصرًا');
  });

  test('the separator is U+066C, never a Latin comma, in Arabic', () => {
    const phrase = countedPhrase('hadith', 7580, 'ar');
    assert.ok(phrase.includes('\u066C'), 'U+066C groups the thousands');
    assert.ok(!phrase.includes(','), 'a Latin comma is not an Arabic separator');
  });

  test('leaves three digits and below untouched, in both languages', () => {
    assert.equal(countedPhrase('chapter', 97, 'ar'), '٩٧ بابًا');
    assert.equal(countedPhrase('chapter', 97, 'en'), '97 chapters');
    assert.equal(countedPhrase('hadith', 999, 'en'), '999 hadiths');
    assert.equal(countedPhrase('hadith', 999, 'ar'), '٩٩٩ حديثًا');
    assert.equal(countedPhrase('hadith', 1000, 'en'), '1,000 hadiths');
  });

  test('the bare grouping helper keeps the interface numerals', () => {
    assert.equal(groupCount(7580, 'en'), '7,580');
    assert.equal(groupCount(7580, 'ar'), '٧٬٥٨٠');
    assert.equal(groupCount(0, 'en'), '0');
    assert.equal(groupCount(12, 'ar'), '١٢');
  });
});
