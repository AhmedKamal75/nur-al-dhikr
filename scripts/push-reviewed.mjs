#!/usr/bin/env node
/**
 * scripts/push-reviewed.mjs — the only sanctioned way to push main.
 *
 * (v5.17.372) WHY THIS EXISTS AND NOT JUST THE HOOK. scripts/pre-push.sh now
 * refuses a push to main whose head has no review marker, and that hook is the
 * right place for the rule. But in this sandbox git hooks are switched off
 * globally - GIT_CONFIG_PARAMETERS carries core.hookspath=/dev/null - so a hook
 * alone is inert exactly where the pushes are made. A guard that cannot run is
 * the same as the sentence in a message it replaced.
 *
 * So this script is the path: it refuses without a marker, and it hands git a
 * hooks path that exists so the full local check runs too. `git push` typed by
 * hand still bypasses both, and that is reported, not hidden - but the command
 * written down for pushing is this one, and it cannot be talked past.
 *
 *   node scripts/review-marker.mjs --verdict "<the reviewer's verdict>"   # once per head
 *   npm run push:reviewed
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const git = (args, opts = {}) =>
  execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', ...opts }).trim();

const head = git(['rev-parse', 'HEAD']);
const marker = join(ROOT, '.review', head);

if (!existsSync(marker) || !readFileSync(marker, 'utf8').includes('verdict:')) {
  console.error(`push-reviewed: BLOCKED. ${head} has no review marker.`);
  console.error('push-reviewed: nothing was pushed.');
  console.error(
    "push-reviewed: the marker is written after the reviewer's verdict on this exact head has been relayed:"
  );
  console.error('push-reviewed:   node scripts/review-marker.mjs --verdict "<the verdict>"');
  process.exit(1);
}

const verdict = readFileSync(marker, 'utf8')
  .split('\n')
  .find((line) => line.startsWith('verdict:'))
  .slice('verdict:'.length)
  .trim();
console.error(`push-reviewed: ${head} was reviewed - ${verdict}`);

const hooks = join(git(['rev-parse', '--git-common-dir']), 'hooks');
try {
  execFileSync('git', ['-c', `core.hooksPath=${hooks}`, 'push', 'origin', 'HEAD:main'], {
    cwd: ROOT,
    stdio: 'inherit',
  });
} catch {
  console.error('push-reviewed: the push did not go through.');
  process.exit(1);
}

const local = git(['rev-parse', 'HEAD']);
const remote = git(['rev-parse', 'origin/main']);
console.log(`push-reviewed: HEAD      ${local}`);
console.log(`push-reviewed: origin/main ${remote}`);
if (local !== remote) {
  console.error('push-reviewed: HEAD and origin/main differ. The push did not land.');
  process.exit(1);
}
console.log('push-reviewed: pushed and verified.');
