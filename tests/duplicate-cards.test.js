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
 * Measured 12:01 on removal/prepared: 361 cards, 45 groups, 117 pairs,
 * 305 distinct supplications (35 full-duplicate groups), 290 if the 10
 * partial-containment groups are also duplicates. Those 10 are unread.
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
        const [short, long] = group[i].text.length <= group[j].text.length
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
    for (const item of category.items || []) cards.push({ id: item.id, arabic: item.arabic || '' });
  }
  return cards;
}

/** The duplicates that exist today. A new pair is a defect; a removed pair is a win. */
const KNOWN = new Set([
  'dua-anx-001|glm-topical-fg-002',
  'dua-anx-001|glm-yd-007',
  'dua-anx-003|glm-ram-032',
  'dua-anx-003|glm-topical-pt-008',
  'dua-anx-004|dua-sik-002',
  'dua-anx-006|glm-topical-pt-007',
  'dua-anx-011|dua-knw-004',
  'dua-anx-011|dua-wrk-002',
  'dua-anx-011|glm-topical-pv-002',
  'dua-bat-003|dua-mor-ex-003',
  'dua-bat-003|glm-topical-wd-002',
  'dua-dth-005|dua-pat-001',
  'dua-etq-004|dua-hom-004',
  'dua-fod-005|glm-topical-fd-012',
  'dua-fod-006|dua-ram-002',
  'dua-fod-006|glm-ram-002',
  'dua-fod-006|glm-topical-fd-004',
  'dua-frg-002|glm-jum-024',
  'dua-frg-002|glm-topical-fg-003-2',
  'dua-frg-003|glm-jum-006',
  'dua-frg-003|glm-topical-wz-001',
  'dua-fri-002|dua-haj-003',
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
  'dua-knw-003|glm-topical-gd-006',
  'dua-knw-003|glm-topical-kn-002',
  'dua-knw-003|glm-topical-kn-006',
  'dua-knw-004|dua-wrk-002',
  'dua-knw-004|glm-topical-pv-002',
  'dua-mor-ex-001|glm-jum-023',
  'dua-mor-ex-001|glm-topical-me-001',
  'dua-mor-ex-003|glm-topical-wd-002',
  'dua-rain-004|dua-ram-001',
  'dua-ram-001|glm-ram-001',
  'dua-ram-002|glm-ram-002',
  'dua-ram-002|glm-topical-fd-004',
  'dua-sik-001|glm-ruqyah-purification',
  'dua-sik-003|glm-ruqyah-fever',
  'dua-sik-003|glm-topical-hl-005',
  'dua-trv-002|glm-topical-tr-003',
  'dua-wrk-002|glm-topical-pv-002',
  'glm-jum-006|glm-topical-wz-001',
  'glm-jum-009|glm-ram-006',
  'glm-jum-009|glm-topical-gd-004',
  'glm-jum-009|glm-topical-pv-001',
  'glm-jum-009|glm-yd-018',
  'glm-jum-009|glm-yd-024',
  'glm-jum-022|glm-ram-018',
  'glm-jum-023|glm-topical-me-001',
  'glm-jum-024|glm-topical-fg-003-2',
  'glm-ram-002|glm-topical-fd-004',
  'glm-ram-006|glm-topical-gd-004',
  'glm-ram-006|glm-topical-pv-001',
  'glm-ram-006|glm-yd-018',
  'glm-ram-006|glm-yd-024',
  'glm-ram-007|glm-topical-ax-004',
  'glm-ram-009|glm-topical-gr-003',
  'glm-ram-015|glm-topical-gd-001',
  'glm-ram-017|glm-topical-wd-003',
  'glm-ram-017|glm-yd-003',
  'glm-ram-025|glm-topical-fd-002',
  'glm-ram-026|glm-topical-fa-001',
  'glm-ram-027|glm-topical-fm-001',
  'glm-ram-032|glm-topical-pt-008',
  'glm-ruqyah-ayat-al-kursi|glm-topical-pt-003',
  'glm-ruqyah-falaq-1x|glm-topical-me-003',
  'glm-ruqyah-fever|glm-topical-hl-005',
  'glm-ruqyah-jibril|glm-topical-hl-002',
  'glm-ruqyah-perfect-words|glm-topical-hl-004',
  'glm-ruqyah-quran-17-82|glm-topical-hl-001',
  'glm-ruqyah-steadfastness|glm-yd-004',
  'glm-ruqyah-steadfastness|glm-yd-010',
  'glm-topical-ax-002|glm-topical-pa-002',
  'glm-topical-ax-006|glm-topical-pa-001',
  'glm-topical-ax-006|glm-topical-pt-009',
  'glm-topical-fd-005|glm-topical-pv-003',
  'glm-topical-fg-002|glm-yd-007',
  'glm-topical-fg-005|glm-yd-005',
  'glm-topical-fm-002|glm-yd-020',
  'glm-topical-fm-003|glm-yd-022',
  'glm-topical-gd-004|glm-topical-pv-001',
  'glm-topical-gd-004|glm-yd-018',
  'glm-topical-gd-004|glm-yd-024',
  'glm-topical-gd-006|glm-topical-kn-002',
  'glm-topical-gd-006|glm-topical-kn-006',
  'glm-topical-gd-007|glm-topical-kn-004',
  'glm-topical-gd-007|glm-topical-st-003',
  'glm-topical-gd-007|glm-yd-006',
  'glm-topical-kn-002|glm-topical-kn-006',
  'glm-topical-kn-004|glm-topical-st-003',
  'glm-topical-kn-004|glm-yd-006',
  'glm-topical-me-006|glm-topical-pt-006',
  'glm-topical-pa-001|glm-topical-pt-009',
  'glm-topical-pv-001|glm-yd-018',
  'glm-topical-pv-001|glm-yd-024',
  'glm-topical-st-003|glm-yd-006',
  'glm-topical-wd-003|glm-yd-003',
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

  test('the known set has not grown stale', () => {
    const gone = [...KNOWN].filter((p) => !pairs.has(p)).sort();
    assert.deepEqual(
      gone,
      [],
      `these pairs are recorded as duplicates but no longer are; shrink KNOWN in the removal commit: ${gone.join(', ')}`,
    );
  });
});
