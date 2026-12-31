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
import {
  FAST_PIECES,
  compareCounts,
  ranFromReport,
  zeroByteFiles,
} from '../scripts/verify-all.mjs';
import { readFileSync } from 'node:fs';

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

test('every npm piece verify:all runs is a script package.json actually has', () => {
  // (2026-12-31, the reviewer diffed it) The six cheap checks used to restate the commands the npm
  // scripts happen to contain, and nothing kept them agreeing: add --max-warnings 0 to `lint` and
  // the gate that gates a release keeps running the old command, silently. This is the test that
  // makes that divergence red instead of invisible.
  //
  // (2026-12-31, the reviewer's note on the trade) THIS GUARD HOLDS NAMES, NOT BODIES. Setting
  // `"lint": "node -e 0"` leaves this test green and verify:all prints "lint ok, 0.1s" having
  // linted nothing - measured. That trade was chosen deliberately, because the alternative (the
  // command written twice) is the divergence this test exists to stop. The consequence is that
  // package.json's script bodies are now the gate's only source and nothing constrains them, where
  // before weakening one left the other red. Whoever tightens or loosens a script next is changing
  // the gate, and this comment is here so they know which half of the trade they inherited.
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const npmPieces = FAST_PIECES.filter(([, command]) => command === 'npm');
  assert.ok(npmPieces.length >= 4, 'the cheap checks run through npm, not around it');
  for (const [name, , args] of npmPieces) {
    assert.equal(args[0], 'run', `${name} invokes npm run`);
    assert.ok(
      Object.hasOwn(pkg.scripts, args[1]),
      `${name} runs the script package.json calls ${args[1]}`
    );
  }
});

test('a file that cannot be measured is not reported as an empty file', () => {
  // A broken stat used to return 0 and blame the tree. null means "could not measure" and the
  // caller reports it separately, so only a measured zero counts as empty.
  const listing = ['js/ok.js', 'js/gone.js', 'js/empty.js'];
  const sizes = { 'js/ok.js': 12, 'js/gone.js': null, 'js/empty.js': 0 };
  assert.deepEqual(
    zeroByteFiles(listing, (path) => sizes[path]),
    ['js/empty.js'],
    'the unmeasurable file is not called empty'
  );
});
