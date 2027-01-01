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

import { recordOnlyMerge, releaseCommitFor } from '../scripts/verdict-gate.mjs';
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

test('a merge whose own work is docs/VERDICTS.md AND another docs file is refused', () => {
  // (2027-01-01, Main) THE CASE THE SUITE WAS BLIND TO. With only the js/app.js fixture below, a
  // predicate widened from `file === 'docs/VERDICTS.md'` to `file.startsWith('docs/')` passed every
  // test - and startsWith is the idiom this very file uses twice, so it is the widening the next
  // person would reach for. A merge that also resolves a conflict in docs/RELEASES.md - the
  // reader-facing note - is not the record, and this case reds every widening past the one path.
  const repo = initTempRepo('record-only-merge-');
  const { dir, git } = repo;
  const at = (f) => join(dir, f);
  mkdirSync(join(dir, 'docs'), { recursive: true });
  try {
    writeFileSync(at('docs/VERDICTS.md'), 'one\n');
    writeFileSync(at('docs/RELEASES.md'), 'one\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'base']);
    git(['checkout', '-q', '-b', 'side']);
    writeFileSync(at('docs/VERDICTS.md'), 'side row\n');
    writeFileSync(at('docs/RELEASES.md'), 'side note\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'a record and a release note']);
    git(['checkout', '-q', '-']);
    writeFileSync(at('docs/VERDICTS.md'), 'main row\n');
    writeFileSync(at('docs/RELEASES.md'), 'main note\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'main moves']);
    try {
      git(['merge', '--no-ff', '-q', 'side']);
    } catch {
      /* conflicts in both docs files */
    }
    writeFileSync(at('docs/VERDICTS.md'), 'main row\nside row\n');
    writeFileSync(at('docs/RELEASES.md'), 'main note\nside note\n');
    git(['add', '.']);
    git(['commit', '-q', '--no-edit']);
    const tip = git(['rev-parse', 'HEAD']).trim();
    const landing = releaseCommitFor(tip, (args) => git(args));
    assert.equal(landing.isMerge, true);
    assert.deepEqual(landing.own.sort(), ['docs/RELEASES.md', 'docs/VERDICTS.md']);
    assert.equal(
      landing.ownRecordOnly,
      false,
      "another docs file is not the record: only docs/VERDICTS.md may be the merge's own work"
    );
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

test('a record-only merge three commits back is still the record', () => {
  // (2027-01-01, Main) A COMMIT IS COVERED BY WHAT IT IS, NOT BY WHERE IT SITS. The first version of
  // this rule exempted the merge only while it was the tip, so main went green on the merge and red
  // on the next push of anything. This is the shape the reviewer built to catch that.
  const repo = initTempRepo('record-only-merge-');
  const { dir, git } = repo;
  const at = (f) => join(dir, f);
  mkdirSync(join(dir, 'docs'), { recursive: true });
  try {
    writeFileSync(at('docs/VERDICTS.md'), 'one\n');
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
    git(['add', '.']);
    git(['commit', '-q', '--no-edit']);
    const mergeSha = git(['rev-parse', 'HEAD']).trim();
    // Three ordinary commits on top, so the merge is no longer the tip.
    for (const n of ['one', 'two', 'three']) {
      writeFileSync(at(`${n}.txt`), `${n}\n`);
      git(['add', '.']);
      git(['commit', '-q', '-m', `after ${n}`]);
    }
    const run = (args) => git(args);
    assert.equal(
      recordOnlyMerge(mergeSha, run),
      true,
      'a record-only merge is the record at any position'
    );
    assert.equal(
      recordOnlyMerge(git(['rev-parse', 'HEAD']).trim(), run),
      false,
      'a plain commit is not a merge'
    );
  } finally {
    repo.cleanup();
  }
});

test('a merge whose own work touches js/ is not exempt at any position', () => {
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
    git(['commit', '-q', '-m', 'a record and a fix']);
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
    const mergeSha = git(['rev-parse', 'HEAD']).trim();
    writeFileSync(at('after.txt'), 'after\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'after']);
    assert.equal(
      recordOnlyMerge(mergeSha, (args) => git(args)),
      false
    );
  } finally {
    repo.cleanup();
  }
});
