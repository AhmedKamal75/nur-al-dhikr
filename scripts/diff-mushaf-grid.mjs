#!/usr/bin/env node
/**
 * scripts/diff-mushaf-grid.mjs — what moved between two mushaf line grids.
 *
 * The grid (`android/app/src/main/assets/mushaf/lines.json`) expresses each
 * printed line as ranges into our own verse words. Any change to the words of a
 * verse — a corrected space, a re-import, a different edition of the corpus —
 * moves those ranges, and the grid has to be regenerated. This tool answers the
 * only question that matters before such a change ships: WHICH LINES MOVE.
 *
 * It compares two grids and prints every page, line and range that differs, plus
 * a count. It does not know where the grids came from and does not need to; it
 * is deliberately the half of the work that needs no layout database, so it can
 * be trusted on its own.
 *
 * The generator (`android/scripts/build-mushaf-lines.py`) reads a CANDIDATE
 * MUSHAF TREE — `data/mushaf/<page>.json`, whose verse text supplies the words —
 * not `data/quran/`. A candidate tree is what you regenerate a grid from, and
 * both trees must agree before a grid means anything.
 *
 * USAGE
 *   node scripts/diff-mushaf-grid.mjs <a-lines.json> <b-lines.json>
 *
 * EXIT STATUS
 *   0  the grids are identical (this is the tool's own proof: run it with the
 *      same file twice and it must print nothing and exit 0)
 *   1  the grids differ; the report names every moved line
 *   2  usage error, or a file that is not a grid
 */
import { readFileSync } from 'node:fs';

const [aPath, bPath] = process.argv.slice(2);
if (!aPath || !bPath) {
  console.error('usage: node scripts/diff-mushaf-grid.mjs <a-lines.json> <b-lines.json>');
  process.exit(2);
}

function load(path) {
  let doc;
  try {
    doc = JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    console.error(`diff-mushaf-grid: ${path}: ${err.message}`);
    process.exit(2);
  }
  if (!doc || typeof doc !== 'object' || !doc.pages || typeof doc.pages !== 'object') {
    console.error(`diff-mushaf-grid: ${path}: not a grid (no .pages)`);
    process.exit(2);
  }
  return doc;
}

const a = load(aPath);
const b = load(bPath);
const moves = [];

const rangeKey = (line) =>
  JSON.stringify({
    t: line.t,
    c: line.c ?? null,
    s: line.s ?? null,
    r: line.r ?? null,
  });

for (const key of ['source', 'note']) {
  if ((a[key] ?? null) !== (b[key] ?? null)) {
    moves.push({ page: '-', line: '-', what: key, from: a[key] ?? null, to: b[key] ?? null });
  }
}

const pagesA = Object.keys(a.pages);
const pagesB = Object.keys(b.pages);
const onlyA = pagesA.filter((p) => !(p in b.pages));
const onlyB = pagesB.filter((p) => !(p in a.pages));
for (const p of onlyA)
  moves.push({ page: p, line: '-', what: 'page only in A', from: p, to: null });
for (const p of onlyB)
  moves.push({ page: p, line: '-', what: 'page only in B', from: null, to: p });

for (const p of pagesA) {
  if (!(p in b.pages)) continue;
  const linesA = new Map((a.pages[p] || []).map((l) => [l.n, l]));
  const linesB = new Map((b.pages[p] || []).map((l) => [l.n, l]));
  const numbers = new Set([...linesA.keys(), ...linesB.keys()]);
  for (const n of [...numbers].sort((x, y) => x - y)) {
    const la = linesA.get(n);
    const lb = linesB.get(n);
    if (!la) moves.push({ page: p, line: n, what: 'line only in B', from: null, to: rangeKey(lb) });
    else if (!lb)
      moves.push({ page: p, line: n, what: 'line only in A', from: rangeKey(la), to: null });
    else if (rangeKey(la) !== rangeKey(lb)) {
      moves.push({ page: p, line: n, what: 'range', from: la.r ?? null, to: lb.r ?? null });
    }
  }
}

if (!moves.length) {
  console.log(`diff-mushaf-grid: identical (${pagesA.length} pages, ${pagesB.length} pages)`);
  process.exit(0);
}

const byPage = new Map();
for (const m of moves) {
  if (!byPage.has(m.page)) byPage.set(m.page, []);
  byPage.get(m.page).push(m);
}
for (const [page, list] of [...byPage.entries()].sort((x, y) => Number(x[0]) - Number(y[0]))) {
  console.log(`page ${page}: ${list.length} line(s) moved`);
  for (const m of list) {
    console.log(
      `  line ${m.line}: ${m.what}  ${JSON.stringify(m.from)} -> ${JSON.stringify(m.to)}`
    );
  }
}
const pagesTouched = [...byPage.keys()].filter((p) => p !== '-').length;
console.log(
  `diff-mushaf-grid: ${moves.length} difference(s) across ${pagesTouched} page(s) ` +
    `of ${pagesA.length}`
);
process.exit(1);
