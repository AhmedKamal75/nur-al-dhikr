/**
 * tests/quran-cards-match-mushaf.test.js — every Qur'anic card, in every catalog file, is checked against the mushaf.
 *
 * A card whose reference is a Qur'anic verse must be a substring of that surah,
 * compared by folded skeleton. This is the check that finds a card which has
 * silently lost half a verse, or gained a phrase from somewhere else: nine such
 * cards were found by hand on 25 December, six of them Qur'anic, and not one was
 * visible until two cards happened to sit side by side.
 *
 * EVERY CATALOG FILE, not only duas.json. Until 25 December this test read
 * data/duas.json alone, and that was the fault it exists to catch, one layer up:
 * nine verse defects had been counted across two datasets and repaired in one,
 * so data/prophet-duas.json was never checked and three wrong verses sat in it
 * through a release that announced the verses were fixed. A test that reads one
 * file is a test with a denominator nobody counted. It now reads every file
 * data/catalog.json names, and it asserts the count it found in each.
 *
 * SKELETON, not bytes. The cards are imla'i and the corpus is Uthmani, so the
 * same word is written two ways: «ٱلنَّارِ» against «النار», «إِلَٰهَ» against
 * «إله», «ٱلسَّمَٰوَٰتِ» against «السماوات». A raw byte comparison of the two
 * conventions reports a false mismatch every time, and a comparison that maps
 * the dagger alef to a full alef fixes one word and breaks another. The skeleton
 * drops every long-vowel letter, so both conventions land on the same
 * consonants: that is what is compared.
 *
 * Containment is against the WHOLE SURAH, because a card may legitimately be
 * part of a verse or span two verses. It catches loss and addition, not length.
 *
 * A leading basmala is stripped before the comparison: it precedes every surah
 * and is part of none of them except al-Fatiha, and a recitation card that says
 * it is not misquoting the verse.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;

export function skeleton(text) {
  let s = (text || '').replace(/[\u0670\u0671\u0640]/g, '');
  s = s.normalize('NFKD').replace(/\p{M}/gu, '');
  s = s.replace(/[^\u0621-\u064A\s]/g, ' ');
  s = s.replace(/[\u0627\u0623\u0625\u0622\u0649\u064A\u0648\u0621\u0624\u0626]/g, '');
  return s.replace(/\s+/g, ' ').trim();
}

/** Every surah's text, keyed by surah number, from the page files in data/mushaf. */
function mushafBySurah() {
  const dir = join(ROOT, 'data/mushaf');
  const bySurah = new Map();
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    const doc = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    for (const chapter of doc.chapters || []) {
      const n = chapter.number;
      const text = (chapter.verses || []).map((v) => v.text).join(' ');
      bySurah.set(n, (bySurah.get(n) || '') + ' ' + text);
    }
  }
  return bySurah;
}

/** The surah a card's reference points at, or null when it is not Qur'anic. */
export function surahOf(reference) {
  const collection = String((reference && reference.collection) || '');
  const hadith = String((reference && reference.hadith) || '');
  const chapter = String((reference && reference.chapter) || '');
  if (!/qur|surah/i.test(collection)) return null;
  // The number lives in the number field: a Qur'anic card reads collection
  // "Quran" and hadith "17:80", or carries the pair inline in the collection.
  const pair = (hadith + ' ' + collection).match(/(\d{1,3})\s*:\s*(\d{1,3})/);
  if (pair) return Number(pair[1]);
  // data/prophet-duas.json carries surah and ayah in their own fields.
  if (/^\d{1,3}$/.test(chapter) && Number(chapter) <= 114) return Number(chapter);
  const named = [
    [/baqarah/i, 2],
    [/imran/i, 3],
    [/isra/i, 17],
    [/ta-?ha/i, 20],
    [/furqan/i, 25],
    [/falaq/i, 113],
  ];
  for (const [re, n] of named) if (re.test(collection)) return n;
  // A reference that names no surah cannot be checked. Recorded, not guessed.
  return null;
}

/** Every file data/catalog.json names, so the check covers the whole app. */
function catalogFiles() {
  const catalog = JSON.parse(readFileSync(join(ROOT, 'data/catalog.json'), 'utf8'));
  return (catalog.libraries || [])
    .map((lib) => lib.file)
    .filter((f) => f && existsSync(join(ROOT, f)));
}

/** Items from a catalog file, whatever shape its sections take. */
function itemsOf(file) {
  const doc = JSON.parse(readFileSync(join(ROOT, file), 'utf8'));
  const out = [];
  for (const category of doc.categories || []) for (const item of category.items || []) out.push(item);
  for (const section of doc.sections || []) for (const item of section.items || []) out.push(item);
  for (const item of doc.items || []) out.push(item);
  return out;
}

/** A recitation card may open with the basmala; it belongs to no surah but al-Fatiha. */
const BASMALA = skeleton('بسم الله الرحمن الرحيم');
const SHORT_BASMALA = skeleton('بسم الله');
function versePart(arabic) {
  let s = skeleton(arabic);
  if (s.startsWith(BASMALA)) s = s.slice(BASMALA.length).trim();
  else if (s.startsWith(SHORT_BASMALA)) s = s.slice(SHORT_BASMALA.length).trim();
  return s;
}

/**
 * Cards containment cannot judge, each for a stated reason. This is NOT a list
 * of accepted exceptions: every entry is a decision owed to Ahmed, recorded so
 * the test reports it instead of hiding it. The test asserts this list exactly,
 * so a new failure cannot slip into it, and it fails if an entry heals.
 */
const UNJUDGED = new Map([
  ['glm-quran-004', 'two verses joined in one card (3:38 + 14:40) and both numbers in the number field'],
  ['glm-eqd-007', 'two verses joined in one card (9:46 + 7:89)'],
  ['glm-ds-029', 'a verse followed by a hadith du\u2019a (2:156 + Muslim 918)'],
  ['ref-names-001', 'a du\u2019a built on the words of 7:156, not the verse itself'],
  ['glm-sa-012', 'the hadith wording that echoes 13:13, cited to the verse'],
  ['glm-dh-015', 'not a verse, not in the six books: already ruled to come out'],
]);

describe("every Qur'anic card is a substring of its surah", () => {
  const bySurah = mushafBySurah();
  const files = catalogFiles();
  const all = [];
  for (const file of files) {
    for (const item of itemsOf(file)) {
      const surah = surahOf(item.reference);
      if (surah) all.push({ file, id: item.id, surah, arabic: item.arabic || '', title: item.title });
    }
  }

  test('the check sees the cards it claims to see', () => {
    // The denominator, per file. A matcher that stops matching shows up here as
    // a number that moved, not as a suite that passes quietly.
    const expected = {
      'data/adhkar.json': 19,
      'data/duas.json': 49,
      'data/quranic.json': 103,
      'data/prophet-duas.json': 54,
      'data/asma.json': 0,
      'data/reflections.json': 19,
      'data/pdf-duas.json': 5,
      'data/daily-sunnah.json': 2,
      'data/special-days.json': 3,
    };
    const seen = {};
    for (const card of all) seen[card.file] = (seen[card.file] || 0) + 1;
    for (const [file, count] of Object.entries(expected)) {
      const found = seen[file] || 0;
      assert.equal(found, count, `${file}: expected ${count} Qur'anic cards, found ${found}`);
    }
    assert.equal(all.length, 254, `expected 254 Qur'anic cards across the catalog, found ${all.length}`);
    assert.ok(bySurah.size > 0, 'no mushaf surahs loaded');
    assert.ok(files.length >= 9, `only ${files.length} catalog files found - the catalog reader has stopped reading`);
  });

  test('no card has lost or altered its verse', () => {
    const bad = [];
    for (const card of all) {
      const surah = skeleton(bySurah.get(card.surah) || '');
      if (!surah) continue;
      const text = versePart(card.arabic);
      if (!text) continue;
      if (!surah.includes(text) && !UNJUDGED.has(card.id)) {
        bad.push(`${card.id} (${card.file}, surah ${card.surah})`);
      }
    }
    assert.deepEqual(bad, [], `cards that are not a substring of their surah: ${bad.join(', ')}`);
  });

  test('the cards it cannot judge are named, with a reason, and the list has not grown', () => {
    assert.deepEqual(
      [...UNJUDGED.keys()].sort(),
      ['glm-dh-015', 'glm-ds-029', 'glm-eqd-007', 'glm-quran-004', 'glm-sa-012', 'ref-names-001'],
      'the list of cards awaiting a decision changed - every entry must be a decision, not a hiding place',
    );
    for (const [id, reason] of UNJUDGED) assert.ok(reason && reason.length > 20, `${id} has no reason recorded`);
  });

  test('no recorded card has healed without the record being updated', () => {
    const healed = [];
    for (const id of UNJUDGED.keys()) {
      const card = all.find((c) => c.id === id);
      if (!card) { healed.push(`${id} (gone)`); continue; }
      const surah = skeleton(bySurah.get(card.surah) || '');
      const text = versePart(card.arabic);
      if (surah && text && surah.includes(text)) healed.push(id);
    }
    assert.deepEqual(healed, [], `recorded as unjudged but now matches: ${healed.join(', ')}`);
  });

  // A card whose TITLE names a verse must be that verse. The title is the
  // promise to the reader; a card promising 7:155 and delivering something else
  // is the same fault as a citation that does not match its text, one layer up.
  // This is the check that would have found glm-ruqyah-quran-7-155 and -23-118
  // without anyone reading them.
  test('a title that names a verse is that verse', () => {
    const bad = [];
    // (v5.17.342) Merge note: main's version of this test read a `cards`
    // list this file no longer builds, and its companion "the known set has
    // not gone stale" ran over a KNOWN register the branch replaced with
    // UNJUDGED. Both ideas survive: the title check runs over `all`, and the
    // staleness check runs over UNJUDGED in the loop above this test.
    for (const card of all) {
      const title = String((card.title && (card.title.en || card.title.ar)) || '')
        .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
      const m = title.match(/Quran\s*(\d{1,3})\s*:\s*(\d{1,3})/i) || title.match(/\((?:[^)]*?):\s*(\d{1,3})\)/);
      if (!m) continue;
      const surah = skeleton(bySurah.get(Number(m[1])) || '');
      if (!surah) continue;
      const text = versePart(card.arabic);
      if (text && !surah.includes(text) && !UNJUDGED.has(card.id)) bad.push(`${card.id} (title names ${m[1]}:${m[2]})`);
    }
    assert.deepEqual(bad, [], `titles that promise a verse the card is not: ${bad.join(', ')}`);
  });
});
