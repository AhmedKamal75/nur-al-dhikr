/**
 * tests/verdict-merge-notice.test.js — the notice must be true of the merge it prints on.
 *
 * ownRecordOnly became true for every clean merge, so the record-only sentence was printed on a
 * clean merge of a branch that adds js/probe-clean.js - a merge that adds nothing of its own is not
 * a merge that adds the record. The reviewer found it by running exactly that.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mergeNoticeLines } from '../scripts/verdict-gate.mjs';

test('a clean merge that adds code does NOT claim to add the record', () => {
  const lines = mergeNoticeLines({ own: [], ownRecordOnly: true }).join('\n');
  assert.doesNotMatch(lines, /adds only docs\/VERDICTS\.md/);
  assert.match(lines, /adds nothing of its own: every byte came from a verdicted parent/);
  assert.match(lines, /THE MERGED TREE IS NOT VERIFIED BY EITHER VERDICT/);
  assert.match(lines, /CI must run on this merge commit/);
});

test('a merge that resolved the record says so', () => {
  const lines = mergeNoticeLines({ own: ['docs/VERDICTS.md'], ownRecordOnly: true }).join('\n');
  assert.match(lines, /adds only docs\/VERDICTS\.md/);
  assert.doesNotMatch(lines, /adds nothing of its own/);
});
