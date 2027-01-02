/**
 * retired-ids-have-survivors.test.js
 *
 * The merge list in js/core/retiredIds.js records 41 ids retired as duplicates,
 * and until now nothing checked that the card each one was merged into actually
 * carries its words. This is that check.
 *
 * Why a fixture rather than the live data: a retired card is gone from
 * data/duas.json by definition, so its text has to be carried here or it cannot
 * be checked at all. `tests/fixtures/retired-duplicates.json` holds, for each
 * retired id, the Arabic it had before the merge and the live card that was
 * meant to absorb it. Both were derived from data/duas.json at e1cf00cad1^ (the
 * 527-card file, one commit before the 5.17.339 dedupe) against the catalogue as
 * deployed today.
 *
 * The three checks:
 *   1. every id in MERGED_DUPLICATE_IDS has a fixture row, so a new retirement
 *      cannot be added without its survivor being named;
 *   2. every retired id is gone from data/duas.json and every named survivor is
 *      still there;
 *   3. the survivor's Arabic contains the retired card's Arabic, word for word,
 *      after the app's own normalizeArabic - the same fold the app uses for
 *      search, not the weaker one in duplicate-cards.test.js, which cannot see
 *      ٱ, ى or ة and would pass merges that lose words.
 *
 * KNOWN lists: two merges and one filtering gap are open findings, not passes.
 * They are named here rather than skipped so that the test is green on today's
 * tree without pretending they are fine. Empty either list and this test reddens
 * on the fault it is pointing at.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { normalizeArabic } from '../js/core/utils.js';
import { RETIRED_ITEM_IDS } from '../js/core/retiredIds.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

/** The merge list is a module-private const; read it from the source. */
function mergedDuplicateIds() {
  const src = read('../js/core/retiredIds.js');
  const m = src.match(/MERGED_DUPLICATE_IDS\s*=\s*\[([\s\S]*?)\]/);
  assert.ok(m, 'MERGED_DUPLICATE_IDS is no longer a literal array in retiredIds.js');
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

function liveCards() {
  const doc = JSON.parse(read('../data/duas.json'));
  const out = new Map();
  for (const category of doc.categories) {
    for (const item of category.items || []) out.set(item.id, item.arabic || '');
  }
  return out;
}

const fixture = JSON.parse(read('./fixtures/retired-duplicates.json'));
const byId = new Map(fixture.map((r) => [r.id, r]));

/**
 * The app's normalizeArabic plus one step it leaves to normalizeSearch: every
 * character that is not an Arabic letter or a space becomes a space. Without
 * that step a copy that differs only in its commas - «اشف أنت الشافي، لا شفاء»
 * against «اشف أنت الشافي لا شفاء» - reads as a different du'a, and the merge
 * check would report a loss that is only punctuation. Arabic punctuation
 * (U+060C, U+061B, U+061F) is included; normalizeSearch only covers ASCII.
 */
function fold(text) {
  return normalizeArabic(String(text || ''))
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Open findings, each with its reason. A retired id with no containing survivor
 * is only allowed if it is named here, and a name here is only allowed while it
 * is still true - so a fixed merge must delete its line.
 */
const KNOWN_WITHOUT_SURVIVOR = new Map([
  [
    'glm-ram-018',
    'nearest live card is glm-jum-022, which carries all but the opening word («اللهم» against «ربنا»)',
  ],
  [
    'glm-topical-gd-003',
    'no live card carries these words at all; the rebuilt card does not carry this text',
  ],
]);

/**
 * A merged id that is not also in RETIRED_ITEM_IDS is not filtered out of saved
 * favourites, so a bookmark to it dangles - the exact fault the file says it
 * exists to prevent.
 */
const KNOWN_UNFILTERED = new Map([
  ['glm-topical-gd-003', 'the comment singles this id out as staying retired, and it is the one id not in the set'],
]);

test('every merged duplicate id has a fixture row naming its survivor', () => {
  const ids = mergedDuplicateIds();
  assert.ok(ids.length > 0, 'the merge list is empty');
  const missing = ids.filter((id) => !byId.has(id));
  assert.deepEqual(missing, [], `retired ids with no fixture row: ${missing.join(', ')}`);
  const extra = fixture.filter((r) => !ids.includes(r.id)).map((r) => r.id);
  assert.deepEqual(extra, [], `fixture rows for ids that are not retired: ${extra.join(', ')}`);
});

test('a retired id is gone from the catalogue and its survivor is still there', () => {
  const live = liveCards();
  for (const row of fixture) {
    assert.equal(live.has(row.id), false, `${row.id} is retired but still in data/duas.json`);
    if (row.survivor) {
      assert.equal(live.has(row.survivor), true, `${row.id} names ${row.survivor}, which is not in the catalogue`);
    }
  }
});

test('the survivor carries the retired card, word for word', () => {
  const live = liveCards();
  const failures = [];
  for (const row of fixture) {
    if (!row.survivor) {
      if (!KNOWN_WITHOUT_SURVIVOR.has(row.id)) failures.push(`${row.id}: retired with no survivor and not on the known list`);
      continue;
    }
    const retired = fold(row.arabic);
    const carriers = [row.survivor, ...(row.alsoCarriedBy || [])].filter(Boolean);
    const survivor = carriers.map((id) => fold(live.get(id) || '')).find((t) => t.includes(retired)) || '';
    if (!retired) {
      failures.push(`${row.id}: the fixture carries no Arabic, so the merge cannot be checked`);
      continue;
    }
    if (!survivor) {
      const words = retired.split(' ');
      const kept = words.filter((_, i) => carriers.some((id) => fold(live.get(id) || '').includes(words.slice(i, i + 3).join(' '))));
      failures.push(
        `${row.id}: no live card carries the whole du'a (${words.length} words, ${kept.length} findable in ${carriers.join('/')}). Fix the merge or restore the card.`,
      );
    }
  }
  assert.deepEqual(failures, [], failures.join('\n'));
});

test('the known-without-survivor list only names ids that are still broken', () => {
  const live = liveCards();
  const stale = [];
  for (const id of KNOWN_WITHOUT_SURVIVOR.keys()) {
    const row = byId.get(id);
    if (!row) stale.push(`${id}: named as broken but has no fixture row`);
    else if (row.survivor) {
      const retired = fold(row.arabic);
      const survivor = fold(live.get(row.survivor) || '');
      if (survivor.includes(retired)) stale.push(`${id}: now carried by ${row.survivor} - drop its line`);
    }
  }
  assert.deepEqual(stale, [], stale.join('\n'));
});

test('a merged id is also filtered out of saved favourites', () => {
  const unfiltered = mergedDuplicateIds().filter((id) => !RETIRED_ITEM_IDS.has(id));
  const unexpected = unfiltered.filter((id) => !KNOWN_UNFILTERED.has(id));
  assert.deepEqual(
    unexpected,
    [],
    `merged ids that are not in RETIRED_ITEM_IDS, so a favourite pointing at one dangles: ${unexpected.join(', ')}`,
  );
  const stale = [...KNOWN_UNFILTERED.keys()].filter((id) => !unfiltered.includes(id));
  assert.deepEqual(stale, [], `named as unfiltered but now filtered: ${stale.join(', ')}`);
});
