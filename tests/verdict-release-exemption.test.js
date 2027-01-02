/**
 * verdict-release-exemption.test.js — the release exemption follows the COMMIT, not the tip.
 *
 * (2027-01-01, Main) A release commit's content does not change when a docs commit lands above it,
 * so its exemption must not change either. It used to be reachable only while the release was the
 * tip, which made a release's verdict requirement depend on what landed after it - and that is the
 * shape that produced a false green and a red release tonight.
 *
 * Three cases, because an exemption that only ever accepts is decoration: the release followed by a
 * record-only commit passes; a release followed by an unverdicted CODE commit still fails, on that
 * commit; and a release that is not the tip whose successor is unverdicted fails on the successor and
 * never on the release.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isCoveredCommit, isReleaseCommit, recordOnlyCommit } from '../scripts/verdict-gate.mjs';

/** A throwaway repo: base, a release stamp, then whatever the case appends. */
function repo(then) {
  const dir = mkdtempSync(join(tmpdir(), 'release-exemption-'));
  mkdirSync(join(dir, 'docs'), { recursive: true });
  mkdirSync(join(dir, 'js'), { recursive: true });
  const git = (args) =>
    execFileSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', ...args], {
      cwd: dir,
      encoding: 'utf8',
    });
  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v1.0.0';\n");
  writeFileSync(join(dir, 'docs', 'RELEASES.md'), '# releases\n');
  writeFileSync(join(dir, 'docs', 'VERDICTS.md'), '| id | head | verdict |\n');
  writeFileSync(join(dir, 'js', 'app.js'), '// app\n');
  git(['init', '-q', '-b', 'main']);
  git(['add', '-A']);
  git(['commit', '-qm', 'base']);
  // the stamp: the version moves and nothing else a reader has not seen is touched
  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v1.0.1';\n");
  writeFileSync(join(dir, 'docs', 'RELEASES.md'), '# releases\n\n## v1.0.1 - a release\n');
  git(['add', '-A']);
  git(['commit', '-qm', '1.0.1']);
  const release = git(['rev-parse', 'HEAD']).trim();
  const after = then({ dir, git });
  const tip = git(['rev-parse', 'HEAD']).trim();
  const run = (args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
  // (2027-01-02, the reviewer's red) THE SHAPE THE GATE ACTUALLY BUILDS. releaseCommitFor() returns
  // `releaseTip: tip` whenever the tip has one parent (scripts/verdict-gate.mjs:350), so a fixture
  // that hands in `releaseTip: release` is describing a call the gate never makes - which is how
  // cases 2 and 3 below stayed green while the tip was exempt. The real fields are the tip itself,
  // `tipIsRelease` as the release-shape path computes it, and the commit where the version MOVED.
  const ctx = (extra = {}) => ({
    verdicted: new Set(),
    recordCovered: new Map(),
    seen: new Set(),
    runGit: run,
    isReleaseCommit,
    releaseTip: tip,
    releaseCommit: release,
    isMerge: false,
    tip,
    tipIsRelease: true,
    ...extra,
  });
  return { dir, run, release, tip, after, ctx };
}

test('case 1: a release followed only by a record-only commit passes', () => {
  const { run, release, tip, ctx } = repo(({ dir, git }) => {
    appendFileSync(join(dir, 'docs', 'VERDICTS.md'), '| another | a row |\n');
    git(['add', '-A']);
    git(['commit', '-qm', 'docs: a row above the release']);
  });
  const covered = recordOnlyCommit(tip, [], run);
  assert.equal(covered.ok, true, covered.why);
  assert.equal(
    isCoveredCommit(release, ctx({ recordCovered: new Map([[tip, covered]]) })),
    true,
    'the release is exempt wherever it sits, so a record-only commit above it does not refuse it'
  );
});

test('case 2: a release followed by an unverdicted code commit still fails, on that commit', () => {
  const { release, tip, ctx } = repo(({ dir, git }) => {
    appendFileSync(join(dir, 'js', 'app.js'), '// a behaviour change\n');
    git(['add', '-A']);
    git(['commit', '-qm', 'fix: a code change with no verdict']);
  });
  assert.equal(isCoveredCommit(release, ctx()), true, 'the release itself stays exempt');
  // The reviewer's red: a single-parent tip. releaseTip IS the tip, tipIsRelease is true because a
  // clean release sits one commit below, and this commit was never verdicted. It must be refused.
  assert.equal(isCoveredCommit(tip, ctx()), false, 'the code commit above it is not exempt');
});

test('case 3: a release not at the tip fails on its successor, never on the release', () => {
  const { release, tip, ctx } = repo(({ dir, git }) => {
    appendFileSync(join(dir, 'js', 'app.js'), '// another behaviour change\n');
    git(['add', '-A']);
    git(['commit', '-qm', 'fix: another code change with no verdict']);
  });
  const c = ctx({ tip: tip, tipIsRelease: false });
  assert.equal(isCoveredCommit(release, c), true);
  assert.equal(isCoveredCommit(tip, c), false);
  // And with the release-shape path clean, the tip is still refused: the exemption belongs to the
  // commit where the version moved, not to whatever landed last.
  assert.equal(isCoveredCommit(tip, ctx()), false);
});
