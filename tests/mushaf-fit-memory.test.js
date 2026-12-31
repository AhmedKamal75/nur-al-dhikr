/**
 * The fit memory: what a surface renders before its page has been measured.
 *
 * Two faults on 31 December, both legal writes that silently overwrote a correct
 * value, and neither had a test that could have objected.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  rememberMushafFit,
  committedFitScale,
  committedFitStyle,
  resetMushafFit,
} from '../js/domain/mushafFit.js';

test('an unkeyed commit does not displace a keyed one', () => {
  resetMushafFit();
  rememberMushafFit(1.828, 'auto:1:390x844');
  // The prepared stage fits with no key. Before this rule it wrote '' over the
  // key above, the next render of the wrap found nothing for its own key, and
  // the page was painted at base type: 12.558px against its own 22.956px.
  rememberMushafFit(1.493, '');
  assert.equal(committedFitScale('auto:1:390x844'), '1.828');
});

test('a surface renders the scale of the page it is showing, not the page it left', () => {
  resetMushafFit();
  rememberMushafFit(1.828, 'k', '2');
  rememberMushafFit(1.493, 'k', '4');
  assert.equal(committedFitScale('k', '2'), '1.828');
  assert.equal(committedFitScale('k', '4'), '1.493');
  assert.equal(committedFitStyle('k', '2'), '--mushaf-fit-scale:1.828;');
});

test('a page never measured falls back to the last fit on the surface, never to nothing', () => {
  resetMushafFit();
  rememberMushafFit(1.449, 'k', '3');
  // A held scale is a better first frame than no scale at all - the module's own
  // doctrine, and the reason the fallback is the surface value rather than ''.
  assert.equal(committedFitScale('k', '99'), '1.449');
});

test('a commit under another setting does not answer for this one', () => {
  resetMushafFit();
  rememberMushafFit(1.828, 'auto:1:390x844', '2');
  assert.equal(committedFitScale('auto:1:430x900', '2'), '');
});

test('reset clears the page map as well as the surface slot', () => {
  resetMushafFit();
  rememberMushafFit(1.828, 'k', '2');
  resetMushafFit();
  // Without clearing byPage a suite that resets between cases still answers from
  // the previous one, and the eviction path cannot be tested at all.
  assert.equal(committedFitScale('k', '2'), '');
});

test('eviction is least-recently-used, not first-in-first-out', () => {
  resetMushafFit();
  rememberMushafFit(9.9, 'k', '2'); // inserted first
  rememberMushafFit(7.7, 'k', '1'); // inserted second
  for (let p = 3; p <= 1024; p += 1) rememberMushafFit(1.1, 'k', String(p));
  rememberMushafFit(9.8, 'k', '2'); // re-measured: under an LRU this is now the newest
  rememberMushafFit(1.1, 'k', '2000'); // one past the cap
  // Page 2 survived WITH ITS NEW VALUE. Under FIFO it is still the first entry
  // and would have been evicted, leaving the surface fallback 1.1 here.
  assert.equal(committedFitScale('k', '2'), '9.8');
  // Page 1 is now the oldest and is gone: what comes back is the fallback, 1.1,
  // not its own 7.7.
  assert.equal(committedFitScale('k', '1'), '1.1');
});

test('the cap is above the book: 605 pages on one surface all keep their own scale', () => {
  resetMushafFit();
  // The book is 604 pages. The cap is global across surface keys, so 1024 holds
  // one surface plus 420 - this asserts the property the number exists for (a
  // page never answers with another page's scale inside one book), not that the
  // cap is per-surface.
  for (let p = 1; p <= 605; p += 1) rememberMushafFit(1 + p / 1000, 'k', String(p));
  assert.equal(committedFitScale('k', '1'), '1.001');
  assert.equal(committedFitScale('k', '605'), '1.605');
});
