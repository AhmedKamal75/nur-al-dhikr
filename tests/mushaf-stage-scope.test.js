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
import {
  preparationMismatch,
  preparedAdoption,
  preparedCartouche,
  applyPreparedCartouche,
  patchPreparedStripsFor,
} from '../js/app/mushafSwipe.js';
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
    /preparedAdoption\(p, \{/,
    'adoption must go through the one decision the behavioural tests drive'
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

test('the caller patches the strip for exactly face and cart', () => {
  for (const reason of ['face', 'cart'])
    assert.equal(
      preparedAdoption(record({ [reason === 'face' ? 'faceLoaded' : 'cartouche']: true }), record())
        .action,
      'patch',
      reason
    );
  assert.equal(preparedAdoption(record(), record({ faceLoaded: true })).action, 'patch');
  assert.equal(preparedAdoption(record(), record({ cartouche: true })).action, 'patch');
});

test('the caller drops for every other reason and adopts a match', () => {
  assert.equal(preparedAdoption(record(), record()).action, 'adopt');
  assert.equal(preparedAdoption(record(), record()).reason, '');
  const drops = [
    ['page', { page: 5 }],
    ['spread', { spread: true }],
    ['key', { key: 'other' }],
    ['fit', { fitScale: '1.4' }],
    ['vars', { varsKey: '--a:2;' }],
    ['box', { box: { left: 0, top: 9, width: 390, height: 844 } }],
  ];
  for (const [reason, over] of drops) {
    const out = preparedAdoption(record(), record(over));
    assert.equal(out.reason, reason);
    assert.equal(out.action, 'drop', `${reason} must drop, not be kept`);
  }
});

test('the adoption the reader gets is the decision, and the patch is handed the reason', () => {
  const swipe = read('js/app/mushafSwipe.js');
  assert.match(
    swipe,
    /const \{ reason, action \} = preparedAdoption\(p, \{/,
    'adoptPrepared must take its decision from preparedAdoption'
  );
  assert.match(
    swipe,
    /if \(action === 'patch'\) patchPreparedStrips\(reason\);/,
    'the patch has to know WHICH reason it is patching: the two ask different sources'
  );
  assert.match(swipe, /else if \(action === 'drop'\) \{/);
});

/**
 * (2026-12-30) The reviewer's two notes on the gesture head, held by behaviour.
 *
 * Note 1: the patch's 'face' branch was inert because it read the live strip,
 * which is the surface that has not caught up yet.
 * Note 2: the test held the call, not the reader's strip, so a no-op patch
 * stayed green.
 */
test('the face reason asks the face, not the strip that has not caught up', () => {
  // sura_names loaded, scheduleBandFacePass has not stamped the live strip yet:
  // this is the measured case - reason 'face', live strip plain, and the old
  // patch deleted the attribute it existed to set.
  assert.equal(preparedCartouche('face', true, false), '1');
  // and the face is not loaded while the live strip carries one: the patch must
  // not invent it either.
  assert.equal(preparedCartouche('face', false, true), null);
  // 'cart' is the reason the live strip IS the source of.
  assert.equal(preparedCartouche('cart', false, true), '1');
  assert.equal(preparedCartouche('cart', true, false), null);
});

test('the strip the reader ends up with is what the patch wrote', () => {
  const strips = [{ dataset: {} }, { dataset: { cartouche: '1' } }];
  applyPreparedCartouche(strips, '1');
  assert.deepEqual(
    strips.map((s) => s.dataset.cartouche),
    ['1', '1'],
    'a strip that should carry the cartouche carries it after the patch'
  );
  // A no-op patch leaves the second strip stamped; this is the assertion the
  // reviewer said was missing, and it fails for a patch that only reports work.
  applyPreparedCartouche(strips, null);
  assert.deepEqual(
    strips.map((s) => s.dataset.cartouche),
    [undefined, undefined],
    'and one that should not carry it does not, after the patch'
  );
});

test('the patch, driven as the reader gets it, stamps the strip from the face', () => {
  // The measured case: sura_names has loaded, the live strip is still plain.
  const incoming = new Map();
  const plain = { dataset: {} };
  const already = { dataset: { cartouche: '1' } };
  incoming.set(1, { querySelector: () => plain });
  incoming.set(2, { querySelector: () => already });
  patchPreparedStripsFor({ incoming }, 'face', { faceReady: true, liveCartouche: false });
  assert.equal(plain.dataset.cartouche, '1', 'the plain strip is stamped by the face reason');
  assert.equal(already.dataset.cartouche, '1', 'and the stamped one stays stamped');

  // The other direction: nothing loaded, nothing stamped. A patch that always
  // writes, or one that writes nothing, fails one of these two.
  patchPreparedStripsFor({ incoming }, 'cart', { faceReady: false, liveCartouche: false });
  assert.equal(plain.dataset.cartouche, undefined, 'a plain live strip clears it');
  assert.equal(already.dataset.cartouche, undefined, 'on every strip it touches');
});
