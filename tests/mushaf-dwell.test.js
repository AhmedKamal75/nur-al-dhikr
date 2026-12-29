/**
 * tests/mushaf-dwell.test.js — a page is credited when it has been READ.
 *
 * Main's ruling of 28 December, checked against the shipped 5.17.380 on 29
 * December: the credit lived in the load path, so opening page 1 for two seconds
 * gave a reader a page read, an active day and a streak of one. That is the
 * class the app must never fail at. The rule is fifteen seconds of visible time
 * on the page, or a scroll within it, whichever comes first.
 */
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import { actions, store } from '../js/core/state.js';
import {
  MUSHAF_DWELL_MS,
  _resetMushafDwellForTests,
  dwellElapsedMs,
  flushMushafDwell,
  noteMushafPagesShown,
  noteMushafScroll,
  pauseMushafDwell,
  resumeMushafDwell,
} from '../js/app/mushafDwell.js';

const read = (page) => store.getState().mushafPagesRead[String(page)] === true;

beforeEach(() => {
  _resetMushafDwellForTests();
});

test('fifteen seconds, and it is the number Main ruled', () => {
  assert.equal(MUSHAF_DWELL_MS, 15000);
});

test('a page opened and left credits nothing', () => {
  noteMushafPagesShown([11], 0);
  flushMushafDwell(2000);
  assert.equal(read(11), false, 'two seconds is a glance, not a read');
});

test('a page dwelt on for fifteen seconds is credited once', () => {
  noteMushafPagesShown([12], 0);
  assert.equal(dwellElapsedMs(15000), 15000);
  flushMushafDwell(15000);
  assert.equal(read(12), true);
  flushMushafDwell(20000);
  assert.equal(read(12), true, 'and never twice');
});

test('a scroll within the page credits at once', () => {
  noteMushafPagesShown([13], 0);
  noteMushafScroll();
  assert.equal(read(13), true, 'the reader moved through the page, so he read it');
});

test('re-noting the same page does not restart the dwell', () => {
  noteMushafPagesShown([14], 0);
  noteMushafPagesShown([14], 10000); // a re-render must not reset the clock
  flushMushafDwell(15000);
  assert.equal(read(14), true);
});

test('hidden time does not count: a page left open overnight is not a night of reading', () => {
  noteMushafPagesShown([15], 0);
  pauseMushafDwell(5000); // tab hidden after five visible seconds
  resumeMushafDwell(3600000); // back an hour later: the hour is not reading
  assert.equal(dwellElapsedMs(3610000), 15000, 'five seconds before, ten after');
  // Five before + five more visible is still ten, so nothing is credited.
  _resetMushafDwellForTests();
  noteMushafPagesShown([15], 0);
  pauseMushafDwell(5000);
  resumeMushafDwell(3600000);
  pauseMushafDwell(3605000); // five visible seconds after the pause
  resumeMushafDwell(7200000);
  flushMushafDwell(7205000); // five more: fifteen visible in total
  assert.equal(read(15), true, 'fifteen visible seconds in total, across the pauses');
});

test('a spread credits both of its pages, and only after the dwell', () => {
  noteMushafPagesShown([16, 17], 0);
  flushMushafDwell(14999);
  assert.equal(read(16) || read(17), false);
  noteMushafPagesShown([16, 17], 14999);
  flushMushafDwell(30000);
  assert.equal(read(16), true);
  assert.equal(read(17), true);
});
