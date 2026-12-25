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
import { join } from 'node:path';

import { judgeOrder } from '../scripts/release-order-guard.mjs';

const c = (subject, sha = subject) => ({ sha, subject });

test('no bump in the range passes', () => {
  const v = judgeOrder({ commits: [c('fix: a tap', 'a'), c('docs: a note', 'b')] });
  assert.equal(v.ok, true);
  assert.match(v.reason, /no release bump/);
});

test('a bump at the tip passes', () => {
  const v = judgeOrder({ commits: [c('fix: a tap', 'a'), c('release 5.17.340: a fix', 'b')] });
  assert.equal(v.ok, true);
  assert.match(v.reason, /the bump is the tip/);
});

test('a commit after the bump fails and names it', () => {
  const v = judgeOrder({
    commits: [c('release 5.17.340: a fix', 'b'), c('fix: one more thing', 'c')],
  });
  assert.equal(v.ok, false);
  assert.equal(v.bump, 'b');
  assert.deepEqual(
    v.after.map((x) => x.sha),
    ['c']
  );
  assert.match(v.reason, /1 commit\(s\) follow/);
});

test('the LAST bump is the one that matters', () => {
  const v = judgeOrder({
    commits: [
      c('release 5.17.339: old', 'a'),
      c('fix: between', 'b'),
      c('release 5.17.340: new', 'd'),
    ],
  });
  assert.equal(v.ok, true);
  assert.equal(v.bump, 'd');
});

test('the script exits 1 on a bump followed by a commit, and 0 when the bump is the tip', () => {
  const dir = mkdtempSync(join(tmpdir(), 'release-order-'));
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: 't',
    GIT_AUTHOR_EMAIL: 't@example.invalid',
    GIT_COMMITTER_NAME: 't',
    GIT_COMMITTER_EMAIL: 't@example.invalid',
  };
  const git = (args) => execFileSync('git', args, { cwd: dir, env, stdio: 'pipe' });
  const script = new URL('../scripts/release-order-guard.mjs', import.meta.url).pathname;
  try {
    git(['init', '-q']);
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'fix: before the bump']);
    const before = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: dir,
      env,
      encoding: 'utf8',
    }).trim();
    writeFileSync(join(dir, 'b.txt'), 'two\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'release 5.17.340: a fix']);
    // the bump is the tip: pass
    execFileSync('node', [script, '--from', before, '--to', 'HEAD'], {
      cwd: dir,
      env,
      stdio: 'pipe',
    });
    // now one more commit after it: fail, exit 1
    writeFileSync(join(dir, 'c.txt'), 'three\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'fix: one more thing']);
    let code = 0;
    try {
      execFileSync('node', [script, '--from', before, '--to', 'HEAD'], {
        cwd: dir,
        env,
        stdio: 'pipe',
      });
    } catch (err) {
      code = err.status;
    }
    assert.equal(code, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
