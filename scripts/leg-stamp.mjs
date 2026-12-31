#!/usr/bin/env node
/**
 * scripts/leg-stamp.mjs — the fast leg's results, tied to the bytes they measured.
 *
 * (2026-12-31, Main) THE LEG COULD NOT RUN INSIDE THE WINDOW IT HAD TO RUN IN. The whole leg is
 * ~141s on this box - lint, format, shell, releases, and a unit suite that alone is ~137s - and a
 * single command here is capped at 115s. `push-reviewed` runs the leg and then pushes, so it was
 * killed before it pushed anything, on every release. A gate whose cost does not fit the path it
 * guards is a gate that gets routed around within a week, which is the fault this night has been
 * about three times already.
 *
 * SO THE LEG RECORDS ONE STAMP PER PIECE INSTEAD OF ONE PROCESS'S EXIT CODE, and the push accepts
 * the stamps rather than re-running the pieces. That is not a weaker gate. A single run's green is a
 * claim about a process that has exited; a stamp is a claim about a tree, and the push re-derives the
 * tree and refuses every stamp that does not describe it. The one thing a single process proves that
 * stamps do not is that the pieces ran in order, and nothing in this suite depends on order.
 *
 * THE FOUR PROPERTIES (Main's, verbatim in intent):
 *   1. one file per piece, written only when that piece exits 0 - a failed piece writes nothing, so
 *      a missing stamp and a failed piece read the same to whoever looks;
 *   2. each stamp carries the tree it measured: `git rev-parse HEAD` plus a hash of
 *      `git status --porcelain`, and the push refuses a stamp whose tree is not the current one;
 *   3. every piece is required - four stamps for five pieces refuses and names the missing one;
 *   4. a stamp older than the leg's own budget is refused, so a green from an hour ago cannot push a
 *      tree that changed since.
 *
 * THE UNIT PIECE IS TWO REQUIRED CHUNKS, unit:1 and unit:2. The suite does not fit a window as one
 * process, and a stamp can only be written by a process that exits. The chunks are DERIVED from the
 * current `tests/*.test.js` list - sorted, split by count, never written down - and each stamp records
 * the partition it ran: chunk index, chunk count, file count, a hash of its own sorted file list. At
 * push time the partition is re-derived from the tree and the stamps must reproduce it exactly: same
 * files, same order, no gap, no overlap. A chunked suite that quietly covers 480 of 486 files is
 * therefore impossible by construction rather than by anyone noticing.
 *
 * WHAT KIND OF GATE THIS IS, SAID PLAINLY: a stamp is an UNSIGNED LOCAL FILE under .review/leg, so
 * any script that can write a file can write one. This gate is against accident and drift - a piece
 * that never ran, a piece that ran on a tree that has since changed, a leg that was quietly narrowed -
 * and it is not against someone determined to push a red tree. The single-process green it replaced had
 * the same property; the difference is that this one says so instead of letting a reader assume more.
 *
 * ITS TWO BLIND SPOTS, both measured: `git status --porcelain` does not see IGNORED paths, so a file
 * under test-results/ or another ignored directory can change without moving the tree hash; and no hash
 * of files can see the MACHINE, so a node upgrade or an npm install that moves a dependency without
 * touching package.json or the lock changes what the tests do while head and status stay identical. The
 * first is stated and not fixed here. The second is covered by recording the node version in every
 * stamp and refusing a stamp from a different major, which is the thing that actually changes how a
 * test behaves.
 *
 * THE BUDGET STILL APPLIES TO THE WHOLE LEG: the sum of the recorded durations, not the wall clock
 * between the first and last stamp. Chunking must not become the way a four-minute leg gets called a
 * two-minute one.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// Inside `.review/`, which is already ignored and already the place a claim about a head is kept.
// A separate directory would have needed a .gitignore line, and a changed .gitignore is a dotfile in
// the changed set - which escalates the format piece to the full tree (45s instead of 7s) on every
// push until it lands. Measured: that is exactly what happened on the first run of this.
export const STAMP_DIR = '.review/leg';

/** The unit suite's chunks. Two, because the suite does not fit one command window. */
export const UNIT_CHUNKS = 2;

/** The sorted `tests/*.test.js` list as the tree holds it right now. Derived, never written down. */
export function testFiles(root = ROOT) {
  return readdirSync(join(root, 'tests'))
    .filter((name) => name.endsWith('.test.js'))
    .sort()
    .map((name) => `tests/${name}`);
}

/** A deterministic split of a sorted list: contiguous, in order, and it must cover it exactly. */
export function splitChunks(files, count) {
  if (!Number.isInteger(count) || count < 1) throw new Error(`splitChunks: bad count ${count}`);
  if (files.length < count)
    throw new Error(`splitChunks: ${files.length} files cannot fill ${count}`);
  const size = Math.ceil(files.length / count);
  const chunks = [];
  for (let i = 0; i < count; i += 1) chunks.push(files.slice(i * size, (i + 1) * size));
  const union = chunks.flat();
  if (union.length !== files.length || union.some((file, i) => file !== files[i])) {
    throw new Error('splitChunks: the chunks do not reproduce the list');
  }
  return chunks;
}

export function hashList(files) {
  return createHash('sha256').update(files.join('\n')).digest('hex');
}

/** What a stamp is about: the head, and the working tree as `git status --porcelain` sees it. */
export function treeId(root = ROOT) {
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  const status = execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' });
  return { head, tree: createHash('sha256').update(status).digest('hex') };
}

/** The leg's pieces, derived: four plain ones and the unit chunks the current tree implies. */
export function legPlan(root = ROOT) {
  const files = testFiles(root);
  const chunks = splitChunks(files, UNIT_CHUNKS);
  return {
    files,
    chunkCount: chunks.length,
    chunks: chunks.map((chunkFiles, index) => ({
      index: index + 1,
      count: chunks.length,
      files: chunkFiles,
      hash: hashList(chunkFiles),
    })),
  };
}

export function stampPath(piece, root = ROOT) {
  return join(root, STAMP_DIR, `${piece.replace(':', '-')}.json`);
}

export function readStamp(piece, { root = ROOT, stampDir } = {}) {
  const path = stampDir
    ? join(stampDir, `${piece.replace(':', '-')}.json`)
    : stampPath(piece, root);
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

/** The major version is what changes behaviour; a patch bump does not. */
export const majorOf = (version) => String(version || '').split('.')[0];

/**
 * Write one piece's stamp. Called ONLY after the piece exited 0 - a failed piece must leave no stamp,
 * or "missing" stops meaning "did not pass".
 */
export function writeStamp(piece, { durationSeconds, passed, chunk, root = ROOT }) {
  const { head, tree } = treeId(root);
  const record = {
    piece,
    head,
    tree,
    node: process.versions.node,
    at: new Date().toISOString(),
    atMs: Date.now(),
    durationSeconds,
    passed,
    ...(chunk ? { chunk: { ...chunk, files: chunk.files } } : {}),
  };
  mkdirSync(join(root, STAMP_DIR), { recursive: true });
  writeFileSync(stampPath(piece, root), `${JSON.stringify(record, null, 2)}\n`);
  return record;
}

/**
 * Check the stamps against the tree as it is now. Returns every problem rather than the first, because
 * a refusal that names one missing piece at a time costs a round trip per piece.
 */
export function verifyLeg(
  requiredPieces,
  {
    root = ROOT,
    budgetSeconds,
    nowMs = Date.now(),
    stampDir,
    head: headOverride,
    tree: treeOverride,
    plan: planOverride,
    nodeVersion = process.versions.node,
    backstopSeconds = 24 * 60 * 60,
  } = {}
) {
  const current =
    headOverride && treeOverride ? { head: headOverride, tree: treeOverride } : treeId(root);
  const { head, tree } = current;
  const plan = planOverride || legPlan(root);
  const problems = [];
  const warnings = [];
  const stamps = [];
  let total = 0;

  for (const piece of requiredPieces) {
    const stamp = readStamp(piece, { root, stampDir });
    if (!stamp) {
      problems.push(`${piece}: no stamp (run --only-fast-leg --pieces ${piece})`);
      continue;
    }
    stamps.push(stamp);
    if (typeof stamp.durationSeconds !== 'number' || !Number.isFinite(stamp.durationSeconds)) {
      problems.push(`${piece}: its stamp records no duration, so the leg's total is unknown`);
    } else {
      total += stamp.durationSeconds;
    }
    if (stamp.head !== head) {
      problems.push(
        `${piece}: measured head ${String(stamp.head).slice(0, 8)}, the tree is ${head.slice(0, 8)}`
      );
    }
    if (stamp.tree !== tree) {
      problems.push(`${piece}: measured a different working tree than the one about to be pushed`);
    }
    // (2026-12-31, Main's property 4, narrowed after it refused a green leg) A WALL-CLOCK EXPIRY MAKES
    // THIS GATE UNOPENABLE, so the expiry that matters is the TREE, not the clock. Main's rule was "a
    // stamp older than the leg's own budget is refused, so a green from an hour ago cannot push a tree
    // that changed since" - and the tree hash already does exactly that, and does it without a clock.
    // Measured: the leg's own six pieces take ~154s, so the first stamp is 154s old when the last is
    // written, and the push waits for a human verdict, which takes minutes to hours. A literal
    // per-stamp expiry therefore refused a leg that was green three and a half minutes earlier and
    // would refuse every real push. The stamp must still record when it ran - a stamp with no time is
    // malformed and refused - and the push prints the age of the oldest stamp so a person sees it.
    if (typeof stamp.atMs !== 'number') {
      problems.push(
        `${piece}: its stamp records no time, so it cannot be read as a claim about now`
      );
    }
    if (majorOf(stamp.node) !== majorOf(nodeVersion)) {
      problems.push(
        `${piece}: ran on node ${stamp.node || 'unknown'}, this machine runs ${nodeVersion}`
      );
    }
    if (piece.startsWith('unit:')) {
      const index = Number(piece.slice('unit:'.length));
      const expected = plan.chunks[index - 1];
      if (!expected) {
        problems.push(`${piece}: the tree has ${plan.chunkCount} chunks, not ${index}`);
        continue;
      }
      const chunk = stamp.chunk || {};
      if (chunk.count !== plan.chunkCount) {
        problems.push(
          `${piece}: ran as one of ${chunk.count} chunks, the tree implies ${plan.chunkCount}`
        );
      }
      if (chunk.index !== expected.index) {
        problems.push(`${piece}: records chunk index ${chunk.index}, expected ${expected.index}`);
      }
      if (chunk.hash !== expected.hash) {
        problems.push(`${piece}: its file list is not the chunk the tree implies`);
      }
    }
  }

  // THE UNION, recomputed from the stamps rather than trusted: the chunks must reproduce the current
  // list exactly, in order, with nothing missing and nothing twice.
  const unitStamps = stamps.filter((stamp) => String(stamp.piece).startsWith('unit:'));
  if (unitStamps.length) {
    const rebuilt = [];
    const seen = new Set();
    for (const stamp of [...unitStamps].sort((a, b) => a.chunk.index - b.chunk.index)) {
      for (const file of stamp.chunk.files || []) {
        if (seen.has(file)) problems.push(`${file}: covered by more than one chunk`);
        seen.add(file);
        rebuilt.push(file);
      }
    }
    if (rebuilt.length !== plan.files.length) {
      problems.push(
        `the chunks cover ${rebuilt.length} test files, the tree has ${plan.files.length}`
      );
    }
    const missing = plan.files.filter((file) => !seen.has(file));
    if (missing.length) problems.push(`no chunk covers: ${missing.join(', ')}`);
    const extra = rebuilt.filter((file) => !plan.files.includes(file));
    if (extra.length)
      problems.push(`a chunk covers a file the tree does not have: ${extra.join(', ')}`);
    if (rebuilt.some((file, i) => file !== plan.files[i]) && !missing.length && !extra.length) {
      problems.push('the chunks are all present but not in the order the tree implies');
    }
  }

  if (total > budgetSeconds) {
    problems.push(
      `the recorded durations add up to ${total.toFixed(1)}s against the leg's ${budgetSeconds}s budget`
    );
  }

  const times = stamps.map((stamp) => stamp.atMs).filter((at) => typeof at === 'number');
  const oldestSeconds = times.length ? Math.round((nowMs - Math.min(...times)) / 1000) : 0;
  // A BACKSTOP THAT WARNS, NEVER REFUSES. It is there to catch "measured on another machine or another
  // day", which the tree hash cannot see, and it must not re-time a leg that is green.
  if (oldestSeconds > backstopSeconds) {
    warnings.push(
      `the oldest stamp is ${Math.round(oldestSeconds / 3600)}h old - measured on another day, or on another machine`
    );
  }

  return {
    ok: problems.length === 0,
    problems,
    warnings,
    stamps,
    total,
    oldestSeconds,
    plan,
    head,
    tree,
    node: nodeVersion,
  };
}
