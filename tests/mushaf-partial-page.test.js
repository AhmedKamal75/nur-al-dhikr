import test from 'node:test';
import assert from 'node:assert/strict';

import { gridRowsTheDocumentCannotFill } from '../js/domain/mushafLineRanges.js';

/**
 * (2026-12-27) A PAGE THAT LOOKS LIKE A PAGE AND SAYS NOTHING.
 *
 * The reviewer's case: valid but partial page data - the line grid intact, one
 * verse in the document. The reader drew its frame, its folio, its swipe hint
 * and fifteen rows, every one of them empty: no error, no skeleton, no retry,
 * and a reader invited to swipe on from a blank mushaf page. The grid said there
 * were fifteen rows, the document could fill one, and nothing compared the two.
 *
 * These are the cases that comparison has to get right, and the last two matter
 * as much as the first: a full document must draw, and a surah band or a basmala
 * row names no verse, so it is never "missing".
 */

const grid = (rows) => rows.map((r, i) => ({ n: i + 1, ...r }));

test('a grid row whose verse the document lacks is reported', () => {
  const g = grid([{ t: 'surah', s: 56 }, { r: [[56, 77]] }, { r: [[56, 78]] }]);
  const doc = { chapters: [{ number: 56, verses: [{ number: 77, text: 'x' }] }] };
  assert.deepEqual(gridRowsTheDocumentCannotFill(g, doc), [3]);
});

test('a page the document can fill is not reported', () => {
  const g = grid([
    { t: 'surah', s: 56 },
    { t: 'basmala' },
    { r: [[56, 77]] },
    { r: [[56, 77, 1, 3]] },
  ]);
  const doc = { chapters: [{ number: 56, verses: [{ number: 77, text: 'x' }] }] };
  assert.deepEqual(gridRowsTheDocumentCannotFill(g, doc), []);
});

test('the reviewer case: fifteen rows, one verse', () => {
  const g = grid(Array.from({ length: 15 }, (_, i) => ({ r: [[56, 77 + i]] })));
  const doc = { chapters: [{ number: 56, verses: [{ number: 77, text: 'x' }] }] };
  const missing = gridRowsTheDocumentCannotFill(g, doc);
  assert.equal(missing.length, 14, 'fourteen of the fifteen rows cannot be filled');
});

test('a whole surah missing from the document reports every row that names it', () => {
  const g = grid([{ r: [[56, 1]] }, { r: [[57, 1]] }]);
  const doc = { chapters: [{ number: 56, verses: [{ number: 1, text: 'x' }] }] };
  assert.deepEqual(gridRowsTheDocumentCannotFill(g, doc), [2]);
});

test('no grid or no document is not a partial page, it is a page not loaded yet', () => {
  assert.deepEqual(gridRowsTheDocumentCannotFill(null, { chapters: [] }), []);
  assert.deepEqual(gridRowsTheDocumentCannotFill(grid([{ r: [[1, 1]] }]), null), [1]);
});
