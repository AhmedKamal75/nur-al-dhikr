/**
 * tests/prepush-hook.test.js — (v5.17.347) the push path runs the full check.
 *
 * Two commits reached a dispatched gate on a targeted local run on 2026-12-26
 * and the gate came back red on a stale agent map and on a spec that hardcoded
 * a control the change had correctly removed. Both were reachable in 85
 * seconds. The mechanism already existed (`check:prepush`); nothing put it in
 * the path. This guards the path, not the intention: the hook exists, it runs
 * that script, it can refuse, and the RUNBOOK says so.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const hook = readFileSync(join(ROOT, 'scripts/pre-push.sh'), 'utf8');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

describe('the push path runs the full local check', () => {
  test('the hook runs check:prepush and can refuse the push', () => {
    assert.match(hook, /npm run --silent check:prepush/, 'it runs the full check');
    assert.match(hook, /exit 1/, 'it can refuse');
    assert.ok(
      !/exit 0\s*$/m.test(hook.split('SKIP_PREPUSH')[0]),
      'no early success before the check'
    );
  });

  test('the hook is executable and installed by one command', () => {
    const mode = statSync(join(ROOT, 'scripts/pre-push.sh')).mode;
    assert.ok(mode & 0o111, 'executable');
    // (v5.17.372) `.git/hooks` is wrong in a worktree, where .git is a file
    // pointing at the real git dir. The old form failed with "Not a directory"
    // and the hook was never installed - which is how three releases reached
    // main with no push-path check at all.
    assert.match(
      pkg.scripts['hooks:install'],
      /git rev-parse --git-common-dir/,
      'install where git actually keeps its hooks, worktree or not'
    );
  });

  test('check:prepush is the full check, not a subset', () => {
    assert.match(pkg.scripts['check:prepush'], /check:prepush|npm run check/);
    assert.match(pkg.scripts['check:prepush'], /e2e/);
    assert.match(pkg.scripts['check'], /npm test/);
  });

  test('the RUNBOOK tells the next person to install it', () => {
    const runbook = readFileSync(join(ROOT, 'docs/RUNBOOK.md'), 'utf8');
    assert.match(runbook, /npm run hooks:install/);
    assert.match(runbook, /SKIP_PREPUSH=1/);
  });
});
