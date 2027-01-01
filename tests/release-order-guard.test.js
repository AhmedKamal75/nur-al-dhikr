/**
 * tests/release-order-guard.test.js — the bump must be the tip.
 *
 * A branch that gains a commit after its bump has two trees, and the gate
 * cannot tell them apart: it reddens somewhere unrelated an hour later.
 * scripts/release-order-guard.mjs is the check the preflight job runs; this
 * pins the rule and the exit codes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { judgeOrder, RELEASE_SUBJECT } from '../scripts/release-order-guard.mjs';
import { initTempRepo } from './helpers/git-fixture.mjs';

const c = (subject, sha = subject) => ({ sha, subject });

// The subject form below is copied from a real commit in this repository
// (`git log --format=%s | grep '^release:'`), not invented: the first version of the
// pattern was written the way a release commit reads in a book, matched none of the 68
// releases in this history, and passed on every shape it was built to refuse.
const REAL_RELEASE_SUBJECT =
  'release: 5.17.420 - The calendar year in Arabic digits, note corrected';
const root = resolve(import.meta.dirname, '..');

test('no bump in the range passes', () => {
  const v = judgeOrder({ commits: [c('fix: a tap', 'a'), c('docs: a note', 'b')] });
  assert.equal(v.ok, true);
  assert.match(v.reason, /no release bump/);
});

test('a bump at the tip passes', () => {
  const v = judgeOrder({ commits: [c('fix: a tap', 'a'), c(REAL_RELEASE_SUBJECT, 'b')] });
  assert.equal(v.ok, true);
  assert.match(v.reason, /the bump is the tip/);
});

test('a commit after the bump fails and names it', () => {
  const v = judgeOrder({
    commits: [c(REAL_RELEASE_SUBJECT, 'b'), c('fix: one more thing', 'c')],
  });
  assert.equal(v.ok, false);
  assert.equal(v.bump, 'b');
  assert.deepEqual(
    v.after.map((x) => x.sha),
    ['c']
  );
  assert.match(v.reason, /1 commit\(s\) follow/);
});

test('the pattern matches the newest release commit in this repository', () => {
  const subjects = execFileSync('git', ['log', '--format=%s', '-400'], {
    cwd: root,
    encoding: 'utf8',
  })
    .split('\n')
    .filter((subject) => /^release\b/i.test(subject));
  assert.ok(
    subjects.length >= 10,
    `this history should carry release commits; found ${subjects.length}`
  );
  assert.match(
    subjects[0],
    RELEASE_SUBJECT,
    `the newest release commit is written differently from the pattern: ${subjects[0]}`
  );
});

test('the pattern does not match a word that merely starts with release', () => {
  assert.equal(RELEASE_SUBJECT.test('released the audio catalog'), false);
  assert.equal(RELEASE_SUBJECT.test('release notes for the calendar'), false);
});

test('the LAST bump is the one that matters', () => {
  const v = judgeOrder({
    commits: [
      c('release: 5.17.339 - old', 'a'),
      c('fix: between', 'b'),
      c('release: 5.17.340 - new', 'd'),
    ],
  });
  assert.equal(v.ok, true);
  assert.equal(v.bump, 'd');
});

test('the script exits 1 on a bump followed by a commit, and 0 when the bump is the tip', () => {
  // (v5.17.373) A helper that asserts the temp repo is really a temp repo
  // before anything is written: three commits once landed in the working clone
  // from a run of this test.
  const repo = initTempRepo('release-order-');
  const { dir, env, git } = repo;
  const script = new URL('../scripts/release-order-guard.mjs', import.meta.url).pathname;
  try {
    repo.write('a.txt', 'one\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'fix: before the bump']);
    const before = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: dir,
      env,
      encoding: 'utf8',
    }).trim();
    repo.write('b.txt', 'two\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', REAL_RELEASE_SUBJECT]);
    // the bump is the tip: pass
    execFileSync('node', [script, '--from', before, '--to', 'HEAD'], {
      cwd: dir,
      env,
      stdio: 'pipe',
    });
    // now one more commit after it: fail, exit 1
    repo.write('c.txt', 'three\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'fix: one more thing']);
    let code = 0;
    let stderr = '';
    try {
      execFileSync('node', [script, '--from', before, '--to', 'HEAD'], {
        cwd: dir,
        env,
        stdio: 'pipe',
      });
    } catch (err) {
      code = err.status;
      stderr = String(err.stderr || '');
    }
    assert.equal(code, 1);
    // The count means nothing without the range it was counted in: the same repository gives 15
    // or 16 depending on --to, so a bare number reads as a fact about the tree.
    assert.match(
      stderr,
      new RegExp(`in ${before}\\.\\.HEAD`),
      `the refusal must name the range it counted in; stderr was: ${stderr}`
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
