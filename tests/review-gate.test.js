/**
 * tests/review-gate.test.js — (v5.17.372) a release is read before it ships.
 *
 * Three releases in a row went to main before Main had relayed the reviewer's
 * verdict on the head being pushed: 5.17.368, 5.17.370 and 5.17.371, the last
 * one twenty minutes after the rule was written in plain words. Each time the
 * fix was a sentence in a message, and a sentence does not survive a run
 * ending. This pins the mechanism that replaced the sentence, so that removing
 * it is a failing test rather than a quiet edit:
 *
 *   - the hook refuses a push to main whose head has no review marker;
 *   - the marker path is the full head hash, so a marker cannot be reused for a
 *     different commit;
 *   - only scripts/review-marker.mjs writes one, and it refuses an empty
 *     verdict, so "reviewed" cannot mean "an agent touched a file".
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const hook = readFileSync(join(ROOT, 'scripts/pre-push.sh'), 'utf8');

describe('a push to main needs a reviewer marker for the exact head', () => {
  test('the hook reads the refs on stdin and looks for .review/<head>', () => {
    assert.match(hook, /refs=\$\(cat\)/, 'it reads the refs git sends on stdin');
    assert.match(hook, /refs\/heads\/main/, 'it knows which pushes reach main');
    assert.match(hook, /\.review\/\$local_sha/, 'the marker is named for the head being pushed');
    assert.match(hook, /no review marker/, 'and it says why it refused');
  });

  test('the refusal happens before the heavy local check', () => {
    assert.ok(
      hook.indexOf('blocked=1') < hook.indexOf('npm run --silent check:prepush'),
      'a missing marker is decided before the check runs, not after'
    );
  });

  test('SKIP_PREPUSH does not open the review gate', () => {
    assert.match(hook, /SKIP_PREPUSH does not open the review gate/);
    // The gate must be decided before the SKIP_PREPUSH branch is reached.
    assert.ok(hook.indexOf('blocked=1') < hook.indexOf('SKIP_PREPUSH is set'));
  });

  test('the push command itself refuses, because hooks are off in this sandbox', () => {
    // GIT_CONFIG_PARAMETERS carries core.hookspath=/dev/null here, so the hook
    // never runs for a push made from this box. The guard that can run is the
    // command, and it must carry the same refusal.
    const script = readFileSync(join(ROOT, 'scripts/push-reviewed.mjs'), 'utf8');
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    assert.equal(pkg.scripts['push:reviewed'], 'node scripts/push-reviewed.mjs');
    assert.match(script, /has no review marker/, 'it refuses without a marker');
    assert.match(script, /core\.hooksPath=/, 'and it turns the hook back on for the push');
    assert.match(script, /origin\/main differ/, 'and it verifies the push landed');
  });

  test('a second write is refused, so a verdict cannot be replaced quietly', () => {
    const dir = mkdtempSync(join(tmpdir(), 'review-gate-'));
    const write = (verdict, extra = []) =>
      execFileSync(
        'node',
        ['scripts/review-marker.mjs', '--verdict', verdict, '--relayed-by', 'test', ...extra],
        {
          cwd: ROOT,
          encoding: 'utf8',
          env: { ...process.env, REVIEW_DIR: dir },
        }
      );
    write('reviewer: yes');
    let refused = false;
    try {
      write('test: reviewed');
    } catch {
      refused = true;
    }
    assert.ok(refused, 'the second write is refused');
    assert.match(write('reviewer: yes, again', ['--force']), /wrote/);
  });

  test("a verdict with no relayed-by is refused: the verdict is not the agent's to write", () => {
    const dir = mkdtempSync(join(tmpdir(), 'review-gate-'));
    let failed = false;
    try {
      execFileSync('node', ['scripts/review-marker.mjs', '--verdict', 'looks fine to me'], {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: 'pipe',
        env: { ...process.env, REVIEW_DIR: dir },
      });
    } catch {
      failed = true;
    }
    assert.ok(failed, 'no relayed-by, no marker');
  });

  test('the marker writer refuses an empty verdict', () => {
    const dir = mkdtempSync(join(tmpdir(), 'review-gate-'));
    let failed = false;
    try {
      execFileSync('node', ['scripts/review-marker.mjs'], {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: 'pipe',
        env: { ...process.env, REVIEW_DIR: dir },
      });
    } catch {
      failed = true;
    }
    assert.ok(failed, 'no verdict, no marker');
  });

  test('the marker writer records the verdict for HEAD', () => {
    // A temp directory, like the test above: a suite that writes to .review/
    // can replace a reviewer's verdict with a test's own words, and on
    // 2026-12-27 it did.
    const dir = mkdtempSync(join(tmpdir(), 'review-gate-'));
    const headBefore = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: ROOT,
      encoding: 'utf8',
    }).trim();
    const before = existsSync(join(ROOT, '.review', headBefore))
      ? readFileSync(join(ROOT, '.review', headBefore), 'utf8')
      : null;
    const out = execFileSync(
      'node',
      ['scripts/review-marker.mjs', '--verdict', 'test: reviewed', '--relayed-by', 'test'],
      {
        env: { ...process.env, REVIEW_DIR: dir },
        cwd: ROOT,
        encoding: 'utf8',
      }
    );
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
    const path = join(dir, head);
    assert.ok(existsSync(path), 'the marker is named for the full head hash');
    assert.match(out, /may now be pushed/);
    assert.match(readFileSync(path, 'utf8'), /verdict: test: reviewed/);
    assert.match(
      readFileSync(path, 'utf8'),
      /relayed_by: test/,
      'the marker records who relayed the verdict, not only the verdict'
    );
    // Nothing in the repository: a test that writes a real marker is a review
    // nobody gave, and it can overwrite one that was. HEAD may already carry a
    // real marker, so the check is that it is unchanged, not that it is absent.
    const real = join(ROOT, '.review', head);
    assert.equal(
      existsSync(real) ? readFileSync(real, 'utf8') : null,
      before,
      'the test left the repository marker untouched'
    );
  });
});

describe('the full check is split into pieces, and each leaves proof', () => {
  test('the hook refuses a head with no proof for every piece', () => {
    assert.match(hook, /for piece in gate unit e2e-1/, 'all three pieces are required');
    assert.match(hook, /\.prepush\/\$local_sha\/\$piece/, 'the proof is per head and per piece');
    assert.match(hook, /has no proof for/, 'and it names what is missing');
  });

  test('a piece refuses a dirty tree, because a pass would be about other bytes', () => {
    const script = readFileSync(join(ROOT, 'scripts/prepush-proof.mjs'), 'utf8');
    assert.match(script, /status', '--porcelain'/, 'it looks at the tree');
    assert.match(script, /dirty/, 'and says why it will not record');
  });

  test('the pieces are the ones the check has always been', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    assert.match(pkg.scripts['check:gate'], /format:check/);
    assert.match(pkg.scripts['check:gate'], /manifest:check/);
    assert.match(pkg.scripts['check:gate'], /whats-new:check/);
    assert.equal(pkg.scripts['check:e2e'], 'playwright test --project=chromium');
    assert.match(
      readFileSync(join(ROOT, 'scripts/prepush-proof.mjs'), 'utf8'),
      /--shard=/,
      'e2e is sharded so a shard fits in one command'
    );
  });
});
