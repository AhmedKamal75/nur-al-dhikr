/**
 * tests/release-fast-leg.test.js — (5.17.385, permanent)
 *
 * On 29 December the gate was red on a shipped release and the honest answer to
 * "did anything block it?" was no. scripts/push-reviewed.mjs ran the review
 * marker check and the verdict gate and nothing else; lint, format, the manifest,
 * the notes and the unit suite ran only in CI, after the bytes were live. The e2e
 * leg is why the local check was skipped - an hour before every push is a gate
 * people route around - but that argument never covered a two-minute check.
 *
 * What this pins:
 *  - the fast leg is lint, format and unit, and it runs BEFORE the push;
 *  - a failing fast leg refuses the push (proven here by running the format piece
 *    against a deliberately mis-formatted file);
 *  - the override is a named flag that demands a reason, so skipping is a
 *    recorded decision rather than the default.
 *
 * What it deliberately does not pin: e2e. That stays in CI by decision, and a
 * gate that claims more than it runs is the fault this file exists to close.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

/** Temp files this test puts in the tree, so an interrupted run still cleans up. */
const TEMP_FILES = new Set();
process.on('exit', () => {
  for (const file of TEMP_FILES) {
    spawnSync('git', ['reset', '--', file], { cwd: ROOT, encoding: 'utf8' });
    rmSync(file, { force: true });
  }
});

const ROOT = join(import.meta.dirname, '..');
const SCRIPT = join(ROOT, 'scripts', 'push-reviewed.mjs');
const SOURCE = readFileSync(SCRIPT, 'utf8');

const run = (args) =>
  spawnSync(process.execPath, [SCRIPT, ...args], { cwd: ROOT, encoding: 'utf8' });

describe('the release path has a fast leg that actually blocks', () => {
  test('RFL-1 the fast leg is lint, format, shell, releases and the unit chunks, and it is checked before the push', () => {
    const legStart = SOURCE.indexOf('const FAST_LEG = [');
    const legEnd = SOURCE.indexOf('];', legStart);
    const leg = SOURCE.slice(legStart, legEnd);
    // (2026-12-29) 'shell' joined the leg: the shell-version guard ran only in
    // CI, so a head that changed the app shell without moving the worker version
    // pushed green and landed red - the exact shape of the 384 failure.
    // (2026-12-30) 'releases' joined the leg: a cited version with no entry in
    // docs/RELEASES.md was invisible to every check on the push path.
    for (const piece of ["'lint'", "'format'", "'shell'", "'releases'"]) {
      assert.ok(leg.includes(piece), `the fast leg includes ${piece}`);
    }
    // (2026-12-31, Main) THE UNIT SUITE IS TWO CHUNKS DERIVED FROM THE TREE, not a fifth name in the
    // array: it does not fit one command window here, so it is recorded as unit:1 and unit:2 and the
    // push requires both. A piece silently dropped from the list is the fault the list exists to stop,
    // so the derivation is pinned rather than the array.
    assert.match(
      SOURCE,
      /name: `unit:\$\{chunk\.index\}`/,
      'the unit pieces are derived as unit:N'
    );
    assert.match(SOURCE, /legPlan\(\)\.chunks/, 'and derived from the tree, not written down');
    assert.match(SOURCE, /requiredPieceNames\(\)/, 'every piece this tree requires is asked for');
    const verified = SOURCE.indexOf('verifyLeg(required');
    const push = SOURCE.indexOf("'push', 'origin', 'HEAD:main'");
    assert.ok(verified > 0, 'the leg is verified on the push path');
    assert.ok(push > 0, 'the push is in the file');
    assert.ok(verified < push, 'the leg is checked before the push, not after it');
  });

  test('RFL-2 a failing fast leg refuses the push, and says what failed', () => {
    // (2026-12-31, Main) THE FORMAT PIECE NOW JUDGES WHAT GIT TRACKS, so a temp file written into
    // the directory is no longer part of the tree it checks - which is the point of the change and
    // also means this proof had to change with it. `git add -N` records intent-to-add, so the file
    // appears in `git ls-files` without any content being staged: the tree the gate judges now
    // contains it, and the tracked files are untouched. The old version of this test wrote an
    // untracked file and proved a property the gate no longer has.
    const bad = join(ROOT, 'tests', '.tmp-fast-leg-broken.js');
    writeFileSync(bad, 'const x = {a:1,b:2}\nexport default x\n');
    // (2027-01-01, Main) THE TEARDOWN BELOW IS NOT ENOUGH WHEN THE RUN IS INTERRUPTED. A clean
    // run leaves nothing behind - measured - but a process killed mid-test leaves the file
    // staged as intent-to-add, and the next person's `git add -A` commits something nobody
    // meant to. The exit hook covers a signal; the finally below still covers the ordinary path.
    TEMP_FILES.add(bad);
    spawnSync('git', ['add', '-N', bad], { cwd: ROOT, encoding: 'utf8' });
    try {
      const result = run(['--only-fast-leg', '--pieces', 'format']);
      assert.notEqual(result.status, 0, 'a mis-formatted tree must fail the fast leg');
      assert.match(result.stderr, /THE FAST LEG FAILED \(format\)\. Nothing was pushed\./);
    } finally {
      spawnSync('git', ['reset', '--', bad], { cwd: ROOT, encoding: 'utf8' });
      rmSync(bad, { force: true });
      TEMP_FILES.delete(bad);
    }
  });

  test('RFL-3 the override is named and demands a reason', () => {
    const bare = run(['--only-fast-leg', '--skip-fast-leg']);
    assert.notEqual(bare.status, 0, '--skip-fast-leg alone is refused');
    assert.match(bare.stderr, /--skip-fast-leg needs --reason/);

    const withReason = run([
      '--only-fast-leg',
      '--skip-fast-leg',
      '--reason',
      'the fast leg is being proven to skip',
    ]);
    assert.equal(withReason.status, 0, 'a reason lets it through');
    assert.match(
      withReason.stderr,
      /SKIPPING the fast leg .* reason: the fast leg is being proven/
    );
  });

  test('RFL-4 SKIP_PREPUSH is no longer the way past the fast leg', () => {
    // The old escape hatch skipped everything by env var. The script now hands
    // SKIP_PREPUSH to git itself (for the hook's e2e-inclusive check), and the
    // fast leg is called before that env is ever built - so an operator setting
    // SKIP_PREPUSH changes nothing about lint, format or unit. Asserted
    // structurally: spawning the lint piece here would put nine seconds on every
    // run of the unit suite, which is the thing this file is trying to protect.
    assert.match(SOURCE, /env: \{ \.\.\.process\.env, SKIP_PREPUSH: '1' \}/);
    const legCheck = SOURCE.indexOf('verifyLeg(required');
    const envUse = SOURCE.indexOf("SKIP_PREPUSH: '1'");
    assert.ok(
      legCheck > 0 && legCheck < envUse,
      'the leg is checked before git is handed SKIP_PREPUSH'
    );
  });
});
