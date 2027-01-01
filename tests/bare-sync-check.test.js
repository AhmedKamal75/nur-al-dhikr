/**
 * tests/bare-sync-check.test.js — the check that says which two trees disagree.
 *
 * It exists because a test cloned a bare repository nine commits behind main and reported a rule as
 * broken when the rule was fine. A silent mismatch is worse than a red: it makes the evidence wrong
 * in the direction of "the code is broken".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { initTempRepo } from './helpers/git-fixture.mjs';

import { compareMains } from '../scripts/bare-sync-check.mjs';

const script = new URL('../scripts/bare-sync-check.mjs', import.meta.url).pathname;

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);

test('the same sha is ok, and says which', () => {
  const v = compareMains(A, A);
  assert.equal(v.ok, true);
  assert.match(v.why, new RegExp(A));
});

test('two different shas are refused, and BOTH are printed', () => {
  const v = compareMains(A, B);
  assert.equal(v.ok, false);
  assert.match(v.why, new RegExp(A), 'the bare sha is in the message');
  assert.match(v.why, new RegExp(B), 'the upstream sha is in the message');
  assert.match(v.why, /would measure the older tree/);
});

test('a missing side is a refusal, not a pass', () => {
  assert.equal(compareMains('', B).ok, false);
  assert.equal(compareMains(A, '').ok, false);
  assert.equal(compareMains('', '').ok, true);
});

test('a path that is not a repository says so, and says nothing else', () => {
  // One sentence used to cover both this case and a clone with no main: "no bare clone at
  // <path>" was false whenever the clone existed, and git's own "fatal: not a git repository"
  // was printed underneath it for a run the check itself called clean.
  const dir = mkdtempSync(join(tmpdir(), 'not-a-repo-'));
  try {
    const out = execFileSync('node', [script, '--bare', dir], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    assert.match(out, /no repository at /);
    assert.doesNotMatch(out, /no bare clone/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a clone with no main says there is no main, not that it is missing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bare-no-main-'));
  try {
    execFileSync('git', ['init', '--bare', '-q', dir], { stdio: 'ignore' });
    const out = execFileSync('node', [script, '--bare', dir], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    assert.match(out, /no local main in /);
    assert.doesNotMatch(out, /no bare clone/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an ordinary clone with no main, passed as --bare, says there is no main', () => {
  // THE SHAPE THE FLAG EXISTS FOR, and the one the suite skipped. --bare takes a directory
  // somebody hands you, and the commonest such directory is an ordinary clone. The old check ran
  // `git --git-dir <path>`, which is only right for a bare repository, so it called this clone "no
  // repository at <path>" and exited 0 - a clean result about a repository it never opened.
  const repo = initTempRepo('clone-no-main-');
  const outside = mkdtempSync(join(tmpdir(), 'outside-'));
  try {
    repo.write('a.txt', 'one\n');
    repo.git(['add', '.']);
    repo.git(['commit', '-q', '-m', 'fix: the only commit']);
    // A repository with no main in it. The default branch name depends on the machine's git, so
    // the rename is attempted rather than assumed, and the assertion is on the absence of main.
    try {
      repo.git(['branch', '-m', 'main', 'side']);
    } catch {
      repo.git(['branch', '-m', 'master', 'side']);
    }
    assert.throws(() => repo.git(['rev-parse', '--verify', '--quiet', 'main']));
    const out = execFileSync('node', [script, '--bare', repo.dir], {
      cwd: outside,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    assert.match(out, /no local main in /);
    assert.doesNotMatch(out, /no repository at /);
  } finally {
    rmSync(repo.dir, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});

test('an ordinary clone whose main disagrees with its upstream is refused, from outside a repo', () => {
  // The comparator used to be read from the current directory only, so this run exited 1 for the
  // absence of a comparator rather than for a disagreement - the right exit code for the wrong
  // reason, which is the failure mode this whole file exists to stop.
  const repo = initTempRepo('clone-main-');
  const outside = mkdtempSync(join(tmpdir(), 'outside-'));
  try {
    repo.write('a.txt', 'one\n');
    repo.git(['add', '.']);
    repo.git(['commit', '-q', '-m', 'fix: first']);
    const first = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: repo.dir,
      env: repo.env,
      encoding: 'utf8',
    }).trim();
    repo.write('b.txt', 'two\n');
    repo.git(['add', '.']);
    repo.git(['commit', '-q', '-m', 'fix: second']);
    const second = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: repo.dir,
      env: repo.env,
      encoding: 'utf8',
    }).trim();
    repo.git(['branch', 'main']); // the clone's own main, at the tip
    repo.git(['update-ref', 'refs/remotes/origin/main', first]);
    let code = 0;
    let stderr = '';
    try {
      execFileSync('node', [script, '--bare', repo.dir], {
        cwd: outside,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (err) {
      code = err.status;
      stderr = String(err.stderr || '');
    }
    assert.equal(code, 1, 'a disagreement must exit 1');
    assert.match(stderr, new RegExp(second), "the clone's main is named");
    assert.match(stderr, new RegExp(first), 'its upstream is named');
  } finally {
    rmSync(repo.dir, { recursive: true, force: true });
    rmSync(outside, { recursive: true, force: true });
  }
});
