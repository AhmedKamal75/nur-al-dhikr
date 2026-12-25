/**
 * tests/arabic-reference-surah.test.js — the Arabic reference line names the
 * surah, and a punctuation mark is not a citation. (v5.17.341)
 *
 * `referencePartsFor` dropped reference.book and reference.chapter in Arabic
 * because those fields ship in English — and on a Qur'anic card those two
 * fields ARE the surah. An Arabic reader got «القرآن الكريم · 23» where the
 * English read "Quran · Al-A'raf · 7 · 23": an ayah number they cannot locate,
 * in the app's majority language, with nothing on screen to say anything was
 * missing.
 *
 * Measured over every card in all nine catalogs, before the fix: 56 cards named
 * no surah at all in Arabic, and 124 named one in English that Arabic did not.
 * The sweep below is the same measurement as an assertion, so the next data
 * import cannot quietly reintroduce it.
 */
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { referenceLineFor } from '../js/domain/localeContent.js';
import { setSurahMetaList, surahNameAr } from '../js/domain/surahMeta.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const readJSON = (rel) => JSON.parse(readFileSync(path.join(ROOT, rel), 'utf8'));

setSurahMetaList(readJSON('data/quran-meta.json').surahs);

const CATALOGS = [
  'duas',
  'adhkar',
  'pdf-duas',
  'prophet-duas',
  'quranic',
  'special-days',
  'reflections',
  'daily-sunnah',
  'asma',
];

const isQuranic = (ref) => hasExplicitQuranSource(ref.collection);

const allCards = () =>
  CATALOGS.flatMap((name) => {
    const doc = readJSON(`data/${name}.json`);
    return (doc.categories || []).flatMap((c) => (c.items || []).map((item) => ({ name, item })));
  });

const hasExplicitQuranSource = (collection) => {
  const segments = String(collection || '').split(/[;,؛]/);
  return segments.some((segment) => {
    const value = segment.trim();
    const quran =
      /^(?:the\s+)?(?:qur['’‘ʿʾ]?an|quran)(?:\s+\d{1,3}\s*[:\u066A]\s*\d{1,3}|$)/i.test(
        value
      );
    const surah = /^surahs?\s+.+?\s+\d{1,3}\s*[:\u066A]\s*\d{1,3}/i.test(value);
    const arabic = /^القرآن(?: الكريم)?(?:\s+\d{1,3}\s*[:\u066A]\s*\d{1,3}|$)/.test(
      value
    );
    return quran || surah || arabic;
  });
};

const legacySurahNumberFor = (ref) => {
  const chapter = Number(String(ref.chapter ?? '').trim());
  if (Number.isInteger(chapter) && chapter >= 1 && chapter <= 114) return chapter;

  const inCollection = /(\d{1,3})\s*[:\u066A]\s*\d{1,3}/.exec(
    String(ref.collection || '')
  );
  if (inCollection) {
    const n = Number(inCollection[1]);
    if (n >= 1 && n <= 114) return n;
  }

  const inHadith = /^(\d{1,3})\s*[:\u066A]\s*\d{1,3}(?:\s*[-–]\s*\d{1,3})?$/.exec(
    String(ref.hadith || '').trim()
  );
  if (inHadith) {
    const n = Number(inHadith[1]);
    if (n >= 1 && n <= 114) return n;
  }

  const bare = String(ref.hadith || '').trim();
  if (/^\d{1,3}$/.test(bare) && String(ref.book || '').trim()) {
    const n = Number(bare);
    if (n >= 1 && n <= 114) return n;
  }
  return null;
};

const LEGACY_FALSE_POSITIVES = [
  ['duas', 'dua-mor-ex-002', 57],
  ['duas', 'dua-bat-002', 30],
  ['adhkar', 'adh-pos-003', 100],
  ['adhkar', 'adh-slp-002', 2],
  ['reflections', 'glm-reflections-dua-away-4', 60],
  ['reflections', 'glm-reflections-meeting-prophet-2', 2],
  ['reflections', 'glm-reflections-jannah-1', 56],
  ['reflections', 'glm-reflections-jannah-2', 11],
  ['reflections', 'glm-reflections-salah-1', 24],
  ['reflections', 'glm-reflections-salah-3', 6],
  ['reflections', 'glm-reflections-barzakh-3', 13],
  ['reflections', 'glm-reflections-names-practice-3', 93],
  ['reflections', 'glm-reflections-arafah-1', 43],
  ['reflections', 'glm-reflections-arafah-3', 67],
  ['daily-sunnah', 'sunnah-005', 54],
  ['daily-sunnah', 'sunnah-006', 35],
];

describe('surah names come from the shipped meta', () => {
  test('a known surah resolves in Arabic', () => {
    assert.equal(surahNameAr(20), 'طه');
    assert.equal(surahNameAr(7), 'الأعراف');
  });

  test('an unknown or out-of-range number resolves to nothing rather than a guess', () => {
    assert.equal(surahNameAr(0), '');
    assert.equal(surahNameAr(115), '');
    assert.equal(surahNameAr('x'), '');
  });
});

describe('the Arabic line names the surah the English names', () => {
  test('chapter + bare ayah keeps its surah, in Arabic, with Arabic-Indic digits', () => {
    const item = {
      reference: {
        collection: 'Quran',
        book: "Al-A'raf",
        chapter: '7',
        hadith: '23',
        grading: 'Quran',
      },
    };
    assert.equal(referenceLineFor(item, 'en'), "Quran · Al-A'raf · 7 · 23 · Quran");
    const ar = referenceLineFor(item, 'ar');
    assert.match(ar, /الأعراف/);
    assert.match(ar, /٢٣/);
    assert.doesNotMatch(ar, /[A-Za-z]/);
  });

  test('a surah:ayah inside the collection is enough to name the surah', () => {
    const item = { reference: { collection: 'Quran 17:80', grading: 'Quran' } };
    assert.match(referenceLineFor(item, 'ar'), /الإسراء/);
  });

  test('a whole-surah card whose hadith is the surah number names it', () => {
    const item = { reference: { collection: "Qur'an", book: 'Surah Al-Ikhlas', hadith: '112' } };
    assert.match(referenceLineFor(item, 'ar'), /الإخلاص/);
  });

  test('no card with a surah in book/chapter and a bare ayah loses it in Arabic', () => {
    const offenders = allCards()
      .filter(({ item }) => {
        const ref = item.reference || {};
        return (
          isQuranic(ref) &&
          Boolean(ref.book || ref.chapter) &&
          /^\d+$/.test(String(ref.hadith || '').trim()) &&
          !/^[\u0621-\u064A\s'’]+$/.test(referenceLineFor(item, 'ar').split(' · ')[1] || '')
        );
      })
      .map(({ name, item }) => `${name}/${item.id}`);
    assert.deepEqual(
      offenders,
      [],
      `cards with no surah in the Arabic line: ${offenders.join(', ')}`
    );
  });

  // The surah NAME this change adds must be Arabic. The collection slot is a
  // separate localisation job (the shared reference map): 178 of the 226
  // distinct collection strings are composites or carry an inline reference, so
  // a line can still carry Latin there, and asserting otherwise here would be
  // testing a fix that has not been made.
  test('every surah name this line adds is Arabic, never a transliteration', () => {
    const offenders = allCards()
      .filter(({ item }) => {
        const ref = item.reference || {};
        if (!isQuranic(ref) || !(ref.book || ref.chapter)) return false;
        const ar = referenceLineFor(item, 'ar');
        // A card naming several surahs at once ("Surahs 112–114") has no single
        // surah to name, so there is nothing to assert about its second part.
        if (ar.split(' · ').length < 3) return false;
        const second = ar.split(' · ')[1] || '';
        return !/^[\u0621-\u064A\s'’]+$/.test(second);
      })
      .map(({ name, item }) => `${name}/${item.id}`);
    assert.deepEqual(offenders, [], `non-Arabic surah name: ${offenders.join(', ')}`);
  });
});

describe('a surah number requires a Qur’anic source', () => {
  test('all 16 ordinary hadith references stay ordinary citations', () => {
    const cards = allCards();
    for (const [catalog, id, oldSurah] of LEGACY_FALSE_POSITIVES) {
      const item = cards.find((card) => card.name === catalog && card.item.id === id)?.item;
      assert.ok(item, `missing regression fixture: ${catalog}/${id}`);
      assert.equal(legacySurahNumberFor(item.reference || {}), oldSurah);
      const oldName = surahNameAr(oldSurah);
      assert.ok(oldName, `missing Arabic surah name for fixture ${oldSurah}`);
      assert.ok(
        !referenceLineFor(item, 'ar').includes(oldName),
        `${catalog}/${id} acquired false surah name ${oldName}`
      );
    }
  });

  test(
    'the nine-catalog sweep keeps valid Qur’an references and rejects unbacked guesses',
    () => {
      const cards = allCards();
      const sourceBacked = cards.filter(
        ({ item }) =>
          hasExplicitQuranSource(item.reference?.collection) &&
          legacySurahNumberFor(item.reference || {}) !== null
      );
      const unbacked = cards.filter(
        ({ item }) =>
          !hasExplicitQuranSource(item.reference?.collection) &&
          legacySurahNumberFor(item.reference || {}) !== null
      );

      assert.equal(
        sourceBacked.length,
        257,
        'the source-backed baseline changed; review the corpus before updating it'
      );
      assert.equal(
        unbacked.length,
        LEGACY_FALSE_POSITIVES.length,
        'the legacy false-positive inventory changed'
      );

      const lost = sourceBacked
        .filter(({ item }) => {
          const expectedName = surahNameAr(legacySurahNumberFor(item.reference || {}));
          return !expectedName || !referenceLineFor(item, 'ar').includes(expectedName);
        })
        .map(({ name, item }) => `${name}/${item.id}`);
      assert.deepEqual(
        lost,
        [],
        `source-backed Qur’anic surahs lost: ${lost.join(', ')}`
      );

      const retained = unbacked
        .filter(({ item }) => {
          const oldGuess = legacySurahNumberFor(item.reference || {});
          const guessedName = oldGuess ? surahNameAr(oldGuess) : '';
          return Boolean(guessedName && referenceLineFor(item, 'ar').includes(guessedName));
        })
        .map(({ name, item }) => `${name}/${item.id}`);
      assert.deepEqual(
        retained,
        [],
        `non-Qur’anic references assigned surahs: ${retained.join(', ')}`
      );
    }
  );

  test('a Qur’anic segment in a mixed citation retains its surah', () => {
    const item = {
      reference: {
        collection: 'Sahih al-Bukhari 935, Quran 2:201',
        grading: 'Sahih',
      },
    };
    assert.match(referenceLineFor(item, 'ar'), /البقرة/);
  });

  test('a topical Quran-and-Sunnah label is not a Qur’anic source', () => {
    const ref = {
      collection: 'Quran & Sunnah',
      book: 'Book of Faith',
      chapter: '2',
      hadith: '54',
    };
    const line = referenceLineFor({ reference: ref }, 'ar');
    assert.doesNotMatch(line, new RegExp(surahNameAr(2)));
  });
});

describe('a placeholder is not a citation', () => {
  test('a reference part that is a single dash is dropped', () => {
    const item = { reference: { collection: 'Sunan al-Bayhaqi', book: 'Reports', hadith: '—' } };
    const line = referenceLineFor(item, 'en');
    assert.doesNotMatch(line, /—/);
    assert.match(line, /Sunan al-Bayhaqi · Reports/);
  });

  test('dua-haj-005 ships without a dash in its citation', () => {
    const item = allCards().find(({ item: it }) => it.id === 'dua-haj-005')?.item;
    assert.ok(item, 'dua-haj-005 must exist');
    assert.doesNotMatch(referenceLineFor(item, 'en'), /—/);
  });
});
