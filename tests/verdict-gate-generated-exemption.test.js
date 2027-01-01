/**
 * tests/verdict-gate-generated-exemption.test.js - a declared generated output is not hand work.
 *
 * (2027-01-01, Main) The release commit regenerates docs/AGENT-MAP.md and the only change in it is the
 * counted inventory, an edit in place of one line. The docs rule refuses an edit in place, and the maps
 * were not in any whitelist, so the release read as "carries work" - which meant the base never
 * advanced past it and every row above it was unreviewed too. No verdict could fix that, because the
 * thing needing one was the release commit.
 *
 * The classification is derived from what scripts/bump-version.mjs declares it writes, and a declared
 * output is judged by regeneration rather than by line shape. These cases pin the classification half:
 * a release whose only non-marker change is a declared output is a stamp, and the same edit made by
 * hand to a file nothing generates is not.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { GENERATED_FILES, isReleaseCommit } from '../scripts/verdict-gate.mjs';
import { initTempRepo } from './helpers/git-fixture.mjs';

const BASE = {
  'package.json': '{\n  "version": "1.0.0"\n}\n',
  'package-lock.json': '{\n  "version": "1.0.0",\n  "lockfileVersion": 3\n}\n',
  'sw.js': "const VERSION = 'nur-al-dhikr-v1.0.0';\n",
  'js/core/config.js': "export const APP_VERSION = '1.0.0';\n",
  'manifest.json': '{\n  "version": "1.0.0",\n  "version_name": "1.0.0"\n}\n',
  'docs/BACKLOG.md': '# Backlog\n\n> Current version: **v1.0.0**.\n',
  'docs/AGENT-MAP.md': '# Agent map\n\n- tests: 516\n- entries: 872\n',
  'docs/FEATURES.md': '# Features\n\n- one feature\n',
};

function repo() {
  const r = initTempRepo('verdict-generated-');
  // r.write only writes inside the temp directory, so a nested path needs its directory first.
  for (const name of Object.keys(BASE)) mkdirSync(join(r.dir, dirname(name)), { recursive: true });
  for (const [name, text] of Object.entries(BASE)) r.write(name, text);
  r.git(['add', '-A']);
  r.git(['commit', '-qm', 'the baseline']);
  const run = (args) => execFileSync('git', args, { cwd: r.dir, env: r.env, encoding: 'utf8' });
  const release = (files) => {
    for (const [name, text] of Object.entries(files)) r.write(name, text);
    r.git(['add', '-A']);
    r.git(['commit', '-qm', 'release: 1.0.1 - a counted line']);
    return r.git(['rev-parse', 'HEAD']);
  };
  return { r, run, release };
}

const bumped = {
  'package.json': '{\n  "version": "1.0.1"\n}\n',
  'package-lock.json': '{\n  "version": "1.0.1",\n  "lockfileVersion": 3\n}\n',
  'sw.js': "const VERSION = 'nur-al-dhikr-v1.0.1';\n",
  'js/core/config.js': "export const APP_VERSION = '1.0.1';\n",
  'manifest.json': '{\n  "version": "1.0.1",\n  "version_name": "1.0.1"\n}\n',
  'docs/BACKLOG.md': '# Backlog\n\n> Current version: **v1.0.1**.\n',
};

test('the map is a declared generated output, and the classification says so', () => {
  assert.ok(GENERATED_FILES['docs/AGENT-MAP.md'], 'AGENT-MAP.md is classified as generated');
  assert.ok(GENERATED_FILES['docs/agent-map-full.md'], 'agent-map-full.md is too');
});

test('a release whose only other change is a regenerated map is a stamp', () => {
  const { r, run, release } = repo();
  try {
    const sha = release({
      ...bumped,
      'docs/AGENT-MAP.md': '# Agent map\n\n- tests: 517\n- entries: 873\n',
    });
    assert.equal(isReleaseCommit(sha, run), true);
  } finally {
    r.cleanup();
  }
});

test('the same edit made by hand to a file nothing generates is not a stamp', () => {
  const { r, run, release } = repo();
  try {
    const sha = release({
      ...bumped,
      'docs/FEATURES.md': '# Features\n\n- one feature, reworded\n',
    });
    assert.equal(isReleaseCommit(sha, run), false);
  } finally {
    r.cleanup();
  }
});
