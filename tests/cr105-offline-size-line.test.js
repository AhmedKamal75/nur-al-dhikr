/**
 * tests/cr105-offline-size-line.test.js — CR-105.
 *
 * The management disclosure's summary line reported the catalog's full size as
 * content on the device, so an empty device read "150 MB available for on-device
 * content". The line now says what the number is, and adds the measured count of
 * groups on the device only when the probe actually answered.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { initialState } from '../js/core/state/initial.js';
import { renderOffline } from '../js/views/offline.js';
import { OFFLINE_GROUPS } from '../js/domain/offline.js';

const base = initialState();
const summary = (state) => {
  const html = renderOffline({
    ...base,
    ...state,
    settings: { ...base.settings, ...(state.settings || {}) },
  });
  const match = html.match(/offline-management-disclosure__meta">([^<]*)</);
  return match ? match[1] : '';
};

const complete = (n) => {
  const probe = {};
  for (const g of OFFLINE_GROUPS.slice(0, n)) probe[g.id] = { present: 2, total: 2 };
  return probe;
};

// (2 Jan 2027, Main) This asserted the wording "can be downloaded" and went red
// when the sentence was rewritten to state the total once. It asserts what its
// name says now: the line states the catalog's total, and it does not claim that
// total is on the device. No sentence is pinned.
test('the line says what the size is, not that it is on the device', () => {
  const line = summary({});
  const totalMB = OFFLINE_GROUPS.reduce((n, g) => n + (Number(g.sizeMB) || 0), 0);
  assert.ok(
    line.includes(String(totalMB)),
    `the line states the catalog total (${totalMB} MB): ${line}`
  );
  assert.doesNotMatch(line, /available for on-device content/);
  assert.doesNotMatch(line, /\bon this device\b/i, 'the total is not described as stored');
});

test('with no probe there is no count, and no zero standing in for one', () => {
  for (const state of [
    {},
    { offlineProbe: null },
    { offlineProbe: complete(3), offlineProbeUnknown: true },
  ]) {
    const line = summary(state);
    assert.doesNotMatch(line, /groups are on this device/, JSON.stringify(state));
    assert.doesNotMatch(line, /0 of/, 'a count the probe cannot stand behind is not shown at all');
  }
});

test('a probe that answered adds the measured count, agreeing with the rows', () => {
  const line = summary({ offlineProbe: complete(3) });
  assert.match(line, new RegExp(`3 of ${OFFLINE_GROUPS.length} groups are on this device`));
});

test('a partially present group is not counted as on the device', () => {
  const probe = { [OFFLINE_GROUPS[0].id]: { present: 1, total: 5 } };
  const line = summary({ offlineProbe: probe });
  assert.match(line, new RegExp(`0 of ${OFFLINE_GROUPS.length} groups are on this device`));
});
