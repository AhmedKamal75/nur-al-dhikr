/**
 * tests/hadith-bukhari-bucket-repair.test.js — (v5.17.310) the repair that
 * retires Bukhari's "Introduction" section.
 *
 * Bukhari shipped 306 hadiths filed under section id `0`, a scrape bucket:
 * sunnah.com publishes 97 books with numbered ranges and no introduction.
 * Every one of those 306 rows now sits under the book whose published range
 * contains its number, and section `0` is gone.
 *
 * The reference is tests/fixtures/bukhari-repair.json, generated from the tree
 * before the repair: the multiset of hadith numbers, a digest of every row that
 * was NOT in the bucket (number, Arabic-text hash and section), the 306 rows
 * that were, the 97 published ranges, and the 97 section names. So this file
 * can assert "only the bucket moved" without keeping a second copy of the book.
 *
 * Two things the tests must not assume, both true of this data:
 *  - `n` is not unique. Bukhari has 25 numbers appearing more than once (51
 *    rows) with different text, so every check here identifies a row by
 *    (number, Arabic-text hash), never by number alone.
 *  - The six gap numbers sit one past a published range on purpose. sunnah.com
 *    renders each on the same page as the number before it, under that book,
 *    and all six were fetched and read on 2026-12-18.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { sectionLabel } from '../js/views/hadithCard.js';
import { renderHadith } from '../js/views/hadith.js';
import { validateHadithDoc, validateHadithIndex, pageForNumber } from '../js/services/hadith.js';
import { escapeHTML } from '../js/core/utils.js';
import { buildHadithIndex, searchHadith, resetHadithIndex } from '../js/domain/hadithSearch.js';

const DIR = new URL('../data/hadith/', import.meta.url).pathname;
const FIXTURE = JSON.parse(
  readFileSync(new URL('./fixtures/bukhari-repair.json', import.meta.url), 'utf8')
);
const read = (name) => JSON.parse(readFileSync(DIR + name, 'utf8'));

const sha = (s) => createHash('sha256').update(String(s), 'utf8').digest('hex').slice(0, 16);
const key = (h) => `${Number(h.n)}|${sha(h.ar)}`;

const raw = read('bukhari.json');
const doc = validateHadithDoc(raw);
const index = read('index.json');
const meta = index.books.find((b) => b.id === 'bukhari');

/** The six numbers that fall between two published ranges. Each was read on
 *  sunnah.com: the page for the number carries the number before it under the
 *  book named here. Named one by one so a future range change cannot silently
 *  re-bucket them. */
const GAPS = [
  { n: 1066, book: '16', name: 'Eclipses' },
  { n: 1772, book: '25', name: 'Hajj (Pilgrimage)' },
  { n: 2286, book: '37', name: 'Hiring' },
  { n: 2384, book: '42', name: 'Distribution of Water' },
  { n: 2516, book: '48', name: 'Mortgaging' },
  { n: 6860, book: '86', name: 'Limits and Punishments set by Allah (Hudood)' },
];
const GAP_NUMBERS = new Set(GAPS.map((g) => g.n));

test('the row count and every hadith number are what they were', () => {
  assert.equal(raw.hadiths.length, FIXTURE.totalRows, 'row count unchanged');
  assert.equal(raw.hadiths.length, 7580, '7,580 rows, as the delta says');
  const nDigest = sha(
    raw.hadiths
      .map((h) => Number(h.n))
      .sort((a, b) => a - b)
      .join(',')
  );
  assert.equal(nDigest, FIXTURE.nDigest, 'the multiset of hadith numbers is unchanged');
});

test('the bucket is gone', () => {
  assert.deepEqual(
    raw.hadiths.filter((h) => h.b === '0').map((h) => Number(h.n)),
    [],
    'no hadith is filed under section 0'
  );
  assert.equal(raw.sections.filter((s) => s.id === '0').length, 0, 'no section carries id 0');
});

test('97 sections, ids 1 to 97, names untouched by the repair', () => {
  assert.equal(raw.sections.length, 97, 'Bukhari has 97 books');
  assert.deepEqual(
    raw.sections.map((s) => s.id),
    Array.from({ length: 97 }, (_, i) => String(i + 1)),
    'ids are 1 to 97, contiguous and in order'
  );
  const drift = [];
  for (const want of FIXTURE.sections) {
    const got = raw.sections.find((s) => s.id === want.id);
    if (!got) drift.push(`${want.id}: section missing`);
    else if (got.name.en !== want.en) drift.push(`${want.id}: en ${JSON.stringify(got.name.en)}`);
    else if (got.name.ar !== want.ar) drift.push(`${want.id}: ar ${JSON.stringify(got.name.ar)}`);
  }
  assert.deepEqual(drift, [], 'names are byte-identical to the pre-repair names');
});

test('every section count equals the number of rows filed under it', () => {
  const real = new Map();
  for (const h of raw.hadiths) real.set(h.b, (real.get(h.b) ?? 0) + 1);
  const wrong = raw.sections
    .filter((s) => s.count !== (real.get(s.id) ?? 0))
    .map((s) => `${s.id} ${s.name.en}: says ${s.count}, holds ${real.get(s.id) ?? 0}`);
  assert.deepEqual(wrong, [], 'a section count is the number of rows it holds');
  assert.deepEqual(
    [...real.keys()].filter((id) => !raw.sections.some((s) => s.id === id)),
    [],
    'no row is filed under a section that does not exist'
  );
});

test('the section counts add up to the rows', () => {
  const sum = raw.sections.reduce((a, s) => a + s.count, 0);
  assert.equal(sum, raw.hadiths.length, 'sum of section counts equals the row count');
});

test('only the bucket moved', () => {
  const moved = new Map(FIXTURE.moved.map((m) => [`${m.n}|${m.ar}`, m]));
  assert.equal(moved.size, 306, 'the fixture records exactly 306 moved rows');

  const seen = new Set();
  const wrong = [];
  for (const h of raw.hadiths) {
    const k = key(h);
    const m = moved.get(k);
    if (m) {
      seen.add(k);
      if (h.b !== m.to) wrong.push(`${k}: filed under ${h.b}, the delta says ${m.to}`);
    }
  }
  assert.deepEqual(wrong, [], 'every moved row sits under the book the delta names');
  assert.equal(seen.size, 306, 'all 306 moved rows are present, by number and text');

  const unchanged = sha(
    raw.hadiths
      .filter((h) => !moved.has(key(h)))
      .map((h) => `${Number(h.n)}|${sha(h.ar)}|${h.b}`)
      .sort()
      .join('\n')
  );
  assert.equal(
    unchanged,
    FIXTURE.unchangedDigest,
    'every row that was not in the bucket is still in the section it was in'
  );
});

test('the six gap numbers land where sunnah.com files them', () => {
  for (const gap of GAPS) {
    const rows = raw.hadiths.filter((h) => Number(h.n) === gap.n);
    assert.equal(rows.length, 1, `${gap.n}: one row`);
    assert.equal(rows[0].b, gap.book, `${gap.n} belongs to book ${gap.book} ${gap.name}`);
    const section = raw.sections.find((s) => s.id === rows[0].b);
    assert.equal(section.name.en, gap.name, `${gap.n}: the book is ${gap.name}`);
  }

  // and the rest of the book is inside its own published range: the only rows
  // allowed outside one are the six above
  const byId = new Map(FIXTURE.ranges.map((r) => [r.id, r]));
  const outside = raw.hadiths
    .filter((h) => {
      const r = byId.get(h.b);
      const n = Number(h.n);
      return !r || n < r.from || n > r.to;
    })
    .filter((h) => !GAP_NUMBERS.has(Number(h.n)))
    .map((h) => `${Number(h.n)} under ${h.b}`);
  assert.deepEqual(outside, [], 'no hadith sits outside its book range except the six gaps');
});

function readerState(lang, params, view = {}) {
  return {
    settings: { language: lang, showTranslation: true, showHadithArabic: true },
    hadith: {
      index: validateHadithIndex({ books: [meta] }),
      docs: { bukhari: doc },
      errors: {},
      bookView: { query: '', section: 'all', page: 1, ...view },
    },
    activeParams: params,
    hadithBookmarks: [],
    hadithNotes: {},
    hadithMemRecords: {},
    ui: {},
  };
}

test('a moved hadith renders under its new chapter in the reader and in search', () => {
  const perBook = new Map();
  for (const m of FIXTURE.moved) perBook.set(m.to, (perBook.get(m.to) ?? 0) + 1);
  const big = [...perBook.entries()].filter(([, n]) => n >= 10).map(([id]) => id);
  assert.deepEqual(big.sort(), ['23', '25', '56', '61', '64'], 'five books took ten or more');

  for (const bookId of big) {
    const section = raw.sections.find((s) => s.id === bookId);
    const movedHere = FIXTURE.moved.filter((m) => m.to === bookId);
    const target = raw.hadiths.find((h) => key(h) === `${movedHere[0].n}|${movedHere[0].ar}`);
    assert.ok(target, `${bookId}: the moved row is in the book`);

    // the reader's chapter header, with the book's own section selected
    const html = renderHadith(readerState('en', { id: 'bukhari' }, { section: bookId }));
    const contents = html.slice(
      html.indexOf('class="hadith-contents"'),
      html.indexOf('</details>', html.indexOf('class="hadith-contents"'))
    );
    // the reader escapes the name into the markup (apostrophes in these
    // English names become entities), so compare the escaped form
    assert.ok(
      contents.includes(escapeHTML(section.name.en)),
      `${bookId}: the reader's contents name ${section.name.en}`
    );
    assert.ok(
      !html.includes('Introduction'),
      `${bookId}: the reader no longer offers an Introduction chapter`
    );

    // the card itself, on the page the reader would show it on
    const rows = raw.hadiths.filter((h) => h.b === bookId);
    const page = Math.floor(rows.findIndex((h) => key(h) === key(target)) / 20) + 1;
    const paged = renderHadith(
      readerState('en', { id: 'bukhari' }, { section: bookId, page: String(page) })
    );
    const card = paged.slice(paged.indexOf(`id="hadith-${Number(target.n)}"`));
    const chip = card.slice(
      card.indexOf('hadith-card__section'),
      card.indexOf('hadith-card__section') + 200
    );
    assert.ok(
      chip.includes(escapeHTML(section.name.en)),
      `${bookId}: the moved card's chapter chip reads ${section.name.en}`
    );
    assert.ok(
      !card.slice(0, 4000).includes('Introduction'),
      `${bookId}: the moved card says nothing about an Introduction`
    );
  }
});

test('a search hit for a moved hadith names its new chapter', () => {
  const m = FIXTURE.moved.find((x) => x.to === '64');
  const row = raw.hadiths.find((h) => key(h) === `${m.n}|${m.ar}`);
  buildHadithIndex({ bukhari: doc });
  try {
    const hits = searchHadith(row.ar.split(/\s+/).slice(0, 3).join(' '), { limit: Infinity });
    const at = hits.findIndex((h) => h.bookId === 'bukhari' && Number(h.n) === Number(row.n));
    assert.ok(at >= 0, 'the moved hadith is found by its own words');
    const page = Math.floor(at / 10) + 1;
    const html = renderHadith(
      readerState('en', { q: row.ar.split(/\s+/).slice(0, 3).join(' '), page: String(page) })
    );
    const section = raw.sections.find((s) => s.id === '64');
    assert.ok(
      html.includes(escapeHTML(section.name.en)),
      `the search hit names ${section.name.en}`
    );
    assert.ok(!html.includes('Introduction'), 'no search hit says Introduction');
    assert.ok(!html.includes('[object Object]'), 'the search hit prints a name, not an object');
  } finally {
    resetHadithIndex();
  }
});

test('a deep link still opens the same hadith text, now under its chapter', () => {
  const before = FIXTURE.moved.find((m) => m.n === 299);
  assert.ok(before, 'hadith 299 was one of the moved rows');
  const row = raw.hadiths.find((h) => Number(h.n) === 299);
  assert.equal(sha(row.ar), before.ar, '299 still carries the same Arabic text');
  assert.equal(row.b, '6', '299 now sits under Menstrual Periods');
  // the deep link is resolved the way app.js resolves it: pageForNumber picks
  // the page and HADITH_VIEW_SET stamps consumedN, which is what the reader
  // reads to decide whether to highlight the target.
  const page = pageForNumber(doc, 299, 'all', '');
  const html = renderHadith(
    readerState('en', { id: 'bukhari', n: '299' }, { page: String(page), consumedN: '299' })
  );
  const at = html.indexOf('id="hadith-299"');
  assert.ok(at > 0, 'the page the link resolves to carries hadith 299');
  // slice from the article tag: the target class sits before the id
  const card = html.slice(html.lastIndexOf('<article', at));
  assert.ok(card.includes('hadith-card--target'), 'the deep link lands on the card');
  assert.ok(card.includes(row.ar.slice(0, 40)), 'and shows the same text');
  assert.ok(card.includes('Menstrual Periods'), 'under Menstrual Periods');
});

test('all 97 chapters still carry their Arabic from the names release', () => {
  const missing = [];
  for (const s of doc.sections) {
    if (typeof s.name !== 'object') missing.push(`${s.id}: name is a string`);
    else if (!s.name.ar || !s.name.ar.trim()) missing.push(`${s.id}: no Arabic`);
    else if (sectionLabel(s.name, 'ar') !== s.name.ar) missing.push(`${s.id}: ar does not resolve`);
    else if (sectionLabel(s.name, 'en') !== s.name.en) missing.push(`${s.id}: en does not resolve`);
  }
  assert.deepEqual(missing, [], 'every chapter carries {en, ar} and resolves in both languages');
});
