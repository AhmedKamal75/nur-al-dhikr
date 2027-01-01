#!/usr/bin/env node
/**
 * scripts/release-order-guard.mjs — the release bump must be the tip.
 *
 * A branch that gains a commit after its bump has two trees: the one the
 * version number declares and the one that will be tested and merged. The
 * gate cannot tell them apart, so the run goes red somewhere unrelated an
 * hour later. This says it in seconds, by name.
 *
 * Usage:
 *   node scripts/release-order-guard.mjs --from <ref> --to <ref>
 *
 * Exit 0: pass (no bump in the range, or the bump is the last commit).
 * Exit 1: violation — commits follow the bump. Lists them, and names the range they were
 * counted in, because the same commit count means different things for different ranges: the
 * 5.17.420 bump sits on a branch that was merged, so "--from 9dba9647 --to 16a783b2" is 15 and
 * "--from 9dba9647 --to c4cdf364" is 16 for the same repository. A count printed without its
 * range reads as a fact about the tree when it is a fact about the invocation.
 * Exit 2: usage or git error.
 *
 * The rule is about ORDER, not about which files are shipped: the bump
 * commit is the declaration that this tree is the release, so anything
 * after it makes the declaration untrue, docs included. The fix is one
 * command either way — squash the later commit into the bump, or move the
 * bump to the tip.
 *
 * WHAT MUST NOT BE MEASURED: GitHub's merge ref (`refs/pull/N/merge`). It is a
 * synthetic merge commit built on top of the branch, so on a pull request the
 * bump is never the tip and this guard fails on a commit nobody wrote — the
 * 5.17.340 PR run did exactly that, red in preflight, while the same bytes
 * passed on the dispatch. Measure the branch's own head, or check that head
 * out; a guard that is red for a structural reason stops being a signal.
 *
 * THE SUBJECT FORM IS THE REPOSITORY'S, NOT THE AUTHOR'S. The first version of
 * this pattern was `/^release\s+\d/`, which is how a release commit looks in a
 * book. Every release in this repository is written `release: 5.17.420 - ...`
 * — the colon form that `scripts/verdict-gate.mjs:101` also keys on — so the
 * pattern matched nothing, `judgeOrder` answered "no release bump in the
 * range" every time, and the guard passed on exactly the shape it exists to
 * refuse. tests/release-order-guard.test.js now takes its subjects from real
 * commits in this history rather than from a fixture somebody typed.
 */
import { execFileSync } from 'node:child_process';

/** A release bump's subject, as every release commit in this repo is written. */
export const RELEASE_SUBJECT = /^release:\s+\d+\.\d+\.\d+\b/i;

/**
 * Pure verdict over a range, so the rule can be tested without a git repo.
 * @param {{commits: {sha: string, subject: string}[]}} range oldest first
 * @returns {{ok: boolean, reason: string, bump?: string, after?: {sha: string, subject: string}[]}}
 */
export function judgeOrder({ commits }) {
  if (!Array.isArray(commits) || commits.length === 0) {
    return { ok: true, reason: 'empty range' };
  }
  const bumps = commits
    .map((c, i) => (RELEASE_SUBJECT.test(c.subject) ? i : -1))
    .filter((i) => i >= 0);
  if (bumps.length === 0) return { ok: true, reason: 'no release bump in the range' };
  const at = bumps[bumps.length - 1];
  const after = commits.slice(at + 1);
  if (after.length === 0) {
    return { ok: true, reason: 'the bump is the tip', bump: commits[at].sha };
  }
  return {
    ok: false,
    reason: `${after.length} commit(s) follow the release bump`,
    bump: commits[at].sha,
    after,
  };
}

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

function main(argv) {
  const arg = (name) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : null;
  };
  const from = arg('--from');
  const to = arg('--to') || 'HEAD';
  if (!from) {
    console.error('usage: node scripts/release-order-guard.mjs --from <ref> [--to <ref>]');
    process.exit(2);
  }
  let commits;
  try {
    const raw = git(['log', '--reverse', '--format=%H%x09%s', `${from}..${to}`]);
    commits = raw
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [sha, ...rest] = line.split('\t');
        return { sha, subject: rest.join('\t') };
      });
  } catch {
    console.error(`release-order-guard: cannot read the range ${from}..${to}`);
    process.exit(2);
  }
  const verdict = judgeOrder({ commits });
  if (verdict.ok) {
    console.log(`release-order-guard: ok (${verdict.reason})`);
    process.exit(0);
  }
  console.error(`release-order-guard: ${verdict.reason} in ${from}..${to}`);
  console.error(`  bump: ${verdict.bump}`);
  for (const c of verdict.after) console.error(`  after: ${c.sha.slice(0, 8)} ${c.subject}`);
  console.error('  fix: squash the later commit into the bump, or move the bump to the tip.');
  process.exit(1);
}

const isMain = process.argv[1] && process.argv[1].endsWith('release-order-guard.mjs');
if (isMain) main(process.argv.slice(2));
