/**
 * tests/verdict-gate-blank-line.test.js — a blank line is not a line a release can lose.
 *
 * 5.17.420 deleted one empty line between the 5.17.419 and 5.17.418 sections of docs/RELEASES.md
 * and the release-shape check refused the release for it: "loses or rewrites a line instead of
 * gaining one", the lost line being empty. The walk ignores whitespace-only lines on both sides
 * now. The second and third tests are the guard on that loosening: a line that says something
 * still cannot be deleted, and a heading still cannot be rewritten.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { gainsOnly } from '../scripts/verdict-gate.mjs';

const PARENT = [
  '# Releases',
  '',
  '## v5.17.419 - the big numbers',
  '',
  'note for 419',
  '',
  '## v5.17.418 - the references',
  '',
  'note for 418',
  '',
].join('\n');

test('a release that deletes one empty line is still gaining lines', () => {
  const tip = [
    '# Releases',
    '',
    '## v5.17.420 - the year',
    '',
    'note for 420',
    '',
    '## v5.17.419 - the big numbers',
    '',
    'note for 419',
    '## v5.17.418 - the references',
    '',
    'note for 418',
    '',
  ].join('\n');
  const result = gainsOnly(PARENT, tip, '5.17.419', '5.17.420', 'docs/RELEASES.md');
  assert.equal(result.ok, true, 'the empty line between 419 and 418 is not information');
});

test('a release that deletes a line with words in it is still refused', () => {
  const tip = [
    '# Releases',
    '',
    '## v5.17.420 - the year',
    '',
    'note for 420',
    '',
    '## v5.17.419 - the big numbers',
    '',
    '## v5.17.418 - the references',
    '',
    'note for 418',
    '',
  ].join('\n');
  const result = gainsOnly(PARENT, tip, '5.17.419', '5.17.420', 'docs/RELEASES.md');
  assert.equal(result.ok, false, 'a shipped note cannot be deleted');
});

test('a release that rewrites a shipped heading is still refused', () => {
  const tip = PARENT.replace(
    '## v5.17.418 - the references',
    '## v5.17.418 - the same thing'
  ).replace('# Releases', '# Releases\n\n## v5.17.420 - the year\n\nnote for 420');
  const result = gainsOnly(PARENT, tip, '5.17.419', '5.17.420', 'docs/RELEASES.md');
  assert.equal(result.ok, false, 'a shipped heading cannot be relabelled');
});
