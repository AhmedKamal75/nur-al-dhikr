/**
 * c107-copy-parity.test.js - what Copy gives back is what the card shows (C107).
 *
 * The card and the clipboard had two different ideas of whether a translation
 * is on screen. The card asks `showTranslation && lang !== 'ar'` and renders
 * the English only then (views/hadithCard.js:108); the hadith copy and the
 * hadith share built the English unconditionally, so an Arabic reader copied a
 * card with no English on it and the clipboard carried a paragraph they had
 * never seen. The library item's copy had the same shape one level down: it
 * called showTranslationFor/showTransliterationFor with no second argument, so
 * the `allowed` default of true overrode the toggle the card obeys.
 *
 * These tests are the promise in the release note: turn the translation off
 * and the copy stops carrying it, on every copy button that copies a card.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const { hadithClipboardText } = await import(ROOT + 'js/domain/hadithClipboard.js');
const { itemClipboardText } = await import(ROOT + 'js/app/shared.js');

const HADITH = {
  arabic:
    '\u0625\u0646\u0645\u0627 \u0627\u0644\u0623\u0639\u0645\u0627\u0644 \u0628\u0627\u0644\u0646\u064a\u0627\u062a',
  english: 'Actions are but by intention.',
  bookName: 'Sahih al-Bukhari',
  n: 1,
};

const ITEM = {
  arabic: '\u0627\u0644\u062d\u0645\u062f \u0644\u0644\u0647',
  transliteration: 'Al-hamdu lillah',
  translation: { en: 'All praise is due to Allah.' },
};

test('a hadith copy carries the translation when the card shows it', () => {
  const text = hadithClipboardText({ ...HADITH, lang: 'en', showTranslation: true });
  assert.ok(text.includes(HADITH.english), 'EN with the toggle on copies the English');
  assert.ok(text.startsWith(HADITH.arabic), 'the matn always leads');
});

test('a hadith copy drops the translation when the card hides it', () => {
  const text = hadithClipboardText({ ...HADITH, lang: 'en', showTranslation: false });
  assert.ok(!text.includes(HADITH.english), 'toggle off: no English in the clipboard');
  assert.ok(text.includes(HADITH.arabic), 'the matn is still copied');
});

test('an Arabic card never copies an English paragraph', () => {
  // The card renders no English in ar regardless of the toggle
  // (views/hadithCard.js:108), so the copy must not either.
  const text = hadithClipboardText({ ...HADITH, lang: 'ar', showTranslation: true });
  assert.ok(!text.includes(HADITH.english));
  assert.ok(text.includes(HADITH.arabic));
});

test('a hadith reference is written the way the card writes it', () => {
  const text = hadithClipboardText({ ...HADITH, lang: 'en', showTranslation: true });
  assert.ok(text.includes('\u2014 Sahih al-Bukhari #1'), 'book name, then #N');
  assert.ok(!text.includes('\u2116'), 'no numero sign in the copy');
});

test('a library item copy carries the translation only when the card shows it', () => {
  const on = itemClipboardText(ITEM, 'en', { showTranslation: true, showTransliteration: true });
  assert.ok(on.includes(ITEM.translation.en));
  assert.ok(on.includes(ITEM.transliteration));

  const off = itemClipboardText(ITEM, 'en', { showTranslation: false, showTransliteration: false });
  assert.ok(!off.includes(ITEM.translation.en), 'toggle off: no translation');
  assert.ok(!off.includes(ITEM.transliteration), 'toggle off: no transliteration');
  assert.ok(off.includes(ITEM.arabic), 'the matn is still copied');
});

test('the defaults stay permissive for callers that pass nothing', () => {
  // Backwards compatibility: a caller that passes no options gets what it got
  // before, so this change cannot silently empty anyone's clipboard.
  const text = itemClipboardText(ITEM, 'en');
  assert.ok(text.includes(ITEM.translation.en));
  assert.ok(text.includes(ITEM.transliteration));
});

test('both hadith buttons go through the one builder', () => {
  const items = readFileSync(ROOT + 'js/app/handlers/items.js', 'utf8');
  const calls = items.match(/hadithClipboardText\(\{/g) || [];
  assert.equal(calls.length, 2, 'copy and share both call it');
  // Neither one still builds the three lines inline.
  assert.doesNotMatch(items, /\\n\\n\$\{h\.en\}/, 'no inline ar/en/reference concatenation');
});

test('no clipboard line in the app writes the numero sign', () => {
  // C107's ruling: the copy follows the numeral rule, so a reference is `#`.
  // The sign lived in exactly two clipboard lines and nowhere else.
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = dir + '/' + entry.name;
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith('.js')) files.push(path);
    }
  };
  walk(ROOT + 'js');
  const offenders = files.filter((f) => readFileSync(f, 'utf8').includes('\u2116'));
  assert.deepEqual(offenders, [], 'the numero sign is gone from js/');
});
