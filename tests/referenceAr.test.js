/**
 * tests/referenceAr.test.js — audit §5.4 first light (v5.2.70) gates:
 *  1. collection matching folds diacritics + curly quotes (Ṣaḥīḥ, Aḥmad,
 *     Tirmidhī, Jami’, Qur’an) with byte-identical remainders from RAW;
 *  2. the ten backfilled duas render their Arabic source in AR while the
 *     deliberately-skipped classes stay honestly unmapped;
 *  3. the schema drops dead reference.url and keeps reference_ar.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

import { collectionFor, setReferenceLocalisation } from '../js/domain/localeContent.js';
import { normalizeItem } from '../js/core/schema.js';

// The collection and narrator tables live in data/reference-localisation.json
// now, shared with the native app. Load the real file: a test that passes here
// has to pass on the words the app ships.
setReferenceLocalisation(
  JSON.parse(readFileSync(new URL('../data/reference-localisation.json', import.meta.url), 'utf8')),
);

const ar = (collection, extra = {}) => collectionFor({ reference: { collection, ...extra } }, 'ar');

describe('folded collection matching', () => {
  test('diacritic variants share their plain keys', () => {
    assert.equal(ar('Ṣaḥīḥ Muslim'), 'صحيح مسلم');
    assert.equal(ar('Ṣaḥīḥ al-Bukhārī'), 'صحيح البخاري');
    assert.equal(ar('Musnad Aḥmad'), 'مسند أحمد');
    assert.equal(ar('Sunan at-Tirmidhī'), 'سنن الترمذي');
  });

  test('curly quotes match straight ones, byte-identical', () => {
    assert.equal(ar('Jami’ at-Tirmidhi'), ar("Jami' at-Tirmidhi"));
    assert.equal(ar('The Qur’an'), ar("The Qur'an"));
    assert.equal(ar('The Qur’an'), 'القرآن الكريم');
  });

  test('remainders slice from raw: numbers kept, byte-identical', () => {
    assert.equal(ar('Sahih al-Bukhari 444'), 'صحيح البخاري 444');
    assert.equal(ar('Quran 2:152'), 'القرآن الكريم 2:152');
    assert.equal(ar('Sunan an-Nasa\u2019i (al-Kubra)'), 'سنن النسائي الكبرى');
  });

  test('descriptive strings stay unmapped (honest omission)', () => {
    assert.equal(ar('Scholarly recommendation'), '');
    assert.equal(ar('Multiple Collections'), '');
    assert.equal(ar('Fiqh consensus'), '');
  });
});

describe('reference_ar backfill', () => {
  // (v5.18) The ten corpus fixtures this block used to assert were the book's own
  // cards, and the dua-library rebuild removed all ten. The block now proves the
  // FUNCTION against synthetic records, and the invariant below proves the CORPUS.
  const backfilled = [
    ["al-Faraj ba'd ash-Shiddah", 'الفرج بعد الشدة'],
    ['Hilyat al-Awliya\u2019', 'حلية الأولياء'],
    ["Siyar A'lam an-Nubala'", 'سير أعلام النبلاء'],
    ["I'lam al-Muwaqqi'in", 'إعلام الموقعين'],
    ['Tarikh Dimashq', 'تاريخ دمشق'],
    ['Majma\u2019 az-Zawa\u2019id', 'مجمع الزوائد'],
    ['Madarij as-Salikin', 'مدارج السالكين'],
    ['ad-Da\u2019 wa ad-Dawa\u2019', 'الداء والدواء'],
  ];

  test('every backfilled work renders its Arabic source', () => {
    for (const [collection, want] of backfilled) {
      assert.equal(collectionFor({ reference: { collection } }, 'ar'), want, collection);
    }
  });

  test('ambiguous/generic titles stay unmapped, never guessed', () => {
    for (const collection of [
      'Scholarly recommendation',
      'Multiple Collections',
      'Fiqh consensus',
    ]) {
      assert.equal(collectionFor({ reference: { collection } }, 'ar'), '', collection);
    }
  });
});

describe('no card cites a work the app cannot name', () => {
  // The invariant that would have caught the book's page-number citations before
  // anyone found them by hand: every record's reference.collection must resolve
  // to a collection the app can name. The nine below are a known backlog, carried
  // as a ratchet so this fails on a NEW offender and never silently grows.
  // Empty as of the commit that followed the removal: the nine cards that used
  // to put a description where a citation belongs now carry an empty collection
  // and their provenance in reference.notes. Any entry that appears here again is
  // a new offender, not a backlog.
  const KNOWN = new Set();

  test('every reference.collection resolves to a named collection', () => {
    const offenders = [];
    for (const file of readdirSync(new URL('../data', import.meta.url)).filter((f) =>
      f.endsWith('.json')
    )) {
      let doc;
      try {
        doc = JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8'));
      } catch {
        continue;
      }
      (function walk(n) {
        if (Array.isArray(n)) return n.forEach(walk);
        if (n && typeof n === 'object') {
          if (n.id && n.reference && n.reference.collection) {
            if (!collectionFor(n, 'ar') && !KNOWN.has(n.id)) offenders.push(`${file} ${n.id}`);
          }
          Object.values(n).forEach(walk);
        }
      })(doc);
    }
    assert.deepEqual(offenders, [], `citations the app cannot name:\n  ${offenders.join('\n  ')}`);
  });
});

describe('schema: dead url dropped, reference_ar kept', () => {
  test('normalizeItem drops reference.url and passes reference_ar through', () => {
    const out = normalizeItem(
      {
        id: 'x',
        reference: {
          collection: 'Hilyat al-Awliya\u2019',
          url: 'https://example.test/dead',
          reference_ar: { collection: 'حلية الأولياء' },
        },
      },
      'c'
    );
    assert.ok(!('url' in out.reference), 'no url key survives');
    assert.equal(out.reference.collection, 'Hilyat al-Awliya\u2019');
    assert.deepEqual(out.reference.reference_ar, {
      collection: 'حلية الأولياء',
    });
  });
});
