/**
 * verdict-nonexistent-head.test.js — a row whose head is not a commit here does not count.
 *
 * (2027-01-02, Main) A row's whole claim is "this commit was read". If the sha names nothing there is
 * no commit that was read, and the record cannot back the citation. The gate checked a row's shape -
 * an id, a head, a verdict cell - so a row for a sha that was never committed resolved a citation,
 * and a release was reported as reviewed against a tree that does not exist.
 *
 * A SHALLOW CLONE IS NOT A BAD RECORD, so the check asks whether the repository is shallow and says
 * it skipped the check when it is, rather than failing on rows that are perfectly good because the
 * checkout is thin.
 *
 * Case A is the fault: a release citing an id whose row names a sha nobody committed, and the gate
 * must not accept the citation. Case B is the companion: a row naming a real commit still counts, so
 * this is not a check that passes by refusing everything.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ID = 'agentmsg-01MB5G9FV24N3NWK791C7QZC0P';
const FAKE = '0123456789abcdef0123456789abcdef01234567';

function repo(headOfRow) {
  const dir = mkdtempSync(join(tmpdir(), 'nonexistent-head-'));
  for (const sub of ['scripts', 'docs', 'js', 'tests'])
    mkdirSync(join(dir, sub), { recursive: true });
  cpSync(join(ROOT, 'scripts', 'verdict-gate.mjs'), join(dir, 'scripts', 'verdict-gate.mjs'));
  cpSync(join(ROOT, 'scripts', 'bump-version.mjs'), join(dir, 'scripts', 'bump-version.mjs'));
  const git = (a) =>
    execFileSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', ...a], {
      cwd: dir,
      encoding: 'utf8',
    });
  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v9.9.8';\n");
  writeFileSync(join(dir, 'package.json'), '{"version":"9.9.8"}\n');
  writeFileSync(join(dir, 'js', 'app.js'), '// app\n');
  writeFileSync(
    join(dir, 'docs', 'RELEASES.md'),
    `# releases\n\n## v9.9.8 - base\n\nReviewed before the merge: ${ID}\n\nThe base entry.\n\n`
  );
  writeFileSync(join(dir, 'docs', 'VERDICTS.md'), '# Verdicts received\n');
  git(['init', '-q', '-b', 'main']);
  git(['add', '-A']);
  git(['commit', '-qm', 'base']);
  const base = git(['rev-parse', 'HEAD']).trim();
  const head = headOfRow(base);
  writeFileSync(
    join(dir, 'docs', 'VERDICTS.md'),
    `# Verdicts received\n\n| ${ID} | ${head} | YES on ${head.slice(0, 8)}. | Main | 2027-01-02 06:00 |\n`
  );
  git(['add', '-A']);
  git(['commit', '-qm', 'docs: the row for the release']);
  // The tip has to be a commit above the record, because a single-parent tip is read at HEAD^.
  writeFileSync(join(dir, 'js', 'app.js'), '// app changed\n');
  git(['add', '-A']);
  git(['commit', '-qm', 'js: change the app']);
  git(['update-ref', 'refs/remotes/origin/main', git(['rev-parse', 'HEAD']).trim()]);
  return { dir, git, base, head };
}

const gate = (dir) => {
  const r = spawnSync('node', [join(dir, 'scripts', 'verdict-gate.mjs')], {
    cwd: dir,
    encoding: 'utf8',
  });
  return { code: r.status, out: `${r.stdout || ''}${r.stderr || ''}` };
};

test('A: a row naming a sha nobody committed does not resolve a citation', () => {
  const { dir } = repo(() => FAKE);
  const { code, out } = gate(dir);
  assert.equal(code, 1, `a citation was resolved by a row naming ${FAKE}:\n${out}`);
  assert.match(
    out,
    /which is not a commit in this repository/,
    `the gate did not say the row's head is not a commit:\n${out}`
  );
});

test('B: a row naming a real commit still counts', () => {
  const { dir, base } = repo((real) => real);
  const { out } = gate(dir);
  // The exit code is not the point here and cannot be 0: the tip in this fixture is a code commit
  // with no verdict, which the gate names for that reason. What this case pins is that the row is
  // still read - the citation resolves to it and nothing says its head is missing.
  assert.doesNotMatch(out, /not a commit in this repository/, out);
  assert.match(out, new RegExp(`cites .* on ${base.slice(0, 8)}`), out);
});

test('C: a NO row whose head was rewritten away is not accused and not demoted', () => {
  const { dir, git } = repo((real) => real);
  // The shape of the sixteen: a NO recorded on a commit that was real when it was refused and is
  // gone now. It must not be named as a bad row, and it must still be in the record - a NO the gate
  // deletes is a NO nobody reads.
  const before = readFileSync(join(dir, 'docs', 'VERDICTS.md'), 'utf8');
  writeFileSync(
    join(dir, 'docs', 'VERDICTS.md'),
    `${before}| ${ID} | ${FAKE} | NO on ${FAKE.slice(0, 8)}. | Main | 2027-01-02 04:00 |\n`
  );
  git(['add', '-A']);
  git(['commit', '-qm', 'docs: a NO on a commit that no longer exists']);
  // The record is read at HEAD^, so the tip has to be a commit above it for the row to be in view.
  writeFileSync(join(dir, 'js', 'app.js'), '// app changed again\n');
  git(['add', '-A']);
  git(['commit', '-qm', 'js: change the app again']);
  const { out } = gate(dir);
  assert.doesNotMatch(
    out,
    new RegExp(`not a commit in this repository`),
    `a NO row was accused of naming a missing commit:\n${out}`
  );
  assert.doesNotMatch(
    out,
    /which is not a commit in this repository/,
    `a NO row was accused of naming a missing commit:\n${out}`
  );
  assert.doesNotMatch(
    out,
    new RegExp(FAKE.slice(0, 8)),
    `the absent head was printed at all, which is the per-row accusation:\n${out}`
  );
});
