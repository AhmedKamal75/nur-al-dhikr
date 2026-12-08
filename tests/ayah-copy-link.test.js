/**
 * tests/ayah-copy-link.test.js - (C51) "Copy link" in the ayah detail action row.
 *
 * Pure pieces only: the row markup, the fallback dialog, the strings. The
 * handler's clipboard behaviour is driven in a real browser by
 * tests/e2e/ayah-copy-link.spec.js, because it needs navigator.clipboard.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildMushafAyahDetail, buildAyahLinkDialog } from '../js/views/ayahStudy.js';
import { DEFAULT_SETTINGS } from '../js/core/config.js';
import { t } from '../js/core/i18n.js';
import { mergedClickHandlers } from '../js/app/events.js';
import { ayahShareUrl } from '../js/services/shareCard.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));
const surah1 = read('data/quran/1.json');
const quranMeta = read('data/quran-meta.json');

const stateFor = (language) => ({
  settings: { ...DEFAULT_SETTINGS, language, audio: { ayahFollow: true } },
  quran: { meta: quranMeta, surahs: { 1: surah1 } },
  mushafSession: {},
  ayahBookmarks: [],
  ayahBookmarkFolders: [],
  ayahNotes: {},
  hifzRecords: {},
  quranWords: {},
  tafsirEditions: { editions: [] },
  tafsir: {},
});

const detail = (language) => buildMushafAyahDetail('نص', surah1, 1, 2, stateFor(language), 1);

const rowOf = (html, action) => {
  const m = html.match(new RegExp(`<button[^>]*data-action="${action}"[^>]*>[\\s\\S]*?</button>`));
  return m ? m[0] : null;
};

test('the action row carries Copy link beside Share, with the verse it is for', () => {
  const html = detail('en');
  const copyLink = rowOf(html, 'ayah-copy-link');
  assert.ok(copyLink, 'a Copy link button is rendered');
  assert.match(copyLink, /data-surah="1"/);
  assert.match(copyLink, /data-ayah="2"/);
  assert.ok(copyLink.includes('Copy link'), 'English label');
  const iShare = html.indexOf('data-action="ayah-share"');
  const iLink = html.indexOf('data-action="ayah-copy-link"');
  assert.ok(iLink > 0 && iShare > 0 && Math.abs(iLink - iShare) < 700, 'beside share');
});

test('the Arabic row carries the Arabic label, not the English one', () => {
  const copyLink = rowOf(detail('ar'), 'ayah-copy-link');
  assert.ok(copyLink.includes('نسخ الرابط'));
  assert.ok(!copyLink.includes('Copy link'));
});

test('the plain Copy button and the Share button are unchanged', () => {
  const html = detail('en');
  const copy = rowOf(html, 'mushaf-copy-ayah');
  assert.ok(copy, 'plain Copy still renders');
  assert.match(copy, /data-text="نص"/, 'it still copies the verse text, not a link');
  assert.match(copy, /data-surah="1"/);
  assert.match(copy, /data-ayah="2"/);
  assert.ok(!copy.includes('http') && !copy.includes('#/quran'), 'no link in the Copy payload');
  const share = rowOf(html, 'ayah-share');
  assert.ok(share && share.includes('Share as image'));
  assert.equal(html.split('data-action="ayah-share"').length - 1, 1, 'one share button');
});

test('the action is registered, so the button is not an orphan', () => {
  assert.equal(typeof mergedClickHandlers['ayah-copy-link'], 'function');
});

test('the link the button copies is the shipped verse route', () => {
  assert.equal(
    ayahShareUrl(1, 2, 'https://reader.test/app/', surah1.ayahs.length),
    'https://reader.test/app/#/quran/1?ay=2'
  );
});

test('the fallback dialog shows the link read-only and never claims a copy', () => {
  const url = 'https://reader.test/app/#/quran/1?ay=2';
  for (const lang of ['en', 'ar']) {
    const html = buildAyahLinkDialog(lang, url);
    assert.match(html, /<input[^>]*\breadonly\b[^>]*>/, `${lang}: read-only field`);
    assert.ok(html.includes(`value="${url}"`), `${lang}: the link is the field value`);
    assert.ok(html.includes('data-action="modal-close"'), `${lang}: it can be closed`);
    assert.ok(!html.includes(t('quran.linkCopied', lang)), `${lang}: no "Link copied" claim`);
    assert.ok(!html.includes(t('card.copied', lang)), `${lang}: no "Copied" claim`);
  }
  assert.match(buildAyahLinkDialog('en', url), /did not let the app copy it/);
});

test('the dialog escapes the link and shows nothing for an empty one', () => {
  const html = buildAyahLinkDialog('en', 'https://x.test/#/quran/1?ay=2&a="><b>');
  assert.ok(!html.includes('"><b>'), 'a quote cannot break out of the attribute');
  assert.ok(html.includes('&amp;'), 'ampersand escaped');
  assert.equal(buildAyahLinkDialog('en', ''), '');
});

test('every new string exists in both languages and differs between them', () => {
  for (const key of [
    'quran.copyLink',
    'quran.linkCopied',
    'quran.linkDialogTitle',
    'quran.linkDialogBody',
    'quran.linkFieldLabel',
  ]) {
    const en = t(key, 'en');
    const ar = t(key, 'ar');
    assert.ok(en && en !== key, `${key} has English`);
    assert.ok(ar && ar !== key, `${key} has Arabic`);
    assert.notEqual(en, ar, `${key} is translated, not copied`);
    assert.match(ar, /[\u0600-\u06FF]/, `${key} Arabic is Arabic script`);
  }
});
