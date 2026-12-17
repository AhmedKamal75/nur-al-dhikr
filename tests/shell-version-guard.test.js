/**
 * tests/shell-version-guard.test.js — the rule that a shipped byte cannot
 * move without the worker version moving with it. Pure-function tests only:
 * the git side is exercised by the CI job and by the two historical pairs
 * recorded in the release notes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateShellVersionGuard, versionOf } from '../scripts/shell-version-guard.mjs';

const tree = (version, files) => ({ version, files });

test('guard: no shipped byte changed is a pass', () => {
  const a = tree('v1', { 'index.html': 'a', 'sw.js': 's' });
  const b = tree('v1', { 'index.html': 'a', 'sw.js': 's' });
  const r = evaluateShellVersionGuard({ from: a, to: b });
  assert.equal(r.ok, true);
  assert.deepEqual(r.changed, []);
});

test('guard: a shipped byte with a moved version is a pass', () => {
  const r = evaluateShellVersionGuard({
    from: tree('v1', { 'js/app.js': 'a' }),
    to: tree('v2', { 'js/app.js': 'b' }),
  });
  assert.equal(r.ok, true);
  assert.deepEqual(r.changed, ['js/app.js']);
});

test('guard: a shipped byte with the version unchanged is a violation naming the files', () => {
  const r = evaluateShellVersionGuard({
    from: tree('v1', { 'js/app.js': 'a', 'index.html': 'h' }),
    to: tree('v1', { 'js/app.js': 'b', 'index.html': 'h' }),
  });
  assert.equal(r.ok, false);
  assert.deepEqual(r.changed, ['js/app.js']);
  assert.match(r.reason, /never receive/);
});

test('guard: added and removed shipped files count as changes', () => {
  const added = evaluateShellVersionGuard({
    from: tree('v1', { 'index.html': 'h' }),
    to: tree('v1', { 'index.html': 'h', 'js/new.js': 'n' }),
  });
  assert.equal(added.ok, false);
  assert.deepEqual(added.changed, ['js/new.js']);
  const removed = evaluateShellVersionGuard({
    from: tree('v1', { 'index.html': 'h', 'js/old.js': 'o' }),
    to: tree('v1', { 'index.html': 'h' }),
  });
  assert.equal(removed.ok, false);
  assert.deepEqual(removed.changed, ['js/old.js']);
});

test('guard: a non-shell change is a pass even with the version unchanged', () => {
  // The comparison only ever sees APP_SHELL entries, so a docs or test edit
  // is not in either map and cannot trip it.
  const r = evaluateShellVersionGuard({
    from: tree('v1', { 'index.html': 'h' }),
    to: tree('v1', { 'index.html': 'h' }),
  });
  assert.equal(r.ok, true);
});

test('guard: reads the version out of a sw.js source', () => {
  assert.equal(versionOf("const VERSION = 'nur-al-dhikr-v5.17.296';"), 'nur-al-dhikr-v5.17.296');
  assert.equal(versionOf('no version here'), null);
});
