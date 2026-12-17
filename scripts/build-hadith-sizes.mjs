#!/usr/bin/env node
/**
 * scripts/build-hadith-sizes.mjs — (v5.17.298, C83) write each hadith book's
 * shipped byte length into data/hadith/index.json.
 *
 * The reader is told what a book costs before tapping it, and the number has
 * to be the real file. So it is measured here, from the file the index names,
 * and never estimated from the hadith count: bytes per hadith differ by book,
 * and an estimate would be the invented size the tile rule forbids.
 *
 * Failure is loud and total. A book named by the index whose file is missing
 * fails the build with the book id and the path, and nothing is written,
 * because a half-written index is worse than a stale one. The index is
 * rewritten once, after every book has resolved.
 *
 * A size that drifts because the corpus changed and this did not run is
 * caught by tests/hadith-index-sizes.test.js, which compares every entry
 * against the file it names. The app trusts the index at runtime; it never
 * stats a 13 MB file to draw a tile.
 *
 * Usage: node scripts/build-hadith-sizes.mjs [--check]
 *   --check  report drift and exit non-zero without writing (CI gate).
 */
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const INDEX = join(ROOT, 'data/hadith/index.json');

/** Add or refresh `size` on every book entry. Pure: no writes. */
export function withSizes(index, { root = ROOT, stat = statSync } = {}) {
  const missing = [];
  const books = (index.books || []).map((book) => {
    if (!book.file) {
      missing.push(`${book.id}: no file field`);
      return book;
    }
    const abs = join(root, book.file);
    let bytes;
    try {
      bytes = stat(abs).size;
    } catch {
      missing.push(`${book.id}: ${book.file} is missing`);
      return book;
    }
    return { ...book, size: bytes };
  });
  if (missing.length) {
    const err = new Error(
      `hadith sizes: cannot measure ${missing.length} book(s)\n  ${missing.join('\n  ')}`
    );
    err.missing = missing;
    throw err;
  }
  return { ...index, books };
}

function main() {
  const check = process.argv.includes('--check');
  const before = JSON.parse(readFileSync(INDEX, 'utf8'));
  let after;
  try {
    after = withSizes(before);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  const changed = JSON.stringify(before) !== JSON.stringify(after);
  if (check) {
    if (changed) {
      console.error('hadith sizes: index is stale — run npm run build:hadith-sizes');
      process.exit(1);
    }
    console.log(`hadith sizes: ${after.books.length} books, all current`);
    return;
  }
  if (!changed) {
    console.log(`hadith sizes: ${after.books.length} books, already current`);
    return;
  }
  // Written in the file's own style: one compact line, no trailing newline.
  // The index ships as data, and re-indenting it would turn an eight-field
  // change into a 175-line diff that nobody can review.
  writeFileSync(INDEX, JSON.stringify(after));
  console.log(`hadith sizes: wrote ${after.books.length} books to data/hadith/index.json`);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) main();
