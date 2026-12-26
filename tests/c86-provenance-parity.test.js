/**
 * tests/c86-provenance-parity.test.js — (v5.17.308) a hadith card shows the same
 * provenance line in both languages, and where there is nothing to name, neither
 * language invents one.
 *
 * Two faults were live before this release:
 *
 *   - Seventeen items across ten distinct collection values had no Arabic source
 *     line while the English card showed one, because the values were generic
 *     titles or editorial notes that data/SOURCES.md:237-242 records as
 *     deliberately left untranslated. An editorial note in a source slot is a
 *     false claim in English, so both sides drop it.
 *   - Eight classical works named a real book but were absent from the prefix
 *     table, so any item naming one without `reference_ar` printed English into
 *     the Arabic card. Their Arabic already existed in this repo.
 *
 * And a library imported by the old migration persisted `{ en: 'Section 1',
 * ar: '' }`, so the locale pick fell back and an Arabic reader saw the English
 * placeholder. The name is now generated on both sides, and the reader repairs
 * records migrated before this release.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  collectionFor,
  sectionNameFor,
  setReferenceLocalisation,
} from '../js/domain/localeContent.js';
import { generatedSectionName } from '../js/core/migration.js';

// The collection and narrator tables live in data/reference-localisation.json
// now, shared with the native app. Load the real file: a test that passes here
// has to pass on the words the app ships.
setReferenceLocalisation(
  JSON.parse(readFileSync(new URL('../data/reference-localisation.json', import.meta.url), 'utf8'))
);

const CORPORA = [
  'adhkar.json',
  'duas.json',
  'quranic.json',
  'prophet-duas.json',
  'asma.json',
  'reflections.json',
  'pdf-duas.json',
  'daily-sunnah.json',
  'special-days.json',
];

function everyItem() {
  const items = [];
  const push = (a) => {
    if (Array.isArray(a)) for (const x of a) if (x && typeof x === 'object') items.push(x);
  };
  for (const f of CORPORA) {
    const json = JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
    if (Array.isArray(json)) push(json);
    else
      for (const c of json.categories || []) {
        push(c.items);
        push(c.duas);
        push(c.adhkar);
        push(c.names);
        for (const g of c.subcategories || []) push(g.items);
      }
  }
  return items;
}

test('no item shows a provenance line in one language and nothing in the other', () => {
  const asymmetric = [];
  for (const item of everyItem()) {
    const raw = String(item?.reference?.collection || '').trim();
    if (!raw) continue;
    const en = collectionFor(item, 'en');
    const ar = collectionFor(item, 'ar');
    if (Boolean(en) !== Boolean(ar)) asymmetric.push(`${raw} → en:'${en}' ar:'${ar}'`);
  }
  assert.deepEqual(asymmetric, []);
});

test('the ten values that are not sources render in neither language', () => {
  const notSources = [
    "ad-Du'at",
    "ad-Du'at al-Kabir",
    'Kitab adh-Dhikr',
    'Kitab al-Iman',
    'Scholarly recommendation',
    'Scholarly practice',
    'Scholarly practice from Sahabah',
    'Fiqh consensus',
    'Multiple Collections',
    "Method from Zaad al-Ma'aad (Ibn al-Qayyim); based on Sahih al-Bukhari 3175, 5749",
  ];
  for (const value of notSources) {
    const item = { reference: { collection: value } };
    assert.equal(collectionFor(item, 'en'), '', `${value} must not render as a source in English`);
    assert.equal(collectionFor(item, 'ar'), '', `${value} must not render as a source in Arabic`);
  }
});

test('the eight classical works resolve to Arabic without reference_ar', () => {
  const works = {
    "Hilyat al-Awliya'": 'حلية الأولياء',
    "al-Faraj ba'd ash-Shiddah": 'الفرج بعد الشدة',
    "Siyar A'lam an-Nubala'": 'سير أعلام النبلاء',
    "I'lam al-Muwaqqi'in": 'إعلام الموقعين',
    'Tarikh Dimashq': 'تاريخ دمشق',
    "Majma' az-Zawa'id": 'مجمع الزوائد',
    'Madarij as-Salikin': 'مدارج السالكين',
    "ad-Da' wa ad-Dawa'": 'الداء والدواء',
  };
  for (const [latin, arabic] of Object.entries(works)) {
    const item = { reference: { collection: latin } };
    assert.equal(collectionFor(item, 'ar'), arabic, `${latin} must resolve to its Arabic title`);
    assert.equal(collectionFor(item, 'en'), latin, 'and English keeps the transliteration');
  }
});

test('a migrated section name carries both languages from one key', () => {
  assert.deepEqual(generatedSectionName(1), { en: 'Section 1', ar: 'القسم ١' });
  assert.deepEqual(generatedSectionName(12), { en: 'Section 12', ar: 'القسم ١٢' });
});

test('a record migrated before this release reads Arabic today', () => {
  const old = { name: { en: 'Section 3', ar: '' }, order: 3 };
  assert.equal(sectionNameFor(old, 'ar'), 'القسم ٣');
  assert.equal(sectionNameFor(old, 'en'), 'Section 3');
  const real = { name: { en: 'Introduction', ar: 'المقدمة' }, order: 1 };
  assert.equal(sectionNameFor(real, 'ar'), 'المقدمة', 'a real name is never replaced');
});
