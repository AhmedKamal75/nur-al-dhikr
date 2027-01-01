/**
 * tests/verdicts-record.test.js — the record parses, or it cannot be cited.
 *
 * A row's head is what verdict-gate resolves a citation against: it must be the
 * full sha the verdict was given on. An eight-character abbreviation looks
 * right, reads right, and refuses a future citation - which is how this file
 * shipped a short sha twice in one day. The shape is asserted here rather than
 * discovered by the gate at the worst possible moment.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const RECORD = join(import.meta.dirname, '..', 'docs', 'VERDICTS.md');

const rows = () =>
  readFileSync(RECORD, 'utf8')
    .split('\n')
    .map((line) => /^\|\s*(agentmsg-[A-Za-z0-9]+)\s*\|\s*([^|]*?)\s*\|/.exec(line))
    .filter(Boolean)
    .map((m) => ({ id: m[1], head: m[2] }));

test('every row names a full forty-character head', () => {
  const bad = rows().filter((r) => !/^[0-9a-f]{40}$/.test(r.head));
  assert.deepEqual(
    bad,
    [],
    `rows whose head is not a full sha:\n  ${bad.map((r) => `${r.id} -> ${JSON.stringify(r.head)}`).join('\n  ')}`
  );
});

test('every row names an id in the shape the gate accepts', () => {
  const bad = rows().filter((r) => !/^agentmsg-[A-Za-z0-9]{10,}$/.test(r.id));
  assert.deepEqual(bad, [], `rows whose id is malformed: ${JSON.stringify(bad)}`);
});

test('the record has rows at all', () => {
  assert.ok(rows().length > 50, `expected the record to carry rows, saw ${rows().length}`);
});
