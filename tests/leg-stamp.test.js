/**
 * tests/leg-stamp.test.js — the fast leg's stamps are claims about a tree, and every refusal the
 * release path depends on is asserted here, not inferred from the source.
 *
 * (2026-12-31, the reviewer's NO on 589303e0) THE FIRST VERSION OF THIS FILE PINNED NOTHING. It covered
 * the partition helpers and never called verifyLeg, and the behaviour the release path actually depends
 * on - a missing stamp, a stamp from another tree, a chunk that is not the chunk the tree implies, an
 * over-budget leg, a different toolchain - was pinned only by tests/release-fast-leg.test.js, which
 * asserts that push-reviewed.mjs CONTAINS certain strings. A comment containing those strings satisfied
 * it. So the refusals are exercised here, over a temporary stamp directory with stamps written by hand:
 * the release path's own function, fed the shapes it must refuse.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { hashList, legPlan, splitChunks, testFiles, verifyLeg } from '../scripts/leg-stamp.mjs';

const FILES = ['tests/a.test.js', 'tests/b.test.js', 'tests/c.test.js', 'tests/d.test.js'];
const CHUNKS = splitChunks(FILES, 2);
const PLAN = {
  files: FILES,
  chunkCount: 2,
  chunks: CHUNKS.map((files, index) => ({
    index: index + 1,
    count: 2,
    files,
    hash: hashList(files),
  })),
};
const PIECES = ['lint', 'format', 'shell', 'releases', 'unit:1', 'unit:2'];
const HEAD = 'a'.repeat(40);
const TREE = 'b'.repeat(64);

/** A temporary stamp directory holding six honest stamps, with `overrides` applied. */
function stampDir(overrides = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'leg-stamp-'));
  const stamps = {};
  for (const piece of PIECES) {
    stamps[piece] = {
      piece,
      head: HEAD,
      tree: TREE,
      node: process.versions.node,
      at: new Date().toISOString(),
      atMs: Date.now(),
      durationSeconds: 1,
      passed: 1,
    };
  }
  stamps['unit:1'].chunk = { ...PLAN.chunks[0] };
  stamps['unit:2'].chunk = { ...PLAN.chunks[1] };
  for (const [piece, patch] of Object.entries(overrides)) {
    if (patch === null) delete stamps[piece];
    else stamps[piece] = { ...stamps[piece], ...patch };
  }
  for (const [piece, stamp] of Object.entries(stamps)) {
    writeFileSync(join(dir, `${piece.replace(':', '-')}.json`), JSON.stringify(stamp, null, 2));
  }
  return dir;
}

const verify = (dir, options = {}) =>
  verifyLeg(PIECES, {
    stampDir: dir,
    head: HEAD,
    tree: TREE,
    plan: PLAN,
    budgetSeconds: 180,
    ...options,
  });

const withDir = (t, dir) => {
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
};

test('honest stamps verify', (t) => {
  const result = verify(withDir(t, stampDir()));
  assert.deepEqual(result.problems, []);
  assert.equal(result.ok, true);
  assert.equal(result.total, 6);
  assert.equal(result.stamps.length, PIECES.length);
});

test('a stamp from a different tree is refused', (t) => {
  const result = verify(withDir(t, stampDir({ lint: { tree: 'c'.repeat(64) } })));
  assert.equal(result.ok, false);
  assert.match(result.problems.join('\n'), /lint: measured a different working tree/);
});

test('a missing piece is refused and named', (t) => {
  const result = verify(withDir(t, stampDir({ format: null })));
  assert.equal(result.ok, false);
  assert.match(result.problems.join('\n'), /format: no stamp/);
});

test('a chunk that is not the chunk the tree implies is refused', (t) => {
  const swapped = { ...PLAN.chunks[1], index: 1 };
  const result = verify(withDir(t, stampDir({ 'unit:1': { chunk: swapped } })));
  assert.equal(result.ok, false);
  assert.match(result.problems.join('\n'), /unit:1: its file list is not the chunk/);
});

test('a leg over budget is refused even with every stamp present', (t) => {
  const slow = {};
  for (const piece of PIECES) slow[piece] = { durationSeconds: 100 };
  const result = verify(withDir(t, stampDir(slow)));
  assert.equal(result.ok, false);
  assert.match(result.problems.join('\n'), /add up to 600\.0s against the leg's 180s budget/);
});

test('a stamp from a different node major is refused, and a patch bump is not', (t) => {
  const other = verify(withDir(t, stampDir({ lint: { node: '18.4.0' } })));
  assert.equal(other.ok, false);
  assert.match(other.problems.join('\n'), /lint: ran on node 18\.4\.0/);

  const major = process.versions.node.split('.')[0];
  const patch = verify(withDir(t, stampDir({ lint: { node: `${major}.0.1` } })));
  assert.equal(patch.ok, true, 'a patch bump is not a different toolchain');
});

test('the unit chunks are derived from the test list and cover it exactly', () => {
  const plan = legPlan();
  assert.ok(plan.files.length > 2, 'the tree has test files to split');
  assert.deepEqual(plan.files, [...plan.files].sort(), 'the list is sorted');
  assert.equal(plan.chunkCount, 2);
  const rebuilt = plan.chunks.flatMap((chunk) => chunk.files);
  assert.deepEqual(rebuilt, plan.files, 'no gap, no overlap, same order');
  for (const chunk of plan.chunks) {
    assert.equal(chunk.count, plan.chunkCount, 'every chunk knows how many chunks there are');
    assert.equal(chunk.hash, hashList(chunk.files), 'the hash is of the files it ran');
  }
});

test('a file added to the list changes a chunk hash, so a stale stamp cannot match', () => {
  const before = splitChunks(FILES, 2).map(hashList);
  const after = splitChunks([...FILES, 'tests/e.test.js'], 2).map(hashList);
  assert.notDeepEqual(before, after, 'the partition is not the same partition after an addition');
});

test('the split refuses a list it cannot cover rather than returning a short one', () => {
  assert.throws(() => splitChunks(['tests/a.test.js'], 2), /cannot fill/);
});

test('the test list is the sorted tests/*.test.js the tree holds', () => {
  const files = testFiles();
  assert.ok(files.length > 0);
  assert.ok(files.every((file) => file.startsWith('tests/') && file.endsWith('.test.js')));
  assert.deepEqual(files, [...files].sort());
});
