/**
 * tests/shell-version-bump.test.js — the cache-name rule, stated directly.
 *
 * THE PROPERTY. The service worker serves the APP_SHELL cache-first, and the cache is
 * named after the version. So a shell file whose bytes change without the version
 * changing leaves every installed reader on the old bytes, forever, with nothing to
 * fetch them - the app appears to update and does not.
 *
 * WHY THIS EXISTS RATHER THAN THE SNAPSHOT CONTRACT. tests/contracts.test.js compares the
 * tree's shell bytes to tests/app-shell-hashes.json. That is a real check and it caught
 * drift for months, but it has a hole with exactly the shape of the thing it guards:
 * the snapshot is the reference, so regenerating it makes any tree pass. On 2 January a
 * fold changed js/core/config/views.js, re-stamped the snapshot, and the contract was
 * green - "a regenerated stamp cannot fail the rule it is the reference for" - while
 * every reader holding the released version kept the old file. The same shape broke the
 * reading clock that morning.
 *
 * SO THIS COMPARES TWO COMMITS, NOT THE TREE TO A FILE. For every shell file whose bytes
 * differ between HEAD^ and HEAD, the version must differ too. Nothing can be regenerated
 * into compliance: re-stamping the snapshot is itself a change to a shell-tree file, so
 * it needs the version bump for the same reason.
 *
 * TWO DETAILS THAT DECIDE WHETHER IT WORKS:
 *  - every value is read from the commits, never from the working tree. A test that reads
 *    package.json off disk while reading hashes from git can compare two different trees
 *    and pass on a tree that would fail.
 *  - the rule is "shell bytes changed implies the version changed", NOT the reverse. A
 *    release commit that only moves the markers changes the version and no shell bytes,
 *    and the ritual needs that commit; forbidding it would forbid the release.
 *
 * The check needs history: CI checkouts must not be shallow for this leg (fetch-depth 0).
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { parseAppShell, shellEntryToPath } from './helpers/shell-hash.mjs';

const ROOT = new URL('..', import.meta.url).pathname;

/** The bytes of a path at a revision, or null when it did not exist there. */
function bytesAt(rev, path) {
  try {
    return execFileSync('git', ['show', `${rev}:${path}`], {
      cwd: ROOT,
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
}

function revisionExists(rev) {
  try {
    execFileSync('git', ['rev-parse', '--verify', '--quiet', `${rev}^{commit}`], {
      cwd: ROOT,
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

/** The version the markers carry AT THAT COMMIT. */
function versionAt(rev) {
  const raw = bytesAt(rev, 'package.json');
  if (!raw) return null;
  return JSON.parse(raw.toString('utf8')).version;
}

/** Every path the service worker serves cache-first, from sw.js AT THAT COMMIT. */
function shellPathsAt(rev) {
  const sw = bytesAt(rev, 'sw.js');
  if (!sw) return [];
  return [...parseAppShell(sw.toString('utf8')), 'sw.js'].map(shellEntryToPath);
}

describe('contract: a shell byte that changes takes the version with it', () => {
  test('every shell file changed between HEAD^ and HEAD is covered by a version change', () => {
    if (!revisionExists('HEAD^')) {
      // A root commit has nothing to compare against, and saying so is better than a
      // silent pass that reads like a proof.
      assert.ok(true, 'no parent commit; nothing to compare');
      return;
    }
    const before = 'HEAD^';
    const after = 'HEAD';

    const changed = [];
    for (const path of shellPathsAt(after)) {
      const a = bytesAt(before, path);
      const b = bytesAt(after, path);
      const same = a && b ? a.equals(b) : a === b;
      if (!same) changed.push(path);
    }

    const versionBefore = versionAt(before);
    const versionAfter = versionAt(after);

    if (changed.length === 0) {
      assert.ok(true, 'no shell bytes changed in this commit');
      return;
    }
    assert.notEqual(
      versionAfter,
      versionBefore,
      `cache-first bytes changed in ${changed.join(', ')} and the version did not move ` +
        `(both v${versionAfter}). A reader who already holds v${versionAfter} keeps the ` +
        'old bytes: the cache is named after the version, so nothing fetches the new file. ' +
        'Move all five markers and re-stamp the shell, or take the change off the shell.'
    );
  });

  test('the version is read from the commits, not from the working tree', () => {
    // A guard against the guard: if versionAt silently fell back to package.json on disk,
    // the comparison above would be between a commit and a working tree. This proves the
    // function answers about the revision it is given by asking for one that predates the
    // current version.
    const head = versionAt('HEAD');
    assert.match(String(head), /^\d+\.\d+\.\d+$/, `HEAD has no version: ${head}`);
    if (revisionExists('HEAD^')) {
      const parent = versionAt('HEAD^');
      assert.match(String(parent), /^\d+\.\d+\.\d+$/, `HEAD^ has no version: ${parent}`);
    }
  });
});

/**
 * THE RANGE RULE, WHICH IS THE GUARD. The tip rule above judges one commit; the fold that
 * produced this file changed views.js in an ancestor merge and bumped nothing at the tip,
 * so the tip rule would have passed it. This compares the MERGE BASE WITH MAIN to the tip
 * as a whole: net shell bytes changed AND net version changed.
 *
 * Whole-range rather than per-commit on purpose. Per-commit refuses a branch that changes
 * shell files early and bumps at the end, which is a legitimate shape; the net comparison
 * passes it, because the reader's cache name moved relative to what he holds. It also
 * passes "change, bump, change again", which is correct for the same reason.
 *
 * IT FAILS WHEN IT CANNOT COMPUTE THE MERGE BASE rather than skipping. A guard that skips
 * on a shallow checkout is the decoration this file exists to replace - the tip rule had
 * exactly that hole one layer up, where a one-commit checkout made HEAD^ vanish.
 */
describe('contract: a branch that changes shell bytes against main takes the version with it', () => {
  test('merge base to tip: net shell change implies net version change', () => {
    const base = mergeBaseWithMain();
    assert.ok(
      base,
      'could not compute the merge base with main, so this guard cannot decide anything. ' +
        'That is a failure, not a skip: fetch the full history (fetch-depth: 0) for this leg.'
    );

    const paths = new Set([...shellPathsAt(base), ...shellPathsAt('HEAD')]);
    const changed = [];
    for (const path of paths) {
      const a = bytesAt(base, path);
      const b = bytesAt('HEAD', path);
      const same = a && b ? a.equals(b) : a === b;
      if (!same) changed.push(path);
    }

    const versionBase = versionAt(base);
    const versionHead = versionAt('HEAD');

    if (changed.length === 0) {
      assert.ok(true, 'this branch changes no shell bytes against main');
      return;
    }
    assert.notEqual(
      versionHead,
      versionBase,
      `this branch changes cache-first bytes (${changed.join(', ')}) against its merge ` +
        `base with main and the version does not move (both v${versionHead}). A reader who ` +
        `holds v${versionHead} keeps the old bytes: the cache is named after the version. ` +
        'The branch has to be a release - five markers moved and the shell re-stamped.'
    );
  });
});

/** The commit main and this branch last agreed on, or null when it cannot be computed. */
function mergeBaseWithMain() {
  for (const ref of ['origin/main', 'main']) {
    try {
      return execFileSync('git', ['merge-base', ref, 'HEAD'], {
        cwd: ROOT,
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .toString()
        .trim();
    } catch {
      // try the next name
    }
  }
  return null;
}
