/**
 * tests/verdict-gate-seen.test.js - a rejected commit is not an unreviewed one, and a line that
 * stops at a NO is.
 *
 * (2027-01-01, Main) The gate required a YES on every commit between the last release and the tip, so
 * a NO'd head could never be released above: the only way past it was to erase it, which is the
 * force-push the record exists to stop. The rule is now "every commit must have been SEEN by a
 * reviewer - a YES or a NO - and a YES must exist at or above the tip", which the release path
 * enforces separately by requiring the cited id to be a YES whose head is an ancestor.
 *
 * These cases run the decision, not the words: isCoveredCommit with a real temp repository, so the
 * ancestry and the merge handling are the ones the gate uses.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

import { isCoveredCommit } from '../scripts/verdict-gate.mjs';
import { initTempRepo } from './helpers/git-fixture.mjs';

function repo() {
  const r = initTempRepo('verdict-seen-');
  const runGit = (args) => execFileSync('git', args, { cwd: r.dir, env: r.env, encoding: 'utf8' });
  const commit = (file, text, message) => {
    r.write(file, text);
    r.git(['add', '.']);
    r.git(['commit', '-q', '-m', message]);
    return r.git(['rev-parse', 'HEAD']);
  };
  return { r, runGit, commit };
}

const ctx = (over) => ({
  verdicted: new Set(),
  recordCovered: new Map(),
  seen: new Set(),
  runGit: over.runGit,
  isReleaseCommit: () => false,
  releaseTip: null,
  isMerge: false,
  tip: over.tip,
  tipIsRelease: false,
  ...over,
});

test('a commit a reviewer rejected is covered, because it was read', () => {
  const { r, runGit, commit } = repo();
  try {
    const rejected = commit('a.txt', 'one\n', 'a head that was refused');
    const { tip } = { tip: commit('b.txt', 'two\n', 'the correction') };
    const covered = isCoveredCommit(rejected, ctx({ runGit, tip, seen: new Set([rejected]) }));
    assert.equal(covered, true, 'a NO row names it, so it is not unreviewed');
  } finally {
    r.cleanup();
  }
});

test('a commit no row names is not covered, whatever else is true', () => {
  const { r, runGit, commit } = repo();
  try {
    const nobodyLooked = commit('a.txt', 'one\n', 'never reviewed');
    const tip = commit('b.txt', 'two\n', 'later work');
    assert.equal(isCoveredCommit(nobodyLooked, ctx({ runGit, tip, seen: new Set() })), false);
  } finally {
    r.cleanup();
  }
});

test('a NO row for a DIFFERENT commit does not cover this one', () => {
  const { r, runGit, commit } = repo();
  try {
    const unreviewed = commit('a.txt', 'one\n', 'never reviewed');
    const other = commit('b.txt', 'two\n', 'a different head');
    const tip = commit('c.txt', 'three\n', 'later work');
    assert.equal(isCoveredCommit(unreviewed, ctx({ runGit, tip, seen: new Set([other]) })), false);
  } finally {
    r.cleanup();
  }
});
