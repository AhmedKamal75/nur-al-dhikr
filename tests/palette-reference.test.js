/**
 * palette-reference.test.js — a typed reference is a jump, not a search (C47)
 *
 * The palette could not take the one thing a reader most often types: `2:255`
 * matched nothing, because normalizeSearch() turns the colon into a space and
 * neither the surah matcher nor the ayah index can use "2" and "255" together.
 *
 * What these tests hold, in the order the owner set them:
 *   - every accepted form produces the same row and the same href;
 *   - Arabic-Indic digits are the same reference, not a different one;
 *   - an impossible reference produces no row at all, so today's absence line
 *     is untouched;
 *   - a query that is not a reference is unchanged;
 *   - meta-not-loaded still offers the row and lets the view's not-found state
 *     handle a number it cannot serve;
 *   - the row is additive: a two-term search is not hijacked;
 *   - the copy names the reference and carries no Quran text.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPaletteGroups, parseReference } from '../js/views/palette.js';

/** The surah meta shape the palette already reads (number + ayahCount). */
const META = [
  {
    number: 1,
    nameEn: 'Al-Fatihah',
    nameTransliteration: 'Al-Fatihah',
    nameAr: 'الفاتحة',
    ayahCount: 7,
  },
  {
    number: 2,
    nameEn: 'Al-Baqarah',
    nameTransliteration: 'Al-Baqarah',
    nameAr: 'البقرة',
    ayahCount: 286,
  },
  { number: 114, nameEn: 'An-Nas', nameTransliteration: 'An-Nas', nameAr: 'الناس', ayahCount: 6 },
];

const groups = (query, extra = {}) =>
  buildPaletteGroups({ query, lang: 'en', surahs: META, ...extra }).groups;

const referenceGroup = (query, extra = {}) =>
  groups(query, extra).find((g) => g.key === 'reference');

test('every accepted form lands on the same ayah and the same href', () => {
  for (const query of ['2:255', '2.255', '2 255', 'surah 2 ayah 255', 'Surah 2, ayah 255']) {
    const group = referenceGroup(query);
    assert.ok(group, `${query} must offer a reference row`);
    assert.equal(group.rows.length, 1, `${query} must offer exactly one row`);
    assert.equal(group.rows[0].href, '#/quran/2?ay=255', `${query} href`);
    assert.equal(group.rows[0].data.id, '2');
    assert.equal(group.rows[0].data.ay, '255');
    assert.equal(group.rows[0].action, 'navigate');
  }
});

test('Arabic-Indic digits are the same reference', () => {
  const group = referenceGroup('٢:٢٥٥');
  assert.ok(group, 'Arabic-Indic digits must parse');
  assert.equal(group.rows[0].href, '#/quran/2?ay=255');
  const spaced = referenceGroup('٢ ٢٥٥');
  assert.ok(spaced, 'Arabic-Indic digits with a space must parse');
  assert.equal(spaced.rows[0].href, '#/quran/2?ay=255');
  const arabic = buildPaletteGroups({ query: '2:255', lang: 'ar', surahs: META }).groups.find(
    (g) => g.key === 'reference'
  );
  assert.equal(arabic.rows[0].primary, 'سورة 2، الآية 255');
});

test('an out-of-range surah produces no row', () => {
  assert.equal(referenceGroup('115:1'), undefined);
  assert.equal(referenceGroup('0:1'), undefined);
  assert.equal(parseReference('115:1', META), null);
});

test('an out-of-range ayah produces no row', () => {
  assert.equal(referenceGroup('2:300'), undefined);
  assert.equal(parseReference('2:300', META), null);
  assert.equal(parseReference('2:287', META), null);
  assert.equal(parseReference('2:286', META)?.ayah, 286);
});

test('an impossible reference leaves the absence line alone', () => {
  const none = buildPaletteGroups({ query: '2:300', lang: 'en', surahs: META });
  assert.equal(
    none.groups.some((g) => g.key === 'reference'),
    false
  );
  const same = buildPaletteGroups({ query: 'zzzz', lang: 'en', surahs: META });
  assert.deepEqual(
    none.groups.map((g) => g.key),
    same.groups.map((g) => g.key),
    'an impossible reference adds no group at all'
  );
});

test('a query that is not a reference is unchanged', () => {
  for (const query of ['mercy', '2 255 tafsir', 'surah', 'ayah 255', 'baqarah', '2:', ':255']) {
    assert.equal(referenceGroup(query), undefined, `${query} must not be a reference`);
  }
});

test('meta-not-loaded still offers the row', () => {
  const group = referenceGroup('2:255', { surahs: [] });
  assert.ok(group, 'a cold start must still offer the reference');
  assert.equal(group.rows[0].href, '#/quran/2?ay=255');
  assert.equal(group.rows[0].secondary, '');
  // 114 surahs is a fixed fact, so that bound holds without meta; the AYAH
  // bound is the meta's, so an unverifiable ayah is still offered and the
  // Quran view's not-found state is what answers it.
  assert.equal(referenceGroup('115:1', { surahs: [] }), undefined);
  assert.ok(referenceGroup('2:300', { surahs: [] }), 'no meta means no ayah range check');
});

test('the row is additive and sits at the top', () => {
  const built = groups('2 255', {
    libraryHits: [{ item: { arabic: 'x' }, itemId: 'a1', category: { name: { en: 'Duas' } } }],
  });
  assert.equal(built[0].key, 'reference', 'the reference row is first');
  assert.ok(
    built.some((g) => g.key === 'library'),
    'the other groups still build, so a two-term search is not hijacked'
  );
});

test('the copy names the reference and carries no Quran text', () => {
  const row = referenceGroup('2:255').rows[0];
  assert.equal(row.primary, 'Surah 2, ayah 255');
  assert.equal(row.secondary, 'Al-Baqarah');
  assert.equal(/[\u0600-\u06FF]/.test(`${row.primary}${row.secondary}`), false);
});

test('the parser is strict about the whole query', () => {
  assert.deepEqual(parseReference('2:255', META), { surah: 2, ayah: 255, name: 'Al-Baqarah' });
  assert.equal(parseReference(' 2:255 ', META)?.surah, 2);
  assert.equal(parseReference('', META), null);
  assert.equal(parseReference('255', META), null);
});

test('the surah name in the row follows the UI language', () => {
  // The palette's existing ayah rows pick nameAr for Arabic and the
  // transliteration otherwise; this row must not disagree with them, or an
  // Arabic reader sees "Al-Baqarah" beside البقرة in the reader header.
  const arRow = buildPaletteGroups({ query: '2:255', lang: 'ar', surahs: META }).groups.find(
    (g) => g.key === 'reference'
  ).rows[0];
  assert.equal(arRow.secondary, 'البقرة');
  const enRow = referenceGroup('2:255').rows[0];
  assert.equal(enRow.secondary, 'Al-Baqarah');
  assert.equal(parseReference('2:255', META, 'ar')?.name, 'البقرة');
  assert.equal(parseReference('2:255', META)?.name, 'Al-Baqarah');
});
