/**
 * tests/quran-window-range.test.js — (v5.17.253, C53) the reader says which
 * verses it is showing.
 *
 * The header already carries the surah's verse count. When the reader has a
 * window on screen, that same line states the range instead, so the change is
 * words in one existing row and nothing is added or removed above the list —
 * which is what keeps C47/C49's centring out of it.
 *
 * The fixture's ayah text is a plain marker, not scripture: no Qur'an text
 * lives in a test file.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { renderQuran } from '../js/views/quran.js';
import { initialState } from '../js/core/state/initial.js';

const META = {
  surahs: [
    {
      number: 2,
      nameAr: 'البقرة',
      nameEn: 'Al-Baqarah',
      nameTransliteration: 'Al-Baqarah',
      ayahCount: 286,
      revelationType: 'Medinan',
    },
    {
      number: 1,
      nameAr: 'الفاتحة',
      nameEn: 'Al-Fatiha',
      nameTransliteration: 'Al-Fātiḥah',
      ayahCount: 7,
      revelationType: 'Meccan',
    },
  ],
};

const surahOf = (number, count) => ({
  number,
  ayahs: Array.from({ length: count }, (_, i) => ({
    number: i + 1,
    text: `MARKER-${number}-${i + 1}`,
    translation: '',
  })),
});

const html = (over = {}) =>
  renderQuran({
    ...initialState(),
    activeParams: { id: '2' },
    quran: { meta: META, surahs: { 1: surahOf(1, 7), 2: surahOf(2, 286) } },
    ...over,
  });

test('a windowed surah states the range in the line that already exists', () => {
  const out = html({ readerWindow: { surah: '2', from: 226, to: 255, ayParam: 255 } });
  assert.ok(out.includes('Verses 226\u2013255 of 286'), 'the range, in plain digits');
  assert.ok(!out.includes('286 verses'), 'the whole-surah count is replaced, not repeated');
  assert.equal(
    (out.match(/class="quran-reader__meta"/g) || []).length,
    1,
    'one meta line: no second row was added'
  );
  assert.ok(
    out.indexOf('quran-reader__meta') < out.indexOf('ayah-list'),
    'and it sits above the list, where the count line already was'
  );
});

test('the range names the slice that is actually rendered', () => {
  const out = html({ readerWindow: { surah: '2', from: 226, to: 255, ayParam: 255 } });
  assert.ok(out.includes('MARKER-2-226'), 'first verse of the slice is on the page');
  assert.ok(out.includes('MARKER-2-255'), 'last verse of the slice is on the page');
  assert.ok(!out.includes('MARKER-2-225'), 'the verse before the slice is not');
  assert.ok(!out.includes('MARKER-2-256'), 'nor the verse after it');
});

test('a whole surah keeps the plain count and claims no range', () => {
  const out = html({ readerWindow: { surah: '2', from: 1, to: 286, ayParam: null } });
  assert.ok(out.includes('286 verses'));
  assert.ok(!out.includes('of 286'), 'no range sentence for a full surah');
  assert.ok(!out.includes('Verses '), 'and nothing that starts like one');
});

test('a surah shorter than the window never claims a range', () => {
  const out = html({
    activeParams: { id: '1' },
    readerWindow: { surah: '1', from: 1, to: 30, ayParam: null },
  });
  assert.ok(out.includes('7 verses'), 'clamped window is the whole surah');
  assert.ok(!out.includes('of 7'), 'so no range sentence');
});

test('Arabic uses the Arabic sentence, with Western digits', () => {
  const out = html({
    readerWindow: { surah: '2', from: 226, to: 255, ayParam: 255 },
    settings: { ...initialState().settings, language: 'ar' },
  });
  assert.ok(out.includes('الآيات 226\u2013255 من 286'), 'the Arabic sentence');
  // (v5.17.301) The range is a reference and stays Western, but the counted
  // controls beside it are Arabic-Indic now, so the assertion is about the
  // sentence rather than the whole reader: a blanket no-Eastern-digits rule
  // would forbid the release's own fix.
  const sentence = out.slice(out.indexOf('الآيات'), out.indexOf('الآيات') + 40);
  assert.ok(!/[\u0660-\u0669]/.test(sentence), 'the range sentence stays Western');
});

test('the range is the reader window, not the deep link', () => {
  // the window says 226-255; the hash names 255. The line states the slice.
  const out = html({
    activeParams: { id: '2', ay: '255' },
    readerWindow: { surah: '2', from: 226, to: 255, ayParam: 255 },
  });
  assert.ok(out.includes('Verses 226\u2013255 of 286'));
  assert.ok(!out.includes('Verses 255\u2013255'), 'not the single tapped verse');
});
