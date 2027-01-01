/**
 * tests/release-order-guard.test.js — no code after the last bump.
 *
 * A branch that gains a commit after its bump has two trees, and the gate
 * cannot tell them apart: it reddens somewhere unrelated an hour later.
 * scripts/release-order-guard.mjs is the check the preflight job runs; this
 * pins the rule and the exit codes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { judgeOrder, isCodePath, RELEASE_SUBJECT } from '../scripts/release-order-guard.mjs';
import { initTempRepo } from './helpers/git-fixture.mjs';

const c = (subject, sha = subject, files = []) => ({ sha, subject, files });

test('the pattern matches the form this repo writes, and the one it used to', () => {
  // (2027-01-01, Main) THE REGEX NEEDED A SPACE AND THE REPO WRITES A COLON. Every release
  // here is "release: 5.17.419 - ...", and the pattern accepted only "release 5.17.419" -
  // a form with zero commits on main against 44 of the colon form. The unit tests below
  // passed because they were written in the form the pattern wanted. Both forms now, and
  // the fixtures use the colon one.
  assert.equal(RELEASE_SUBJECT.test('release: 5.17.419 - the big numbers'), true);
  assert.equal(RELEASE_SUBJECT.test('release 5.17.340: a fix'), true);
  assert.equal(RELEASE_SUBJECT.test('release: 5.17.419'), true);
  assert.equal(RELEASE_SUBJECT.test('fix: release notes'), false);
  assert.equal(RELEASE_SUBJECT.test('released 5.17.419'), false);
});

test('no bump in the range passes', () => {
  const v = judgeOrder({ commits: [c('fix: a tap', 'a'), c('docs: a note', 'b')] });
  assert.equal(v.ok, true);
  assert.match(v.reason, /no release bump/);
});

test('a bump at the tip passes', () => {
  const v = judgeOrder({ commits: [c('fix: a tap', 'a'), c('release: 5.17.340 - a fix', 'b')] });
  assert.equal(v.ok, true);
  assert.match(v.reason, /the bump is the tip/);
});

test('a commit that changes code after the bump fails, and names the files', () => {
  const v = judgeOrder({
    commits: [
      c('release: 5.17.340 - a fix', 'b'),
      c('fix: one more thing', 'c', ['js/app/renderer.js', 'tests/x.test.js']),
    ],
  });
  assert.equal(v.ok, false);
  assert.equal(v.bump, 'b');
  assert.deepEqual(
    v.after.map((x) => x.sha),
    ['c']
  );
  assert.deepEqual(v.after[0].codeFiles, ['js/app/renderer.js']);
  assert.match(v.reason, /change code after the release bump/);
});

test('a docs commit after the bump passes', () => {
  // (2027-01-01, Main) THE DIRECTION THE OLD RULE GOT WRONG. This repo releases several
  // times a day with notes and records in between; "docs included" made every such push a
  // refusal. A release note after 5.17.418 does not make 5.17.418 untrue.
  const v = judgeOrder({
    commits: [
      c('release: 5.17.340 - a fix', 'b'),
      c('docs: the release notes', 'c', ['docs/RELEASES.md', 'docs/VERDICTS.md']),
      c('test: a guard', 'd', ['tests/verdict-record.test.js']),
    ],
  });
  assert.equal(v.ok, true);
  assert.equal(v.bump, 'b');
  assert.match(v.reason, /none of them changes code/);
});

test('a shell file, an html file and a css file all count as code', () => {
  const shellFiles = ['index.html', 'js/app.js', 'assets/css/layout.css'];
  assert.equal(isCodePath('js/views/mushafReader.js', []), true);
  assert.equal(isCodePath('assets/css/quran.css', []), true);
  assert.equal(isCodePath('index.html', []), true);
  assert.equal(isCodePath('sw.js', []), true);
  // A file that is not in a prefix but IS in the service worker's list is code too.
  assert.equal(isCodePath('data/manifest.json', shellFiles), false);
  assert.equal(isCodePath('data/manifest.json', ['data/manifest.json']), true);
  assert.equal(isCodePath('docs/RELEASES.md', shellFiles), false);
  assert.equal(isCodePath('tests/e2e/x.spec.js', shellFiles), false);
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

test('the script refuses code after a bump and passes docs after it', () => {
  // (v5.17.373) A helper that asserts the temp repo is really a temp repo
  // before anything is written: three commits once landed in the working clone
  // from a run of this test.
  const repo = initTempRepo('release-order-');
  const { dir, env, git } = repo;
  const script = new URL('../scripts/release-order-guard.mjs', import.meta.url).pathname;
  const run = () => {
    try {
      execFileSync('node', [script, '--from', before, '--to', 'HEAD'], {
        cwd: dir,
        env,
        stdio: 'pipe',
      });
      return 0;
    } catch (err) {
      return err.status;
    }
  };
  let before = '';
  try {
    repo.write('a.txt', 'one\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'fix: before the bump']);
    before = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: dir,
      env,
      encoding: 'utf8',
    }).trim();
    repo.write('b.txt', 'two\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'release: 5.17.340 - a fix']);
    assert.equal(run(), 0, 'the bump is the tip');

    // A docs commit after the bump: still fine. Flat paths only - the fixture writes
    // files, not directories, and a nested path would fail the write rather than the rule.
    repo.write('NOTES.md', '# Releases\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'docs: the release notes']);
    assert.equal(run(), 0, 'a docs commit after the bump is not a code change');

    // A code commit after the bump: refused.
    mkdirSync(join(dir, 'js'), { recursive: true });
    repo.write('js/renderer.js', '// changed\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'fix: one more thing']);
    assert.equal(run(), 1, 'code after the bump is the violation');

    // And the shell: an html file counts too, even with no sw.js in the repo.
    repo.write('index.html', '<!doctype html>\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'fix: the shell']);
    assert.equal(run(), 1, 'an html file after the bump is code');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
