/**
 * verdict-merge.test.js — the gate must read a merge commit as a landing, not as a release.
 *
 * (2026-12-31, the reviewer re-ran the exit code on main) Every release before 5.17.409 reached main
 * by fast-forward, so the tip and the release commit were the same object and scripts/verdict-gate.mjs
 * never had to tell them apart. The first real merge - ea46ef58, 5.17.409 - made the tip a commit
 * whose diff against its FIRST parent is the whole branch: every source file in the release read as
 * "not a file a release carries", the release commit underneath counted as unverdicted, and main
 * went red with a correct release on it.
 *
 * THE PROPERTY IS releaseCommitFor(). Given a tip, it must answer with the commit whose diff is the
 * release - the second parent when the tip is a merge, the tip itself when it is not - and it must
 * report anything the merge adds of its own. A refactor back to a first-parent diff breaks this
 * silently, because a first-parent diff produces a plausible answer rather than an error, which is
 * why the shape is constructed here in a throwaway repository rather than read from the real one:
 * a test whose green depends on a branch being present in the clone is a test that passes on one
 * machine and lies on another.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { releaseCommitFor } from '../scripts/verdict-gate.mjs';

/** A throwaway repository with one commit per branch and, optionally, a merge that lands one. */
function repoWithMerge({ mergeAddsOwnChange = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'verdict-merge-'));
  mkdirSync(dir, { recursive: true });
  const git = (args) =>
    execFileSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', ...args], {
      cwd: dir,
      encoding: 'utf8',
    });
  git(['init', '-q', '-b', 'main']);
  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v1.0.0';\n");
  git(['add', '-A']);
  git(['commit', '-qm', 'base']);
  const base = git(['rev-parse', 'HEAD']).trim();

  git(['checkout', '-qb', 'release']);
  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v1.0.1';\n");
  writeFileSync(join(dir, 'docs.md'), 'the release note\n');
  git(['add', '-A']);
  git(['commit', '-qm', 'release: v1.0.1']);
  const release = git(['rev-parse', 'HEAD']).trim();

  git(['checkout', '-q', 'main']);
  writeFileSync(join(dir, 'unrelated.md'), 'work that landed while the release was in review\n');
  git(['add', '-A']);
  git(['commit', '-qm', 'main moves on']);
  git(['merge', '--no-ff', '-m', 'merge: v1.0.1', 'release']);
  if (mergeAddsOwnChange) {
    writeFileSync(join(dir, 'sneaky.md'), 'a change riding inside the merge itself\n');
    git(['add', '-A']);
    git(['commit', '--amend', '--no-edit', '-q']);
  }
  const tip = git(['rev-parse', 'HEAD']).trim();
  return { dir, git, base, release, tip };
}

test('a merge tip resolves to the release commit it lands, not to the tip', () => {
  const { dir, release, tip } = repoWithMerge();
  const landing = releaseCommitFor(tip, (args) =>
    execFileSync('git', args, { cwd: dir, encoding: 'utf8' })
  );
  assert.equal(landing.isMerge, true, 'a two-parent tip is a merge');
  assert.equal(landing.releaseTip, release, 'the release commit is the second parent');
  assert.notEqual(landing.releaseTip, tip, 'and not the merge itself');
  assert.deepEqual(landing.own, [], 'this merge adds nothing of its own');
});

test('a linear tip is its own release commit', () => {
  const { dir, release } = repoWithMerge();
  const landing = releaseCommitFor(release, (args) =>
    execFileSync('git', args, { cwd: dir, encoding: 'utf8' })
  );
  assert.equal(landing.isMerge, false);
  assert.equal(landing.releaseTip, release);
});

test('a merge that carries a change of its own reports the change', () => {
  const { dir, tip } = repoWithMerge({ mergeAddsOwnChange: true });
  const landing = releaseCommitFor(tip, (args) =>
    execFileSync('git', args, { cwd: dir, encoding: 'utf8' })
  );
  assert.equal(landing.isMerge, true);
  assert.deepEqual(landing.own, ['sneaky.md'], 'the gate refuses a merge that adds to the release');
});
