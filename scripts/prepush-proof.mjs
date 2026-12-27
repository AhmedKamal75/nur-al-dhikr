#!/usr/bin/env node
/**
 * scripts/prepush-proof.mjs — run one piece of the full check and record that it
 * passed for the head you are about to push.
 *
 * (v5.17.373) WHY THE CHECK IS SPLIT. `check:prepush` runs lint, format, the
 * manifest, the What's new data, the unit suite and e2e. On 2026-12-27 that was
 * one command that could not finish: a single command here is killed at two
 * minutes, so the push went out with SKIP_PREPUSH=1 and e2e had never run before
 * a push in this clone at all. That is the same shape as the review problem -
 * the check existed, and the path to a push went around it.
 *
 * So each piece runs on its own, and each writes a proof for the exact head:
 * .prepush/<head>/<piece>. scripts/pre-push.sh refuses a push to main unless all
 * three proofs exist for that head. A proof is for bytes: if the tree is dirty,
 * nothing is recorded, because the check would have been about different bytes
 * from the ones being pushed.
 *
 * Usage:
 *   node scripts/prepush-proof.mjs --piece gate   # lint, format, manifest, notes, changelog marker
 *   node scripts/prepush-proof.mjs --piece unit   # the unit suite
 *   node scripts/prepush-proof.mjs --piece e2e    # playwright
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PIECES = {
  gate: ['npm', ['run', '--silent', 'check:gate']],
  unit: ['npm', ['run', '--silent', 'test']],
  e2e: ['npx', ['playwright', 'test', '--project=chromium']],
};

const i = process.argv.indexOf('--piece');
const piece = i === -1 ? '' : (process.argv[i + 1] ?? '');
if (!PIECES[piece]) {
  console.error(`prepush-proof: --piece must be one of ${Object.keys(PIECES).join(', ')}.`);
  process.exit(1);
}

// e2e is the piece that does not fit in one command here, so it is sharded and
// each shard leaves its own proof. --shard 2/4 records e2e-2.
let name = piece;
let extra = [];
if (piece === 'e2e') {
  const j = process.argv.indexOf('--shard');
  const shard = j === -1 ? '1/1' : (process.argv[j + 1] ?? '');
  if (!/^[1-9]\d*\/[1-9]\d*$/.test(shard)) {
    console.error('prepush-proof: --piece e2e needs --shard i/n, e.g. --shard 1/4.');
    process.exit(1);
  }
  name = `e2e-${shard.split('/')[0]}`;
  extra = [`--shard=${shard}`];
  // The suite has killed this box twice at full parallelism; a worker count is
  // part of the run, not a detail.
  const w = process.argv.indexOf('--workers');
  if (w !== -1) extra.push(`--workers=${process.argv[w + 1]}`);
}

const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
const head = git(['rev-parse', 'HEAD']);
if (git(['status', '--porcelain'])) {
  console.error(
    'prepush-proof: the tree is dirty, so a pass would be about different bytes than the ones pushed.'
  );
  console.error('prepush-proof: commit first, then run the pieces.');
  process.exit(1);
}

const [cmd, args] = PIECES[piece];
console.error(`prepush-proof: ${name} for ${head}`);
try {
  execFileSync(cmd, [...args, ...extra], { cwd: ROOT, stdio: 'inherit' });
} catch {
  console.error(`prepush-proof: ${name} FAILED. Nothing recorded.`);
  process.exit(1);
}

const dir = join(ROOT, '.prepush', head);
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, name), `${new Date().toISOString()}\n`, 'utf8');
console.log(`prepush-proof: ${name} passed for ${head}`);
