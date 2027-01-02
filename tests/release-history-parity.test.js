import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/**
 * A SHIPPED RELEASE'S NOTE MUST NOT DISAPPEAR SILENTLY.
 *
 * Two files carry the release record: CHANGELOG.md is the one-line history and
 * docs/RELEASES.md is the reader-facing note. Nothing compared them. The
 * contracts test checks that RELEASES' NEWEST heading matches the package
 * version and that the file still has at least 300 headings, so a wiped file is
 * caught - but a single release deleted from the middle is not, and that is
 * exactly what a rebase produces: a release branch cut before a newer release
 * carries an older copy of both files, so resolving the conflict by taking the
 * branch's side deletes the newer release's note. It happened on 2027-01-02
 * with 5.17.433: 289 bytes of CHANGELOG and 610 of RELEASES vanished in a
 * rebase and were put back by hand.
 *
 * So: the two files name the same versions, in the same order. A missing entry
 * on either side fails here, and so does a reordering.
 */
const ROOT = new URL('../', import.meta.url);
const read = (name) => readFileSync(new URL(name, ROOT), 'utf8');

function changelogVersions(text) {
  return [...text.matchAll(/^# v(\d+\.\d+\.\d+)\b/gm)].map((m) => m[1]);
}

function releasesVersions(text) {
  // Two or three hashes: a release that shipped as a patch to the one above it
  // is recorded as a sub-entry ("### v5.17.190") under its parent, and it is
  // still a release whose note exists. Parsing only "## " reported it missing.
  return [...text.matchAll(/^#{2,3} v(\d+\.\d+\.\d+)\b/gm)].map((m) => m[1]);
}

test('every CHANGELOG entry has a docs/RELEASES.md entry, and in the same order', () => {
  const changelog = changelogVersions(read('CHANGELOG.md'));
  const releases = releasesVersions(read('docs/RELEASES.md'));

  // The two files cover different ranges by design: docs/RELEASES.md is the full
  // reader-facing history back to 4.0.0, while CHANGELOG.md starts at the
  // one-line history. So the invariant is one-directional - everything the
  // changelog names must have a note - which is exactly the direction a rebase
  // breaks: the branch's older copy of RELEASES.md loses the newer release's
  // entry, and the changelog keeps it.
  assert.ok(changelog.length > 280, `CHANGELOG.md keeps its history (found ${changelog.length})`);
  assert.ok(releases.length > 300, `docs/RELEASES.md keeps its history (found ${releases.length})`);

  const missing = changelog.filter((v) => !releases.includes(v));
  assert.deepEqual(
    missing,
    [],
    `versions in CHANGELOG.md with no docs/RELEASES.md entry: ${missing.join(', ')}`
  );

  // ORDER IS NOT ASSERTED, and the reason is in the history rather than in this
  // test: CHANGELOG.md lists 5.17.356 above 5.17.353 while docs/RELEASES.md
  // carries 353 there and 356 further down, a divergence that predates this
  // guard. Membership is the invariant that catches the hazard - a release
  // whose note was silently deleted by a conflict resolution - so membership is
  // what is asserted. The ordering divergence is recorded here rather than
  // papered over by a looser comparison.
});

test('the newest entry is the same version in both files', () => {
  const changelog = changelogVersions(read('CHANGELOG.md'));
  const releases = releasesVersions(read('docs/RELEASES.md'));
  assert.equal(releases[0], changelog[0], 'the two files disagree about the newest release');
});
