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
import { newestEntry, verdictIdOf, versionOf } from '../scripts/verdict-gate.mjs';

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

  // (2026-12-28, reviewer) A MALFORMED ID IS NOT AN ID. The gate's whole value is
  // that the id can be looked up; "Reviewed before the merge: yes" or a truncated
  // id would pass a looser check and anchor nothing.
  test('a malformed id is refused', () => {
    const malformed = ENTRY.replace('agentmsg-01ABCDEFGHJKMNPQRSTVWXYZ01', 'yes');
    assert.equal(verdictIdOf(newestEntry(malformed)), '');
    const short = ENTRY.replace('agentmsg-01ABCDEFGHJKMNPQRSTVWXYZ01', 'agentmsg-01AB');
    assert.equal(verdictIdOf(newestEntry(short)), '');
  });

  // (2026-12-28, reviewer) AND THE NOTE MUST BE THE RELEASE AT THIS HEAD. A note
  // for an older version cites a verdict for bytes that are no longer shipping,
  // which is how a stale note passes for the push.
  test('the note is the release sw.js says it is shipping', () => {
    assert.equal(versionOf(newestEntry(ENTRY)), 'v9.9.9');
    assert.notEqual(versionOf(newestEntry(ENTRY)), 'v9.9.8', 'a stale entry must not match');
    assert.equal(versionOf('# Release notes\n\nno entries here\n'), '');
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

/**
 * (2026-12-31, verdict NO on cf1064da, instance ten) THE ID MUST RESOLVE, NOT MERELY LOOK RIGHT.
 * The dead string below has the exact shape of a real verdict id - prefix, length, alphabet - and
 * it names nothing. Shape-checking let it through; resolving it against the record of verdicts
 * received is what refuses it.
 */
test('a verdict id resolves against the record, and a well-shaped fake does not', async () => {
  const { verdictRecords } = await import('../scripts/verdict-gate.mjs');
  const { readFileSync } = await import('node:fs');
  const records = verdictRecords(
    readFileSync(new URL('../docs/VERDICTS.md', import.meta.url), 'utf8')
  );
  assert.ok(records.length > 0, 'the record has verdicts in it');
  assert.ok(
    records.some((row) => row.id === 'agentmsg-01MB4F5S5EEMMY26X62MGVS76R'),
    'the id 5.17.399 shipped under is in the record'
  );
  assert.ok(
    !records.some((row) => row.id === 'agentmsg-01MB4ET4D8VZ3WQ7XK6H2N9C5R'),
    'and the id that was typed by hand before its send existed is not a verdict at all'
  );
  for (const row of records) {
    assert.match(row.head, /^[0-9a-f]{40}$/, `row ${row.id} names a full head`);
  }
});
