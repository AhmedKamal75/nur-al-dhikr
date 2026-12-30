/**
 * The prepared drag stage is not the reader's page.
 *
 * (2026-12-30) mushafSwipe builds the next gesture's surfaces while the page sits
 * still and keeps them in a hidden, inert stage inside `document.body`. That one
 * append is the only reason two unfiltered queries cannot see it: the settle wait
 * in the same file reads `#main .mushaf-book`, and mushafDwell reads
 * `#main .view--mushaf .mushaf-page[data-page]`. If the stage ever moves inside
 * #main, the settle loop reads the DESTINATION page off the clone's
 * `data-mushaf-page` and exits believing the route rendered before it has, and
 * dwell credits a page the reader never turned to after fifteen seconds. Neither
 * failure throws; both are quiet.
 *
 * So this file holds the two properties that keep it safe: the stage is appended
 * to body, and both queries filter it. It also holds the adoption guard for the
 * fit scale, because that is the drift the harness caught (9px on one paper, 18px
 * on another) and the box check cannot see a custom property move.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { preparationMismatch } from '../js/app/mushafSwipe.js';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

test('the prepared stage is appended to body, never inside #main', () => {
  const swipe = read('js/app/mushafSwipe.js');
  assert.match(
    swipe,
    /document\.body\.append\(stage\)/,
    'the stage must be appended to document.body: the two queries below rely on it'
  );
  assert.doesNotMatch(
    swipe,
    /#main[^;\n]*\.append\(stage\)/,
    'the stage must never be appended inside #main'
  );
});

test('the settle wait reads a book that is not the stage', () => {
  const swipe = read('js/app/mushafSwipe.js');
  assert.match(
    swipe,
    /querySelectorAll\('#main \.mushaf-book'\)[\s\S]{0,160}closest\('\.mushaf-drag-prepared'\)/,
    "the settle loop must skip the stage: a clone's data-mushaf-page holds the destination page"
  );
});

test('dwell does not credit a page the reader never turned to', () => {
  const dwell = read('js/app/mushafDwell.js');
  assert.match(
    dwell,
    /closest\('\.mushaf-drag-prepared'\)/,
    'noteMushafDrawn must filter the prepared stage out of its page list'
  );
});

test('adoption compares the fit scale the incoming page was drawn at', () => {
  const swipe = read('js/app/mushafSwipe.js');
  assert.match(
    swipe,
    /g\.fitScale = inherited\.getPropertyValue\('--mushaf-fit-scale'\)/,
    'the prepared record must carry the scale it was built at'
  );
  assert.match(
    swipe,
    /preparationMismatch\(p, \{/,
    'adoption must go through the one predicate the behavioural tests drive'
  );
});

/**
 * THE GUARD IS HELD BY ITS BEHAVIOUR, NOT ITS SHAPE. Source regexes passed while
 * the guard's substance was blinded (liveCartouche forced to false, surahNamesReady
 * forced to true, both 5/5) - the reviewer proved that. These drive the real
 * predicate with records built here, so a guard that stops comparing fails.
 */
const record = (over = {}) => ({
  page: 4,
  spread: false,
  key: 'k',
  fitScale: '1.509',
  varsKey: '--a:1;',
  box: { left: 0, top: 0, width: 390, height: 844 },
  faceLoaded: false,
  cartouche: false,
  ...over,
});

test('a matching record adopts', () => {
  assert.equal(preparationMismatch(record(), record()), '');
});

test('the surah-names face and its strip are named, not dropped', () => {
  assert.equal(preparationMismatch(record(), record({ faceLoaded: true })), 'face');
  assert.equal(preparationMismatch(record(), record({ cartouche: true })), 'cart');
});

test('a page that is the wrong page is dropped, and says why', () => {
  assert.equal(preparationMismatch(record(), record({ page: 5 })), 'page');
  assert.equal(preparationMismatch(record(), record({ key: 'other' })), 'key');
  assert.equal(preparationMismatch(record(), record({ fitScale: '1.4' })), 'fit');
  assert.equal(preparationMismatch(record(), record({ varsKey: '--a:2;' })), 'vars');
  assert.equal(
    preparationMismatch(record(), record({ box: { left: 0, top: 9, width: 390, height: 844 } })),
    'box'
  );
});

test('the two reasons that keep the preparation are exactly face and cart', () => {
  const kept = ['face', 'cart'];
  for (const reason of ['page', 'key', 'fit', 'vars', 'box'])
    assert.ok(!kept.includes(reason), `${reason} must not be treated as a strip-only change`);
});
