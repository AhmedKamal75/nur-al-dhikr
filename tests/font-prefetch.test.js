import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  prefetchPlan,
  pagesAhead,
  AHEAD_GOOD,
  AHEAD_MEDIUM,
  AHEAD_MINIMAL,
  AHEAD_UNKNOWN,
} from '../js/core/fontPrefetch.js';

/**
 * (2026-12-30, Main) NEVER SPEND HIS DATA QUIETLY. Four faces is most of a megabyte, so the
 * plan backs off on an explicit data-saver and on a 2G-class connection, and the reason it
 * chose travels with the decision so the panel can say which mode it is in.
 */
test('the prefetch plan backs off on a metered or slow connection', () => {
  assert.deepEqual(prefetchPlan({ saveData: true, effectiveType: '4g' }), {
    ahead: AHEAD_MINIMAL,
    reason: 'save-data',
  });
  assert.deepEqual(prefetchPlan({ effectiveType: '2g' }), { ahead: AHEAD_MINIMAL, reason: 'slow' });
  assert.deepEqual(prefetchPlan({ effectiveType: '3g' }), {
    ahead: AHEAD_MEDIUM,
    reason: 'medium',
  });
  assert.deepEqual(prefetchPlan({ effectiveType: '4g' }), { ahead: AHEAD_GOOD, reason: 'good' });
  // (2026-12-31, verdict NO on cf1064da) UNKNOWN IS NOT GOOD. A browser with no Network
  // Information API - Safari, and every browser on iOS - used to be treated as a good
  // connection: six faces and about 1.2MB on a phone whose data plan we cannot see, with the
  // panel saying "good" about a connection it never measured.
  // (2026-12-31, Main) UNKNOWN MUST NOT MEAN NOTHING: one page ahead - the page he is about to
  // turn to - because that face is data the turn was going to spend anyway, and because backing
  // off to zero made the whole head inert on every iPhone.
  // (2026-12-31, Main, measured) ONE WAS NOTHING: the plan's first page is always the prepared
  // neighbour, which the swipe fetches on every connection class, so a one-page plan changed the
  // label and left the network identical. TWO is the smallest number that reaches a page nothing
  // else fetches - dest+1 - and it is still never four.
  assert.deepEqual(prefetchPlan(null), { ahead: AHEAD_UNKNOWN, reason: 'unknown' });
  assert.deepEqual(prefetchPlan({}), { ahead: AHEAD_UNKNOWN, reason: 'unknown' });
  assert.equal(pagesAhead(540, 1, AHEAD_UNKNOWN, 604).length, 2, 'two pages, never four');
  assert.deepEqual(pagesAhead(540, 1, AHEAD_UNKNOWN, 604), [541, 542]);
});

test('the plan looks in the direction of travel, and never off the end of the mushaf', () => {
  assert.deepEqual(pagesAhead(540, 1, 4, 604), [541, 542, 543, 544]);
  assert.deepEqual(pagesAhead(540, -1, 3, 604), [539, 538, 537]);
  assert.deepEqual(pagesAhead(603, 1, 4, 604), [604], 'it stops at the last page');
  assert.deepEqual(pagesAhead(2, -1, 4, 604), [1], 'and at the first');
  assert.deepEqual(pagesAhead(540, 1, 0, 604), [], 'a minimal plan fetches nothing ahead');
});

/**
 * (2026-12-31, the reviewer's condition on 5.17.401) NO DIRECTION, NO PLAN. A cold open or a jump
 * may have no turn coming, and "he was going to spend that data anyway" is false in exactly that
 * case - so the pages are planned only when the direction is known, which the settle after a turn
 * supplies.
 */
test('a plan with no known direction fetches nothing', async () => {
  const { prefetchFacesAround } = await import('../js/core/fontPrefetch.js');
  const plan = prefetchFacesAround(540, 0, 604, { effectiveType: '4g' });
  assert.deepEqual(plan.pages, [], 'a jump or a cold open plans no pages');
  assert.equal(plan.reason, 'no-direction');
  const forward = prefetchFacesAround(540, 1, 604, { effectiveType: '4g' });
  assert.equal(forward.pages.length, AHEAD_GOOD, 'and a known direction still gets its pages');
});
