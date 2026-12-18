/**
 * tests/hadith-section-arabic-names.test.js — (v5.17.304) the shortcut that
 * gives two books their Arabic section names, pinned so it cannot spread.
 *
 * (v5.17.309) The six chaptered books now carry Arabic names of their own,
 * sourced and reviewed row by row (tests/hadith-chapter-names-ar.test.js
 * holds that table). This file keeps its own job: an Arabic name is either
 * inherited by the one-section equalities below, or it was sourced — never
 * invented for a book nobody checked.
 *
 * The Forty Hadith books have exactly one section, that section's English name
 * is character-identical to the book's, and its count is the book's hadith
 * count. In that case the section IS the book, so its Arabic name is inherited
 * from data/hadith/index.json rather than sourced — the equality is the
 * evidence.
 *
 * The test holds in both directions: where the equalities hold the Arabic name
 * must be present and equal to the book's, and every other book must have no
 * section that carries an Arabic name at all. A book whose shape drifts stops
 * qualifying instead of quietly keeping a name nobody proved.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const DIR = new URL('../data/hadith/', import.meta.url).pathname;
const read = (name) => JSON.parse(readFileSync(DIR + name, 'utf8'));

const index = read('index.json');
const books = (index.books ?? index).filter((b) => b && b.id);

/** A section qualifies only when it is provably the whole book. */
function qualifies(book) {
  const secs = book.sections ?? [];
  if (secs.length !== 1) return false;
  const only = secs[0];
  const bookEn = book.name?.en ?? book.name;
  const name = typeof only.name === 'string' ? only.name : only.name?.en;
  if (name !== bookEn) return false;
  const count = only.count ?? only.hadiths?.length ?? 0;
  return count === (book.hadiths ?? []).length;
}

const files = readdirSync(DIR).filter((f) => f.endsWith('.json') && f !== 'index.json');

test('a qualifying book carries its Arabic name, equal to the index', () => {
  const checked = [];
  for (const file of files) {
    const doc = read(file);
    if (!qualifies(doc)) continue;
    const meta = books.find((b) => b.id === file.replace('.json', ''));
    assert.ok(meta, `${file}: no index entry, so no Arabic name to inherit`);
    const arabic = meta.name?.ar;
    assert.ok(arabic, `${file}: the index carries no Arabic name for this book`);
    const name = doc.sections[0].name;
    assert.equal(typeof name, 'object', `${file}: a qualifying section name must be {en, ar}`);
    assert.equal(name.ar, arabic, `${file}: the section's Arabic name is the book's`);
    assert.equal(name.en, meta.name?.en ?? name.en, `${file}: the English side is unchanged`);
    checked.push(file);
  }
  assert.deepEqual(
    checked.sort(),
    ['nawawi.json', 'qudsi.json'],
    'exactly the two Forty Hadith books qualify, and they do so by the equalities'
  );
});

/** The six books whose chapter names were sourced from open-hadith-data
 *  v1.1.0 and reviewed row by row; their names are not inherited and are
 *  not this file's subject. */
const SOURCED = [
  'bukhari.json',
  'muslim.json',
  'abudawud.json',
  'tirmidhi.json',
  'nasai.json',
  'ibnmajah.json',
];

test('no book outside the sourced six invents an Arabic section name', () => {
  const offenders = [];
  for (const file of files) {
    const doc = read(file);
    if (qualifies(doc) || SOURCED.includes(file)) continue;
    for (const s of doc.sections ?? []) {
      if (typeof s.name === 'object') offenders.push(`${file}: ${JSON.stringify(s.name)}`);
    }
  }
  assert.deepEqual(
    offenders,
    [],
    `sections given an Arabic name without qualifying: ${offenders.join(' | ')}`
  );
  // and the exclusion is a list, not a hole: a seventh book gaining Arabic
  // names has to be added here on purpose
  assert.equal(SOURCED.length, 6, 'the sourced set is the six chaptered books');
});

test('the two Forty Hadith books keep their one-section shape', () => {
  for (const file of ['nawawi.json', 'qudsi.json']) {
    const doc = read(file);
    assert.equal(
      doc.sections.length,
      1,
      `${file}: the shortcut applies only to a one-section book`
    );
    assert.equal(
      doc.sections[0].count,
      doc.hadiths.length,
      `${file}: the section covers the whole book`
    );
  }
});

test('the loader keeps both shapes and the view localizes them', async () => {
  const { validateHadithDoc } = await import('../js/services/hadith.js');
  const { pickLocale } = await import('../js/core/utils.js');
  const doc = validateHadithDoc(read('nawawi.json'));
  assert.ok(doc, 'the book validates');
  const name = doc.sections[0].name;
  assert.equal(typeof name, 'object', 'an {en, ar} section name survives the loader as an object');
  assert.equal(pickLocale(name, 'ar'), 'الأربعون النووية');
  assert.equal(pickLocale(name, 'en'), 'Forty Hadith of an-Nawawi');

  // the other shape is untouched: a chapter name that is a plain string stays
  // one through the loader. (v5.17.310) Bukhari's bucket section was the last
  // shipped example of that shape and the repair retired it, so the shape is
  // proven on a document rather than on a book that no longer has one.
  const plain = validateHadithDoc({
    id: 'plain',
    name: { en: 'Plain', ar: 'بسيط' },
    author: { en: '', ar: '' },
    blurb: { en: '', ar: '' },
    sections: [{ id: '1', name: 'Revelation', count: 1 }],
    hadiths: [{ n: 1, b: '1', ar: 'حديث', en: 'A hadith.' }],
  });
  assert.equal(typeof plain.sections[0].name, 'string', 'a chapter name stays a string');
});
