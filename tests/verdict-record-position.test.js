/**
 * verdict-record-position.test.js — a row counts only above `## Voided`.
 *
 * (2027-01-02, Main) verdictRecords parsed the whole file, so a verdict row sitting under the
 * `## Voided` heading counted exactly like a row above it. The section is the record's own statement
 * of what it no longer stands behind; a row in it could cover a head, and the one row that sat there
 * was read as a live citation for a release while the file said it was voided.
 *
 * Case A is the fault: the row for an unreviewed commit is written under the heading, and that
 * commit is still named as never verdicted. Case B is the companion: the same row above the heading
 * covers it, so the rule is position and not a refusal of everything.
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

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'record-position-'));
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

function mergeWithRow(dir, git, underHeading) {
  git(['checkout', '-q', '-b', 'code']);
  writeFileSync(join(dir, 'js', 'app.js'), '// app changed\n');
  git(['add', '-A']);
  git(['commit', '-qm', 'js: change the app']);
  const code = git(['rev-parse', 'HEAD']).trim();
  git(['checkout', '-q', 'main']);
  git(['merge', '-q', '--no-ff', 'code', '-m', 'merge: the code']);
  const row = `| ${ID} | ${code} | YES on ${code.slice(0, 8)}. | Main | 2027-01-02 06:00 |`;
  const before = readFileSync(join(dir, 'docs', 'VERDICTS.md'), 'utf8');
  const after = underHeading ? `${before}\n## Voided\n\n${row}\n` : `${before}${row}\n`;
  writeFileSync(join(dir, 'docs', 'VERDICTS.md'), after);
  git(['add', '-A']);
  git(['commit', '-q', '--amend', '--no-edit']);
  return code;
}

test('A: a row under the Voided heading does not cover a head', () => {
  const { dir, git } = repo();
  const code = mergeWithRow(dir, git, true);
  const { out } = gate(dir);
  assert.match(
    out,
    new RegExp(`never verdicted:[\\s\\S]*${code.slice(0, 8)}`),
    `a row under the Voided heading covered ${code.slice(0, 8)}:\n${out}`
  );
});

test('B: the same row above the heading still covers the head', () => {
  const { dir, git } = repo();
  const code = mergeWithRow(dir, git, false);
  const { code: exit, out } = gate(dir);
  assert.equal(exit, 0, out);
  assert.doesNotMatch(
    out,
    new RegExp(`never verdicted:[\\s\\S]*${code.slice(0, 8)}`),
    `a row above the heading did not cover ${code.slice(0, 8)}:\n${out}`
  );
});
