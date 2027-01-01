/**
 * verdict-release-carries-work.test.js — a release that carries work needs a verdict, not a refusal.
 *
 * (2027-01-01, Main) isReleaseCommit answers one question - may this commit SKIP review - and the
 * whitelist that narrows it is right. What was wrong was the consequence: a commit whose subject
 * says "release: " and whose version moves, carrying one file outside the whitelist, was refused as
 * "not a file a release carries", which made it impossible rather than reviewable. A release needs
 * the bump, the code it stamps, that code's tests and the re-stamped shell in the SAME tree -
 * tests/contracts.test.js compares the snapshot's version to package.json in the tree it is given -
 * so refusing that shape left three rules with no legal shape between them.
 *
 * The rule now: such a commit is not exempt. It needs a verdict like any other commit, which is
 * what the whitelist was protecting. Both directions are asserted, because a rule that only ever
 * refuses is as broken as one that only ever accepts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  isReleaseCommit,
  isCoveredCommit,
  releaseCarriesWorkProblem,
} from '../scripts/verdict-gate.mjs';

/** A throwaway repository whose second commit is a version bump carrying `also`. */
function repo({ also = null } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'release-work-'));
  mkdirSync(join(dir, 'js'), { recursive: true });
  const git = (args) =>
    execFileSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', ...args], {
      cwd: dir,
      encoding: 'utf8',
    });
  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v1.0.0';\n");
  writeFileSync(join(dir, 'js', 'app.js'), '// app\n');
  git(['init', '-q', '-b', 'main']);
  git(['add', '-A']);
  git(['commit', '-qm', 'base']);
  const base = git(['rev-parse', 'HEAD']).trim();

  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v1.0.1';\n");
  if (also) writeFileSync(join(dir, also), '// a change that is not a version string\n');
  git(['add', '-A']);
  git(['commit', '-qm', 'release: v1.0.1']);
  const tip = git(['rev-parse', 'HEAD']).trim();
  const run = (args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  return { dir, run, base, tip };
}

test('a bump that carries nothing else is a stamp and is exempt', () => {
  const { dir, run, tip } = repo();
  try {
    assert.equal(isReleaseCommit(tip, run), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a bump that carries work is not a stamp', () => {
  const { dir, run, tip } = repo({ also: 'js/app.js' });
  try {
    assert.equal(isReleaseCommit(tip, run), false, 'carrying work must not buy the exemption');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('and it is covered only by a verdict, not by being a release', () => {
  const { dir, run, tip } = repo({ also: 'js/app.js' });
  try {
    const ctx = (verdicted) => ({
      verdicted: new Set(verdicted),
      recordCovered: new Map(),
      runGit: run,
      isReleaseCommit,
      releaseTip: tip,
      isMerge: false,
      tip,
      tipIsRelease: false,
    });
    assert.equal(
      isCoveredCommit(tip, ctx([])),
      false,
      'unverdicted work at the tip is not covered'
    );
    assert.equal(isCoveredCommit(tip, ctx([tip])), true, 'a verdict on that head covers it');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the sentence says the commit needs a verdict, not that the file is refused', () => {
  const line = releaseCarriesWorkProblem('js/app.js');
  assert.match(line, /^js\/app\.js /, 'it names the file');
  assert.match(line, /not a stamp/, 'it says what the commit is not');
  assert.match(line, /needs a verdict covering it/, 'it says what to do');
  assert.equal(
    /is not a file a release carries/.test(line),
    false,
    'the refusal sentence is gone: it made the commit impossible instead of reviewable'
  );
});

test('a defect is fatal whether or not something else already failed', () => {
  // (2027-01-01, Main) `problems` was printed only inside the unreviewed branch, so a head whose
  // every commit was verdicted could carry a stale generated file and the gate exited 0 saying
  // nothing. This pins the placement, not the words: the fatal check must sit AFTER the unreviewed
  // branch has closed, so it runs whether or not anything else failed. A test that pins the helper
  // cannot see its call site - the lesson of the agent map - and the call site is the fix here.
  const source = readFileSync(new URL('../scripts/verdict-gate.mjs', import.meta.url), 'utf8');
  const unreviewedExit = source.indexOf(
    "console.error('verdict-gate: a release sits on reviewed commits only."
  );
  const fatal = source.indexOf(
    "console.error('verdict-gate: this head carries problems of its own"
  );
  assert.ok(unreviewedExit > 0, 'the unreviewed branch is still there');
  assert.ok(fatal > 0, 'the fatal-problems check exists');
  assert.ok(
    fatal > unreviewedExit,
    'the fatal check must run after the unreviewed branch, not inside it'
  );
  // and the two species are two arrays: a work-carrying release is not a defect
  assert.match(source, /const notStamp = \[\];/);
  assert.match(source, /notStamp\.push\(releaseCarriesWorkProblem\(file\)\)/);
});
