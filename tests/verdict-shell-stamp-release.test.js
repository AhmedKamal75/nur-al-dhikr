/**
 * tests/verdict-shell-stamp-release.test.js — the release path itself, on a real release commit.
 *
 * The unit test beside this one proves the comparison. This proves the WIRING: that a release
 * commit which ships a shell it never stamped is refused by the gate's own release path, in this
 * repository, with this repository's note and stamp.
 *
 * The instrument is the one the reviewer used by hand: take a real release commit, bump the
 * markers and add the note, leave tests/app-shell-hashes.json where it was, and run the gate.
 * A synthetic fixture would have to invent the note and the stamp; this uses ours.
 *
 * A function-level proof was not enough - the first version of this wiring was checked that way
 * and could not show the block running at all.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const RELEASE = '95b822ed2a8a7dad4afa59f1d353abbc3af49b57';
const NEXT = '5.17.421';

const git = (cwd, args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

test('a release commit that leaves the shell stamp behind is refused, and names the drift', () => {
  const dir = mkdtempSync(join(tmpdir(), 'shell-stamp-release-'));
  try {
    git(ROOT, ['clone', '--quiet', '--local', '--shared', ROOT, dir]);
    // No node_modules in the clone: the gate reads the tree, and a symlink would be committed as a
    // file the release carries, which refuses the release for the wrong reason.
    git(dir, ['checkout', '--quiet', RELEASE]);

    // The markers, by hand: bump-version would re-stamp the shell, which is the one thing this
    // release must not do.
    const edit = (file, from, to) => {
      const p = join(dir, file);
      const text = readFileSync(p, 'utf8');
      assert.ok(text.includes(from), `${file} does not carry ${from}`);
      writeFileSync(p, text.split(from).join(to));
    };
    edit('package.json', '"version": "5.17.420"', `"version": "${NEXT}"`);
    edit('sw.js', 'nur-al-dhikr-v5.17.420', `nur-al-dhikr-v${NEXT}`);
    edit('js/core/config.js', '5.17.420', NEXT);
    // The note, so the release is the release: the gate refuses a bump without one before it ever
    // reaches the shape checks, and the point here is the stamp.
    const releases = join(dir, 'docs/RELEASES.md');
    const note = `## v${NEXT} - the shell stamp\n\nReviewed before the merge: agentmsg-01MB855JT9DGHV1Z64QJ01YF5A\n\nA release that ships a shell it never stamped.\n\n`;
    writeFileSync(releases, note + readFileSync(releases, 'utf8'));

    git(dir, ['add', 'package.json', 'sw.js', 'js/core/config.js', 'docs/RELEASES.md']);
    // AMEND the release commit rather than adding one above it: the instrument is a real release
    // commit whose declaration is untrue, and a commit on top would be refused first for being
    // unverdicted, before the shape checks ever run.
    git(dir, [
      '-c',
      'user.name=t',
      '-c',
      'user.email=t@example.invalid',
      'commit',
      '--quiet',
      '--amend',
      '-m',
      `release: ${NEXT} - a probe that skips the stamp`,
    ]);

    let status = 0;
    let output = '';
    try {
      output = execFileSync('node', ['scripts/verdict-gate.mjs'], {
        cwd: dir,
        encoding: 'utf8',
        stdio: 'pipe',
      });
    } catch (err) {
      status = err.status;
      output = `${err.stdout || ''}${err.stderr || ''}`;
    }
    assert.equal(status, 1, `the gate must refuse this release:\n${output}`);
    // The gate names the stamp, and says which way it disagrees. Two mechanisms can answer this
    // case - the generator comparison (the stamp is in a release's own diff) and the shell-vs-stamp
    // comparison added here (it is not) - and the point of the test is that the case is REFUSED and
    // the file is NAMED, not which of the two spoke.
    assert.match(output, /tests\/app-shell-hashes\.json/);
    assert.match(output, /not what its generator writes|\(changed\)/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
