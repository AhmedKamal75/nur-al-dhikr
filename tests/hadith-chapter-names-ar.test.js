/**
 * tests/hadith-chapter-names-ar.test.js — (v5.17.309) the six books' chapter
 * names carry their Arabic.
 *
 * The 336 names come from open-hadith-data v1.1.0 (`books[].name_ar`, the text
 * sunnah.com publishes) and were reviewed row by row before landing; the
 * settled table is the data file. What is asserted here is the shape and the
 * rendering, PER BOOK, so a book that keeps English in the Arabic UI fails
 * under its own name instead of hiding in an aggregate count.
 *
 * Two things this file exists to catch, both of which the data cannot catch
 * on its own: a section name that stays a plain string where Arabic was
 * sourced (English in the Arabic UI), and an {en, ar} object reaching a
 * template that expects a string ("[object Object]" in the UI).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sectionLabel, hadithCardHTML } from '../js/views/hadithCard.js';
import { renderHadith } from '../js/views/hadith.js';
import { buildStudyHadithSection } from '../js/views/ayahStudy.js';
import { validateHadithDoc, validateHadithIndex } from '../js/services/hadith.js';
import { escapeHTML } from '../js/core/utils.js';
import { buildHadithIndex, resetHadithIndex } from '../js/domain/hadithSearch.js';

const DIR = new URL('../data/hadith/', import.meta.url).pathname;
const read = (name) => JSON.parse(readFileSync(DIR + name, 'utf8'));
const index = read('index.json');

/** The six books whose chapters are real chapters, and the one row among them
 *  with no Arabic to give: Bukhari's section 0 is a scrape bucket, not a
 *  chapter sunnah.com names, so it stays the plain string it always was. */
const BOOKS = ['bukhari', 'muslim', 'abudawud', 'tirmidhi', 'nasai', 'ibnmajah'];
const NO_ARABIC = new Set(['bukhari:0']);

const ARABIC = /[\u0621-\u064A]/;
const LATIN = /[A-Za-z]/;

/** The contents list is the surface that prints a name for every section, so
 *  it is where a name is checked. Sliced out of the reader rather than
 *  grepping the whole page: the hadith text below it is Arabic in both
 *  languages and would make an absence check meaningless. */
function contentsList(html) {
  const start = html.indexOf('class="hadith-contents"');
  assert.ok(start > 0, 'the reader renders a contents list');
  const end = html.indexOf('</details>', start);
  assert.ok(end > start, 'the contents list closes');
  return html.slice(start, end);
}

function readerState(bookId, doc, lang) {
  const meta = index.books.find((b) => b.id === bookId);
  return {
    settings: { language: lang, showTranslation: true, showHadithArabic: true },
    hadith: {
      index: validateHadithIndex({ books: [meta] }),
      docs: { [bookId]: doc },
      errors: {},
      bookView: { query: '', section: 'all', page: 1 },
    },
    activeParams: { id: bookId },
    hadithBookmarks: [],
    hadithNotes: {},
    hadithMemRecords: {},
    ui: {},
  };
}

for (const book of BOOKS) {
  test(`${book}: every chapter renders its Arabic in the Arabic UI`, () => {
    const raw = read(`${book}.json`);
    const doc = validateHadithDoc(raw);
    assert.ok(doc, `${book}: the book validates`);
    assert.ok(doc.sections.length > 1, `${book}: a chaptered book`);

    const missing = [];
    for (const s of doc.sections) {
      const key = `${book}:${s.id}`;
      if (NO_ARABIC.has(key)) {
        assert.equal(typeof s.name, 'string', `${key}: stays a plain string, as it always was`);
        assert.equal(s.name, 'Introduction', `${key}: the English string is unchanged`);
        assert.equal(
          sectionLabel(s.name, 'ar'),
          'Introduction',
          `${key}: no Arabic is invented for a row that has none`
        );
        continue;
      }
      assert.equal(typeof s.name, 'object', `${key}: an Arabic chapter name is {en, ar}`);
      assert.ok(s.name.ar && s.name.ar.trim(), `${key}: the Arabic side is present`);
      assert.match(s.name.ar, ARABIC, `${key}: the Arabic side is Arabic`);
      assert.doesNotMatch(s.name.ar, LATIN, `${key}: the Arabic side is not transliterated`);
      assert.ok(s.name.en && s.name.en.trim(), `${key}: the English side survives`);
      assert.notEqual(s.name.ar, s.name.en, `${key}: the two sides are not the same string`);
      if (s.name.ar !== raw.sections.find((r) => r.id === s.id).name.ar) missing.push(key);
      assert.equal(sectionLabel(s.name, 'ar'), s.name.ar, `${key}: the Arabic UI reads Arabic`);
      assert.equal(sectionLabel(s.name, 'en'), s.name.en, `${key}: the English UI reads English`);
    }
    assert.deepEqual(missing, [], `${book}: the loader does not rewrite an Arabic name`);

    const ar = contentsList(renderHadith(readerState(book, doc, 'ar')));
    const en = contentsList(renderHadith(readerState(book, doc, 'en')));
    const stillEnglish = [];
    const leakedArabic = [];
    const lostEnglish = [];
    for (const s of doc.sections) {
      if (typeof s.name === 'string') continue;
      if (!ar.includes(s.name.ar)) stillEnglish.push(`${book}:${s.id} ${s.name.ar}`);
      if (en.includes(s.name.ar)) leakedArabic.push(`${book}:${s.id} ${s.name.ar}`);
      // the reader escapes the name into the markup, so compare the escaped form
      if (!en.includes(escapeHTML(s.name.en))) lostEnglish.push(`${book}:${s.id} ${s.name.en}`);
    }
    assert.deepEqual(stillEnglish, [], `${book}: chapters still showing English in the Arabic UI`);
    assert.deepEqual(leakedArabic, [], `${book}: Arabic chapters in the English contents list`);
    assert.deepEqual(
      lostEnglish,
      [],
      `${book}: English chapter names that changed or went missing`
    );
    assert.ok(!ar.includes('[object Object]'), `${book}: no object reaches the Arabic contents`);
    assert.ok(!en.includes('[object Object]'), `${book}: no object reaches the English contents`);
  });
}

test('the settled names survive as themselves, including the awkward ones', () => {
  const section = (book, id) => read(`${book}.json`).sections.find((s) => s.id === id).name;
  // alif maqsura kept as the source prints it
  assert.equal(section('bukhari', '1').ar, 'كتاب بدء الوحى');
  // the U+200F the source carries stays in the data and renders as itself
  assert.equal(section('muslim', '9').ar, 'كتاب صلاة الاستسقاء\u200f');
  assert.ok(sectionLabel(section('muslim', '9'), 'ar').endsWith('\u200f'));
  // Tirmidhi's traditional heading, verbatim, on the rows that carry it
  assert.equal(section('tirmidhi', '1').ar, 'كتاب الطهارة عن رسول الله صلى الله عليه وسلم');
  // ids are keyed on section_id: Abu Dawud, Tirmidhi and Nasa'i all number
  // their ids one ahead of the row's position, so id 1 is the first chapter
  assert.equal(section('abudawud', '1').en, 'Purification (Kitab Al-Taharah)');
  assert.equal(section('nasai', '1').en, 'The Book of Purification');
  assert.equal(section('tirmidhi', '1').en, 'The Book on Purification');
  // a book whose first section is a real chapter, not an Introduction
  assert.equal(section('ibnmajah', '0').ar, 'كتاب المقدمة');
});

test('a card given a name object renders the language, never the object', () => {
  const name = { en: 'Revelation', ar: 'كتاب بدء الوحى' };
  const h = { n: 1, b: '1', ar: 'حديث', en: 'A hadith.' };
  const ar = hadithCardHTML(h, { lang: 'ar', sectionName: name, sectionId: '1' });
  const en = hadithCardHTML(h, { lang: 'en', sectionName: name, sectionId: '1' });
  assert.ok(ar.includes('كتاب بدء الوحى'), 'the Arabic UI shows the Arabic name');
  assert.ok(!ar.includes('[object Object]'), 'the object never reaches the Arabic card');
  assert.ok(en.includes('Revelation'), 'the English UI shows the English name');
  assert.ok(!en.includes('[object Object]'), 'the object never reaches the English card');
  assert.ok(!en.includes('كتاب بدء الوحى'), 'the English card shows no Arabic chapter name');
});

test('a card with no chapter opens no chapter row', () => {
  const h = { n: 1, b: '1', ar: 'حديث', en: 'A hadith.' };
  for (const sectionName of ['', undefined, null, { en: '', ar: '' }]) {
    const html = hadithCardHTML(h, { lang: 'en', sectionName, sectionId: '1' });
    assert.ok(
      !html.includes('hadith-card__section'),
      `no chapter chip for ${JSON.stringify(sectionName)}`
    );
    assert.ok(
      !html.includes('data-section-id'),
      `no chapter row for ${JSON.stringify(sectionName)}`
    );
  }
});

/**
 * The card is the reader of last resort: it resolves whatever name shape it is
 * handed, so this test holds whether a caller passes a name or the object. The
 * call sites pass the resolved string as well (hadith.js and ayahStudy.js both
 * go through sectionLabel) so that nothing downstream ever sees an object —
 * that half is belt to the card's braces and a mutation here cannot prove it.
 */
test('an {en, ar} chapter name reaches the search hits and the ayah-study tab as a language', () => {
  const doc = validateHadithDoc({
    id: 'test',
    name: { en: 'Test', ar: 'اختبار' },
    author: { en: '', ar: '' },
    blurb: { en: '', ar: '' },
    sections: [{ id: '1', name: { en: 'Revelation', ar: 'كتاب بدء الوحى' }, count: 1 }],
    hadiths: [{ n: 1, b: '1', ar: 'الأعمال بالنيات', en: 'Deeds are by intentions.' }],
  });
  const META = { id: 'test', name: { en: 'Test', ar: 'اختبار' }, count: 1, sectionCount: 1 };
  const state = {
    settings: { language: 'ar', showTranslation: true, showHadithArabic: true },
    hadith: { index: { books: [{ id: 'test' }] }, docs: { test: doc }, errors: {} },
    activeParams: {},
    hadithBookmarks: [],
    hadithNotes: {},
    hadithMemRecords: {},
    ui: {},
  };
  buildHadithIndex(state.hadith.docs);
  try {
    const ar = buildStudyHadithSection(state, 1, 1, 'الأعمال بالنيات', 'ar');
    assert.ok(ar.includes('كتاب بدء الوحى'), 'the ayah-study tab shows the Arabic chapter');
    assert.ok(!ar.includes('[object Object]'), 'no object reaches the ayah-study tab');
    const en = buildStudyHadithSection(
      { ...state, settings: { ...state.settings, language: 'en' } },
      1,
      1,
      'الأعمال بالنيات',
      'en'
    );
    assert.ok(en.includes('Revelation'), 'the English ayah-study tab shows the English chapter');
    assert.ok(!en.includes('[object Object]'), 'no object reaches the English ayah-study tab');

    // the third surface that took `.name` directly: the search-hit list
    const hitsAr = renderHadith({
      ...state,
      hadith: { ...state.hadith, index: validateHadithIndex({ books: [META] }) },
      activeParams: { q: 'الأعمال بالنيات' },
    });
    assert.ok(hitsAr.includes('hadith-hit'), 'the search found the hadith');
    assert.ok(hitsAr.includes('كتاب بدء الوحى'), 'the Arabic search hits show the Arabic chapter');
    assert.ok(!hitsAr.includes('[object Object]'), 'no object reaches the Arabic search hits');
    const hitsEn = renderHadith({
      ...state,
      settings: { ...state.settings, language: 'en' },
      hadith: { ...state.hadith, index: validateHadithIndex({ books: [META] }) },
      activeParams: { q: 'الأعمال بالنيات' },
    });
    assert.ok(hitsEn.includes('Revelation'), 'the English search hits show the English chapter');
    assert.ok(!hitsEn.includes('[object Object]'), 'no object reaches the English search hits');
  } finally {
    resetHadithIndex();
  }
});
