#!/usr/bin/env node
/**
 * scripts/changelog-marker.mjs — the version in package.json has a heading in
 * CHANGELOG.md, and nothing generates it.
 *
 * WHY THIS EXISTS
 * `npm run bump` moves every marker it knows and then runs the generators and the
 * checks that compare markers to each other. CHANGELOG.md is a marker and it is
 * none of those things: no generator writes it, and the check that reads it lives
 * in tests/error-screen-a11y-v130.test.js, which the bumper does not run.
 *
 * On 5.17.342 that gap cost a gate run. The bump reported "5.17.342 is in every
 * marker and every generator has run", the release was dispatched, and the unit
 * tests failed on:
 *
 *   release markers are aligned at the current release: expected /v5\.17\.342/,
 *   input starts "# v5.17.341"
 *
 * The same file was hit twice in one evening from two directions: first a rule
 * that would have renamed the newest heading, then a marker with nothing that
 * generates or checks it. A release that needs a hand-written commit to go green
 * will keep needing one, which is the definition of a ritual that does not hold.
 *
 * WHAT THIS ASSERTS
 * A heading `# v<version> - <title>` for the version in package.json, at the top
 * of the file. It does not check the entry's wording - that is the release's
 * business, and the What's new list and its Arabic come from docs/RELEASES.md,
 * not from here.
 *
 * Usage:  node scripts/changelog-marker.mjs           (check, exit 1 on failure)
 *         node scripts/changelog-marker.mjs --check   (same)
 */
import { readFileSync } from 'node:fs';

const ROOT = new URL('..', import.meta.url).pathname;
const { version } = JSON.parse(readFileSync(`${ROOT}package.json`, 'utf8'));
const changelog = readFileSync(`${ROOT}CHANGELOG.md`, 'utf8');

const heading = `# v${version} - `;
const firstHeading = changelog.split('\n').find((line) => line.startsWith('# v')) || '(none)';

if (!changelog.startsWith(heading)) {
  console.error(
    `changelog-marker: CHANGELOG.md does not open with "${heading}".\n` +
      `  package.json is on ${version}; the file opens with "${firstHeading}".\n` +
      '  The release entry is written by hand: add the new heading and its bullet,\n' +
      '  verbatim from docs/RELEASES.md, above the previous version.'
  );
  process.exit(1);
}

console.log(`changelog-marker: ok (CHANGELOG.md opens with ${version})`);
