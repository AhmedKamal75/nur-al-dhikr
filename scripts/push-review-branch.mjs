#!/usr/bin/env node
/**
 * Publish a head to origin, and print its sha only after origin lists it.
 *
 * Three times on 30 Dec a head was named to Main and to the reviewer while it
 * existed only in the working clone: `306115b0` among them. Each one cost a
 * round trip and the reviewer's time, and none of the mistakes was visible
 * from inside the clone, because a commit that exists locally looks exactly
 * like a commit that exists on origin.
 *
 * So the sha is not reported by this script until `git ls-remote --heads
 * origin` answers with it. A push that is rejected, silently skipped, or
 * landed on a different ref prints nothing and exits non-zero.
 *
 * Usage:
 *   node scripts/push-review-branch.mjs                # push to review/<version>
 *   node scripts/push-review-branch.mjs <branch>       # push to <branch>
 *   node scripts/push-review-branch.mjs --verify <sha> [branch]
 *                                                      # ask origin only
 */

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const git = (args) =>
  execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();

const heads = () => git(['ls-remote', '--heads', 'origin']);

/** The tip of `branch`, or null. */
const tipOf = (branch) => {
  const line = heads()
    .split('\n')
    .find((l) => l.endsWith(`\trefs/heads/${branch}`));
  return line ? line.split('\t')[0] : null;
};

/** Whether origin lists `sha` as the tip of `branch` (or of any head). */
const reachable = (sha, branch) => {
  const lines = heads().split('\n');
  return lines.some(
    (l) => l.startsWith(sha) && (branch ? l.endsWith(`\trefs/heads/${branch}`) : true)
  );
};

const args = process.argv.slice(2);
const version = JSON.parse(readFileSync(`${ROOT}package.json`, 'utf8')).version;

if (args[0] === '--verify') {
  const sha = args[1];
  const branch = args[2] || null;
  if (!sha) {
    console.error('push-review-branch: --verify needs a sha.');
    process.exit(2);
  }
  if (!reachable(sha, branch)) {
    console.error(
      `push-review-branch: origin does not list ${sha}${branch ? ` as ${branch}` : ''}.` +
        ' Do not name this head to anyone.'
    );
    process.exit(1);
  }
  console.log(`push-review-branch: origin lists ${sha}${branch ? ` as ${branch}` : ''}.`);
  process.exit(0);
}

const branch = args[0] || `review/${version}`;
const sha = git(['rev-parse', 'HEAD']);

if (tipOf(branch) === sha) {
  console.log(`push-review-branch: ${branch} already at ${sha} on origin.`);
  console.log(sha);
  process.exit(0);
}

try {
  execFileSync('git', ['push', 'origin', `HEAD:refs/heads/${branch}`], {
    cwd: ROOT,
    stdio: ['ignore', 'inherit', 'inherit'],
  });
} catch {
  console.error(`push-review-branch: the push to ${branch} failed. Nothing to name.`);
  process.exit(1);
}

if (!reachable(sha, branch)) {
  console.error(
    `push-review-branch: the push returned success but origin does not list ${sha} as ${branch}.` +
      ' Do not name this head to anyone.'
  );
  process.exit(1);
}

console.log(`push-review-branch: origin lists ${sha} as ${branch}.`);
console.log(sha);
