#!/usr/bin/env node
/**
 * scripts/bare-sync-check.mjs — the bare clone's main must be the main under test.
 *
 * (2027-01-01, Main) A TEST THAT CLONES THE BARE REPOSITORY MEASURES WHATEVER ITS MAIN IS, AND IT
 * FAILED SILENTLY. /home/sandbox/nur-al-dhikr was nine commits behind GitHub's main because every
 * push that day went to GitHub from a worktree and never through the bare clone. A test cloned it,
 * built a merge against that tree, and reported a rule as broken when the rule was fine - the test
 * was measuring a tree from before the change. It cost a debugging pass to find, and it silently
 * invalidates anybody else's evidence too.
 *
 *   node scripts/bare-sync-check.mjs [--bare <path>]
 *
 * Exit 0: the bare main and origin/main agree, or there is no bare clone to compare.
 * Exit 1: they disagree - both shas are printed, because the whole point is which two trees.
 */
import { execFileSync } from 'node:child_process';

/**
 * @param {string} bareMain sha of the bare clone's main, or '' when it has none
 * @param {string} upstreamMain sha of origin/main, or '' when it has none
 * @returns {{ok: boolean, why: string}}
 */
export function compareMains(bareMain, upstreamMain) {
  if (!bareMain && !upstreamMain)
    return { ok: true, why: 'neither repository has a main to compare' };
  if (!bareMain)
    return { ok: false, why: `the bare clone has no main; origin/main is ${upstreamMain}` };
  if (!upstreamMain)
    return { ok: false, why: `origin/main is unreadable; the bare clone's main is ${bareMain}` };
  if (bareMain === upstreamMain) return { ok: true, why: `both at ${bareMain}` };
  return {
    ok: false,
    why: `the bare clone's main is ${bareMain} and origin/main is ${upstreamMain} - a test that clones the bare repository would measure the older tree`,
  };
}

function git(args, opts = {}) {
  return execFileSync('git', args, { encoding: 'utf8', ...opts }).trim();
}

function main(argv) {
  const i = argv.indexOf('--bare');
  // The clone to check is the one this repository lives in: its common git dir is the bare clone the
  // worktrees share. --bare overrides for the case where you are checking someone else's.
  let bare = i >= 0 && argv[i + 1] ? argv[i + 1] : '';
  if (!bare) {
    try {
      bare = git(['rev-parse', '--path-format=absolute', '--git-common-dir']);
    } catch {
      bare = '';
    }
  }
  let bareMain = '';
  let upstreamMain = '';
  try {
    bareMain = git(['--git-dir', bare, 'rev-parse', 'main']);
  } catch {
    console.log(`bare-sync-check: no bare clone at ${bare}; nothing to compare`);
    process.exit(0);
  }
  try {
    upstreamMain = git(['rev-parse', 'origin/main']);
  } catch {
    upstreamMain = '';
  }
  const verdict = compareMains(bareMain, upstreamMain);
  if (verdict.ok) {
    console.log(`bare-sync-check: ok (${verdict.why})`);
    process.exit(0);
  }
  console.error(`bare-sync-check: ${verdict.why}`);
  console.error(`  bare:     ${bareMain || '(none)'}`);
  console.error(`  upstream: ${upstreamMain || '(none)'}`);
  console.error(
    '  fix: git --git-dir <bare> fetch origin main:main   (or clone fresh before testing)'
  );
  process.exit(1);
}

const isMain = process.argv[1] && process.argv[1].endsWith('bare-sync-check.mjs');
if (isMain) main(process.argv.slice(2));
