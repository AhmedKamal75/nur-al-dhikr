/**
 * tests/item-share-link.test.js - (C54) an azkar share carries a link back to it.
 *
 * Pure pieces only: the address builder and the payload it feeds. The handler's
 * behaviour is driven in a real browser by tests/e2e/item-share-link.spec.js,
 * because it needs navigator.share and navigator.clipboard.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { itemShareUrl, buildItemShareData, ayahShareFields } from '../js/services/shareCard.js';
import { buildHash, safeDecode } from '../js/core/router.js';
import { VIEWS } from '../js/core/config.js';
import { focusRoute } from '../js/services/focusQueue.js';
import { t } from '../js/core/i18n.js';

const HREF = 'https://reader.test/app/';
const entry = (categoryId, itemId) => ({ category: { id: categoryId }, item: { id: itemId } });
const morning = entry('morning', 'adh-mor-001');
const LINK = 'https://reader.test/app/#/focus/morning/adh-mor-001';

test('the link is the focus route the app itself builds, made absolute', () => {
  assert.equal(
    itemShareUrl(morning, HREF),
    `https://reader.test/app/${buildHash(VIEWS.FOCUS, focusRoute(morning))}`
  );
  assert.equal(itemShareUrl(morning, HREF), LINK);
});

test('both segments are encoded the way buildHash encodes them', () => {
  const odd = entry('my cat/gor', 'adh mor 1');
  assert.equal(
    itemShareUrl(odd, HREF),
    `https://reader.test/app/${buildHash(VIEWS.FOCUS, focusRoute(odd))}`
  );
});

test('the router reads the link back as the same category and item', () => {
  const odd = entry('my cat/gor', 'adh mor 1');
  const hash = new URL(itemShareUrl(odd, HREF)).hash;
  const segments = hash.slice(1).split('/').filter(Boolean);
  assert.equal(segments[0], VIEWS.FOCUS);
  assert.equal(safeDecode(segments[1]), 'my cat/gor');
  assert.equal(safeDecode(segments[2]), 'adh mor 1');
});

test('no link rather than a half-built one', () => {
  assert.equal(itemShareUrl(null, HREF), '');
  assert.equal(itemShareUrl({}, HREF), '');
  assert.equal(itemShareUrl({ category: { id: 'morning' } }, HREF), '');
  assert.equal(itemShareUrl({ item: { id: 'adh-mor-001' } }, HREF), '');
  assert.equal(itemShareUrl(entry('', 'adh-mor-001'), HREF), '');
});

test('an unparseable page address yields no link', () => {
  assert.equal(itemShareUrl(morning, 'not a url'), '');
  assert.equal(itemShareUrl(morning, ''), '');
});

test('the payload carries the link, and the clipboard form ends with it', () => {
  const share = buildItemShareData(morning, { title: 'Morning', text: 'سبحان الله' }, HREF);
  assert.equal(share.title, 'Morning');
  assert.equal(share.text, 'سبحان الله');
  assert.equal(share.url, LINK);
  assert.equal(share.clipboardText, `سبحان الله\n${LINK}`);
  assert.ok(share.clipboardText.endsWith(`\n${LINK}`), 'the link is on its own last line');
});

test('a refused link degrades the share instead of emptying it', () => {
  const share = buildItemShareData({}, { title: 'Morning', text: 'سبحان الله' }, HREF);
  assert.equal(share.url, '');
  assert.equal(share.text, 'سبحان الله');
  assert.equal(share.clipboardText, 'سبحان الله', 'no trailing newline when there is no link');
  const fields = ayahShareFields(share);
  assert.deepEqual(fields, { title: 'Morning', text: 'سبحان الله' });
  assert.equal('url' in fields, false, 'no url key at all, not an empty one');
});

test('the share fields carry the url when there is one', () => {
  const share = buildItemShareData(morning, { title: 'Morning', text: 'x' }, HREF);
  assert.deepEqual(ayahShareFields(share), { title: 'Morning', text: 'x', url: LINK });
});

test('the new toast exists in both languages and differs between them', () => {
  const en = t('card.imageSavedWithLink', 'en');
  const ar = t('card.imageSavedWithLink', 'ar');
  assert.ok(en && en !== 'card.imageSavedWithLink', 'English text');
  assert.ok(ar && ar !== 'card.imageSavedWithLink', 'Arabic text');
  assert.notEqual(en, ar, 'translated, not copied');
  assert.match(ar, /[\u0600-\u06FF]/, 'Arabic is Arabic script');
});
