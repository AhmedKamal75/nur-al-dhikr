/**
 * tests/verdict-shell-stamp.test.js — the release's shell claim is checked at the release.
 *
 * tests/app-shell-hashes.json used to be checked on every push by a step nobody runs between
 * releases, which made a green check mean "someone ran the script". It is a release's claim:
 * this release ships this shell. The gate compares the stamp against the shell at the release
 * commit, whether or not the stamp is in the release's own diff - which is the case the
 * per-push step could not see, a release that changes the shell below it and never re-stamps.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

import { shellStampDrift } from '../scripts/verdict-gate.mjs';

const sha = (text) => createHash('sha256').update(text).digest('hex');

test('a stamp that matches the shell is clean', () => {
  const drift = shellStampDrift({
    snapshot: { version: '5.17.421', files: { 'js/a.js': sha('a') } },
    shellFiles: ['js/a.js'],
    version: '5.17.421',
    readBlob: () => Buffer.from('a'),
  });
  assert.deepEqual(drift, []);
});

test('a shell file that changed without a re-stamp is named', () => {
  const drift = shellStampDrift({
    snapshot: { version: '5.17.420', files: { 'js/a.js': sha('a') } },
    shellFiles: ['js/a.js'],
    version: '5.17.420',
    readBlob: () => Buffer.from('changed'),
  });
  assert.deepEqual(drift, ['js/a.js (changed)']);
});

test('a release whose version moved past the stamp is named', () => {
  const drift = shellStampDrift({
    snapshot: { version: '5.17.420', files: {} },
    shellFiles: [],
    version: '5.17.421',
    readBlob: () => null,
  });
  assert.deepEqual(drift, ['version: stamped 5.17.420 vs release 5.17.421']);
});

test('a stamped file that is gone, and a shipped file that was never stamped', () => {
  const drift = shellStampDrift({
    snapshot: { version: '5.17.421', files: { 'js/gone.js': sha('x') } },
    shellFiles: ['js/new.js'],
    version: '5.17.421',
    readBlob: () => null,
  });
  assert.deepEqual(drift, [
    'js/gone.js (missing at the release)',
    'js/new.js (ships but is not stamped)',
  ]);
});

test('an unreadable stamp is a drift, not a pass', () => {
  assert.deepEqual(shellStampDrift({ snapshot: null, version: '5.17.421', readBlob: () => null }), [
    'the stamp is not readable JSON',
  ]);
});
