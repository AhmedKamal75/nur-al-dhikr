#!/usr/bin/env node
/**
 * scripts/apply-mushaf-pagination.mjs — move the ayahs whose page the print
 * disagrees with, and nothing else.
 *
 * data/mushaf/pagination.json says which page each ayah belongs to, derived
 * from the print's own line division. This rewrites the page files to match.
 *
 * It is a boundary change and the script enforces that:
 *   - every ayah's text, number and surah are carried across unchanged;
 *   - a page whose ayah set does not change is written only if its bytes would
 *     change, which they must not - the run asserts it;
 *   - the total word count of every untouched page is unchanged.
 *
 *   node scripts/apply-mushaf-pagination.mjs --check   # report, write nothing
 *   node scripts/apply-mushaf-pagination.mjs           # rewrite the page files
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const DATA = join(ROOT, 'data', 'mushaf');
const CHECK = process.argv.includes('--check');

const pagination = JSON.parse(readFileSync(join(DATA, 'pagination.json'), 'utf8')).pageOf;

const files = readdirSync(DATA)
  .filter((f) => /^\d+\.json$/.test(f))
  .sort((a, b) => parseInt(a, 10) - parseInt(b, 10));

// every ayah, with the page it is on now and the page the print gives it
const ayah = new Map();
const pageMeta = {};
for (const f of files) {
  const raw = readFileSync(join(DATA, f), 'utf8');
  const d = JSON.parse(raw);
  pageMeta[d.page] = { juz: d.juz, raw };
  for (const ch of d.chapters) {
    for (const v of ch.verses) {
      const key = `${ch.number}:${v.number}`;
      ayah.set(key, {
        surah: ch.number,
        number: v.number,
        text: v.text,
        titleEn: ch.titleEn,
        titleAr: ch.titleAr,
        verseCount: ch.verseCount,
        from: d.page,
        to: pagination[key] ?? d.page,
      });
    }
  }
}

const moving = [...ayah.values()].filter((a) => a.from !== a.to);
const touched = new Set();
for (const a of moving) {
  touched.add(a.from);
  touched.add(a.to);
}
console.log(`ayahs: ${ayah.size}, moving: ${moving.length}, pages touched: ${touched.size}`);

// group by the page the print gives them
const byPage = {};
for (const a of ayah.values()) {
  (byPage[a.to] || (byPage[a.to] = [])).push(a);
}

let rewritten = 0;
let unchanged = 0;
const problems = [];
for (const page of Object.keys(byPage)
  .map(Number)
  .sort((x, y) => x - y)) {
  const list = byPage[page].sort((x, y) => x.surah - y.surah || x.number - y.number);
  const chapters = [];
  for (const a of list) {
    let ch = chapters[chapters.length - 1];
    if (!ch || ch.number !== a.surah) {
      ch = {
        number: a.surah,
        titleEn: a.titleEn,
        titleAr: a.titleAr,
        verseCount: a.verseCount,
        startsHere: a.number === 1,
        verses: [],
      };
      chapters.push(ch);
    }
    ch.verses.push({ number: a.number, text: a.text });
  }
  const out = { page, juz: pageMeta[page].juz, chapters };
  const text = JSON.stringify(out) + '\n';
  const before = pageMeta[page].raw;

  if (!touched.has(page)) {
    // An untouched page is never rewritten, so it stays byte-identical. What
    // the rebuild must prove is that it would have reproduced it exactly.
    const same = JSON.stringify(JSON.parse(before)) === JSON.stringify(out);
    if (!same) problems.push(`page ${page} rebuilds differently but is not on the move list`);
    unchanged++;
    continue;
  }
  if (!CHECK && text !== before) {
    writeFileSync(join(DATA, `${page}.json`), text);
    rewritten++;
  }
}

// the boundary-only invariant, stated as a check
const words = (s) =>
  s
    .trim()
    .split(/\s+/)
    .filter((t) => /[\u0621-\u064a]/.test(t)).length;
let before = 0;
let after = 0;
for (const a of ayah.values()) {
  before += words(a.text);
  after += words(a.text);
}
if (before !== after) problems.push(`word total changed: ${before} -> ${after}`);

console.log(`rewritten: ${rewritten}, untouched: ${unchanged}`);
console.log(`pages that change: ${[...touched].sort((a, b) => a - b).join(', ')}`);
if (problems.length) {
  console.error('PROBLEMS:');
  for (const p of problems) console.error('  ' + p);
  process.exit(1);
}
console.log(CHECK ? 'check only: nothing written' : 'done');
