/**
 * tests/verdict-line.test.js — the verdict line is checked before main, not after.
 *
 * (2026-12-28) 5.17.376 reached main without a "Reviewed before the merge:" line
 * in its release note. Every local gate passed: the contracts suite, the changelog
 * marker and whats-new do not look at that line, and the only check that does ran
 * in CI, on main, after the bytes were live. A gate that runs where nothing
 * depends on it is a report.
 *
 * So the check now runs in the one path that can land a head on main -
 * scripts/push-reviewed.mjs - and these tests hold the two halves of that: the
 * checker finds the line when it is there and refuses when it is not, and the
 * push path actually calls it before it pushes. If someone removes the call, the
 * gate goes back to being a report and this file says so.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { newestEntry, verdictIdOf } from '../scripts/verdict-gate.mjs';

const ROOT = join(import.meta.dirname, '..');

const ENTRY = `# Release notes

## v9.9.9 - A release

- Something a reader gets.

Reviewed before the merge: agentmsg-01ABCDEFGHJKMNPQRSTVWXYZ01

## v9.9.8 - An older release

- An older thing.
`;

describe('the release note cites the verdict it was reviewed under', () => {
  test('the newest entry is the one at the top of the file', () => {
    assert.match(newestEntry(ENTRY), /v9\.9\.9/);
  });

  test('an entry that cites a verdict is read', () => {
    assert.equal(verdictIdOf(newestEntry(ENTRY)), 'agentmsg-01ABCDEFGHJKMNPQRSTVWXYZ01');
  });

  test('an entry with no verdict line has no id', () => {
    const withoutLine = ENTRY.replace(/\nReviewed before the merge: [^\n]+\n/, '\n');
    assert.equal(verdictIdOf(newestEntry(withoutLine)), '');
  });

  test('the push path runs the gate before it pushes', () => {
    const source = readFileSync(join(ROOT, 'scripts/push-reviewed.mjs'), 'utf8');
    const gateAt = source.indexOf('scripts/verdict-gate.mjs');
    const pushAt = source.indexOf("'push'");
    assert.ok(gateAt > 0, 'push-reviewed.mjs no longer runs scripts/verdict-gate.mjs');
    assert.ok(
      pushAt > gateAt,
      'the gate runs after the push, which is the fault this file exists for'
    );
  });
});
