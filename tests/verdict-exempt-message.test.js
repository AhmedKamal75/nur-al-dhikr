/**
 * verdict-exempt-message.test.js — the exemption names the commit it exempts.
 *
 * (2027-01-02, the reviewer's follow-up on eaafd8e3) "the message at
 * scripts/verdict-gate.mjs:1245-1247 names the wrong commit on the record landing". tipIsRelease is
 * computed from `inspected` - the commit where the version moved, which is the tip only when nothing
 * has landed above the release. On a record landing the release sits BELOW the tip, and the message
 * named the tip: a reader told that the row commit is the release commit, exempt, and so is left
 * with no idea which commit in the range was actually read as the release.
 *
 * Case A is the fault: a release, then a record commit on top. Case B keeps the tip wording for the
 * case it is true in.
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
const NOTE = `Reviewed before the merge: ${ID}\n\n`;

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'exempt-'));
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
    `# releases\n\n## v9.9.8 - base\n\n${NOTE}The base entry.\n\n`
  );
  writeFileSync(join(dir, 'docs', 'VERDICTS.md'), '# Verdicts received\n');
  git(['init', '-q', '-b', 'main']);
  git(['add', '-A']);
  git(['commit', '-qm', 'base']);
  const base = git(['rev-parse', 'HEAD']).trim();
  writeFileSync(
    join(dir, 'docs', 'VERDICTS.md'),
    `# Verdicts received\n\n| ${ID} | ${base} | YES on ${base.slice(0, 8)}. | Main | 2027-01-02 05:00 |\n`
  );
  git(['add', '-A']);
  git(['commit', '-qm', 'docs: the verdict on the base']);
  git(['update-ref', 'refs/remotes/origin/main', git(['rev-parse', 'HEAD']).trim()]);
  return { dir, git };
}

const gate = (dir) => {
  const r = spawnSync('node', [join(dir, 'scripts', 'verdict-gate.mjs')], {
    cwd: dir,
    encoding: 'utf8',
  });
  return { code: r.status, out: `${r.stdout || ''}${r.stderr || ''}` };
};

function release(dir, git, version, note) {
  writeFileSync(join(dir, 'sw.js'), `const VERSION = 'nur-al-dhikr-v${version}';\n`);
  writeFileSync(join(dir, 'package.json'), `{"version":"${version}"}\n`);
  writeFileSync(
    join(dir, 'docs', 'RELEASES.md'),
    `# releases\n\n## v${version} - release\n\n${note}## v9.9.8 - base\n\n${NOTE}The base entry.\n\n`
  );
  git(['add', '-A']);
  git(['commit', '-qm', version]);
  return git(['rev-parse', 'HEAD']).trim();
}

test('A: on a record landing the exemption names the release commit, not the tip', () => {
  const { dir, git } = repo();
  const rel = release(dir, git, '9.9.9', NOTE);
  // The record landing: docs/VERDICTS.md only, on top of the release.
  const before = readFileSync(join(dir, 'docs', 'VERDICTS.md'), 'utf8');
  writeFileSync(
    join(dir, 'docs', 'VERDICTS.md'),
    `${before}| ${ID} | ${rel} | YES on ${rel.slice(0, 8)}. | Main | 2027-01-02 06:00 |\n`
  );
  git(['add', '-A']);
  git(['commit', '-qm', 'docs: the row for the release']);
  const tip = git(['rev-parse', 'HEAD']).trim();
  assert.notEqual(tip, rel);
  const { code, out } = gate(dir);
  assert.equal(code, 0, out);
  assert.match(
    out,
    new RegExp(`release commit ${rel.slice(0, 8)}`),
    `the exemption did not name the release commit ${rel.slice(0, 8)}:\n${out}`
  );
  assert.doesNotMatch(
    out,
    new RegExp(`the tip ${tip.slice(0, 8)} is a release commit`),
    `the row commit above the release was called the release commit:\n${out}`
  );
});

test('B: when the release is the tip the message still says so', () => {
  const { dir, git } = repo();
  release(dir, git, '9.9.9', NOTE);
  const tip = git(['rev-parse', 'HEAD']).trim();
  const { code, out } = gate(dir);
  assert.equal(code, 0, out);
  assert.match(
    out,
    new RegExp(`the tip ${tip.slice(0, 8)} is a release commit`),
    `a release at the tip was not named as one:\n${out}`
  );
});
