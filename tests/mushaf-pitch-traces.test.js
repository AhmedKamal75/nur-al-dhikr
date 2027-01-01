/**
 * tests/mushaf-pitch-traces.test.js — the witness keeps the facts, not just a number.
 *
 * The panel said "pages that borrowed a neighbour pitch: 2" and named only the most recent page,
 * so the second page in a session could not be named from any log. The ring keeps the recent
 * substitutions with their path and the value they borrowed, bounded like every other trace here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  committedFitScale,
  committedPitchStyle,
  mushafPitchTraces,
  rememberMushafFit,
  rememberMushafPitch,
  resetMushafFit,
  resetMushafPitchSubstitutions,
} from '../js/domain/mushafFit.js';

test('each substitution is kept with its page, path and value', () => {
  resetMushafFit();
  resetMushafPitchSubstitutions();
  rememberMushafFit('1.295', 'k1', '517');
  rememberMushafPitch('8.1cqw', 'k1', '517');
  // a page with no fit of its own borrows the neighbour's scale and pitch
  assert.equal(committedFitScale('k1', '518'), '1.295');
  assert.equal(committedPitchStyle('k1', '519'), '--mushaf-row-pitch:8.1cqw;');
  const traces = mushafPitchTraces();
  assert.equal(traces.length, 2, 'both substitutions are recorded');
  assert.deepEqual(
    traces.map((t) => [t.page, t.path]),
    [
      ['518', 'scale'],
      ['519', 'pitch'],
    ]
  );
  assert.equal(traces[0].pitch, '1.295');
});

test('the ring is bounded and the reset clears it', () => {
  resetMushafFit();
  resetMushafPitchSubstitutions();
  rememberMushafFit('1.1', 'k2', '1');
  for (let p = 2; p <= 20; p++) committedFitScale('k2', String(p));
  const traces = mushafPitchTraces();
  assert.equal(traces.length, 8, 'the ring keeps the last eight');
  assert.equal(traces.at(-1).page, '20');
  resetMushafPitchSubstitutions();
  assert.deepEqual(mushafPitchTraces(), []);
});
