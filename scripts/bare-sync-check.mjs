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
  // A probe that fails is a fact this script reports itself, so git's own "fatal:" line for it is
  // noise: it printed "fatal: not a git repository" and "fatal: Needed a single revision" on runs
  // that were, by this check's rules, clean. The verdict is the sentence below, not the subprocess.
  return execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    ...opts,
  }).trim();
}

/**
 * The git dir behind a path, bare or not, or '' when the path is not a repository.
 *
 * `git --git-dir <path>` is only right for a bare repository: for an ordinary clone or a worktree
 * root the git dir is <path>/.git, so the old check called a perfectly good clone "not a
 * repository" and returned a clean result about a repository it never opened. `-C <path>` asks git
 * to work out which kind of thing the path is, which is the question being asked.
 */
function gitDirFor(path) {
  try {
    return git(['-C', path, 'rev-parse', '--absolute-git-dir']);
  } catch {
    return '';
  }
}

/** origin/main as seen from the current directory, or '' when there is none. */
function upstreamFromCwd() {
  try {
    return git(['rev-parse', 'origin/main']);
  } catch {
    return '';
  }
}

/** origin/main as seen from the repository under check, or '' when it has none. */
function upstreamFromRepo(path) {
  try {
    return git(['-C', path, 'rev-parse', 'origin/main']);
  } catch {
    return '';
  }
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
  if (!bare) {
    console.log('bare-sync-check: this checkout has no common git dir; nothing to compare');
    process.exit(0);
  }
  const gitDir = gitDirFor(bare);
  if (!gitDir) {
    console.log(`bare-sync-check: no repository at ${bare}; nothing to compare`);
    process.exit(0);
  }
  let bareMain = '';
  try {
    bareMain = git(['--git-dir', gitDir, 'rev-parse', '--verify', '--quiet', 'main']);
  } catch {
    // One sentence covered two different worlds: a path that is not a repository, and a clone that
    // is one with no main. Both were reported as "no bare clone at <path>", which was false in the
    // second case - a tool asserting something about a subject it had not looked at.
    console.log(`bare-sync-check: no local main in ${bare}; nothing to compare`);
    process.exit(0);
  }
  // The comparator is the current directory's origin/main when there is one - that is the real
  // upstream - and the repository under check's own origin/main when the cwd is not a repository.
  // Reading only the cwd meant `--bare <someone else's clone>` run from anywhere else exited 1 for
  // the absence of a comparator rather than for a disagreement, which is a true-sounding sentence
  // about the wrong subject.
  let upstreamMain = upstreamFromCwd();
  if (!upstreamMain) upstreamMain = upstreamFromRepo(bare);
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
