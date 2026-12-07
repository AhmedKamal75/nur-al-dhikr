/**
 * tests/quran-loading-target.test.js — (v5.17.243, C46) the loading branch
 * names the verse the reader tapped.
 *
 * A verse link lands on the reader with the skeleton on screen and, before
 * this line, nothing saying which verse was coming. Two halves have to hold,
 * and the second is the one a careless test misses: the line names the tapped
 * verse while the surah loads, AND it is gone once the text lands. A test that
 * proved only the first would pass with a permanent second heading.
 *
 * The fixture's ayah text is a plain marker, not scripture: the rule is that
 * no Qur'an text lives in a test file, and the marker is enough to prove the
 * text landed and that the loading branch carried none of it.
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
  ],
};

const MARKER = 'MARKER-AYAH-TEXT';
// A contiguous surah, because the reader slices by ayah number: a synthetic
// one-ayah surah whose only ayah is numbered 255 cannot render (window 1..1),
// which is the harness's shape and not the product's. The marker sits on the
// verse the deep link names.
const LOADED = {
  number: 2,
  ayahs: Array.from({ length: 255 }, (_, i) => ({
    number: i + 1,
    text: i + 1 === 255 ? MARKER : 'placeholder',
    translation: '',
  })),
};

const loadingHTML = (over = {}) => renderQuran({ ...initialState(), ...over });

test('meta loaded, surah still loading: the line names the surah and the verse', () => {
  const html = loadingHTML({
    activeParams: { id: '2', ay: '255' },
    quran: { meta: META, surahs: {} },
  });
  assert.match(html, /class="quran-reader__loading-target"/);
  assert.ok(html.includes('Loading Al-Baqarah, verse 255'), 'names the surah and the verse');
  assert.equal((html.match(/class="sk-ayah-card"/g) || []).length, 4, 'the skeleton is unchanged');
  assert.ok(!html.includes(MARKER), 'and no Qur\u2019an text in the loading branch');
});

test('meta not loaded: the line falls back to the plain reference', () => {
  const html = loadingHTML({ activeParams: { id: '2', ay: '255' } });
  assert.match(html, /class="quran-reader__loading-target"/);
  assert.ok(html.includes('Loading verse 2:255'), 'the 2:255 form, from the hash');
});

test('once the text lands the line is gone, and the ayah is what is on screen', () => {
  const html = loadingHTML({
    activeParams: { id: '2', ay: '255' },
    readerWindow: { from: 255, to: 255 },
    quran: { meta: META, surahs: { 2: LOADED } },
  });
  assert.ok(!html.includes('quran-reader__loading-target'), 'no second heading once loaded');
  assert.ok(!html.includes('Loading Al-Baqarah'), 'and no stale loading sentence');
  assert.ok(html.includes(MARKER), 'the ayah itself is rendered');
  assert.ok(html.includes('quran-reader__header'), 'the real header is the only heading');
});

test('Arabic names the surah in Arabic and uses the Arabic sentence', () => {
  const html = loadingHTML({
    activeParams: { id: '2', ay: '255' },
    settings: { ...initialState().settings, language: 'ar' },
    quran: { meta: META, surahs: {} },
  });
  assert.ok(
    html.includes('جارٍ تحميل البقرة، الآية 255'),
    'the Arabic sentence with the Arabic name'
  );
  assert.ok(!html.includes('Loading'), 'no English leaks into the Arabic render');
});

test('a plain surah tap with no verse in the hash renders no line at all', () => {
  const html = loadingHTML({ activeParams: { id: '2' }, quran: { meta: META, surahs: {} } });
  assert.ok(!html.includes('quran-reader__loading-target'), 'nothing to name, nothing rendered');
  assert.match(html, /class="sk-ayah-card"/, 'the skeleton is still the loading state');
});
