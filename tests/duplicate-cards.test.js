/**
 * tests/duplicate-cards.test.js — the library must not duplicate itself.
 *
 * Instrument, in two steps so that neither alone can accuse wrongly:
 *   1. CANDIDATE — the opening six words of each card, normalised (honourifics,
 *      diacritics, tatweel, punctuation and non-Arabic removed). Cards sharing
 *      an opening are the only pairs considered.
 *   2. CONFIRMATION — the shorter card's FULL normalised text must be contained
 *      in the longer. A shared opening is not a duplicate; a contained text is.
 *
 * A card of fewer than four words cannot be the shorter side: it proves nothing
 * about the longer card, and letting it act as one is how the six-word-run test
 * produced a confident wrong number.
 *
 * This is a RATCHET. The pairs below are the duplicates that already exist on
 * the branch, recorded by id. A NEW pair fails the test. Removing pairs from the
 * set is the job of a separate removal commit with its own decision about which
 * copy survives, because a duplicate under `glm-` and one under `dua-` can be
 * reached by different moods and different favourites.
 *
 * Measured 12:01, before the merge: 361 cards, 45 groups, 117 pairs,
 * 305 distinct supplications (35 full-duplicate groups), 290 if the 10
 * partial-containment groups are also duplicates.
 * At 12:15: 316 cards, 55 pairs, 14 groups. Two groups carry identical text -
 * the verse at 2:201 held by 8 cards (28 pairs) and one pair - which is 29 of
 * the 55 pairs. The other 12 groups (27 pairs) are partial containment: a
 * short card inside a longer one, unread, and not merged here.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const HONOURIFICS = [
  'صلى الله عليه وسلم',
  'رضي الله عنهما',
  'رضي الله عنه',
  'رضي الله عنها',
  'عليه السلام',
  'عز وجل',
];

export function normaliseCard(arabic) {
  let s = arabic || '';
  for (const h of HONOURIFICS) s = s.split(h).join(' ');
  s = s.normalize('NFKD').replace(/\p{M}/gu, '');
  s = s.replace(/[\u0670\u0640]/g, '');
  s = s.replace(/[\u0617-\u061A\u06D6-\u06ED]/g, '');
  s = s.replace(/[^\u0621-\u064A\s]/g, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

const MIN_SHORTER_WORDS = 4;

/** Every containment pair among the given cards, as `a|b` with a < b. */
export function duplicatePairs(cards) {
  const norm = cards.map((c) => ({ id: c.id, text: normaliseCard(c.arabic) }));
  const buckets = new Map();
  for (const c of norm) {
    const w = c.text.split(' ');
    if (w.length < MIN_SHORTER_WORDS) continue;
    const key = w.slice(0, 6).join(' ');
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(c);
  }
  const pairs = new Set();
  for (const group of buckets.values()) {
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        const [short, long] =
          group[i].text.length <= group[j].text.length
            ? [group[i], group[j]]
            : [group[j], group[i]];
        if (short.text.split(' ').length < MIN_SHORTER_WORDS) continue;
        if (!long.text.includes(short.text)) continue;
        pairs.add(short.id < long.id ? `${short.id}|${long.id}` : `${long.id}|${short.id}`);
      }
    }
  }
  return pairs;
}

function loadCards() {
  const doc = JSON.parse(readFileSync(new URL('../data/duas.json', import.meta.url), 'utf8'));
  const cards = [];
  for (const category of doc.categories) {
    for (const item of category.items || [])
      cards.push({ id: item.id, arabic: item.arabic || '', category: category.id });
  }
  return cards;
}

/** The duplicates that exist today. A new pair is a defect; a removed pair is a win. */
const KNOWN = new Set([
  'dua-bat-003|dua-mor-ex-003',
  'dua-bat-003|glm-topical-wd-002',
  'dua-haj-004|dua-ist-002',
  'dua-haj-004|glm-jum-009',
  'dua-haj-004|glm-ram-006',
  'dua-haj-004|glm-topical-gd-004',
  'dua-haj-004|glm-topical-pv-001',
  'dua-haj-004|glm-yd-018',
  'dua-haj-004|glm-yd-024',
  'dua-haj-007|glm-jum-003',
  'dua-ist-002|glm-jum-009',
  'dua-ist-002|glm-ram-006',
  'dua-ist-002|glm-topical-gd-004',
  'dua-ist-002|glm-topical-pv-001',
  'dua-ist-002|glm-yd-018',
  'dua-ist-002|glm-yd-024',
  'dua-knw-001|glm-topical-gd-007',
  'dua-knw-001|glm-topical-kn-004',
  'dua-knw-001|glm-topical-st-003',
  'dua-knw-001|glm-yd-006',
  'dua-mor-ex-003|glm-topical-wd-002',
  'dua-rain-004|dua-ram-001',
  'dua-ram-001|glm-ram-001',
  'glm-jum-009|glm-ram-006',
  'glm-jum-009|glm-topical-gd-004',
  'glm-jum-009|glm-topical-pv-001',
  'glm-jum-009|glm-yd-018',
  'glm-jum-009|glm-yd-024',
  'glm-ram-006|glm-topical-gd-004',
  'glm-ram-006|glm-topical-pv-001',
  'glm-ram-006|glm-yd-018',
  'glm-ram-006|glm-yd-024',
  'glm-ram-007|glm-topical-ax-004',
  'glm-ruqyah-ayat-al-kursi|glm-topical-pt-003',
  'glm-ruqyah-falaq-1x|glm-topical-me-003',
  'glm-ruqyah-quran-17-82|glm-topical-hl-001',
  'glm-ruqyah-steadfastness|glm-yd-004',
  'glm-ruqyah-steadfastness|glm-yd-010',
  'glm-topical-ax-002|glm-topical-pa-002',
  'glm-topical-fm-002|glm-yd-020',
  'glm-topical-gd-004|glm-topical-pv-001',
  'glm-topical-gd-004|glm-yd-018',
  'glm-topical-gd-004|glm-yd-024',
  'glm-topical-gd-007|glm-topical-kn-004',
  'glm-topical-gd-007|glm-topical-st-003',
  'glm-topical-gd-007|glm-yd-006',
  'glm-topical-kn-004|glm-topical-st-003',
  'glm-topical-kn-004|glm-yd-006',
  'glm-topical-pv-001|glm-yd-018',
  'glm-topical-pv-001|glm-yd-024',
  'glm-topical-st-003|glm-yd-006',
  // (2026-12-30) fd-006's body was corrected to the corpus (the «مِنَ» it carried
  // was not in the narration), which made it byte-identical to glm-ram-025: the
  // same supplication under two collections, Abu Dawud 3850 against Tirmidhi
  // 3457. Recorded rather than merged - the merge is its own todo.
  'glm-ram-025|glm-topical-fd-006',
  'glm-travel-farewell|glm-travel-traveler-left-behind',
  'glm-yd-004|glm-yd-010',
  'glm-yd-018|glm-yd-024',
]);

describe('the library does not duplicate itself', () => {
  const pairs = duplicatePairs(loadCards());

  test('no new duplicate pair appears', () => {
    const added = [...pairs].filter((p) => !KNOWN.has(p)).sort();
    assert.deepEqual(added, [], `new duplicate card pairs: ${added.join(', ')}`);
  });

  // A ratchet is not a cleanliness proof: green means "no pair appeared that we
  // had not already recorded", NOT "the library holds no duplicates". Both
  // identical groups below stayed green through a half-done merge, because the
  // pair between the two survivors was already in KNOWN. The count is asserted
  // separately so the remaining duplication is a number somebody has to change
  // on purpose rather than a colour.
  // ACCEPTED: a duplicate only because a card cannot be in two categories.
  // data/duas.json gives each card one category (schema.js rejects a repeated
  // item id, and the category view renders the category's own items), so a
  // supplication that belongs under eight topics exists eight times with eight
  // ids. The eight cards of the verse at 2:201 sit in knowledge-rizq,
  // friday-special, ramadan-special, hajj-umrah, death-afterlife, guidance,
  // faith and decisions-istikharah. That is a limitation of the schema, not a
  // defect in the content, and the test below refuses to accept a pair whose
  // cards share a category, so this set cannot be used to hide a real duplicate.
  const ACCEPTED_CROSS_TOPIC = new Set([
    'dua-haj-004|dua-ist-002',
    'dua-haj-004|glm-jum-009',
    'dua-haj-004|glm-ram-006',
    'dua-haj-004|glm-topical-gd-004',
    'dua-haj-004|glm-topical-pv-001',
    'dua-haj-004|glm-yd-018',
    'dua-haj-004|glm-yd-024',
    'dua-ist-002|glm-jum-009',
    'dua-ist-002|glm-ram-006',
    'dua-ist-002|glm-topical-gd-004',
    'dua-ist-002|glm-topical-pv-001',
    'dua-ist-002|glm-yd-018',
    'dua-ist-002|glm-yd-024',
    'glm-jum-009|glm-ram-006',
    'glm-jum-009|glm-topical-gd-004',
    'glm-jum-009|glm-topical-pv-001',
    'glm-jum-009|glm-yd-018',
    'glm-jum-009|glm-yd-024',
    'glm-ram-006|glm-topical-gd-004',
    'glm-ram-006|glm-topical-pv-001',
    'glm-ram-006|glm-yd-018',
    'glm-ram-006|glm-yd-024',
    'glm-topical-gd-004|glm-topical-pv-001',
    'glm-topical-gd-004|glm-yd-018',
    'glm-topical-gd-004|glm-yd-024',
    'glm-topical-pv-001|glm-yd-018',
    'glm-topical-pv-001|glm-yd-024',
    'glm-yd-018|glm-yd-024',
  ]);

  // MEASURED at 3c7e3c2 with this file's own normaliseCard and duplicatePairs:
  // 329 cards, 54 pairs, 13 groups over those pairs, and 16 groups once cards of
  // identical text are closed in as well. The two numbers are two rules, not a
  // disagreement: containment cannot pair a card under four words, so the short
  // dhikr groups are absent from the 13 and present in the 16 - «بسم الله» x5,
  // «رب زدني علما» x3, «الله أكبر» x2. Quote the rule with the number, or the next
  // reader will correct one of them to the other and be wrong either way.
  const REMAINING_PAIRS = 55;
  const REMAINING_GROUPS = 13; // connected components over the pairs above
  const IDENTICAL_GROUPS = 1; // of those 13, the ones whose text is identical throughout
  const REMAINING_GROUPS_WITH_IDENTICAL_TEXT = 16; // + the short identical dhikr groups

  test('the remaining duplication is the number we say it is', () => {
    assert.equal(
      pairs.size,
      REMAINING_PAIRS,
      `remaining duplicate pairs moved: ${pairs.size}. Update REMAINING_PAIRS and the release note together.`
    );
  });

  test('the accepted pairs are a subset of the recorded ones', () => {
    const stray = [...ACCEPTED_CROSS_TOPIC].filter((p) => !pairs.has(p));
    assert.deepEqual(stray, [], `accepted but not a duplicate any more: ${stray.join(', ')}`);
    assert.equal(
      ACCEPTED_CROSS_TOPIC.size,
      28,
      'the cross-topic group is the verse at 2:201, eight cards'
    );
  });

  test('every accepted pair really does span two categories', () => {
    const catOf = new Map(loadCards().map((c) => [c.id, c.category]));
    const sameCategory = [...ACCEPTED_CROSS_TOPIC].filter((pair) => {
      const [a, b] = pair.split('|');
      return catOf.get(a) === catOf.get(b);
    });
    assert.deepEqual(
      sameCategory,
      [],
      `accepted as cross-topic but filed in one category: ${sameCategory.join(', ')}`
    );
  });

  // A merge must not empty a chapter. Losing a mood empties a mood; losing the
  // last card in a category empties a category, and a reader browsing that topic
  // finds nothing. The survivor rule prefers a card that is the only one in its
  // category, and this is the check that proves the rule was applied.
  test('no category is left empty', () => {
    const doc = JSON.parse(readFileSync(new URL('../data/duas.json', import.meta.url), 'utf8'));
    const empty = doc.categories.filter((c) => !(c.items || []).length).map((c) => c.id);
    assert.deepEqual(empty, [], `categories with no cards: ${empty.join(', ')}`);
  });

  test('the known set has not grown stale', () => {
    const gone = [...KNOWN].filter((p) => !pairs.has(p)).sort();
    assert.deepEqual(
      gone,
      [],
      `these pairs are recorded as duplicates but no longer are; shrink KNOWN in the removal commit: ${gone.join(', ')}`
    );
  });
});
