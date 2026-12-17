/**
 * tests/format-bytes-language.test.js — (v5.17.299) the byte-size formatter
 * speaks the reader's language, and cannot be called without one.
 *
 * The defect this replaces was visible, not theoretical: in the Arabic
 * interface "12.4 MB" rendered as "MB 12.4", because a space between Latin
 * digits and a Latin unit inside a right-to-left paragraph lets the unit take
 * the paragraph direction and jump in front of its number. The fix is Arabic
 * digits and Arabic unit words, so the value is one right-to-left run; a bidi
 * control character would have fixed the picture while leaving the text wrong
 * to copy, to a screen reader, or in a plain text field.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { formatBytes, toArabicDigits } from '../js/core/utils.js';

describe('formatBytes in the reader language', () => {
  test('English keeps its units and Latin digits', () => {
    assert.equal(formatBytes(12966431, 'en'), '12.4 MB');
    assert.equal(formatBytes(178 * 1024 * 1024, 'en'), '178 MB', 'a whole value keeps no decimal');
    assert.equal(formatBytes(75789, 'en'), '74 KB');
    assert.equal(formatBytes(900, 'en'), '900 B');
    assert.equal(formatBytes(0, 'en'), '0 B');
  });

  test('Arabic uses Arabic-Indic digits and a spelled-out unit', () => {
    assert.equal(formatBytes(12966431, 'ar'), '١٢٫٤ ميجابايت');
    assert.equal(formatBytes(75789, 'ar'), '٧٤ كيلوبايت');
    assert.equal(formatBytes(900, 'ar'), '٩٠٠ بايت');
    assert.equal(formatBytes(0, 'ar'), '٠ بايت');
    assert.equal(formatBytes(1610612736, 'ar'), '١٫٥ غيغابايت');
    assert.equal(
      formatBytes(178 * 1024 * 1024, 'ar'),
      '١٧٨ ميجابايت',
      'a whole value keeps no decimal'
    );
  });

  test('Arabic output carries no Latin digit and no Latin unit', () => {
    for (const n of [0, 900, 75789, 12966431, 1610612736]) {
      const text = formatBytes(n, 'ar');
      assert.doesNotMatch(text, /[0-9]/, `${text} must not carry a Latin digit`);
      assert.doesNotMatch(text, /\b(KB|MB|GB|B)\b/, `${text} must not carry a Latin unit`);
      assert.match(text, /[٠-٩]/, `${text} must carry an Arabic-Indic digit`);
    }
  });

  test('the decimal mark is the Arabic one, not a dot', () => {
    const text = formatBytes(12966431, 'ar');
    assert.ok(text.includes('\u066B'), 'U+066B is the Arabic decimal separator');
    assert.ok(!text.includes('.'), 'a dot would split the number out of the RTL run');
    assert.equal(toArabicDigits('12.4'), '١٢٫٤');
  });

  test('the language is required, so no call site can quietly keep Latin digits', () => {
    // The message matters, not just the throw: an undefined language would
    // also blow up on a missing unit table, and that failure would say nothing
    // about what the caller did wrong.
    assert.throws(() => formatBytes(1024), /needs a language/);
    assert.throws(() => formatBytes(1024, undefined), /needs a language/);
    assert.throws(() => formatBytes(1024, 'fr'), /needs a language/);
  });

  test('the nullish contract still returns null rather than a size', () => {
    assert.equal(formatBytes(-1, 'ar', { nullish: true }), null);
    assert.equal(formatBytes(Number.NaN, 'en', { nullish: true }), null);
  });
});
