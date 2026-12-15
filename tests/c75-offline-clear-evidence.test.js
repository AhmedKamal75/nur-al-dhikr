/**
 * tests/c75-offline-clear-evidence.test.js — C75.
 *
 * After Clear downloaded study data, the Offline screen used to keep showing
 * the measurement taken before the clear: a row could say "Downloaded" in the
 * same breath as the app deleting the files, and the toast claimed the clear
 * whether or not anything could be verified.
 *
 * These pin the three pieces that stop that: the clear's own confirmation
 * rule, the epoch guard that discards a check which started before the clear,
 * and the unknown badge that a failed check must produce instead of a claim.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { initialState } from '../js/core/state/initial.js';
import { reduce } from '../js/core/state/reducer.js';
import { actions } from '../js/core/state/actions.js';
import { rt } from '../js/app/rt.js';
import { clearConfirmedByProbe, probeEpochIsCurrent } from '../js/app/offlineProbe.js';
import { renderOffline } from '../js/views/offline.js';

test('only a real read that finds nothing present confirms a clear', () => {
  assert.equal(
    clearConfirmedByProbe(null),
    false,
    'a check that could not run is not confirmation'
  );
  assert.equal(clearConfirmedByProbe(undefined), false, 'nothing measured is not confirmation');
  assert.equal(clearConfirmedByProbe({}), false, 'no known groups is not confirmation');
  assert.equal(
    clearConfirmedByProbe({ quran: { present: 0, total: 116 } }),
    true,
    'every known group empty confirms the clear'
  );
  assert.equal(
    clearConfirmedByProbe({ quran: { present: 0, total: 116 }, tafsir: { present: 3, total: 20 } }),
    false,
    'anything still present is not a confirmed clear'
  );
});

test('a check that started before a cache clear is stale when it lands', () => {
  const before = rt.offlineProbeEpoch;
  assert.equal(probeEpochIsCurrent(before), true, 'current epoch is current');
  rt.offlineProbeEpoch = before + 1; // what a clear does
  assert.equal(probeEpochIsCurrent(before), false, 'the pre-clear check is stale');
  assert.equal(probeEpochIsCurrent(before + 1), true, 'the post-clear check is current');
  rt.offlineProbeEpoch = before;
});

test('the unknown flag is set by a failed check and cleared by a real one', () => {
  const s = initialState();
  const unknown = reduce(s, actions.setOfflineProbeUnknown(true));
  assert.equal(unknown.offlineProbeUnknown, true);
  const measured = reduce(unknown, actions.setOfflineProbe({ quran: { present: 0, total: 116 } }));
  assert.equal(measured.offlineProbeUnknown, false, 'a real measurement clears the flag');
  assert.deepEqual(measured.offlineProbe, { quran: { present: 0, total: 116 } });
  // A probe of null (the clear dropping the stale measurement) does not itself
  // clear the flag - only a real reading does.
  const dropped = reduce(unknown, actions.setOfflineProbe(null));
  assert.equal(dropped.offlineProbeUnknown, true);
});

test('a failed check shows the unknown badge, not "Not downloaded"', () => {
  const base = initialState();
  const withRows = {
    ...base,
    settings: {
      ...base.settings,
      offline: { quran: { total: 116, done: 116, at: '2026-12-14T10:00:00.000Z' } },
    },
    offlineProbe: null,
    offlineProbeUnknown: true,
  };
  const html = renderOffline(withRows);
  assert.ok(html.includes('Could not check this device'), 'unknown badge renders');
  assert.ok(!html.includes('Downloaded'), 'no confident badge beside it');
  // A healthy screen (no failed check) is unchanged: the stored row still shows.
  const healthy = { ...withRows, offlineProbeUnknown: false };
  const healthyHtml = renderOffline(healthy);
  assert.ok(
    !healthyHtml.includes('Could not check this device'),
    'no unknown badge on a healthy load'
  );
  assert.ok(
    healthyHtml.includes('Downloaded'),
    'the stored row still leads when the check has not failed'
  );
});
