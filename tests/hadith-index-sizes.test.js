/**
 * tests/hadith-index-sizes.test.js — (v5.17.298, C83) the hadith index must
 * state each book's real download cost, and the app must actually receive it.
 *
 * Two failure modes are covered here, both silent in the app:
 *  1. A stale size. The app trusts the index and never stats a 13 MB file to
 *     draw a tile, so a corpus update that forgets to regenerate would have
 *     the app stating a false cost. This test stats the file the index names.
 *  2. A dropped field. validateHadithIndex builds a whitelist and discards
 *     anything it does not name, so a new index field can vanish at runtime
 *     and look like a view bug. The last test compares the index's own keys
 *     against what the validator keeps, so the next field added is caught
 *     here rather than in a tile that shows nothing.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { withSizes } from '../scripts/build-hadith-sizes.mjs';
import { validateHadithIndex } from '../js/services/hadith.js';

const ROOT = join(import.meta.dirname, '..');
const index = () => JSON.parse(readFileSync(join(ROOT, 'data/hadith/index.json'), 'utf8'));

describe('hadith index sizes', () => {
  test('every index size equals the byte length of the file it names', () => {
    const bad = [];
    for (const book of index().books) {
      const real = statSync(join(ROOT, book.file)).size;
      if (book.size !== real) bad.push(`${book.id}: index says ${book.size}, file is ${real}`);
    }
    assert.deepEqual(
      bad,
      [],
      'stale sizes in data/hadith/index.json — run npm run build:hadith-sizes'
    );
  });

  test('every book that is not bundled carries a size', () => {
    const missing = index()
      .books.filter((b) => !b.bundled && !(Number.isFinite(b.size) && b.size > 0))
      .map((b) => b.id);
    assert.deepEqual(missing, [], 'downloadable books must state what they cost');
  });

  test('a book file that is missing fails the build and yields no index at all', () => {
    const stat = (path) => {
      if (path.endsWith('bukhari.json')) throw new Error('ENOENT');
      return statSync(path);
    };
    let thrown = null;
    try {
      withSizes(index(), { root: ROOT, stat });
    } catch (err) {
      thrown = err;
    }
    assert.ok(thrown, 'a missing book must throw rather than ship a partial index');
    assert.match(thrown.message, /bukhari/);
    assert.match(thrown.message, /data\/hadith\/bukhari\.json/);
    assert.equal(thrown.missing.length, 1, 'the offender list names exactly the missing book');
  });

  test('generation is stable: a second pass over its own output changes nothing', () => {
    const once = withSizes(index(), { root: ROOT });
    const twice = withSizes(once, { root: ROOT });
    assert.deepEqual(twice, once);
  });

  test('the validator keeps a size and refuses anything that is not a number', () => {
    const base = index().books[0];
    const kept = validateHadithIndex({ books: [{ ...base, size: 1234 }] });
    assert.equal(kept.books[0].size, 1234, 'a numeric size must survive the whitelist');
    for (const junk of ['1234', null, -1, Number.NaN, Infinity]) {
      const out = validateHadithIndex({ books: [{ ...base, size: junk }] });
      assert.equal(
        out.books[0].size,
        null,
        `size ${String(junk)} must become null, never a wrong number`
      );
    }
  });

  test('every field the index carries survives the validator', () => {
    const raw = index();
    const kept = validateHadithIndex(raw);
    const dropped = new Set();
    for (const book of raw.books) {
      const after = kept.books.find((b) => b.id === book.id);
      assert.ok(after, `${book.id} must survive the index validator`);
      for (const key of Object.keys(book)) {
        if (!(key in after)) dropped.add(key);
      }
    }
    assert.deepEqual(
      [...dropped],
      [],
      'these index fields are silently discarded by validateHadithIndex — add them to the whitelist'
    );
  });
});
