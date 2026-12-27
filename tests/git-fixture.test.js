/**
 * tests/git-fixture.test.js — (v5.17.373) the rule that a test cannot commit
 * into the repository it is testing.
 *
 * The rule is only worth having if it bites, so this test proves both halves:
 * the helper hands back a repository whose toplevel is its own directory, and it
 * refuses a directory whose git resolves somewhere else.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { initTempRepo } from './helpers/git-fixture.mjs';

test('the helper hands back a repository that is only its own', () => {
  const repo = initTempRepo('fixture-ok-');
  try {
    assert.equal(realpathSync(repo.git(['rev-parse', '--show-toplevel'])), repo.dir);
    repo.write('a.txt', 'one\n');
    repo.git(['add', '.']);
    repo.git(['commit', '-q', '-m', 'first']);
    assert.equal(repo.git(['log', '--oneline']).split('\n').length, 1);
  } finally {
    repo.cleanup();
  }
});

test('the helper refuses when git resolves to another repository', () => {
  // The failure this guards against: a run whose git resolves to the repository
  // under test. GIT_DIR is the plainest way to make that happen, and the helper
  // must refuse rather than write.
  const gitDir = execFileSync('git', ['rev-parse', '--absolute-git-dir'], {
    cwd: join(import.meta.dirname, '..'),
    encoding: 'utf8',
  }).trim();
  const out = execFileSync(
    'node',
    [
      '-e',
      "import('./tests/helpers/git-fixture.mjs').then((m) => { try { m.initTempRepo('neg-'); console.log('USED'); } catch { console.log('REFUSED'); } });",
    ],
    {
      cwd: join(import.meta.dirname, '..'),
      encoding: 'utf8',
      env: { ...process.env, GIT_DIR: gitDir },
    }
  );
  assert.match(out, /REFUSED/, 'the helper refused a repository that was not its own');
});
