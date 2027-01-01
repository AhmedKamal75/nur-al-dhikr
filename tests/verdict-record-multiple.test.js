/**
 * tests/verdict-record-multiple.test.js - a record commit records verdicts in the plural.
 *
 * (2027-01-01, Main) recordOnlyCommit read the FIRST Verdict trailer, so a commit carrying both the NO
 * it was writing down and the YES that replaced it was decided by whichever came first. That is an
 * ordered field standing in for the meaning of a commit. Every trailer is read now, and the commit is
 * a valid row commit when at least one of them is a YES for a head at or below it.
 *
 * recordOnlyCommit takes `run` as a parameter, so these cases drive the decision without a repository:
 * the message is the fixture, and the git answers the function asks for are stubs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { recordOnlyCommit } from '../scripts/verdict-gate.mjs';

const NO_ID = 'agentmsg-01MB8PQFS68QWJDWDS9ER2THVZ';
const YES_ID = 'agentmsg-01MB8QPQYP96GS5Z9JTHVFR4DH';
const NO_HEAD = 'a'.repeat(40);
const YES_HEAD = 'b'.repeat(40);

const ROWS = [
  { id: NO_ID, head: NO_HEAD, verdict: `NO on ${NO_HEAD}, it is wrong`, no: true },
  { id: YES_ID, head: YES_HEAD, verdict: `YES on ${YES_HEAD}. Land it.`, no: false },
];

/** A `run` that answers the four questions recordOnlyCommit asks, in the shape it asks them. */
const runner = (message) => (args) => {
  if (args[0] === 'log') return message;
  if (args[0] === 'merge-base') return '';
  if (args[0] === 'rev-list') return '';
  if (args[0] === 'diff') return 'docs/VERDICTS.md';
  if (args[0] === 'show') return 'line\n';
  throw new Error(`unexpected git call: ${args.join(' ')}`);
};

const commit = (message) => recordOnlyCommit('c'.repeat(40), ROWS, runner(message));

test('a record commit carrying a NO and a YES is covered by the YES', () => {
  const out = commit(`docs: both verdicts\n\nVerdict: ${NO_ID}\nVerdict: ${YES_ID}\n`);
  assert.equal(out.ok, true, out.why);
  assert.equal(out.id, YES_ID, 'the YES is the id that covers it, whatever order they came in');
});

test('the same commit with the trailers the other way round is covered too', () => {
  const out = commit(`docs: both verdicts\n\nVerdict: ${YES_ID}\nVerdict: ${NO_ID}\n`);
  assert.equal(out.ok, true, out.why);
  assert.equal(out.id, YES_ID);
});

test('a record commit carrying only a NO is refused, and says which id', () => {
  const out = commit(`docs: a refusal\n\nVerdict: ${NO_ID}\n`);
  assert.equal(out.ok, false, 'a NO can never cover anything');
  assert.match(out.why, new RegExp(NO_ID));
});

test('no trailer at all is still refused', () => {
  const out = commit('docs: a row with no trailer\n');
  assert.equal(out.ok, false);
  assert.match(out.why, /no "Verdict: <id>" trailer/);
});
