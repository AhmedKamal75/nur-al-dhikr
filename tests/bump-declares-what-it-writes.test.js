/**
 * tests/bump-declares-what-it-writes.test.js - the declaration is checked against the generators.
 *
 * (2027-01-01, Main) scripts/bump-version.mjs now declares what each generator writes, and the verdict
 * gate builds its stamp set from that declaration. A declaration checked against a declaration breaks
 * the circle the whole day has been about, so this test runs the REAL generators in a throwaway clone
 * and asks git what they actually changed.
 *
 * The method, which is the part worth keeping:
 *   1. clone the repository at HEAD into a temp directory and symlink node_modules;
 *   2. run every declared generator once, so the clone is settled and staleness cannot colour the result;
 *   3. append a marker line to every declared output, one by one;
 *   4. run the generators again;
 *   5. assert the tree is CLEAN.
 * Clean means every declared output was rewritten by a generator (a file nobody writes keeps its
 * marker) and nothing outside the declaration was written either. A missing output and an extra one
 * both show up as a dirty line, which is why this is one assertion and not two.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { GENERATORS } from '../scripts/bump-version.mjs';

const root = resolve(import.meta.dirname, '..');
const MARKER = '\n<!-- bump-declaration probe: this line must not survive a generator -->\n';

function clone() {
  const dir = mkdtempSync(join(tmpdir(), 'bump-declares-'));
  execFileSync('git', ['clone', '-q', '--no-hardlinks', root, dir], { stdio: 'pipe' });
  // The generators import nothing from node_modules, but snapshot-shell reads the tree through the
  // same helpers the app uses; linking keeps the clone identical without copying a gigabyte.
  const modules = join(root, 'node_modules');
  if (existsSync(modules)) {
    symlinkSync(modules, join(dir, 'node_modules'));
    // The symlink is untracked, and this test reads `git status` as its whole answer, so it is
    // excluded in the clone's own exclude file rather than filtered out of the output afterwards.
    appendFileSync(join(dir, '.git', 'info', 'exclude'), '\nnode_modules\n');
  }
  return dir;
}

const runGenerators = (dir) => {
  for (const {
    run: [cmd, args],
  } of GENERATORS) {
    execFileSync(cmd, args, { cwd: dir, stdio: 'pipe', env: { ...process.env, CI: '1' } });
  }
};

test('every file the bump declares is a file a generator actually writes, and nothing else moves', () => {
  const dir = clone();
  try {
    const outputs = GENERATORS.flatMap((generator) => generator.outputs);
    assert.ok(outputs.length >= 5, `the declaration names ${outputs.length} outputs`);

    // Settle the clone FIRST and commit that state, because a tip that follows a release carries
    // stale maps by construction: without this the test would measure staleness rather than the
    // declaration, and it would fail for a reason that has nothing to do with what it asserts.
    runGenerators(dir);
    const identity = {
      ...process.env,
      GIT_AUTHOR_NAME: 't',
      GIT_AUTHOR_EMAIL: 't@example.invalid',
      GIT_COMMITTER_NAME: 't',
      GIT_COMMITTER_EMAIL: 't@example.invalid',
    };
    execFileSync('git', ['add', '-A'], { cwd: dir, stdio: 'pipe', env: identity });
    // (2027-01-01, Main) --allow-empty, because at a RELEASE commit the generators write nothing:
    // the tree is settled by construction, so this commit had nothing to commit and the test died
    // in its own setup at exactly the tree it is meant to bless. The failure was the fixture, not
    // the declaration.
    execFileSync('git', ['commit', '-q', '--allow-empty', '-m', 'settle the generators'], {
      cwd: dir,
      stdio: 'pipe',
      env: identity,
    });

    for (const file of outputs) appendFileSync(join(dir, file), MARKER);
    const perturbed = execFileSync('git', ['status', '--porcelain'], {
      cwd: dir,
      encoding: 'utf8',
    })
      .trim()
      .split('\n')
      .filter(Boolean);
    assert.equal(perturbed.length, outputs.length, 'every declared output was perturbed');

    runGenerators(dir);

    const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: dir, encoding: 'utf8' })
      .trim()
      .split('\n')
      .filter(Boolean);
    assert.deepEqual(
      dirty,
      [],
      `a clean tree means every declared output was rewritten and nothing outside the declaration was: ${dirty.join(', ')}`
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
