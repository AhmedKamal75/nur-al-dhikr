#!/usr/bin/env node
/**
 * scripts/review-marker.mjs — write the marker that lets a head be pushed.
 *
 * (v5.17.372) scripts/pre-push.sh refuses a push to main unless .review/<head>
 * exists. This is the only thing that writes one, and it exists so that writing
 * it is one deliberate command with the verdict in it rather than a `touch` an
 * agent can talk itself into.
 *
 * WHO RUNS IT: the reviewer's verdict reaches the agent through Main. The agent
 * writes the marker after that relay - not on its own judgement that the diff
 * looks fine, which is exactly the judgement that shipped 5.17.368, 5.17.370 and
 * 5.17.371 unread.
 *
 * Usage:
 *   node scripts/review-marker.mjs --verdict "Reviewed 5.17.371: no findings." [--head <sha>]
 *
 * The file is .review/<full sha>, gitignored: a marker committed to the repo
 * would need a reviewed push to land, and the gate could never open the first
 * time.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? '' : (process.argv[i + 1] ?? '');
}

const verdict = arg('verdict').trim();
const relayedBy = arg('relayed-by').trim();
const verdictId = arg('verdict-id').trim();
if (!/^[a-z]+-[A-Za-z0-9]{10,}$/.test(verdictId)) {
  console.error(
    "review-marker: a marker records the reviewer's message id, so the verdict can be looked up."
  );
  console.error(
    'review-marker: pass --verdict-id "<the id of the message the verdict arrived in>".'
  );
  console.error(
    'review-marker: it must look like a message id (agentmsg-..., chatmsg-...), because an'
  );
  console.error('review-marker: anchor an agent types and the tool discards is not an anchor.');
  process.exit(1);
}
if (!relayedBy) {
  console.error(
    'review-marker: a marker records who relayed the verdict. Pass --relayed-by "<who>".'
  );
  console.error("review-marker: the verdict is the reviewer's text, passed through unchanged;");
  console.error(
    'review-marker: an agent composing its own verdict is what let "test: reviewed" in.'
  );
  process.exit(1);
}
if (!verdict) {
  console.error(
    'review-marker: a marker needs the verdict it records. Pass --verdict "<what the reviewer said>".'
  );
  console.error('review-marker: there is no way to write an empty one, on purpose.');
  process.exit(1);
}

const head =
  arg('head').trim() ||
  execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
if (!/^[0-9a-f]{40}$/.test(head)) {
  console.error(`review-marker: "${head}" is not a full commit hash.`);
  process.exit(1);
}

const dir = process.env.REVIEW_DIR || join(ROOT, '.review');
mkdirSync(dir, { recursive: true });
const path = join(dir, head);
// A marker is a record of what the reviewer said about this head. Overwriting
// one silently would let a later, weaker verdict replace a stronger one - and
// on 2026-12-27 a test that wrote to the real directory did exactly that,
// replacing the reviewer's verdict with "test: reviewed". So a second write
// needs --force, which is a visible thing to type.
if (existsSync(path) && !process.argv.includes('--force')) {
  console.error(`review-marker: ${path} already exists and records a verdict:`);
  console.error(`  ${readFileSync(path, 'utf8').split('\n')[1] ?? ''}`);
  console.error('review-marker: not overwriting it. Pass --force to replace it deliberately.');
  process.exit(1);
}
const when = new Date().toISOString();
writeFileSync(
  path,
  `head: ${head}\nverdict: ${verdict}\nverdict_id: ${verdictId}\nrelayed_by: ${relayedBy}\nwritten: ${when}\n`,
  'utf8'
);
console.log(`review-marker: wrote ${path}`);
console.log(`review-marker: ${head} may now be pushed to main.`);
