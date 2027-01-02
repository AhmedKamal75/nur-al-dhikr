#!/usr/bin/env node
/**
 * scripts/bump-version.mjs — one command that moves the release number, and
 * refuses rather than half-doing it.
 *
 * (v5.17.337, C122) On 5.17.336 the bump touched four markers and the tree had
 * five: manifest.json carries `version` and `version_name` beside the three
 * everyone remembers, and docs/BACKLOG.md states the version the tree is on.
 * Both were caught by contract tests, both cost a gate run, and both were the
 * same fault - a list in someone's habit that was shorter than the tree.
 *
 * So this is not a longer list. Each marker is a PATTERN with a required match
 * count, and a pattern that does not match is a failure that names the file and
 * the pattern rather than a silent four-of-five. After the markers it runs every
 * generator the tree has, in the settled order, and then the checks that compare
 * the markers to each other - so a marker that gets added later and not wired in
 * here fails this command instead of failing a gate ten minutes later.
 *
 *   node scripts/bump-version.mjs 5.17.337
 *   npm run bump -- 5.17.337
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('..', import.meta.url).pathname;

/**
 * Every file that carries the number, and how many times the CURRENT number must
 * appear in it. Counting the old version rather than matching a shape is what
 * keeps package-lock.json honest: it holds ninety-odd dependency versions, and a
 * shape-based pattern happily "bumps" all of them.
 */
// A version ships with the sentence that describes it or it does not ship. The
// heading is matched whole, not as a prefix, so v5.17.42 cannot satisfy v5.17.428,
// and it is the version about to be written that is looked for, not the current
// one, so the first release after this check cannot pass on its predecessor's entry.
export function hasChangelogEntry(changelog, version) {
  return String(changelog)
    .split('\n')
    .some((line) =>
      new RegExp(`^#\\s*v${version.replace(/\./g, '\\.')}(?:\\s|$)`).test(line.trim())
    );
}

export const MARKERS = [
  { file: 'package.json', expect: 1 },
  { file: 'package-lock.json', expect: 2 },
  { file: 'js/core/config.js', expect: 1 },
  { file: 'sw.js', expect: 1 },
  { file: 'manifest.json', expect: 2 },
  { file: 'docs/BACKLOG.md', expect: 1 },
];

/** Every generator the tree has, in the order that settles. */
export const GENERATORS = [
  { run: ['node', ['scripts/whats-new.mjs', '--write']], outputs: ['data/whats-new.json'] },
  { run: ['node', ['scripts/data-manifest.mjs', '--write']], outputs: ['data/manifest.json'] },
  { run: ['node', ['scripts/snapshot-shell.mjs']], outputs: ['tests/app-shell-hashes.json'] },
  // These are the same commands the npm aliases run - whats-new, manifest:generate, snapshot-shell -
  // written as the node invocations the verdict gate re-derives generated files with, so the bump and
  // the gate read one declaration instead of two lists.
  // agent-map.mjs writes BOTH map files. They were missing from the verdict gate's stamp set for
  // exactly this reason: the bump never said what it writes, so the gate kept a hand list and the
  // hand list was short by two. Declaring them here is what makes the gate's classification derived.
  {
    run: ['node', ['scripts/agent-map.mjs']],
    outputs: ['docs/AGENT-MAP.md', 'docs/agent-map-full.md'],
  },
];

/** The checks that compare the markers to each other. */
export const CHECKS = [
  ['node', ['--test', 'tests/contracts.test.js', 'tests/backlog-consistency.test.js']],
  ['node', ['scripts/data-manifest.mjs', '--check']],
  // CHANGELOG.md is a release marker that no generator writes and that the two
  // suites above do not read. On 5.17.342 the bump reported every marker moved,
  // and the gate then failed on tests/error-screen-a11y-v130.test.js wanting a
  // heading for the new version in this file. A release that needs a hand-written
  // commit to go green keeps needing one, so the bumper asks the question itself.
  ['node', ['scripts/changelog-marker.mjs']],
];

function main() {
  const next = process.argv[2];
  if (!/^\d+\.\d+\.\d+$/.test(next ?? '')) {
    console.error('usage: node scripts/bump-version.mjs <major.minor.patch>');
    process.exit(2);
  }

  // Only a person can say what a release did, so the changelog cannot be
  // generated - it can only be required. This stops before a single file is
  // touched, because a half-bumped tree looks done and an unbumped one does not.
  const changelog = readFileSync(ROOT + 'CHANGELOG.md', 'utf8');
  if (!hasChangelogEntry(changelog, next)) {
    console.error(
      `bump: CHANGELOG.md has no "# v${next} " entry. Write what this release changes, then bump: ` +
        'the version and the sentence describing it ship together.'
    );
    process.exit(1);
  }

  const run = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit' });

  // One pass over the markers. Every pattern is applied to what the previous ones
  // wrote, and a pattern that matches the wrong number of times stops the run
  // before anything is generated - a half-bumped tree is worse than an unbumped
  // one, because it looks done.
  const current = JSON.parse(readFileSync(ROOT + 'package.json', 'utf8')).version;
  const edited = new Map();
  for (const { file, expect } of MARKERS) {
    const source = edited.get(file) ?? readFileSync(ROOT + file, 'utf8');
    const found = source.split(current).length - 1;
    if (found !== expect) {
      console.error(
        `bump: ${file} carries the current version ${found} time(s), expected ${expect}. ` +
          'A marker was added, removed or reworded; fix this table rather than the count.'
      );
      process.exit(1);
    }
    edited.set(file, source.split(current).join(next));
  }
  for (const [file, contents] of edited) writeFileSync(ROOT + file, contents);
  console.log(`bump: ${[...edited.keys()].join(', ')} -> ${next}`);

  for (const {
    run: [cmd, args],
  } of GENERATORS) {
    console.log(`bump: ${cmd} ${args.join(' ')}`);
    run(cmd, args);
  }
  for (const [cmd, args] of CHECKS) {
    console.log(`bump: ${cmd} ${args.join(' ')}`);
    run(cmd, args);
  }
  console.log(`bump: ${next} is in every marker and every generator has run`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
