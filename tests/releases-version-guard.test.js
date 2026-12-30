/**
 * tests/releases-version-guard.test.js — the release record stays the record.
 *
 * docs/RELEASES.md lost 345, 346, 373, 378 and 379 while code comments and
 * documents went on citing them, and a reader who opened it to learn what shipped
 * got a gap. scripts/releases-version-guard.mjs asks the question the release
 * tests never asked: does every version the tree cites have an entry, or a line
 * ruling that it was never published?
 *
 * The baseline in scripts/releases-version-baseline.json is a debt, not a mute
 * button: it lists versions that shipped with no entry, it may only shrink, and
 * the live tests below fail both when a new gap appears and when an exemption is
 * left behind after its entry is written.
 *
 * Versions in the fixtures are built from parts on purpose: a literal fake
 * version in this file would itself be a citation, and the live scan would flag
 * the test that guards the scan.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  BASELINE_PATH,
  auditCitedVersions,
  judgeBaseline,
  readBaseline,
} from '../scripts/releases-version-guard.mjs';

const ROOT = join(import.meta.dirname, '..');

/** A version, assembled so this file does not cite one. */
const absent = (patch) => `5.17.${patch}`;

/** A heading for a version, likewise assembled. */
const heading = (patch, title) => `## v${absent(patch)} - ${title}`;

/** Build a throwaway tree with a record, a baseline and the files given. */
function fixture({ releases, baseline = [], files = {} }) {
  const root = mkdtempSync(join(tmpdir(), 'releases-guard-'));
  mkdirSync(join(root, 'docs'), { recursive: true });
  mkdirSync(join(root, 'scripts'), { recursive: true });
  writeFileSync(join(root, 'docs/RELEASES.md'), releases);
  writeFileSync(join(root, BASELINE_PATH), JSON.stringify({ versions: baseline }));
  for (const [path, text] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(join(full, '..'), { recursive: true });
    writeFileSync(full, text);
  }
  return root;
}

test('no cited version is a new gap', () => {
  const { missing } = auditCitedVersions(ROOT);
  const { added } = judgeBaseline({ missing }, readBaseline(ROOT));
  const detail = missing
    .filter((entry) => added.includes(entry.version))
    .map((entry) => `${entry.version} cited by ${entry.files.join(', ')}`);
  assert.deepEqual(
    added,
    [],
    `cited with no entry in docs/RELEASES.md, no never-published line and no baseline id:\n  ${detail.join('\n  ')}`
  );
});

test('no baseline id is a stale exemption', () => {
  const { missing, headings } = auditCitedVersions(ROOT);
  const { resolved } = judgeBaseline({ missing, headings }, readBaseline(ROOT));
  assert.deepEqual(
    resolved,
    [],
    `these versions no longer need the baseline: the record has an entry for them or nothing cites them. ` +
      `Delete them from ${BASELINE_PATH} in the same change that wrote the entry.`
  );
});

test('the record has no duplicate release entries', () => {
  const { duplicates } = auditCitedVersions(ROOT);
  assert.deepEqual(
    duplicates,
    [],
    `docs/RELEASES.md has two entries for: ${duplicates.join(', ')}`
  );
});

test('a cited version with no entry and no baseline id fails', () => {
  const version = absent(901);
  const root = fixture({
    releases: `${heading(900, 'a recorded release')}\n`,
    files: { 'js/example.js': `// (v${version}) a change nobody wrote up\n` },
  });
  try {
    const { missing } = auditCitedVersions(root);
    const { added } = judgeBaseline({ missing }, readBaseline(root));
    assert.deepEqual(added, [version]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a baseline id excuses a known gap', () => {
  const version = absent(901);
  const root = fixture({
    releases: `${heading(900, 'a recorded release')}\n`,
    baseline: [version],
    files: { 'js/example.js': `// (v${version}) the entry is still owed\n` },
  });
  try {
    const { missing, headings } = auditCitedVersions(root);
    assert.deepEqual(judgeBaseline({ missing, headings }, readBaseline(root)), {
      added: [],
      resolved: [],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a baseline id that has gained an entry is a stale exemption', () => {
  const version = absent(901);
  const root = fixture({
    releases: `${heading(900, 'a recorded release')}\n\n${heading(901, 'the entry somebody finally wrote')}\n`,
    baseline: [version],
    files: { 'js/example.js': `// (v${version}) written up at last\n` },
  });
  try {
    const { missing, headings } = auditCitedVersions(root);
    assert.deepEqual(judgeBaseline({ missing, headings }, readBaseline(root)), {
      added: [],
      resolved: [version],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a version ruled never published needs no baseline id', () => {
  const version = absent(902);
  const root = fixture({
    releases: `${heading(900, 'a recorded release')}\n\nNo ${version} was ever published. It was a working label.\n`,
    files: { 'js/example.js': `// (v${version}) a working label, not a release\n` },
  });
  try {
    const { missing, headings } = auditCitedVersions(root);
    assert.deepEqual(judgeBaseline({ missing, headings }, readBaseline(root)), {
      added: [],
      resolved: [],
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// The command line, not the exported functions. The file shipped once with every
// function exported and no entry point: seven tests passed and
// `node scripts/releases-version-guard.mjs` printed nothing and exited 0. A guard
// that runs nothing reports success, so the entry point itself is asserted here,
// on a fixture tree via --root, both green and red.
import { execFileSync } from 'node:child_process';

// A version that does not exist, assembled at runtime: written as a literal it
// would itself be a citation in this tree, and the guard would - correctly - fail
// on it before any fixture ran.
const FAKE = ['5', '17', '902'].join('.');

function cliFixture({ cited = [], record = '', baseline = [] } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'rv-guard-'));
  mkdirSync(join(root, 'docs'), { recursive: true });
  mkdirSync(join(root, 'scripts'), { recursive: true });
  writeFileSync(join(root, 'docs/RELEASES.md'), record);
  writeFileSync(
    join(root, 'scripts/releases-version-baseline.json'),
    JSON.stringify({ versions: baseline })
  );
  for (const version of cited) {
    writeFileSync(join(root, `docs/note-${version}.md`), `A note citing v${version}.\n`);
  }
  return root;
}

const runGuard = (root) => {
  try {
    const stdout = execFileSync('node', ['scripts/releases-version-guard.mjs', '--root', root], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { status: 0, stdout, stderr: '' };
  } catch (error) {
    return { status: error.status, stdout: error.stdout ?? '', stderr: error.stderr ?? '' };
  }
};

test('the command line runs, and passes a tree whose citations are recorded', () => {
  const root = cliFixture({ cited: [FAKE], record: `## v${FAKE} - recorded\n` });
  try {
    const result = runGuard(root);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /pass - 1 cited versions/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the command line fails on a citation with no entry, and names the file', () => {
  const root = cliFixture({ cited: [FAKE] });
  try {
    const result = runGuard(root);
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes(`${FAKE} is cited in docs/note-${FAKE}.md`), result.stderr);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the command line fails on a baseline id that has gained an entry', () => {
  const root = cliFixture({
    cited: ['5.17.304'],
    record: '## v5.17.304 - recorded\n',
    baseline: ['5.17.304'],
  });
  try {
    const result = runGuard(root);
    assert.equal(result.status, 1);
    assert.ok(
      result.stderr.includes('5.17.304 is in the baseline and no longer needs the exemption'),
      result.stderr
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the command line reads CI configuration, where versions are also cited', () => {
  const root = mkdtempSync(join(tmpdir(), 'rv-guard-yml-'));
  mkdirSync(join(root, '.github/workflows'), { recursive: true });
  mkdirSync(join(root, 'docs'), { recursive: true });
  mkdirSync(join(root, 'scripts'), { recursive: true });
  writeFileSync(join(root, 'docs/RELEASES.md'), '');
  writeFileSync(
    join(root, 'scripts/releases-version-baseline.json'),
    JSON.stringify({ versions: [] })
  );
  writeFileSync(join(root, '.github/workflows/check.yml'), `# pinned at v${FAKE}\n`);
  try {
    const result = runGuard(root);
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes('.github/workflows/check.yml'), result.stderr);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
