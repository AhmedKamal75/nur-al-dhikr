/**
 * verdict-merge-record-second-parent.test.js — a merge's second parent is a release only if it
 * moves the version.
 *
 * (2027-01-02, Main) The release-shape path sets `inspected = releaseTip` on a merge, and
 * releaseCommitFor names the second parent as releaseTip without asking whether it is one. So a
 * merge that lands a docs-only commit has the STAMP rules applied to that commit: a stamp may only
 * gain doc lines, so a commit that rewords one is refused as a broken release. That is a positional
 * assumption of the same kind as the tip exemption and the record-at-HEAD^ fault.
 *
 * The rule: on a merge, the second parent is a release commit only if it moves the version. If it
 * does not, there is no release commit in that position and the stamp rules do not apply to it. The
 * second parent is still judged as an ordinary commit by the coverage path, so this exempts nothing:
 * case C pins that a second parent with no verdict is still named.
 *
 * Case A is the fault. Case B is what the rule exists for, and a fix that stops firing there has
 * broken it. Case C is the guard against the exemption widening into a hole.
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
const RELEASES = (extra) => `# releases\n\n${extra}## v9.9.8 - base\n\n${NOTE}The old wording.\n\n`;

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'merge-record-'));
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
  writeFileSync(join(dir, 'tests', 'app-shell-hashes.json'), '{"version":"9.9.8","files":{}}\n');
  writeFileSync(join(dir, 'js', 'app.js'), '// app\n');
  writeFileSync(join(dir, 'docs', 'RELEASES.md'), RELEASES(''));
  writeFileSync(join(dir, 'docs', 'VERDICTS.md'), '# Verdicts received\n');
  git(['init', '-q', '-b', 'main']);
  git(['add', '-A']);
  git(['commit', '-qm', 'base']);
  const base = git(['rev-parse', 'HEAD']).trim();
  // The verdict for the base, on its own commit: record-only, no trailer needed.
  writeFileSync(
    join(dir, 'docs', 'VERDICTS.md'),
    `# Verdicts received\n\n| ${ID} | ${base} | YES on ${base.slice(0, 8)}. | Main | 2027-01-02 05:00 |\n`
  );
  git(['add', '-A']);
  git(['commit', '-qm', 'docs: the verdict on the base']);
  const head = git(['rev-parse', 'HEAD']).trim();
  git(['update-ref', 'refs/remotes/origin/main', head]);
  const row = (sha) => {
    const before = readFileSync(join(dir, 'docs', 'VERDICTS.md'), 'utf8');
    writeFileSync(
      join(dir, 'docs', 'VERDICTS.md'),
      `${before}| ${ID} | ${sha} | YES on ${sha.slice(0, 8)}. | Main | 2027-01-02 05:00 |\n`
    );
    git(['add', '-A']);
    git(['commit', '-qm', 'docs: the verdict on the branch']);
  };
  return { dir, git, base, head, row };
}

const gate = (dir) => {
  const r = spawnSync('node', [join(dir, 'scripts', 'verdict-gate.mjs')], {
    cwd: dir,
    encoding: 'utf8',
  });
  return { code: r.status, out: `${r.stdout || ''}${r.stderr || ''}` };
};

test('A: a merge landing a docs commit that rewrites a line is not held to the stamp rules', () => {
  const { dir, git, row } = repo();
  // The second parent: docs only, REWRITES a line, does not move the version. It carries a verdict,
  // so the coverage path is satisfied and the only thing left that can refuse it is the stamp rule.
  git(['checkout', '-q', '-b', 'docs']);
  writeFileSync(
    join(dir, 'docs', 'RELEASES.md'),
    RELEASES('').replace('The old wording.', 'The new wording.')
  );
  git(['add', '-A']);
  git(['commit', '-qm', 'docs: reword a line']);
  const second = git(['rev-parse', 'HEAD']).trim();
  git(['checkout', '-q', 'main']);
  row(second);
  git(['merge', '-q', '--no-ff', 'docs', '-m', 'merge: the record commit']);
  const { code, out } = gate(dir);
  assert.doesNotMatch(
    out,
    /docs\/RELEASES\.md loses or rewrites a line/,
    `the stamp rule was applied to a second parent that does not move the version:\n${out}`
  );
  assert.equal(code, 0, out);
});

test('B: a merge whose second parent IS a release still has the stamp rules applied', () => {
  const { dir, git, row } = repo();
  git(['checkout', '-q', '-b', 'rel']);
  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v9.9.9';\n");
  writeFileSync(join(dir, 'package.json'), '{"version":"9.9.9"}\n');
  writeFileSync(join(dir, 'tests', 'app-shell-hashes.json'), '{"version":"9.9.9","files":{}}\n');
  writeFileSync(
    join(dir, 'docs', 'RELEASES.md'),
    RELEASES(`## v9.9.9 - release\n\n${NOTE}`).replace('The old wording.', 'The new wording.')
  );
  git(['add', '-A']);
  git(['commit', '-qm', '9.9.9']);
  const second = git(['rev-parse', 'HEAD']).trim();
  git(['checkout', '-q', 'main']);
  row(second);
  git(['merge', '-q', '--no-ff', 'rel', '-m', 'merge: the release']);
  const { out } = gate(dir);
  assert.match(
    out,
    /docs\/RELEASES\.md loses or rewrites a line/,
    `a release that rewrites a doc line was not refused:\n${out}`
  );
});

test('C: a second parent that moves no version and has no verdict is still named', () => {
  const { dir, git } = repo();
  git(['checkout', '-q', '-b', 'code']);
  writeFileSync(join(dir, 'js', 'app.js'), '// app changed\n');
  git(['add', '-A']);
  git(['commit', '-qm', 'js: change the app']);
  git(['checkout', '-q', 'main']);
  git(['merge', '-q', '--no-ff', 'code', '-m', 'merge: unreviewed code']);
  const { code, out } = gate(dir);
  assert.equal(code, 1, out);
  assert.match(out, /never verdicted/, `unreviewed code under a merge was not named:\n${out}`);
});

test('D: a docs commit far above any release is not judged as a release', () => {
  // The exit code here is 1 either way, for a reason that is not this rule: a single-parent tip
  // cannot carry the row that cites itself (the record is read at HEAD^), so the tip is always
  // named as unverdicted. What the rule decides is the SENTENCE - whether the gate tells its reader
  // a docs commit is a broken release - so that is what this case pins.
  //
  // (2027-01-02, the reviewer) THIS CASE PASSES ON THE UNFIXED GATE TOO: coverage exits before the
  // problems block is reached in this state, so the sentence it forbids cannot be printed there. It
  // guards a shape rather than demonstrating a fault, and it is not counted as a red for the fix.
  const { dir, git } = repo();
  // The tip is a verdicted docs commit that rewrites a line, and no commit in the chain moves the
  // version, so there is no release commit here at all. The `|| releaseTip` tail made the tip stand
  // in for one and refused it for rewording.
  writeFileSync(
    join(dir, 'docs', 'RELEASES.md'),
    RELEASES('').replace('The old wording.', 'The new wording.')
  );
  git(['add', '-A']);
  git(['commit', '-qm', 'docs: reword a line']);
  const tip = git(['rev-parse', 'HEAD']).trim();
  const before = readFileSync(join(dir, 'docs', 'VERDICTS.md'), 'utf8');
  writeFileSync(
    join(dir, 'docs', 'VERDICTS.md'),
    `${before}| ${ID} | ${tip} | YES on ${tip.slice(0, 8)}. | Main | 2027-01-02 05:00 |\n`
  );
  git(['add', '-A']);
  git(['commit', '-qm', 'docs: the verdict on it']);
  git(['update-ref', 'refs/remotes/origin/main', 'HEAD']);
  const { out } = gate(dir);
  assert.doesNotMatch(
    out,
    /loses or rewrites a line/,
    `a docs commit was judged as a release:\n${out}`
  );
  // (The gate also prints a fatal line here from the coverage walk reaching the root commit,
  // which is older than this rule and is reported separately rather than pinned as output.)
});

test('E: a release at the tip that rewrites a doc line is still refused', () => {
  const { dir, git } = repo();
  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v9.9.9';\n");
  writeFileSync(join(dir, 'package.json'), '{"version":"9.9.9"}\n');
  writeFileSync(join(dir, 'tests', 'app-shell-hashes.json'), '{"version":"9.9.9","files":{}}\n');
  writeFileSync(
    join(dir, 'docs', 'RELEASES.md'),
    RELEASES(`## v9.9.9 - release\n\n${NOTE}`).replace('The old wording.', 'The new wording.')
  );
  git(['add', '-A']);
  git(['commit', '-qm', '9.9.9']);
  const tip = git(['rev-parse', 'HEAD']).trim();
  const before = readFileSync(join(dir, 'docs', 'VERDICTS.md'), 'utf8');
  writeFileSync(
    join(dir, 'docs', 'VERDICTS.md'),
    `${before}| ${ID} | ${tip} | YES on ${tip.slice(0, 8)}. | Main | 2027-01-02 05:00 |\n`
  );
  git(['add', '-A']);
  git(['commit', '-qm', 'docs: the verdict on it']);
  git(['update-ref', 'refs/remotes/origin/main', 'HEAD']);
  const { out } = gate(dir);
  assert.match(
    out,
    /docs\/RELEASES\.md loses or rewrites a line/,
    `a release that reworded a doc line passed:\n${out}`
  );
});

test('F: with a docs-only second parent the stamp rules land on the release below it', () => {
  const { dir, git, row } = repo();
  // A bad release on the first-parent chain: it moves the version and rewrites a doc line.
  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v9.9.9';\n");
  writeFileSync(join(dir, 'package.json'), '{"version":"9.9.9"}\n');
  writeFileSync(join(dir, 'tests', 'app-shell-hashes.json'), '{"version":"9.9.9","files":{}}\n');
  writeFileSync(
    join(dir, 'docs', 'RELEASES.md'),
    RELEASES(`## v9.9.9 - release\n\n${NOTE}`).replace('The old wording.', 'The new wording.')
  );
  git(['add', '-A']);
  git(['commit', '-qm', '9.9.9']);
  const rel = git(['rev-parse', 'HEAD']).trim();
  row(rel);
  // The second parent: docs only, rewrites a line, no version move.
  git(['checkout', '-q', '-b', 'docs']);
  writeFileSync(
    join(dir, 'docs', 'RELEASES.md'),
    RELEASES(`## v9.9.9 - release\n\n${NOTE}`)
      .replace('The old wording.', 'The new wording.')
      .replace('# releases', '# releases!')
  );
  git(['add', '-A']);
  git(['commit', '-qm', 'docs: retitle']);
  const second = git(['rev-parse', 'HEAD']).trim();
  git(['checkout', '-q', 'main']);
  row(second);
  git(['merge', '-q', '--no-ff', 'docs', '-m', 'merge: the record commit']);
  const { code, out } = gate(dir);
  assert.equal(code, 1, `the release below the merge was not judged:\n${out}`);
  assert.match(
    out,
    /loses or rewrites a line/,
    `the stamp rules went missing with the second parent:\n${out}`
  );
  // (2027-01-02, the reviewer ran this case on the unfixed gate) THE SENTENCE ALONE DOES NOT
  // DISCRIMINATE. "loses or rewrites a line" is printed when the rules land on the second parent
  // too, which is exactly what the unfixed gate does, so this case stayed green there. What has to
  // be pinned is WHERE they landed: the release commit below the merge, named in the gate's output.
  assert.match(
    out,
    new RegExp(`release commit ${rel.slice(0, 8)}`),
    `the rules did not name the release below the merge (${rel.slice(0, 8)}):\n${out}`
  );
});
