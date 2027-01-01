/**
 * tests/verdict-merge-coverage.test.js — the coverage decision itself, at the call site.
 *
 * The unit tests beside this one pin `recordOnlyMerge`, which is position-independent by
 * construction, so they cannot see where it is called from. The first version of the merge rule
 * exempted a record-only merge only while it was the tip: main went green on the merge and red on
 * the next push of anything. This tests `isCoveredCommit`, the chain that decides it - a merge three
 * commits back, and one whose own work touches js/.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { isCoveredCommit } from '../scripts/verdict-gate.mjs';
import { initTempRepo } from './helpers/git-fixture.mjs';

function ctx(git, extra = {}) {
  return {
    verdicted: new Set(),
    recordCovered: new Map(),
    runGit: (args) => git(args),
    isReleaseCommit: () => false,
    releaseTip: '',
    isMerge: false,
    tip: '',
    tipIsRelease: false,
    ...extra,
  };
}

function mergeRepo(files) {
  const repo = initTempRepo('merge-coverage-');
  const { dir, git } = repo;
  const at = (f) => join(dir, f);
  mkdirSync(join(dir, 'docs'), { recursive: true });
  if (files.some((f) => f.startsWith('js/'))) mkdirSync(join(dir, 'js'), { recursive: true });
  writeFileSync(at('docs/VERDICTS.md'), 'one\n');
  if (files.includes('js/app.js')) writeFileSync(at('js/app.js'), 'one\n');
  git(['add', '.']);
  git(['commit', '-q', '-m', 'base']);
  git(['checkout', '-q', '-b', 'side']);
  for (const f of files) writeFileSync(at(f), 'side\n');
  git(['add', '.']);
  git(['commit', '-q', '-m', 'side work']);
  git(['checkout', '-q', '-']);
  for (const f of files) writeFileSync(at(f), 'main\n');
  git(['add', '.']);
  git(['commit', '-q', '-m', 'main moves']);
  try {
    git(['merge', '--no-ff', '-q', 'side']);
  } catch {
    for (const f of files) writeFileSync(at(f), 'main\nside\n');
    git(['add', '.']);
    git(['commit', '-q', '--no-edit']);
  }
  return { repo, dir, git, mergeSha: git(['rev-parse', 'HEAD']).trim() };
}

test('a record-only merge is covered at the tip and three commits back', () => {
  const { repo, dir, git, mergeSha } = mergeRepo(['docs/VERDICTS.md']);
  try {
    assert.equal(isCoveredCommit(mergeSha, ctx(git, { tip: mergeSha })), true);
    for (const n of ['one', 'two', 'three']) {
      writeFileSync(join(dir, `${n}.txt`), `${n}\n`);
      git(['add', '.']);
      git(['commit', '-q', '-m', `after ${n}`]);
    }
    const laterTip = git(['rev-parse', 'HEAD']).trim();
    assert.equal(
      isCoveredCommit(mergeSha, ctx(git, { tip: laterTip })),
      true,
      'a record-only merge is the record whether it is the tip or three commits back'
    );
    assert.equal(
      isCoveredCommit(laterTip, ctx(git, { tip: laterTip })),
      false,
      'an ordinary commit on top is not covered by being on top'
    );
  } finally {
    repo.cleanup();
  }
});

test('a merge whose own work touches js/ is not covered at any position', () => {
  const { repo, dir, git, mergeSha } = mergeRepo(['docs/VERDICTS.md', 'js/app.js']);
  try {
    assert.equal(isCoveredCommit(mergeSha, ctx(git, { tip: mergeSha })), false);
    writeFileSync(join(dir, 'after.txt'), 'after\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'after']);
    assert.equal(
      isCoveredCommit(mergeSha, ctx(git, { tip: git(['rev-parse', 'HEAD']).trim() })),
      false
    );
  } finally {
    repo.cleanup();
  }
});
