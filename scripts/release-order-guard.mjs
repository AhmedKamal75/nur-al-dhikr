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
 * Exit 0: pass (no bump in the range, the bump is the last commit, or only docs follow it).
 * Exit 1: violation — commits that change code follow the bump. Lists them and their files.
 * Exit 2: usage or git error.
 *
 * (2027-01-01, Main) THE RULE IS ABOUT CODE, NOT ABOUT ORDER. It used to refuse any
 * commit after the bump, "docs included", on the theory that anything after the bump
 * makes the declaration untrue. That is false for a docs commit: landing a release note
 * after 5.17.418 does not make 5.17.418 untrue, and this repo releases several times a
 * day with notes and records in between - so the rule as written was a wall once the
 * pattern could actually see a release. What the guard is for is narrower and worth
 * enforcing: no CODE may follow the last bump, so the deployed version never claims 418
 * while shipping unreleased code. Docs, notes and the record may follow freely.
 *
 * Code means what the service worker ships: any path in APP_SHELL at the head being
 * judged, plus js/, css/ and anything .html. That is the same set the app-shell
 * fingerprint covers, which is why the fingerprint's check belongs at the release
 * commit beside this one rather than on every push.
 *
 * WHAT MUST NOT BE MEASURED: GitHub's merge ref (`refs/pull/N/merge`). It is a
 * synthetic merge commit built on top of the branch, so on a pull request the
 * bump is never the tip and this guard fails on a commit nobody wrote — the
 * 5.17.340 PR run did exactly that, red in preflight, while the same bytes
 * passed on the dispatch. Measure the branch's own head, or check that head
 * out; a guard that is red for a structural reason stops being a signal.
 */
import { execFileSync } from 'node:child_process';
import { parseAppShell, shellEntryToPath } from '../tests/helpers/shell-hash.mjs';

/**
 * A release bump's subject, as every release commit in this repo is written.
 *
 * (2027-01-01, Main) THIS NEEDED A SPACE AND THE REPO WRITES A COLON. Every release
 * here is "release: 5.17.419 - ...", and the pattern matched only "release 5.17.419",
 * a form nobody has written for months: 44 subjects on main match ^release: [0-9] and
 * zero match ^release [0-9]. So the rule has not been enforcing order on 417, 418 or
 * 419 at all, and its unit tests passed because they were written in the form the
 * pattern wanted rather than the form the repo uses. Both forms are accepted now, and
 * the tests use the colon one.
 */
export const RELEASE_SUBJECT = /^release\s*:?\s*\d+\.\d+\.\d+\b/i;

/**
 * Is this path part of what ships? The service worker's own list is the authority; the
 * prefixes and the html suffix cover a file that has not joined APP_SHELL yet.
 * @param {string} path repo-relative
 * @param {string[]} shellFiles APP_SHELL entries at the head being judged
 */
export function isCodePath(path, shellFiles = []) {
  if (!path) return false;
  if (shellFiles.includes(path)) return true;
  if (/^(js|css|assets\/css)\//.test(path)) return true;
  if (/\.html?$/.test(path)) return true;
  return path === 'sw.js';
}

/**
 * Pure verdict over a range, so the rule can be tested without a git repo.
 * @param {{commits: {sha: string, subject: string, files?: string[]}[], shellFiles?: string[]}} range
 *   oldest first; `files` is the commit's own diff against its parent
 * @returns {{ok: boolean, reason: string, bump?: string, after?: {sha: string, subject: string, codeFiles: string[]}[]}}
 */
export function judgeOrder({ commits, shellFiles = [] }) {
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
  // Only a code change after the bump makes its declaration untrue; a docs commit, a
  // record commit and a test commit may follow freely.
  const offenders = after
    .map((c) => ({
      sha: c.sha,
      subject: c.subject,
      codeFiles: (c.files || []).filter((f) => isCodePath(f, shellFiles)),
    }))
    .filter((c) => c.codeFiles.length > 0);
  if (offenders.length === 0) {
    return {
      ok: true,
      reason: `${after.length} commit(s) follow the bump and none of them changes code`,
      bump: commits[at].sha,
    };
  }
  return {
    ok: false,
    reason: `${offenders.length} commit(s) change code after the release bump`,
    bump: commits[at].sha,
    after: offenders,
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
  let shellFiles = [];
  try {
    // One record per commit: the header line, then the paths that commit changed. A
    // record separator keeps a multi-line subject from being read as a path.
    const raw = git(['log', '--reverse', '--format=%x1e%H%x09%s', '--name-only', `${from}..${to}`]);
    commits = raw
      .split('\x1e')
      .filter((chunk) => chunk.trim())
      .map((chunk) => {
        const [head, ...rest] = chunk.split('\n');
        const [sha, ...subject] = head.split('\t');
        return {
          sha,
          subject: subject.join('\t'),
          files: rest.map((l) => l.trim()).filter(Boolean),
        };
      });
  } catch {
    console.error(`release-order-guard: cannot read the range ${from}..${to}`);
    process.exit(2);
  }
  // The shipped set is a nicety, not a precondition: a repository without sw.js (the
  // unit-test fixture, a branch that has not got that far) is judged on the prefixes and
  // the html suffix alone rather than exiting 2 on a file it was never promised.
  try {
    shellFiles = parseAppShell(git(['show', `${to}:sw.js`])).map(shellEntryToPath);
  } catch {
    shellFiles = [];
  }
  const verdict = judgeOrder({ commits, shellFiles });
  if (verdict.ok) {
    console.log(`release-order-guard: ok (${verdict.reason})`);
    process.exit(0);
  }
  console.error(`release-order-guard: ${verdict.reason}`);
  console.error(`  bump: ${verdict.bump}`);
  for (const c of verdict.after) {
    console.error(`  after: ${c.sha.slice(0, 8)} ${c.subject}`);
    for (const f of c.codeFiles) console.error(`         ${f}`);
  }
  console.error('  fix: move those changes below the bump, or land a new bump above them.');
  process.exit(1);
}

const isMain = process.argv[1] && process.argv[1].endsWith('release-order-guard.mjs');
if (isMain) main(process.argv.slice(2));
