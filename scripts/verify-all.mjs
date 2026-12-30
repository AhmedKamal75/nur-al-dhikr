#!/usr/bin/env node
/**
 * scripts/verify-all.mjs — the whole tree, one command, and a partial run FAILS.
 *
 * (2026-12-31, Main) WHY THIS EXISTS. Tonight eight releases went out while the
 * browser suite was red on main: 67 failing tests across the three smoke shards
 * of the 5.17.401 gate run, and the release path runs six e2e specs, so nothing
 * in it could see them. The gate also took 40 minutes, and the docs audit
 * returned a count from a file it had read halfway before a timeout, which is
 * the same fault at a smaller size: A CHECK THAT RUNS IS NOT A CHECK THAT BINDS.
 *
 * WHAT IT DOES, in order, and it stops at the first failure:
 *   1. PREFLIGHT - the tree is not corrupt: no zero-byte tracked file, no missing
 *      tracked file, `git fsck --connectivity-only` clean, and the shell snapshot
 *      matches. A zeroed module passes every test that does not import it, so this
 *      runs before the tests rather than after them.
 *   2. UNIT - node --test over tests/*.test.js. Requires exit 0 AND a summary line
 *      that says zero failures and a positive count.
 *   3. E2E - playwright, chromium, and it counts. The suite DISCOVERS N tests
 *      (`--list`) and the run must report N as well; a run that executes fewer,
 *      whether from a filter, a shard or a killed worker, is a PARTIAL RUN and
 *      fails here rather than printing a green summary over a subset.
 *
 * THE RULE THIS ENFORCES: a number is only reported when the thing it counts is
 * the thing that ran. Every piece prints what it discovered and what it ran, and
 * the script exits non-zero if those two ever disagree.
 *
 * Usage:  node scripts/verify-all.mjs           (everything)
 *         npm run verify:all
 * There is no narrowing flag. A flag that runs "just the fast pieces" is how a
 * gate stops being a gate; if one is ever added it must print what it skipped.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Tracked files with no bytes. A zeroed file is invisible to every test that does not import it. */
export function zeroByteFiles(listing, sizeOf) {
  return listing.filter((path) => sizeOf(path) === 0);
}

/**
 * Discovered versus run. The one arithmetic this file exists for: a suite that
 * reports a green summary over 619 of 624 tests is a partial run, and it must be
 * named as one rather than averaged into a pass.
 */
export function compareCounts(discovered, ran) {
  if (!Number.isFinite(discovered) || discovered <= 0) {
    return { ok: false, reason: `discovery found ${discovered} tests; nothing was discovered` };
  }
  if (!Number.isFinite(ran)) {
    return { ok: false, reason: 'the run reported no test count; a partial run prints nothing' };
  }
  if (ran < discovered) {
    return {
      ok: false,
      reason: `PARTIAL RUN: ${discovered} tests were discovered and ${ran} ran (${discovered - ran} missing)`,
    };
  }
  return { ok: true, reason: `${ran} of ${discovered} tests ran` };
}

/**
 * What actually ran. Playwright's `expected` already excludes `skipped` (measured
 * on a four-test run: expected 4, skipped 0), so a skipped test is a test that did
 * not run and must not be added back in - that is the count this file exists to
 * keep honest.
 */
export function ranFromReport(report) {
  const s = report?.stats;
  if (!s) return Number.NaN;
  return (s.expected ?? 0) + (s.unexpected ?? 0) + (s.flaky ?? 0);
}

function run(name, command, args, options = {}) {
  const started = Date.now();
  const result = spawnSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: options.capture ? 'pipe' : 'inherit',
    env: { ...process.env, ...(options.env || {}) },
    maxBuffer: 64 * 1024 * 1024,
  });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const killed = result.signal !== null && result.signal !== undefined;
  return {
    name,
    status: result.status,
    signal: result.signal,
    killed,
    seconds,
    stdout: result.stdout || '',
    stderr: result.stderr || '',
  };
}

function preflight() {
  const listing = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
  // (2026-12-31, the reviewer) A MISSING stat IS NOT AN EMPTY FILE. Returning 0 on failure made
  // a broken tool blame the tree - a check that lies about why it refused is the one that gets
  // switched off. null means "could not measure", and it says so in its own words.
  const unmeasurable = [];
  const empty = zeroByteFiles(listing, (path) => {
    try {
      return Number(
        execFileSync('stat', ['-c', '%s', join(ROOT, path)], { encoding: 'utf8' }).trim()
      );
    } catch {
      unmeasurable.push(path);
      return null;
    }
  });
  if (unmeasurable.length) {
    console.error(
      `verify: could not measure ${unmeasurable.length} tracked file(s): ${unmeasurable.slice(0, 10).join(', ')}`
    );
    console.error('verify: that is a broken stat or a file that vanished, not an empty file.');
    return false;
  }
  if (empty.length) {
    console.error(
      `verify: ${empty.length} tracked file(s) are empty: ${empty.slice(0, 10).join(', ')}`
    );
    console.error(
      'verify: a zeroed file passes every test that does not import it. Refusing to run.'
    );
    return false;
  }
  const fsck = run('git fsck', 'git', ['fsck', '--connectivity-only', '--no-progress'], {
    capture: true,
  });
  if (fsck.status !== 0) {
    console.error(`verify: git fsck failed (${fsck.status}): ${fsck.stderr.trim().slice(0, 400)}`);
    return false;
  }
  const snapshot = run('shell snapshot', 'node', ['scripts/snapshot-shell.mjs', '--check'], {
    capture: true,
  });
  if (snapshot.status !== 0) {
    // (2026-12-31, Main) THE GATE SAYS IT IN ITS OWN WORDS. "run npm run snapshot-shell"
    // arriving as the tail of another tool's output reads as noise, and a refusal nobody
    // reads is a check that gets switched off instead of obeyed.
    const driftText = `${snapshot.stdout}\n${snapshot.stderr}`;
    const drifted = (driftText.match(/^\s+(\S+ \((?:changed|added|removed)\))/gm) || [])
      .map((line) => line.trim())
      .join(', ');
    if (!drifted) {
      // (2026-12-31, the reviewer) The list is matched by the snapshot script's own words. If it
      // rewords them the check still fails, but the file names would vanish - so the raw output
      // is printed instead of an empty list.
      console.error('verify: the shell snapshot does not match the tree. The snapshot said:');
      console.error(driftText.trim().split('\n').slice(0, 12).join('\n'));
    } else {
      console.error(`verify: the shell snapshot does not match the tree - drifted: ${drifted}.`);
    }
    console.error(
      'verify: if you changed an app file on purpose, run `npm run snapshot-shell` and'
    );
    console.error(
      'verify: include tests/app-shell-hashes.json in the commit. If you did not, stop:'
    );
    console.error('verify: the snapshot is the only check here that hashes the bytes themselves.');
    return false;
  }
  console.log(
    `verify: preflight ok - ${listing.length} tracked files, none empty, fsck clean, snapshot matches`
  );
  return true;
}

function unitPiece() {
  const result = run(
    'unit',
    'node',
    [
      '--test',
      '--test-concurrency=8',
      ...execFileSync('bash', ['-c', 'ls tests/*.test.js'], { cwd: ROOT, encoding: 'utf8' })
        .split('\n')
        .filter(Boolean),
    ],
    // Captured, not inherited: the summary lines are the evidence, and a run whose
    // output went straight to the terminal leaves this script nothing to check.
    { capture: true }
  );
  const text = `${result.stdout}\n${result.stderr}`;
  const pass = /# pass (\d+)/.exec(text);
  const fail = /# fail (\d+)/.exec(text);
  if (result.killed) {
    console.error(
      `verify: the unit suite was killed by ${result.signal} after ${result.seconds}s - PARTIAL RUN`
    );
    return { ...result, ok: false };
  }
  if (result.status !== 0 || !pass || !fail || Number(fail[1]) !== 0) {
    for (const line of text.split('\n')) {
      if (/^not ok |^# Subtest: .*$/.test(line) && line.startsWith('not ok'))
        console.error(`  ${line}`);
    }
    console.error(
      `verify: unit FAILED - exit ${result.status}, ${pass ? `${pass[1]} passed` : 'no count'}, ${fail ? `${fail[1]} failed` : 'no failure count'}`
    );
    return { ...result, ok: false };
  }
  if (Number(pass[1]) === 0) {
    console.error(
      'verify: the unit run reported zero passing tests - that is a partial run, not a pass'
    );
    return { ...result, ok: false };
  }
  console.log(`verify: unit ok - ${pass[1]} passed, 0 failed, ${result.seconds}s`);
  return { ...result, ok: true, count: Number(pass[1]) };
}

function e2ePiece() {
  const discoveredRun = run(
    'e2e --list',
    'npx',
    ['playwright', 'test', '--list', '--project=chromium'],
    {
      capture: true,
    }
  );
  const discovered = /Total: (\d+) tests? in (\d+) files?/.exec(discoveredRun.stdout || '');
  if (!discovered) {
    console.error('verify: could not discover the e2e suite; refusing to run it blind');
    console.error((discoveredRun.stderr || discoveredRun.stdout || '').slice(-400));
    return { ok: false, seconds: '0.0' };
  }
  const dir = mkdtempSync(join(tmpdir(), 'verify-all-'));
  const reportPath = join(dir, 'report.json');
  const result = run(
    'e2e',
    'npx',
    [
      'playwright',
      'test',
      '--project=chromium',
      '--reporter=json',
      '--output',
      join(dir, 'results'),
    ],
    { env: { PLAYWRIGHT_JSON_OUTPUT_NAME: reportPath } }
  );
  const total = Number(discovered[1]);
  if (result.killed) {
    console.error(
      `verify: the e2e suite was killed by ${result.signal} after ${result.seconds}s - PARTIAL RUN`
    );
    rmSync(dir, { recursive: true, force: true });
    return { ...result, ok: false };
  }
  if (!existsSync(reportPath)) {
    console.error(
      `verify: the e2e run wrote no report after ${result.seconds}s (exit ${result.status}) - PARTIAL RUN`
    );
    rmSync(dir, { recursive: true, force: true });
    return { ...result, ok: false };
  }
  const report = JSON.parse(readFileSync(reportPath, 'utf8'));
  const ran = ranFromReport(report);
  const counts = compareCounts(total, ran);
  rmSync(dir, { recursive: true, force: true });
  if (!counts.ok) {
    console.error(`verify: e2e ${counts.reason}`);
    return { ...result, ok: false };
  }
  if ((report.stats?.unexpected ?? 0) > 0) {
    const failures = [];
    const walk = (suites, file) => {
      for (const suite of suites || []) {
        const name = suite.file || file;
        for (const spec of suite.specs || []) {
          if (spec.ok === false) failures.push(`${name} › ${spec.title}`);
        }
        walk(suite.suites, name);
      }
    };
    walk(report.suites);
    console.error(`verify: e2e FAILED - ${report.stats.unexpected} failing:`);
    for (const failure of failures.slice(0, 40)) console.error(`  ${failure}`);
    if (failures.length > 40) console.error(`  ... and ${failures.length - 40} more`);
    return { ...result, ok: false };
  }
  console.log(`verify: e2e ok - ${counts.reason}, ${result.seconds}s`);
  return { ...result, ok: true };
}

/**
 * The cheap checks, first, so a tree that is formatted wrong or cites a verdict nobody received
 * dies in seconds instead of after the e2e suite. Measured on this box: lint 6.5s, format 27.5s.
 *
 * (2026-12-31, the reviewer diffed it) THESE CALL THE NPM SCRIPTS, NOT THE COMMANDS THE SCRIPTS
 * HAPPEN TO CONTAIN. Restating `npx eslint .` here agreed with package.json on the day it was
 * written and nothing would have kept it agreeing: add `--max-warnings 0` to the script and the
 * gate that gates a release keeps running the old command, silently. A test holds this list to
 * package.json so the divergence is a red test rather than a discovery months later.
 */
export const FAST_PIECES = [
  ['lint', 'npm', ['run', 'lint']],
  ['format', 'npm', ['run', 'format:check']],
  ['manifest', 'npm', ['run', 'manifest:check']],
  ['whats-new', 'npm', ['run', 'whats-new:check']],
  ['changelog marker', 'node', ['scripts/changelog-marker.mjs']],
  ['verdict gate', 'node', ['scripts/verdict-gate.mjs']],
];

function main() {
  const started = Date.now();
  const pieces = [];
  if (!preflight()) {
    console.error('verify: FAILED in preflight. Nothing was run.');
    process.exit(1);
  }
  for (const [name, command, args] of FAST_PIECES) {
    const piece = run(name, command, args, { capture: true });
    if (piece.killed || piece.status !== 0) {
      console.error(
        `verify: ${name} FAILED (exit ${piece.status}${piece.killed ? `, killed by ${piece.signal}` : ''})`
      );
      console.error(`${piece.stdout}\n${piece.stderr}`.trim().split('\n').slice(-25).join('\n'));
      console.error(
        `verify: FAILED in ${name} after ${((Date.now() - started) / 1000).toFixed(1)}s. Nothing after it ran.`
      );
      process.exit(1);
    }
    console.log(`verify: ${name} ok, ${piece.seconds}s`);
  }
  const unit = unitPiece();
  pieces.push(unit);
  if (!unit.ok) {
    console.error(
      `verify: FAILED in unit after ${((Date.now() - started) / 1000).toFixed(1)}s. e2e did not run.`
    );
    process.exit(1);
  }
  const e2e = e2ePiece();
  pieces.push(e2e);
  if (!e2e.ok) {
    console.error(`verify: FAILED in e2e after ${((Date.now() - started) / 1000).toFixed(1)}s.`);
    process.exit(1);
  }
  const total = ((Date.now() - started) / 1000).toFixed(1);
  console.log(
    `verify: PASS - preflight, unit (${unit.count} tests), e2e (all discovered tests), ${total}s total`
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
