// (2026-12-30) A RELEASE HEAD THAT DOES NOT CONTAIN main WOULD DELETE A LIVE
// RELEASE. review/perf-1 was cut from 14ba58ee, before 5.17.390 shipped on
// ce0b50ad, and every light was green: the gate, the marker and the reviewer all
// pass a head that quietly reverts a release, because none of them asks whether
// the head contains what is already live. This is that question, and it is
// asked before the fast leg runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headContainsMain } from '../scripts/release-line-guard.mjs';

// origin/main exists in these two cases; only the ancestor question fails.
const git = (result) => (args) => {
  if (args.includes('--verify')) return '';
  if (result instanceof Error) throw result;
  return result;
};

test('a head that contains origin/main passes', () => {
  assert.equal(headContainsMain(git('')).ok, true);
});

test('a head that does not contain origin/main is refused, and the refusal says why', () => {
  const err = Object.assign(new Error('Command failed: git merge-base --is-ancestor'), {
    status: 1,
  });
  const verdict = headContainsMain(git(err));
  assert.equal(verdict.ok, false);
  assert.match(verdict.reason, /does not contain origin\/main/);
  assert.match(verdict.reason, /revert/i);
});

test('no origin/main at all is a refusal, not a pass', () => {
  const noMain = () => {
    throw Object.assign(new Error('fatal: Needed a single revision'), { status: 128 });
  };
  const verdict = headContainsMain(noMain);
  assert.equal(verdict.ok, false);
  assert.match(verdict.reason, /origin\/main/);
});
