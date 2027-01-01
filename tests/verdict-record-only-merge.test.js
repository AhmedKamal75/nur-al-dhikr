/**
 * tests/verdict-record-only-merge.test.js — a merge may land a verdicted head when its own work is
 * the record, and nothing else.
 *
 * The rule was "a merge may only land a verdicted release, not add to it", which deadlocked the
 * repository: main moves every few minutes, so no verdicted branch can fast-forward, and the other
 * route - rebasing - throws away the verdict it was given. The condition here is deliberately
 * narrow, and this test exists to prove it is narrow rather than intended to be: a merge that
 * resolves a conflict in any file but docs/VERDICTS.md is still refused.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { releaseCommitFor } from '../scripts/verdict-gate.mjs';
import { initTempRepo } from './helpers/git-fixture.mjs';

const gitIn = (repo) => (args) => repo.git(args);

test('a merge whose own work is only docs/VERDICTS.md is allowed', () => {
  const repo = initTempRepo('record-only-merge-');
  const { dir, git } = repo;
  const at = (f) => join(dir, f);
  mkdirSync(join(dir, 'docs'), { recursive: true });
  mkdirSync(join(dir, 'js'), { recursive: true });
  try {
    writeFileSync(at('docs/VERDICTS.md'), 'one\n');
    writeFileSync(at('js/app.js'), 'one\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'base']);
    git(['checkout', '-q', '-b', 'side']);
    writeFileSync(at('docs/VERDICTS.md'), 'side row\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'the record']);
    git(['checkout', '-q', '-']);
    writeFileSync(at('docs/VERDICTS.md'), 'main row\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'main moves']);
    try {
      git(['merge', '--no-ff', '-q', 'side']);
    } catch {
      /* the conflict is the point */
    }
    writeFileSync(at('docs/VERDICTS.md'), 'main row\nside row\n');
    git(['add', 'docs/VERDICTS.md']);
    git(['commit', '-q', '--no-edit']);
    const tip = git(['rev-parse', 'HEAD']).trim();
    const landing = releaseCommitFor(tip, (args) => git(args));
    assert.equal(landing.isMerge, true);
    assert.deepEqual(landing.own, ['docs/VERDICTS.md']);
    assert.equal(landing.ownRecordOnly, true);
  } finally {
    repo.cleanup();
  }
});

test('a merge that resolves a conflict in any other file is refused', () => {
  const repo = initTempRepo('record-only-merge-');
  const { dir, git } = repo;
  const at = (f) => join(dir, f);
  mkdirSync(join(dir, 'docs'), { recursive: true });
  mkdirSync(join(dir, 'js'), { recursive: true });
  try {
    writeFileSync(at('docs/VERDICTS.md'), 'one\n');
    writeFileSync(at('js/app.js'), 'one\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'base']);
    git(['checkout', '-q', '-b', 'side']);
    writeFileSync(at('docs/VERDICTS.md'), 'side row\n');
    writeFileSync(at('js/app.js'), 'side code\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'the record and a fix']);
    git(['checkout', '-q', '-']);
    writeFileSync(at('docs/VERDICTS.md'), 'main row\n');
    writeFileSync(at('js/app.js'), 'main code\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'main moves']);
    try {
      git(['merge', '--no-ff', '-q', 'side']);
    } catch {
      /* conflicts in both files */
    }
    writeFileSync(at('docs/VERDICTS.md'), 'main row\nside row\n');
    writeFileSync(at('js/app.js'), 'main code\nside code\n');
    git(['add', '.']);
    git(['commit', '-q', '--no-edit']);
    const tip = git(['rev-parse', 'HEAD']).trim();
    const landing = releaseCommitFor(tip, (args) => git(args));
    assert.equal(landing.isMerge, true);
    assert.deepEqual(landing.own.sort(), ['docs/VERDICTS.md', 'js/app.js']);
    assert.equal(
      landing.ownRecordOnly,
      false,
      'a code conflict resolved in the merge is not record-only'
    );
  } finally {
    repo.cleanup();
  }
});
