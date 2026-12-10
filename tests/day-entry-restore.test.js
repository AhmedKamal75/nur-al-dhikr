/**
 * tests/day-entry-restore.test.js — B165
 *
 * A statistics day entry (`statistics.dailyHistory['YYYY-MM-DD']`) has three
 * writers, not one:
 *   - STATISTICS_RECORD      → recitations, sessions, itemIds  (library.js)
 *   - READING_ADD_SECONDS    → readingSec                      (library.js)
 *   - MUSHAF_PAGE_VISITED    → pages, pagesVisited             (quran.js)
 *
 * The restore sanitiser is a whitelist, and it was written from the shape
 * comment in initial.js, which still described only the first writer. The two
 * later writers were never added back, so a backup round trip silently dropped
 * readingSec, pages and pagesVisited — the first two are the reading time and
 * page totals recorded for every day, the last is the per-day idempotency
 * guard, so after a restore a page already read that day counted a second time.
 *
 * SCOPE OF THE GUARANTEE: these tests dispatch the three real writer actions
 * and assert that whatever they produce survives the round trip. That covers
 * fields added by these paths, and it fails when one of them starts writing a
 * key the sanitiser does not keep. It is not a claim about a future,
 * independent writer: a new path needs its own dispatch added to
 * `dispatchAllWriters` below, which is the point of deriving the field list
 * from the dispatches instead of hard-coding it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { initialState } from '../js/core/state/initial.js';
import { reduce } from '../js/core/state/reducer.js';
import { persistedSnapshot, sanitizeRestoredPayload } from '../js/core/state/restore.js';
import { dateKey } from '../js/core/utils.js';

const today = () => dateKey(new Date());
const PAGE = '5';

/** Every real writer that touches a day entry, in one place. */
function dispatchAllWriters(state) {
  let s = reduce(state, {
    type: 'STATISTICS_RECORD',
    itemId: 'dhikr-1',
    count: 3,
    newSession: true,
    categoryId: 'cat-1',
  });
  s = reduce(s, { type: 'READING_ADD_SECONDS', seconds: 90 });
  s = reduce(s, { type: 'MUSHAF_PAGE_VISITED', page: PAGE });
  return s;
}

/** The same path a backup restore takes: snapshot → JSON → sanitiser. */
function roundTrip(state) {
  const payload = JSON.parse(JSON.stringify(persistedSnapshot(state)));
  return sanitizeRestoredPayload(payload);
}

function dayEntry(state, key = today()) {
  return (state.statistics && state.statistics.dailyHistory[key]) || {};
}

test('every day-entry field the real writers produce survives a backup round trip', () => {
  const live = dispatchAllWriters(initialState());
  const before = dayEntry(live);

  // Sanity: the writers really did write. If this fails the test below is
  // asserting nothing and would pass against any sanitiser at all.
  assert.equal(before.recitations, 3);
  assert.equal(before.readingSec, 90);
  assert.equal(before.pages, 1);
  assert.deepEqual(before.pagesVisited, { [PAGE]: true });

  const after = dayEntry(roundTrip(live));
  for (const [key, value] of Object.entries(before)) {
    assert.deepEqual(
      after[key],
      value,
      `day-entry field "${key}" was dropped or changed by the restore sanitiser`
    );
  }
});

test('a page visited before export does not count again when revisited the same day after restore', () => {
  const live = dispatchAllWriters(initialState());
  assert.equal(dayEntry(live).pages, 1, 'precondition: the page counted once before export');

  const restored = roundTrip(live);
  assert.equal(dayEntry(restored).pages, 1, 'the page count itself must survive the restore');
  assert.deepEqual(
    dayEntry(restored).pagesVisited,
    { [PAGE]: true },
    'the per-day dedup must survive the restore'
  );

  const revisited = reduce(restored, { type: 'MUSHAF_PAGE_VISITED', page: PAGE });
  assert.deepEqual(
    dayEntry(revisited),
    dayEntry(restored),
    'revisiting a page that already counted must leave the day exactly as the restore left it'
  );
  assert.equal(
    dayEntry(revisited).pages,
    1,
    "re-reading a page already read today must not bump today's page count after a restore"
  );
});

test('a backup written before these fields existed still restores', () => {
  const payload = JSON.parse(JSON.stringify(persistedSnapshot(initialState())));
  payload.statistics.dailyHistory = {
    '2026-01-02': { recitations: 7, sessions: 1, itemIds: ['dhikr-1'] },
  };

  const restored = sanitizeRestoredPayload(payload);
  assert.deepEqual(
    restored.statistics.dailyHistory['2026-01-02'],
    { recitations: 7, sessions: 1, itemIds: ['dhikr-1'] },
    'an older entry restores unchanged — no invented keys, no dropped ones'
  );

  // And the day still works afterwards: the first page visit of the day counts.
  const visited = reduce(restored, { type: 'MUSHAF_PAGE_VISITED', page: '1' });
  assert.equal(dayEntry(visited).pages, 1);
  assert.deepEqual(dayEntry(visited).pagesVisited, { 1: true });
});

test('unknown and malformed day-entry input never reaches live state', () => {
  const payload = JSON.parse(JSON.stringify(persistedSnapshot(initialState())));
  // JSON.parse, not an object literal: `__proto__` must arrive as an own key.
  payload.statistics.dailyHistory = JSON.parse(
    '{"2026-01-02":{"recitations":"9","sessions":null,"readingSec":"abc","pages":-5,' +
      '"pagesVisited":{"5":true,"abc":true,"0":true,"605":true,"12":"yes","__proto__":true},' +
      '"sneakyKey":1}}'
  );

  const restored = sanitizeRestoredPayload(payload);
  const entry = restored.statistics.dailyHistory['2026-01-02'];

  assert.deepEqual(
    entry,
    { recitations: 9, itemIds: [], sessions: 0, pagesVisited: { 5: true } },
    'counts are coerced, junk readingSec/pages are dropped, only real page keys survive, and no unknown key rides in'
  );
  assert.equal('sneakyKey' in entry, false);
  assert.equal(Object.getPrototypeOf(entry.pagesVisited), Object.prototype);
  assert.equal({}.polluted, undefined, 'no prototype pollution');
});
