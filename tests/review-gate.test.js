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
import { readFileSync, mkdtempSync, existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const hook = readFileSync(join(ROOT, 'scripts/pre-push.sh'), 'utf8');

describe('a push to main needs a reviewer marker for the exact head', () => {
  /**
   * (v5.17.373, reviewer G5) THE HOOK IS RUN, NOT READ.
   *
   * These tests used to assert the hook's source text with regexes. The
   * reviewer deleted `exit 1` from the refusal branch - so the gate printed
   * BLOCKED and let the push through - and all eleven tests still passed. A
   * test that reads the code it is testing is not a test; it is the same shape
   * as the sentence-pinning test and the allowlist that only held where the
   * author's state lived.
   */
  // SKIP_PREPUSH in every refusal case: without it, a hook that fails to refuse
  // goes on to run the whole local check, and the test hangs instead of failing.
  // With it, a hook that does not refuse exits 0 and the assertion fails in a
  // second, which is the difference between a test and a wait.
  const runHook = (refLine, env = { SKIP_PREPUSH: '1' }) => {
    try {
      const out = execFileSync('sh', [join(ROOT, 'scripts/pre-push.sh')], {
        cwd: ROOT,
        input: `${refLine}\n`,
        encoding: 'utf8',
        env: { ...process.env, ...env },
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      return { status: 0, output: out };
    } catch (err) {
      return { status: err.status, output: `${err.stdout ?? ''}${err.stderr ?? ''}` };
    }
  };

  test('the hook refuses a push to main with no marker, and exits 1', () => {
    const sha = 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef';
    const result = runHook(
      `refs/heads/x ${sha} refs/heads/main 0000000000000000000000000000000000000000`
    );
    assert.equal(result.status, 1, 'a refused push must fail the hook, not just say so');
    assert.match(result.output, /BLOCKED/);
    assert.match(result.output, /no review marker/);
  });

  test('the marker is the only per-head record the hook reads (5.17.385)', () => {
    // v5.17.373 required proof files in .prepush/<head>/<piece>. They were never
    // produced on the path that actually pushes - push:reviewed ran the marker
    // check and the verdict gate and nothing else - so the proofs went, and the
    // fast leg inside push:reviewed replaced them. A stray .prepush directory
    // must therefore change nothing.
    const sha = 'deadbeefdeadbeefdeadbeefdeadbeefdeadbee1';
    const dir = join(ROOT, '.prepush', sha);
    mkdirSync(dir, { recursive: true });
    try {
      for (const piece of ['gate', 'unit', 'e2e-1', 'e2e-2', 'e2e-3', 'e2e-4']) {
        writeFileSync(join(dir, piece), `head: ${sha}\nexit: 0\n`);
      }
      const result = runHook(
        `refs/heads/x ${sha} refs/heads/main 0000000000000000000000000000000000000000`
      );
      assert.equal(result.status, 1, 'proofs do not stand in for a review marker');
      assert.match(result.output, /no review marker/);
      assert.doesNotMatch(result.output, /has no proof for/, 'the proof requirement is gone');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('the hook does not gate a push that is not to main', () => {
    const result = runHook(
      'refs/heads/x deadbeefdeadbeefdeadbeefdeadbeefdeadbee2 refs/heads/review/1 0'.repeat(1),
      {
        SKIP_PREPUSH: '1',
      }
    );
    assert.equal(result.status, 0, 'a branch push is not a release');
  });

  test('a second write is refused, so a verdict cannot be replaced quietly', () => {
    const dir = mkdtempSync(join(tmpdir(), 'review-gate-'));
    const write = (verdict, extra = []) =>
      execFileSync(
        'node',
        [
          'scripts/review-marker.mjs',
          '--verdict',
          verdict,
          '--relayed-by',
          'test',
          '--verdict-id',
          'agentmsg-01MAWXJ7DF73JQ5JWYJKJSC15J',
          ...extra,
        ],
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
      execFileSync(
        'node',
        [
          'scripts/review-marker.mjs',
          '--verdict',
          'looks fine to me',
          '--verdict-id',
          'agentmsg-01MAWXJ7DF73JQ5JWYJKJSC15J',
        ],
        {
          cwd: ROOT,
          encoding: 'utf8',
          stdio: 'pipe',
          env: { ...process.env, REVIEW_DIR: dir },
        }
      );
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
      [
        'scripts/review-marker.mjs',
        '--verdict',
        'test: reviewed',
        '--relayed-by',
        'test',
        '--verdict-id',
        'agentmsg-01MAWXJ7DF73JQ5JWYJKJSC15J',
      ],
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

describe('the fast leg replaced the per-piece proofs (5.17.385)', () => {
  test('the hook no longer asks for proofs', () => {
    assert.doesNotMatch(hook, /\.prepush/, 'the hook does not read proof files');
    assert.doesNotMatch(hook, /has no proof for/, 'and it does not name a missing one');
  });

  test('the proof script and its npm script are gone, so nothing references the path', () => {
    assert.equal(existsSync(join(ROOT, 'scripts/prepush-proof.mjs')), false);
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    assert.equal(pkg.scripts['prepush:piece'], undefined);
  });

  test('the checks themselves did not shrink with the proofs', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    assert.match(pkg.scripts['check:gate'], /format:check/);
    assert.match(pkg.scripts['check:gate'], /manifest:check/);
    assert.match(pkg.scripts['check:gate'], /whats-new:check/);
    assert.equal(pkg.scripts['check:e2e'], 'playwright test --project=chromium');
    // the fast leg that now blocks a release push
    assert.match(pkg.scripts['check:fast'], /lint/);
    assert.match(pkg.scripts['check:fast'], /format:check/);
    assert.match(pkg.scripts['check:fast'], /test/);
  });
});
