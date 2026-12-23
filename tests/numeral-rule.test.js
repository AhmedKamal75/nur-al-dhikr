/**
 * numeral-rule.test.js — the app uses two numeral systems on purpose.
 *
 * A reference is Latin and LTR (2:255, #4757): an identifier a reader could carry
 * to another book or another site. A count or a position localizes through
 * digits() («صفحة ١/٣»). Two kinds of number on one screen is the rule applied
 * twice, not an inconsistency - and this test exists so the next person who
 * notices it corrects the rule rather than one of the instances.
 *
 * See docs/ARABIC-RESERVED-WORDS.md.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const card = readFileSync(ROOT + 'js/views/hadithCard.js', 'utf8');
const view = readFileSync(ROOT + 'js/views/hadith.js', 'utf8');
const doc = readFileSync(ROOT + 'docs/ARABIC-RESERVED-WORDS.md', 'utf8');

test('a hadith reference stays Latin and LTR', () => {
  assert.match(
    card,
    /hadith-card__number" dir="ltr">#\$\{escapeHTML\(num\)\}/,
    'the card prints #N in Latin digits inside an LTR span'
  );
  assert.doesNotMatch(card, /hadith-card__number[^>]*>#\$\{escapeHTML\(digits\(/);
});

test('a page position localizes', () => {
  assert.match(view, /hadith\.pageStatus[^`]*digits\(/, 'the pager formats through digits()');
});

test('the doc states the rule and names the pair that looks wrong', () => {
  assert.match(doc, /references stay Latin/i);
  assert.match(doc, /counts localize/i);
  assert.match(doc, /#4757/);
  assert.match(doc, /١\/٣/, 'and shows the localized pager it sits next to');
});
