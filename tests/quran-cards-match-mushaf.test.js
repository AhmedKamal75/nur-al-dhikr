/**
 * tests/quran-cards-match-mushaf.test.js — every Qur'anic card is checked against the mushaf.
 *
 * A card whose reference is a Qur'anic verse must be a substring of that surah,
 * compared by folded skeleton. This is the check that finds a card which has
 * silently lost half a verse, or gained a phrase from somewhere else: nine such
 * cards were found by hand on 25 December, six of them Qur'anic, and not one was
 * visible until two cards happened to sit side by side.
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
  const whole = `${collection} ${hadith}`.trim();
  if (!/qur|surah|surah al|baqarah|imran|ta-ha|furqan|falaq|isra/i.test(collection)) return null;
  // (v5.18) The number moved out of the collection field: a Qur'anic card now
  // reads collection "Quran" and hadith "17:80", so the surah is in the number
  // field. Read it there first, then fall back to the collection for a card that
  // still carries the pair inline.
  const pair = (hadith + ' ' + collection).match(/(\d{1,3})\s*:\s*(\d{1,3})/);
  if (pair) return Number(pair[1]);
  // A reference that names no surah cannot be checked. It is a defect of its
  // own kind - the reader is given "Quran 25-28" with no surah - but it is not
  // this test's subject, and guessing a surah would make the test accuse a
  // correct card. Recorded, not guessed: see KNOWN below.
  const named = [
    [/baqarah/i, 2],
    [/imran/i, 3],
    [/isra/i, 17],
    [/ta-?ha/i, 20],
    [/furqan/i, 25],
    [/falaq/i, 113],
  ];
  for (const [re, n] of named) if (re.test(whole)) return n;
  return null;
}

describe("every Qur'anic card is a substring of its surah", () => {
  const bySurah = mushafBySurah();
  const cards = [];
  const doc = JSON.parse(readFileSync(join(ROOT, 'data/duas.json'), 'utf8'));
  for (const category of doc.categories) {
    for (const item of category.items || []) {
      const surah = surahOf(item.reference);
      if (surah) cards.push({ id: item.id, surah, arabic: item.arabic || '' });
    }
  }

  test('the check sees the cards it claims to see', () => {
    // (v5.17.342) The branch's floor wins over main's `> 0`: a matcher that has
    // degraded to finding one card still passes `> 0`, which is the fault this
    // file exists to catch. The threshold is a floor, not a target.
    assert.ok(
      cards.length > 20,
      `only ${cards.length} Qur'anic cards found - the reference matcher has stopped matching`
    );
    assert.ok(bySurah.size > 0, 'no mushaf surahs loaded');
  });

  // Cards this test found that are wrong, recorded rather than silenced. Each
  // is a real defect awaiting a repair, not an accepted exception.
  // Empty, and it must stay empty. The seven cards recorded here on 25 December
  // were repaired rather than accepted: five were made the verse they claimed to
  // be (glm-topical-kn-005 lost a grafted «وارزقني فهما», glm-ram-018 got its
  // «ربنا» back, glm-topical-fg-009 its vocalisation, and glm-ruqyah-quran-7-155
  // and -23-118 their actual verses); glm-topical-pv-005 kept its text and had
  // its citation corrected to 23:29; glm-topical-gd-003 turned out to be a du'a
  // that is not any verse, so its citation was removed and the card carries a
  // note saying it needs a source.
  const KNOWN = new Map([]);

  test('no new card has lost or altered its verse', () => {
    const bad = [];
    for (const card of cards) {
      const surah = skeleton(bySurah.get(card.surah) || '');
      if (!surah) continue;
      if (!surah.includes(skeleton(card.arabic)) && !KNOWN.has(card.id)) {
        bad.push(`${card.id} (surah ${card.surah})`);
      }
    }
    assert.deepEqual(bad, [], `cards that are not a substring of their surah: ${bad.join(', ')}`);
  });

  // A card whose TITLE names a verse must be that verse. The title is the
  // promise to the reader; a card promising 7:155 and delivering something else
  // is the same fault as a citation that does not match its text, one layer up.
  // This is the check that would have found glm-ruqyah-quran-7-155 and -23-118
  // without anyone reading them.
  test('a title that names a verse is that verse', () => {
    const bad = [];
    for (const category of doc.categories) {
      for (const item of category.items || []) {
        const title = String((item.title && (item.title.en || item.title.ar)) || '').replace(
          /[\u0660-\u0669]/g,
          (d) => String(d.charCodeAt(0) - 0x0660)
        );
        const m =
          title.match(/Quran\s*(\d{1,3})\s*:\s*(\d{1,3})/i) ||
          title.match(/\((?:[^)]*?):\s*(\d{1,3})\)/);
        if (!m) continue;
        const surahNo = Number(m[1]);
        const surah = skeleton(bySurah.get(surahNo) || '');
        if (!surah) continue;
        if (!surah.includes(skeleton(item.arabic)))
          bad.push(`${item.id} (title names ${surahNo}:${m[2]})`);
      }
    }
    assert.deepEqual(bad, [], `titles that promise a verse the card is not: ${bad.join(', ')}`);
  });

  test('the known set has not gone stale', () => {
    const healed = [];
    for (const id of KNOWN.keys()) {
      const card = cards.find((c) => c.id === id);
      if (!card) {
        healed.push(`${id} (gone)`);
        continue;
      }
      const surah = skeleton(bySurah.get(card.surah) || '');
      if (surah && surah.includes(skeleton(card.arabic))) healed.push(id);
    }
    assert.deepEqual(healed, [], `recorded as wrong but now matches: ${healed.join(', ')}`);
  });
});
