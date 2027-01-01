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

/**
 * (2027-01-01, Main) RELEASE_SUBJECT IS GONE, AND THE DAY IS WHY. judgeOrder decides by the version
 * move and no longer reads a subject pattern, so the export was a label nothing decided by - kept
 * alive only by the two tests that asserted on it. That is the same shape as the morning's fault,
 * one level up: the guard passed on everything because a pattern that matched nothing was still
 * treated as the rule. The shape a release subject takes here is `release: <version> - <words>`,
 * which scripts/verdict-gate.mjs still keys on for its own purposes; this guard does not.
 */

/**
 * The only files a commit may carry AFTER the newest release bump.
 *
 * (2027-01-01, Main) A verdict row can only be written after the commit it names exists, so every
 * release in this repository lands as a bump with a record commit on top. "The bump must be the
 * tip" therefore refuses every release, which is what preflight did to 5.17.421 and 5.17.422: two
 * runs, one failure each, thirteen steps skipped, no unit job and no browser job on either release.
 * The guard was blind this morning and it was right about the pattern and wrong about the
 * repository this afternoon; neither state is a check.
 *
 * The protection the tip rule was reaching for is narrower than the tip rule: nothing but the
 * record may follow a bump. The record is docs/VERDICTS.md gaining lines, and the verdict gate
 * already refuses a row that is not covered by a verdict - so this file does not need to re-prove
 * the verdict, only that the tail is the record and nothing else.
 */
export const RECORD_FILES = new Set(['docs/VERDICTS.md']);

/**
 * Pure verdict over a range, so the rule can be tested without a git repo.
 * @param {{commits: {sha: string, subject: string, versionMoved?: boolean, files?: string[]}[]}} range oldest first
 * @returns {{ok: boolean, reason: string, bump?: string, after?: {sha: string, subject: string, files?: string[]}[]}}
 */
export function judgeOrder({ commits }) {
  if (!Array.isArray(commits) || commits.length === 0) {
    return { ok: true, reason: 'empty range' };
  }
  // (2027-01-01, Main) THE BUMP IS THE COMMIT WHERE THE VERSION MOVED, not the commit that says so.
  // The subject is a label and this morning's fault was a label: the pattern matched none of 68
  // releases and the guard passed on everything. `versionMoved` is read from sw.js at the commit and
  // at its parent, the same walk scripts/verdict-gate.mjs uses. A commit that calls itself a release
  // without moving the version is not one, and one that moves the version without saying so is.
  const bumps = commits.map((c, i) => (c.versionMoved ? i : -1)).filter((i) => i >= 0);
  if (bumps.length === 0) return { ok: true, reason: 'no release bump in the range' };
  const at = bumps[bumps.length - 1];
  const after = commits.slice(at + 1);
  if (after.length === 0) {
    return { ok: true, reason: 'the bump is the tip', bump: commits[at].sha };
  }
  const offending = after.filter((c) => (c.files || []).some((f) => !RECORD_FILES.has(f)));
  if (offending.length === 0) {
    return {
      ok: true,
      reason: `${after.length} record commit(s) follow the release bump, and nothing else`,
      bump: commits[at].sha,
      after,
    };
  }
  return {
    ok: false,
    reason: `${offending.length} commit(s) after the release bump carry more than the record`,
    bump: commits[at].sha,
    after: offending,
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
  const versionAt = (rev) => {
    try {
      return (
        (git(['show', `${rev}:sw.js`]).match(/const VERSION = 'nur-al-dhikr-v([\d.]+)'/) ||
          [])[1] || ''
      );
    } catch {
      return '';
    }
  };
  const filesAt = (sha) => {
    try {
      return git(['show', '--name-only', '--format=', sha]).split('\n').filter(Boolean);
    } catch {
      return [];
    }
  };
  let commits;
  try {
    const raw = git(['log', '--reverse', '--format=%H%x09%s', `${from}..${to}`]);
    commits = raw
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [sha, ...rest] = line.split('\t');
        const here = versionAt(sha);
        const parent = versionAt(`${sha}^`);
        return {
          sha,
          subject: rest.join('\t'),
          versionMoved: Boolean(here && parent && here !== parent),
          files: filesAt(sha),
        };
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
  for (const c of verdict.after) {
    console.error(`  after: ${c.sha.slice(0, 8)} ${c.subject}`);
    for (const f of c.files || []) console.error(`         ${f}`);
  }
  console.error(
    '  fix: a commit after the bump may only touch docs/VERDICTS.md (the record). Fold the rest into the bump.'
  );
  process.exit(1);
}

const isMain = process.argv[1] && process.argv[1].endsWith('release-order-guard.mjs');
if (isMain) main(process.argv.slice(2));
