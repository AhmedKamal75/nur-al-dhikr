#!/usr/bin/env node
/**
 * scripts/push-reviewed.mjs — the only sanctioned way to push main.
 *
 * (v5.17.372) WHY THIS EXISTS AND NOT JUST THE HOOK. scripts/pre-push.sh now
 * refuses a push to main whose head has no review marker, and that hook is the
 * right place for the rule. But in this sandbox git hooks are switched off
 * globally - GIT_CONFIG_PARAMETERS carries core.hookspath=/dev/null - so a hook
 * alone is inert exactly where the pushes are made. A guard that cannot run is
 * the same as the sentence in a message it replaced.
 *
 * So this script is the path: it refuses without a marker, and it hands git a
 * hooks path that exists so the full local check runs too. `git push` typed by
 * hand still bypasses both, and that is reported, not hidden - but the command
 * written down for pushing is this one, and it cannot be talked past.
 *
 *   node scripts/review-marker.mjs --verdict "<the reviewer's verdict>"   # once per head
 *   npm run push:reviewed
 */
import { execFileSync } from 'node:child_process';
import { legPlan, verifyLeg, writeStamp } from './leg-stamp.mjs';
import { headContainsMain } from './release-line-guard.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * (5.17.385) THE FAST LEG, AND WHY IT IS HERE.
 *
 * On 29 December the gate ran red on a shipped release and the honest answer to
 * "did anything block it?" was no: this script ran the marker check and the
 * verdict gate, and lint, format, the manifest, the notes and the unit suite ran
 * only in CI, after the bytes were live. The e2e leg is why the local check was
 * skipped in the first place - an hour before every push is a gate people route
 * around - but that argument does not cover a two-minute check.
 *
 * So the fast leg runs here, on the head that is about to land, and a failure
 * refuses the push. e2e stays in CI: a partial gate that runs is worth more than
 * a complete one that is skipped, and this one is honest about what it covers.
 *
 * The override is a separate, named flag that demands a reason, so that skipping
 * is a recorded decision rather than the default. SKIP_PREPUSH no longer has to
 * do double duty as "skip everything".
 */
/**
 * (2026-12-29) THE SHELL GUARD IS IN THE LEG, because its absence is the same
 * shape as the 384 red: a push green locally and red in CI.
 *
 * `nav.js`, `views.js` and the dictionaries are app-shell files. Their bytes
 * changed, so a reader holding the cached shell keeps the old nav until the
 * worker version moves - and the only thing that said so was the CI job
 * `shell-version-guard`, which runs after the push. The leg is supposed to be
 * "everything that turns a push red and can run in minutes", not "the three
 * things we named one afternoon".
 *
 * The range is the MERGE BASE with origin/main, not HEAD^: a shell change made
 * ten commits ago is exactly the one HEAD^ would miss, and that is the shape of
 * a release head. When there is no origin/main the guard falls back to HEAD^
 * itself, which is what it already does with no --from.
 */
function shellGuardRange() {
  try {
    const base = execFileSync('git', ['merge-base', 'origin/main', 'HEAD'], {
      cwd: ROOT,
      encoding: 'utf8',
    }).trim();
    const script = 'scripts/shell-version-guard.mjs';
    return base ? [script, '--from', base, '--to', 'HEAD'] : [script, '--to', 'HEAD'];
  } catch {
    return ['scripts/shell-version-guard.mjs', '--to', 'HEAD'];
  }
}

/**
 * (2026-12-31, Main) FOUR PIECES AND TWO UNIT CHUNKS, because the suite does not fit one command
 * window on this box (~137s) and a stamp can only be written by a process that exits. The chunks are
 * DERIVED from the tree in scripts/leg-stamp.mjs - sorted test list, split by count - so a new test
 * file lands in a chunk without anyone editing a boundary.
 */
const FAST_LEG = [
  ['lint', ['npm', ['run', '--silent', 'lint']]],
  ['format', ['node', ['scripts/format-check.mjs', '--changed']]],
  ['shell', ['node', shellGuardRange]],
  ['releases', ['node', ['scripts/releases-version-guard.mjs']]],
  // (2026-12-31, the reviewer, on f8f3d20a) A STALE SHELL SNAPSHOT RODE THROUGH A GREEN LEG.
  // tests/app-shell-hashes.json was already drifted when that head was verdicted YES - keepInView.js
  // and renderer.js had changed, and neither commit re-stamped - because the snapshot check lived in
  // verify:all's preflight and not in the leg. The check that binds at release must run in the leg, or
  // the next two commits drift the same way. `--check` exits 1 on drift and writes nothing.
  ['snapshot', ['npm', ['run', '--silent', 'snapshot-shell', '--', '--check']]],
];

/** Every piece this tree requires: the four above, then unit:1..unit:N derived from the test list. */
function legPieces() {
  return [
    ...FAST_LEG.map(([name, [cmd, spec]]) => ({ name, cmd, spec })),
    ...legPlan().chunks.map((chunk) => ({
      name: `unit:${chunk.index}`,
      cmd: 'node',
      spec: ['--test', '--test-concurrency=8', ...chunk.files],
      chunk,
    })),
  ];
}

function requiredPieceNames() {
  return legPieces().map((piece) => piece.name);
}

/** The unit suite's TAP summary, so a stamp says how many tests it actually ran. */
function passedCount(output) {
  const match = /^# pass (\d+)$/m.exec(output || '');
  return match ? Number(match[1]) : null;
}

const argv = process.argv.slice(2);
const has = (flag) => argv.includes(flag);
const valueOf = (flag) => {
  const i = argv.indexOf(flag);
  return i >= 0 ? argv[i + 1] : undefined;
};
const DRY_RUN = has('--dry-run');
const ONLY_FAST_LEG = has('--only-fast-leg');
const SKIP_FAST_LEG = has('--skip-fast-leg');
const REASON = (valueOf('--reason') || '').trim();

/**
 * (2026-12-31, Main) THE LEG'S BUDGET IS A NUMBER THIS SCRIPT ASSERTS, not a hope. The leg exists
 * because a gate that costs an hour is a gate people route around; a leg that quietly grows to three
 * minutes is the same failure with a slower clock. Measured at 5.17.403 on a one-core box: lint ~6s,
 * format ~6s (scoped to what the push changes), shell and releases ~5s, unit ~80s.
 *
 * Exceeding it REFUSES the push rather than warning, because the night it stops fitting is the night
 * someone starts looking for a reason to skip it.
 */
/**
 * (2026-12-31) A CEILING, NOT A TARGET, AND NOT A NUMBER SOMEONE FELT.
 *
 * Measured on this sandbox after a restart, node_modules reinstalled, with 5.17.404's twelve-file
 * release commit on the tree - the leg this budget actually has to survive:
 *
 *   lint      8.9s    npm run --silent lint
 *   format    7.0s    node scripts/format-check.mjs --changed, scoped to the twelve changed files
 *   shell     0.04s   node scripts/shell-guard
 *   releases  0.24s   node scripts/releases-version-guard.mjs
 *   unit     ~125s    npm test (measured in two halves: 42.0s + 86.5s; never seen finish in one call)
 *   -------
 *   total    ~141s
 *
 * The number was 100 because the leg fitted in 100 on the box it was written on. This box is slower,
 * and the format piece was paying an unscoped cost for a scoped question - a release commit bumps
 * package.json, which escalated to all 1,244 files to answer a question about twelve. That is fixed
 * above; the ceiling moves for the box, not for the fault.
 *
 * 180 is headroom over the measured 141, not a second copy of it: a healthy box has slack, a degraded
 * one still gets refused eventually. It should come down once a week of real runs exists to measure
 * against, and that measurement is tracked separately rather than left as a note here.
 */
const FAST_LEG_BUDGET_SECONDS = 180;

function runFastLeg() {
  // --pieces lint,format - a narrower run, so the refusal can be proven without
  // waiting for the whole suite (and so a broken tree can be diagnosed fast).
  const only = (valueOf('--pieces') || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  // (2026-12-30) A NARROWED LIST MAY NOT DROP THE SUITE. 5.17.391 shipped with
  // three defects - a stale data/manifest.json hash, a release with no
  // CHANGELOG entry, and a structure ceiling broken by the fix itself - because
  // the release push ran `--pieces lint,format,shell,releases` and every one of
  // those three is caught by the unit suite and by nothing else. The suite is a
  // piece of the fast leg; a list that omits it is a list that gates a release on
  // everything except the tests. Narrowing the OTHER pieces to diagnose a broken
  // tree is still allowed.
  // --only-fast-leg is the diagnostic mode: it never pushes, and narrowing the
  // pieces there is how a broken piece gets isolated. The refusal below is about
  // a real push.
  if (!ONLY_FAST_LEG && only.length && !only.some((piece) => piece.startsWith('unit'))) {
    console.error(
      'push-reviewed: --pieces must include unit. The suite is the only piece that catches a stale data manifest, a release with no changelog entry, or a broken structure ceiling, and a push gated on everything except the tests is not gated. Nothing was pushed.'
    );
    process.exit(1);
  }
  if (SKIP_FAST_LEG) {
    if (!REASON) {
      console.error('push-reviewed: --skip-fast-leg needs --reason "<why>". Nothing was pushed.');
      process.exit(1);
    }
    console.error(
      `push-reviewed: SKIPPING the fast leg (lint, format, shell, releases, unit) - reason: ${REASON}`
    );
    return;
  }
  console.error(
    'push-reviewed: running the fast leg (lint, format, shell, releases, unit) on this head...'
  );
  const failed = [];
  for (const piece of legPieces()) {
    const { name, cmd, spec, chunk } = piece;
    if (only.length && !only.includes(name)) continue;
    const started = Date.now();
    try {
      // A piece's args may be a function: the shell guard's range depends on the
      // repository's state at run time, not at import time. The output is captured rather than
      // inherited so a chunk's own count can go in its stamp, then printed unchanged.
      const output = execFileSync(cmd, typeof spec === 'function' ? spec() : spec, {
        cwd: ROOT,
        encoding: 'utf8',
        maxBuffer: 256 * 1024 * 1024,
      });
      process.stdout.write(output || '');
      const durationSeconds = (Date.now() - started) / 1000;
      const passed = passedCount(output);
      writeStamp(name, { durationSeconds, passed, chunk });
      console.error(
        `push-reviewed: ${name} passed in ${durationSeconds.toFixed(1)}s${
          passed === null ? '' : ` (${passed} tests)`
        }, stamp written`
      );
    } catch (error) {
      if (error.stdout) process.stdout.write(error.stdout);
      if (error.stderr) process.stderr.write(error.stderr);
      failed.push(name);
    }
  }
  if (failed.length) {
    console.error(`push-reviewed: THE FAST LEG FAILED (${failed.join(', ')}). Nothing was pushed.`);
    console.error('push-reviewed: fix it, or push with --skip-fast-leg --reason "<why>".');
    process.exit(1);
  }
}

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const git = (args, opts = {}) =>
  execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', ...opts }).trim();

if (ONLY_FAST_LEG) {
  runFastLeg();
  console.error('push-reviewed: fast leg only - nothing was pushed.');
  process.exit(0);
}

// (2026-12-30) BEFORE THE FAST LEG, AND BEFORE THE MARKER: a head that does not
// contain origin/main would revert a live release, and nothing else in this
// script or in the gate asks that question. See release-line-guard.mjs.
{
  const line = headContainsMain((args) => git(args));
  if (!line.ok) {
    console.error(`push-reviewed: ${line.reason}`);
    process.exit(1);
  }
}
const head = git(['rev-parse', 'HEAD']);
const marker = join(ROOT, '.review', head);

if (!existsSync(marker) || !readFileSync(marker, 'utf8').includes('verdict:')) {
  console.error(`push-reviewed: BLOCKED. ${head} has no review marker.`);
  console.error('push-reviewed: nothing was pushed.');
  console.error(
    "push-reviewed: the marker is written after the reviewer's verdict on this exact head has been relayed:"
  );
  console.error('push-reviewed:   node scripts/review-marker.mjs --verdict "<the verdict>"');
  process.exit(1);
}

const verdict = readFileSync(marker, 'utf8')
  .split('\n')
  .find((line) => line.startsWith('verdict:'))
  .slice('verdict:'.length)
  .trim();
console.error(`push-reviewed: ${head} was reviewed - ${verdict}`);

// (2026-12-28) THE VERDICT GATE RUNS HERE, BEFORE THE PUSH, NOT ONLY IN CI.
// On 5.17.376 the release note reached main without a "Reviewed before the
// merge:" line and nothing local noticed: the contracts suite, the changelog
// marker and whats-new all pass without it, and the only check that looks for it
// ran in CI, after the bytes were live. A gate that runs where nothing depends on
// it is a report. This one now runs on the head that is about to land, in the
// only path that can land it, and it cannot be forgotten because the push does
// not happen without it.
try {
  execFileSync('node', [join(ROOT, 'scripts/verdict-gate.mjs'), '--ref', 'HEAD'], {
    cwd: ROOT,
    stdio: 'inherit',
  });
} catch {
  console.error('push-reviewed: the verdict gate is red on this head, so nothing was pushed.');
  console.error('push-reviewed: the release note must cite the verdict and be the release');
  console.error('push-reviewed: sw.js says it is shipping - see the lines above.');
  process.exit(1);
}

// (5.17.385) The fast leg runs on the head that is about to land, after the
// verdict gate (which reads the release note) and before the push.
//
// (2026-12-31, Main) THE LEG IS RECORDED, NOT RE-RUN IN THIS PROCESS. Six stamps - lint, format,
// shell, releases, unit:1, unit:2 - are checked against the tree as it is now: the head, a hash of
// `git status --porcelain`, the partition re-derived from the current test list, and the sum of the
// recorded durations against the budget. A missing, stale, foreign or mismatched stamp refuses the
// push and names itself, because a stamp is a claim and this gate is the only thing reading it.
if (SKIP_FAST_LEG) {
  if (!REASON) {
    console.error('push-reviewed: --skip-fast-leg needs --reason "<why>". Nothing was pushed.');
    process.exit(1);
  }
  console.error(
    `push-reviewed: SKIPPING the fast leg (lint, format, shell, releases, unit) - reason: ${REASON}`
  );
}
let legSeconds = 0;
if (!SKIP_FAST_LEG) {
  const required = requiredPieceNames();
  const result = verifyLeg(required, { budgetSeconds: FAST_LEG_BUDGET_SECONDS });
  if (!result.ok) {
    console.error('push-reviewed: THE FAST LEG IS NOT GREEN ON THIS TREE. Nothing was pushed.');
    for (const problem of result.problems) console.error(`push-reviewed:   ${problem}`);
    console.error('push-reviewed: run the pieces that are missing or stale, then push again, e.g.');
    console.error(
      'push-reviewed:   node scripts/push-reviewed.mjs --only-fast-leg --pieces lint,format'
    );
    process.exit(1);
  }
  for (const stamp of result.stamps) {
    const age = Math.round((Date.now() - stamp.atMs) / 1000);
    console.error(
      `push-reviewed:   ${stamp.piece} green in ${stamp.durationSeconds.toFixed(1)}s${
        stamp.passed === null || stamp.passed === undefined ? '' : ` (${stamp.passed} tests)`
      }, stamped ${age}s ago on node ${stamp.node || 'unknown'}`
    );
  }
  console.error(
    `push-reviewed:   the oldest stamp is ${result.oldestSeconds}s old, on this head and this working tree`
  );
  for (const warning of result.warnings || []) {
    console.error(`push-reviewed:   WARNING ${warning}`);
  }
  legSeconds = result.total;
}
if (legSeconds > FAST_LEG_BUDGET_SECONDS) {
  console.error(
    `push-reviewed: the fast leg took ${legSeconds.toFixed(1)}s against a ${FAST_LEG_BUDGET_SECONDS}s budget. Nothing was pushed.`
  );
  console.error(
    'push-reviewed: if this box is simply slower than the one the budget was measured on, say so'
  );
  console.error(
    'push-reviewed: and move the number deliberately. The budget is a decision, not a suggestion.'
  );
  console.error(
    'push-reviewed: a leg that no longer fits is a leg people route around. Make it fit or move the'
  );
  console.error('push-reviewed: budget with a reason, rather than pushing past it.');
  process.exit(1);
}
console.log(
  `push-reviewed: the fast leg took ${legSeconds.toFixed(1)}s of its ${FAST_LEG_BUDGET_SECONDS}s budget`
);

if (DRY_RUN) {
  console.error(
    'push-reviewed: --dry-run - the fast leg and the gates passed; nothing was pushed.'
  );
  process.exit(0);
}

const hooks = join(git(['rev-parse', '--git-common-dir']), 'hooks');
try {
  execFileSync('git', ['-c', `core.hooksPath=${hooks}`, 'push', 'origin', 'HEAD:main'], {
    cwd: ROOT,
    stdio: 'inherit',
    // The hook's full check (including e2e) is skipped because the fast leg ran
    // above and e2e is CI's job by decision, not by accident. The hook's review
    // marker check still runs - SKIP_PREPUSH does not open that gate.
    env: { ...process.env, SKIP_PREPUSH: '1' },
  });
} catch {
  console.error('push-reviewed: the push did not go through.');
  process.exit(1);
}

const local = git(['rev-parse', 'HEAD']);
const remote = git(['rev-parse', 'origin/main']);
console.log(`push-reviewed: HEAD      ${local}`);
console.log(`push-reviewed: origin/main ${remote}`);
if (local !== remote) {
  console.error('push-reviewed: HEAD and origin/main differ. The push did not land.');
  process.exit(1);
}
console.log('push-reviewed: pushed and verified.');
