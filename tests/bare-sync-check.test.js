/**
 * tests/bare-sync-check.test.js — the check that says which two trees disagree.
 *
 * It exists because a test cloned a bare repository nine commits behind main and reported a rule as
 * broken when the rule was fine. A silent mismatch is worse than a red: it makes the evidence wrong
 * in the direction of "the code is broken".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { compareMains } from '../scripts/bare-sync-check.mjs';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);

test('the same sha is ok, and says which', () => {
  const v = compareMains(A, A);
  assert.equal(v.ok, true);
  assert.match(v.why, new RegExp(A));
});

test('two different shas are refused, and BOTH are printed', () => {
  const v = compareMains(A, B);
  assert.equal(v.ok, false);
  assert.match(v.why, new RegExp(A), 'the bare sha is in the message');
  assert.match(v.why, new RegExp(B), 'the upstream sha is in the message');
  assert.match(v.why, /would measure the older tree/);
});

test('a missing side is a refusal, not a pass', () => {
  assert.equal(compareMains('', B).ok, false);
  assert.equal(compareMains(A, '').ok, false);
  assert.equal(compareMains('', '').ok, true);
});
