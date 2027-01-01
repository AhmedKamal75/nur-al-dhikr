/**
 * tests/verdict-gate-superseded-release.test.js - a withdrawn approval cannot release anything.
 *
 * (2027-01-01, Main) The anti-resurrection rule was moved off the record path, where it refused the
 * commit that recorded a NO beside the YES that replaced it, and the move left it nowhere: the release
 * path still accepted a citation of a YES that a later NO on a descendant head had withdrawn. The rule
 * is about RELEASING, so it belongs on the release path and only there.
 *
 * The fixture is the shortest history that shows it: a base with a YES, a head after it that was NO'd,
 * and a release that cites the base's approval.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const YES_ID = 'agentmsg-01MB5G9FV24N3NWK791C7QZC0P';
const NO_ID = 'agentmsg-01MB5FFWB9HS4CNG61DAP4EF9Z';

test('a release that cites a YES a later NO withdrew is refused', () => {
  const dir = mkdtempSync(join(tmpdir(), 'superseded-release-'));
  try {
    for (const sub of ['scripts', 'docs']) mkdirSync(join(dir, sub), { recursive: true });
    cpSync(join(ROOT, 'scripts', 'verdict-gate.mjs'), join(dir, 'scripts', 'verdict-gate.mjs'));
    cpSync(join(ROOT, 'scripts', 'bump-version.mjs'), join(dir, 'scripts', 'bump-version.mjs'));
    const git = (args) =>
      execFileSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', ...args], {
        cwd: dir,
        encoding: 'utf8',
      });
    writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v1.0.0';\n");
    writeFileSync(join(dir, 'package.json'), '{"version":"1.0.0"}\n');
    writeFileSync(join(dir, 'docs', 'VERDICTS.md'), '# Verdicts received\n');
    writeFileSync(join(dir, 'docs', 'RELEASES.md'), '# releases\n');
    git(['init', '-q', '-b', 'main']);
    git(['add', '-A']);
    git(['commit', '-qm', 'base']);
    const base = git(['rev-parse', 'HEAD']).trim();

    writeFileSync(
      join(dir, 'docs', 'VERDICTS.md'),
      `# Verdicts received\n\n| ${YES_ID} | ${base} | YES on ${base}. | Main | 2027-01-01 13:00 |\n`
    );
    git(['add', '-A']);
    git(['commit', '-qm', `docs: the verdict on the base\n\nVerdict: ${YES_ID}`]);

    writeFileSync(join(dir, 'later.txt'), 'a head that was refused\n');
    git(['add', '-A']);
    git(['commit', '-qm', 'a head that was refused']);
    const refused = git(['rev-parse', 'HEAD']).trim();

    writeFileSync(
      join(dir, 'docs', 'VERDICTS.md'),
      `# Verdicts received\n\n| ${YES_ID} | ${base} | YES on ${base}. | Main | 2027-01-01 13:00 |\n` +
        `| ${NO_ID} | ${refused} | NO on ${refused}. | Main | 2027-01-01 14:00 |\n`
    );
    git(['add', '-A']);
    git(['commit', '-qm', `docs: the refusal\n\nVerdict: ${YES_ID}`]);

    writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v1.0.1';\n");
    writeFileSync(join(dir, 'package.json'), '{"version":"1.0.1"}\n');
    writeFileSync(
      join(dir, 'docs', 'RELEASES.md'),
      `# releases\n\n## v1.0.1 - a release riding a withdrawn approval\n\nReviewed before the merge: ${YES_ID}\n\n`
    );
    git(['add', '-A']);
    git(['commit', '-qm', 'release: 1.0.1 - a release']);

    const run = spawnSync(process.execPath, [join(dir, 'scripts', 'verdict-gate.mjs')], {
      cwd: dir,
      encoding: 'utf8',
    });
    assert.notEqual(run.status, 0, 'the release must be refused');
    assert.match(
      run.stderr,
      new RegExp(`${YES_ID} is superseded by the NO on ${refused.slice(0, 8)}`),
      'and it must say which NO withdrew it'
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
