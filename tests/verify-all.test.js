/**
 * The guard on the guard: `scripts/verify-all.mjs` decides whether a run is
 * complete, and a completeness check that cannot be seen failing is the same
 * fault it exists to catch. Each test below is a run that LOOKS fine and is not.
 *
 * (2026-12-31, Main) WHY IT EXISTS. Tonight the docs audit returned a count from
 * a file it had read halfway and reported it as a fact, and five releases went
 * out over sixty-seven red e2e tests because the job that ran them was not the
 * job that gated the push. `verify:all` is the answer to both, so its own
 * arithmetic is the last thing that may be wrong.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareCounts, ranFromReport, zeroByteFiles } from '../scripts/verify-all.mjs';

test('a run that executed every discovered test passes', () => {
  const result = compareCounts(624, 624);
  assert.equal(result.ok, true, result.reason);
  assert.match(result.reason, /624 of 624/);
});

test('a run that executed fewer tests than were discovered is a PARTIAL RUN', () => {
  const result = compareCounts(624, 619);
  assert.equal(result.ok, false, 'five tests missing must not read as a pass');
  assert.match(result.reason, /PARTIAL RUN/);
  assert.match(result.reason, /5 missing/);
});

test('a run that reports no count at all is a PARTIAL RUN, not a pass', () => {
  const result = compareCounts(624, Number.NaN);
  assert.equal(result.ok, false);
  assert.match(result.reason, /no test count/);
});

test('discovering nothing is a failure, not a trivially green suite', () => {
  const result = compareCounts(0, 0);
  assert.equal(result.ok, false);
  assert.match(result.reason, /nothing was discovered/);
});

test('the count comes from what ran, and a skipped test did not run', () => {
  // Measured on a real four-test run: expected 4, skipped 0.
  assert.equal(ranFromReport({ stats: { expected: 4, skipped: 0, unexpected: 0, flaky: 0 } }), 4);
  // Six skipped out of 624: the report says expected 618, and 618 is the number
  // that must be compared against the 624 discovered.
  assert.equal(
    ranFromReport({ stats: { expected: 618, skipped: 6, unexpected: 0, flaky: 0 } }),
    618,
    'a skipped test must not be counted as a test that ran'
  );
  assert.equal(ranFromReport({}), Number.NaN, 'a report with no stats has no count');
  assert.equal(
    compareCounts(624, ranFromReport({ stats: { expected: 618, skipped: 6 } })).ok,
    false,
    'and the six it skipped make the run partial'
  );
});

test('a zero-byte tracked file is named before anything runs', () => {
  const listing = ['js/a.js', 'js/emptied.js', 'docs/readme.md'];
  const sizes = { 'js/a.js': 120, 'js/emptied.js': 0, 'docs/readme.md': 40 };
  assert.deepEqual(
    zeroByteFiles(listing, (path) => sizes[path]),
    ['js/emptied.js']
  );
  assert.deepEqual(
    zeroByteFiles(['js/a.js'], (path) => sizes[path]),
    [],
    'a tree with no empty file reports none'
  );
});
