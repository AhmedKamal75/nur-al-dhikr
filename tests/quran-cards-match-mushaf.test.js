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
 * Containment is against the RANGE THE CARD CITES, not the whole surah. A card
 * may legitimately be part of a verse or span several, so a range is what it
 * must name — but a card that quotes four verses and cites two is making a
 * promise to the reader it does not keep, and the whole-surah comparison could
 * not see that: glm-topical-st-003, glm-topical-gd-007 and glm-yd-006 all quote
 * Musa's du'a through «يَفْقَهُوا قَوْلِي» and all cite 20:25-26, so a reader who
 * turns to the citation finds the du'a stopping at «وَيَسِّرْ لِي أَمْرِي». The
 * rule is one sentence: the card is contained in the range it cites, and a card
 * that spans more must cite more.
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

/**
 * The ayah range a card's reference cites: { surah, from, to }, or null when the
 * reference does not name one. Three shapes exist in the tree - hadith "20:25-28"
 * or "17:80", a pair inline in the collection, and chapter + a bare ayah number -
 * and a whole-surah card names no ayah at all, which is its own claim.
 */
export function rangeOf(reference) {
  const ref = reference || {};
  const collection = String(ref.collection || '');
  const hadith = String(ref.hadith || '').trim();
  const chapter = String(ref.chapter || '').trim();
  if (!/qur|surah/i.test(collection)) return null;
  const pair = /^(\d{1,3})\s*:\s*(\d{1,3})(?:\s*[-\u2013]\s*(\d{1,3}))?$/.exec(hadith);
  if (pair) {
    const surah = Number(pair[1]);
    const from = Number(pair[2]);
    const to = pair[3] ? Number(pair[3]) : from;
    return { surah, from, to };
  }
  const inline = /(\d{1,3})\s*:\s*(\d{1,3})(?:\s*[-\u2013]\s*(\d{1,3}))?/.exec(collection);
  if (inline) {
    const surah = Number(inline[1]);
    const from = Number(inline[2]);
    const to = inline[3] ? Number(inline[3]) : from;
    return { surah, from, to };
  }
  if (/^\d{1,3}$/.test(chapter) && /^\d{1,3}$/.test(hadith)) {
    return { surah: Number(chapter), from: Number(hadith), to: Number(hadith) };
  }
  return null;
}

/** The cited range's text, from the corpus (ayah-level), or null. */
function rangeText(range) {
  if (!range) return null;
  const file = join(ROOT, 'data/quran', `${range.surah}.json`);
  if (!existsSync(file)) return null;
  const doc = JSON.parse(readFileSync(file, 'utf8'));
  const ayahs = doc.ayahs || [];
  if (!ayahs.length) return null;
  const from = Math.max(1, range.from);
  const to = Math.min(ayahs.length, range.to);
  if (to < from) return null;
  // Skeletonised here, not by the caller: the corpus is Uthmani and the cards
  // are imla'i, so a raw comparison never matches a single word.
  return skeleton(
    ayahs
      .slice(from - 1, to)
      .map((a) => a.text)
      .join(' ')
  );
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
  for (const category of doc.categories || [])
    for (const item of category.items || []) out.push(item);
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
  // EMPTY, and it must stay empty. The six that were here on 25 December were
  // decided rather than tolerated: the three composites were split, with the
  // first named source in the reference and the rest in the notes; the two that
  // only used Qur'anic language stopped claiming a verse; and glm-dh-015 came
  // out, because it is not a verse and not in the six books.
]);

describe("every Qur'anic card is a substring of its surah", () => {
  const bySurah = mushafBySurah();
  const files = catalogFiles();
  const all = [];
  for (const file of files) {
    for (const item of itemsOf(file)) {
      const surah = surahOf(item.reference);
      if (surah)
        all.push({
          file,
          id: item.id,
          surah,
          arabic: item.arabic || '',
          title: item.title,
          // The range check needs the reference itself; without it every card
          // fell back to its whole surah and the check passed by seeing nothing.
          reference: item.reference,
        });
    }
  }

  test('the check sees the cards it claims to see', () => {
    // The denominator, per file. A matcher that stops matching shows up here as
    // a number that moved, not as a suite that passes quietly.
    const expected = {
      'data/adhkar.json': 19,
      'data/duas.json': 59,
      'data/quranic.json': 103,
      'data/prophet-duas.json': 54,
      'data/asma.json': 0,
      'data/reflections.json': 18,
      'data/pdf-duas.json': 5,
      'data/daily-sunnah.json': 1,
      'data/special-days.json': 2,
    };
    const seen = {};
    for (const card of all) seen[card.file] = (seen[card.file] || 0) + 1;
    for (const [file, count] of Object.entries(expected)) {
      const found = seen[file] || 0;
      assert.equal(found, count, `${file}: expected ${count} Qur'anic cards, found ${found}`);
    }
    assert.equal(
      all.length,
      261,
      `expected 261 Qur'anic cards across the catalog, found ${all.length}`
    );
    assert.ok(bySurah.size > 0, 'no mushaf surahs loaded');
    assert.ok(
      files.length >= 9,
      `only ${files.length} catalog files found - the catalog reader has stopped reading`
    );
  });

  test('no card has lost or altered its verse, within the range it cites', () => {
    const bad = [];
    for (const card of all) {
      const text = versePart(card.arabic);
      if (!text) continue;
      if (UNJUDGED.has(card.id)) continue;
      const range = rangeOf(card.reference);
      const cited = rangeText(range);
      // A reference that names no ayah is a whole-surah card, and the surah is
      // the range it claims.
      const scope = cited || skeleton(bySurah.get(card.surah) || '');
      if (!scope) continue;
      if (!scope.includes(text)) {
        const where = range ? `${range.surah}:${range.from}-${range.to}` : `surah ${card.surah}`;
        bad.push(`${card.id} (${card.file}, cites ${where})`);
      }
    }
    assert.deepEqual(
      bad,
      [],
      `cards that are not contained in the range they cite: ${bad.join(', ')}`
    );
  });

  test('the cards it cannot judge are named, with a reason, and the list has not grown', () => {
    assert.deepEqual(
      [...UNJUDGED.keys()].sort(),
      [],
      'a card was recorded as unjudged - every entry must be a decision, not a hiding place'
    );
    for (const [id, reason] of UNJUDGED)
      assert.ok(reason && reason.length > 20, `${id} has no reason recorded`);
  });

  test('no recorded card has healed without the record being updated', () => {
    const healed = [];
    for (const id of UNJUDGED.keys()) {
      const card = all.find((c) => c.id === id);
      if (!card) {
        healed.push(`${id} (gone)`);
        continue;
      }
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
      const title = String((card.title && (card.title.en || card.title.ar)) || '').replace(
        /[\u0660-\u0669]/g,
        (d) => String(d.charCodeAt(0) - 0x0660)
      );
      // (v5.17.369) Two title shapes name a verse: "Qur'an 17:14" and a
      // parenthesised "(al-Isra 17:14)". The second pattern used to capture
      // only the number AFTER the colon and read it as the surah, so
      // "(Qur'an 17:14)" was checked against surah 14 and reported as
      // "14:undefined" - a defect in the check, not in the card. Both
      // patterns now read chapter first, verse second.
      const m =
        title.match(/Qur'?an\s*(\d{1,3})\s*:\s*(\d{1,3})/i) ||
        title.match(/\([^)]*?(\d{1,3})\s*:\s*(\d{1,3})\)/);
      if (!m) continue;
      const surah = skeleton(bySurah.get(Number(m[1])) || '');
      if (!surah) continue;
      const text = versePart(card.arabic);
      if (text && !surah.includes(text) && !UNJUDGED.has(card.id))
        bad.push(`${card.id} (title names ${m[1]}:${m[2]})`);
    }
    assert.deepEqual(bad, [], `titles that promise a verse the card is not: ${bad.join(', ')}`);
  });
});
