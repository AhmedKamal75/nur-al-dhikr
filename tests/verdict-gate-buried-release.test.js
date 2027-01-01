/**
 * verdict-gate-buried-release.test.js — the release commit under a row is still inspected.
 *
 * (2027-01-01, the reviewer's fixture, rebuilt) Every release-shape check in the gate is computed
 * over ONE commit's own diff, and that commit was `releaseTip` - which is the tip whenever the tip
 * has one parent. So the moment a record commit carrying the verdict row lands on top of a release,
 * the checks run over the row and the release underneath is never inspected at all. A release could
 * carry a corrupted tests/app-shell-hashes.json and the gate exited 0 printing nothing, because
 * `problems` was empty for the only reason that matters: nothing was collected.
 *
 * The fix inspects the commit where the version MOVED, not whichever commit happens to be the tip,
 * and it names that commit when it refuses. Both halves are asserted here on real trees:
 *   A - the release alone - must exit non-zero naming both problems;
 *   B - the same release with its row on top - must exit non-zero for the same reason, naming the
 *       release commit.
 * B was the passing case before the fix, which is the whole point.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ID = 'agentmsg-01MB5G9FV24N3NWK791C7QZC0P';
// Two rows, two ids: one id resolves to one row, so a shared id would silently keep only the last.
const ID_BASE = 'agentmsg-01MB5G9FV24N3NWK791C7QZC0Q';

/** A repository with a release commit that carries work, and a row commit on top of it. */
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'buried-release-'));
  for (const sub of ['scripts', 'docs', 'js', 'tests'])
    mkdirSync(join(dir, sub), { recursive: true });
  cpSync(join(ROOT, 'scripts', 'verdict-gate.mjs'), join(dir, 'scripts', 'verdict-gate.mjs'));
  // The gate now imports the bump's declaration, so the fixture needs that file beside it.
  cpSync(join(ROOT, 'scripts', 'bump-version.mjs'), join(dir, 'scripts', 'bump-version.mjs'));
  // A generator that writes a fixed snapshot, so the release's corrupted one is provably not what
  // its generator writes rather than merely missing.
  writeFileSync(
    join(dir, 'scripts', 'snapshot-shell.mjs'),
    "import { writeFileSync } from 'node:fs';\n" +
      'writeFileSync(\'tests/app-shell-hashes.json\', \'{"version":"9.9.9","files":{}}\\n\');\n'
  );
  const git = (args) =>
    execFileSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', ...args], {
      cwd: dir,
      encoding: 'utf8',
    });
  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v9.9.8';\n");
  writeFileSync(join(dir, 'package.json'), '{"version":"9.9.8"}\n');
  writeFileSync(join(dir, 'tests', 'app-shell-hashes.json'), '{"version":"9.9.8","files":{}}\n');
  writeFileSync(join(dir, 'js', 'app.js'), '// app\n');
  writeFileSync(
    join(dir, 'docs', 'RELEASES.md'),
    `# releases\n\n## v9.9.8 - base\n\nReviewed before the merge: ${ID}\n\n`
  );
  writeFileSync(join(dir, 'docs', 'VERDICTS.md'), '# Verdicts received\n');
  git(['init', '-q', '-b', 'main']);
  git(['add', '-A']);
  git(['commit', '-qm', 'base']);
  const base = git(['rev-parse', 'HEAD']).trim();
  // A row for the base, so the release note's citation resolves at the release commit itself. The
  // row for the release cannot exist there - it names a sha that does not exist until the commit is
  // made - which is why the note cites the base's id and the release's own row lands above it.
  writeFileSync(
    join(dir, 'docs', 'VERDICTS.md'),
    `# Verdicts received\n\n| ${ID_BASE} | ${base} | YES on ${base}. | Main | 2027-01-01 13:00 |\n`
  );
  git(['add', '-A']);
  git(['commit', '-qm', `docs: the verdict on the base\n\nVerdict: ${ID_BASE}`]);
  const baseRow = git(['rev-parse', 'HEAD']).trim();
  git(['update-ref', 'refs/remotes/origin/main', baseRow]);

  // THE RELEASE: the version moves, app code changes, and the snapshot is corrupted.
  writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v9.9.9';\n");
  writeFileSync(join(dir, 'package.json'), '{"version":"9.9.9"}\n');
  writeFileSync(join(dir, 'js', 'app.js'), '// app changed\n');
  writeFileSync(
    join(dir, 'tests', 'app-shell-hashes.json'),
    '{"version":"9.9.9","files":{"js/app.js":"00000000"}}\n'
  );
  writeFileSync(
    join(dir, 'docs', 'RELEASES.md'),
    // The release note cites the base's row, because the release's own row cannot exist at this
    // commit: it names a sha that does not exist until the commit is made.
    `# releases\n\n## v9.9.9 - work\n\nReviewed before the merge: ${ID_BASE}\n\n## v9.9.8 - base\n\nReviewed before the merge: ${ID_BASE}\n\n`
  );
  git(['add', '-A']);
  git(['commit', '-qm', 'release: 9.9.9 - work']);
  const release = git(['rev-parse', 'HEAD']).trim();

  // THE ROW, on top: this is what made the release invisible.
  writeFileSync(
    join(dir, 'docs', 'VERDICTS.md'),
    `# Verdicts received\n\n| ${ID_BASE} | ${base} | YES on ${base}. | Main | 2027-01-01 13:00 |\n` +
      `| ${ID} | ${release} | YES on ${release}. | Main | 2027-01-01 14:00 |\n`
  );
  git(['add', '-A']);
  git(['commit', '-qm', `docs: the verdict\n\nVerdict: ${ID}`]);
  const row = git(['rev-parse', 'HEAD']).trim();
  return { dir, git, release, row };
}

test('a release that hand-edits a declared generated output is refused for it', () => {
  // (2027-01-01, Main) A declared generated output is exempt from the docs in-place-edit rule because
  // its authority is REGENERATION, which is a stronger test. This is the other half of that ruling: the
  // exemption is not a licence to hand-edit. The fixture ships a stub agent-map that writes a fixed map
  // and a release that writes a different one by hand, so the file provably does not equal a fresh run.
  const dir = mkdtempSync(join(tmpdir(), 'generated-hand-edit-'));
  try {
    for (const sub of ['scripts', 'docs', 'js', 'tests'])
      mkdirSync(join(dir, sub), { recursive: true });
    cpSync(join(ROOT, 'scripts', 'verdict-gate.mjs'), join(dir, 'scripts', 'verdict-gate.mjs'));
    cpSync(join(ROOT, 'scripts', 'bump-version.mjs'), join(dir, 'scripts', 'bump-version.mjs'));
    writeFileSync(
      join(dir, 'scripts', 'agent-map.mjs'),
      "import { writeFileSync } from 'node:fs';\n" +
        "writeFileSync('docs/AGENT-MAP.md', '# map\\n\\n- tests: 1\\n');\n" +
        "writeFileSync('docs/agent-map-full.md', '# full\\n');\n"
    );
    const git = (args) =>
      execFileSync('git', ['-c', 'user.email=t@example.com', '-c', 'user.name=t', ...args], {
        cwd: dir,
        encoding: 'utf8',
      });
    writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v9.9.8';\n");
    writeFileSync(join(dir, 'package.json'), '{"version":"9.9.8"}\n');
    writeFileSync(join(dir, 'docs', 'AGENT-MAP.md'), '# map\n\n- tests: 1\n');
    writeFileSync(join(dir, 'docs', 'agent-map-full.md'), '# full\n');
    writeFileSync(
      join(dir, 'docs', 'RELEASES.md'),
      `# releases\n\n## v9.9.8 - base\n\nReviewed before the merge: ${ID_BASE}\n\n`
    );
    writeFileSync(join(dir, 'docs', 'VERDICTS.md'), '# Verdicts received\n');
    git(['init', '-q', '-b', 'main']);
    git(['add', '-A']);
    git(['commit', '-qm', 'base']);
    const base = git(['rev-parse', 'HEAD']).trim();
    writeFileSync(
      join(dir, 'docs', 'VERDICTS.md'),
      `# Verdicts received\n\n| ${ID_BASE} | ${base} | YES on ${base}. | Main | 2027-01-01 13:00 |\n`
    );
    git(['add', '-A']);
    git(['commit', '-qm', `docs: the verdict on the base\n\nVerdict: ${ID_BASE}`]);
    git(['update-ref', 'refs/remotes/origin/main', git(['rev-parse', 'HEAD']).trim()]);

    writeFileSync(join(dir, 'sw.js'), "const VERSION = 'nur-al-dhikr-v9.9.9';\n");
    writeFileSync(join(dir, 'package.json'), '{"version":"9.9.9"}\n');
    // The hand edit: the generator writes "- tests: 1", the release writes "- tests: 2".
    writeFileSync(join(dir, 'docs', 'AGENT-MAP.md'), '# map\n\n- tests: 2\n');
    writeFileSync(
      join(dir, 'docs', 'RELEASES.md'),
      `# releases\n\n## v9.9.9 - a map\n\nReviewed before the merge: ${ID_BASE}\n\n## v9.9.8 - base\n\nReviewed before the merge: ${ID_BASE}\n\n`
    );
    git(['add', '-A']);
    git(['commit', '-qm', 'release: 9.9.9 - a map']);
    const release = git(['rev-parse', 'HEAD']).trim();

    const run = gateAt(dir, release);
    assert.notEqual(run.status, 0, 'a hand-edited generated output must be refused');
    assert.match(run.stderr + run.stdout, /docs\/AGENT-MAP\.md is not what its generator writes/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const gateAt = (dir, rev) => {
  execFileSync('git', ['checkout', '-q', rev], { cwd: dir });
  return spawnSync(process.execPath, [join(dir, 'scripts', 'verdict-gate.mjs')], {
    cwd: dir,
    encoding: 'utf8',
  });
};

test('A: the release alone is refused, naming both problems', () => {
  const { dir, release } = fixture();
  try {
    const run = gateAt(dir, release);
    assert.notEqual(
      run.status,
      0,
      'a release carrying work and a corrupted snapshot must be refused'
    );
    assert.match(run.stderr, /js\/app\.js moves with the version/);
    assert.match(run.stderr, /tests\/app-shell-hashes\.json is not what its generator writes/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('B: the same release with its row on top is refused for the same reason, naming the commit', () => {
  const { dir, release, row } = fixture();
  try {
    const run = gateAt(dir, row);
    assert.notEqual(
      run.status,
      0,
      'a row on top must not hide the release commit underneath from the shape checks'
    );
    assert.match(run.stderr, /tests\/app-shell-hashes\.json is not what its generator writes/);
    assert.ok(
      run.stderr.includes(release.slice(0, 8)),
      `the refusal must name the release commit ${release.slice(0, 8)}; stderr was: ${run.stderr}`
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
