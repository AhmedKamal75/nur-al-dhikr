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
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { judgeOrder, RELEASE_SUBJECT } from '../scripts/release-order-guard.mjs';
import { initTempRepo } from './helpers/git-fixture.mjs';

const c = (subject, sha = subject, extra = {}) => ({ sha, subject, ...extra });
// A bump is a commit where sw.js's version moved. The subject is a label; this is the fact.
const bump = (sha, subject = 'release: 9.9.9 - a fix', files = ['sw.js', 'package.json']) =>
  c(subject, sha, { versionMoved: true, files });
const work = (sha, subject = 'fix: a tap', files = ['js/app.js']) =>
  c(subject, sha, { versionMoved: false, files });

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
  const v = judgeOrder({ commits: [work('a'), bump('b', REAL_RELEASE_SUBJECT)] });
  assert.equal(v.ok, true);
  assert.match(v.reason, /the bump is the tip/);
});

test('a commit after the bump fails and names it', () => {
  const v = judgeOrder({
    commits: [bump('b', REAL_RELEASE_SUBJECT), work('c', 'fix: one more thing')],
  });
  assert.equal(v.ok, false);
  assert.equal(v.bump, 'b');
  assert.deepEqual(
    v.after.map((x) => x.sha),
    ['c']
  );
  assert.match(v.reason, /carry more than the record/);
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
      bump('a', 'release: 5.17.339 - old'),
      work('b', 'fix: between'),
      bump('d', 'release: 5.17.340 - new'),
    ],
  });
  assert.equal(v.ok, true);
  assert.equal(v.bump, 'd');
});

test('the script exits 0 for a record tail and 1 for a work tail', () => {
  // (v5.17.373) A helper that asserts the temp repo is really a temp repo before anything is
  // written: three commits once landed in the working clone from a run of this test.
  const repo = initTempRepo('release-order-');
  const { dir, env, git } = repo;
  const script = new URL('../scripts/release-order-guard.mjs', import.meta.url).pathname;
  const run = () => {
    const r = spawnSync(process.execPath, [script, '--from', before, '--to', 'HEAD'], {
      cwd: dir,
      env,
      encoding: 'utf8',
    });
    return { code: r.status, out: `${r.stdout}${r.stderr}` };
  };
  let before = '';
  try {
    mkdirSync(join(dir, 'docs'), { recursive: true });
    mkdirSync(join(dir, 'js'), { recursive: true });
    repo.write('sw.js', "const VERSION = 'nur-al-dhikr-v9.9.8';\n");
    repo.write('docs/VERDICTS.md', '# Verdicts received\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'base']);
    before = git(['rev-parse', 'HEAD']).trim();

    // the bump, at the tip: pass
    repo.write('sw.js', "const VERSION = 'nur-al-dhikr-v9.9.9';\n");
    git(['add', '.']);
    git(['commit', '-q', '-m', 'release: 9.9.9 - a fix']);
    assert.equal(run().code, 0, 'the bump at the tip must pass');

    // the record commit on top: still pass - it is the only shape this repo can make
    repo.write(
      'docs/VERDICTS.md',
      '# Verdicts received\n\n| id | head | YES | Main | 2027-01-01 |\n'
    );
    git(['add', '.']);
    git(['commit', '-q', '-m', 'docs: the verdict']);
    const record = run();
    assert.equal(record.code, 0, `a record commit on top must pass; got: ${record.out}`);
    assert.match(record.out, /record commit\(s\) follow the release bump/);

    // a work commit on top: refuse, and name what it carried
    repo.write('js/app.js', '// a change\n');
    git(['add', '.']);
    git(['commit', '-q', '-m', 'fix: one more thing']);
    const work = run();
    assert.equal(work.code, 1, 'a work commit after the bump must be refused');
    assert.match(work.out, /js\/app\.js/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
