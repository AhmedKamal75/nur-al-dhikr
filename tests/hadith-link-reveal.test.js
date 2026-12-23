/**
 * v5.17.201 (C29): the hadith deep-link reveal state. A shared
 * #/hadith/<book>?n=N link reveals its card once; re-renders of the same
 * link, a Back step that restored a scroll offset, and links with no number
 * leave the page alone.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  completeHadithReveal,
  hadithRevealBlock,
  pendingHadithReveal,
  resetReadingTokensForTests,
  hadithRevealMayContinue,
  trackHadithReveal,
} from '../js/ui/readingTokens.js';

test('target present: a new link arms the reveal until the card is found', () => {
  resetReadingTokensForTests();
  trackHadithReveal('bukhari:7000');
  assert.equal(pendingHadithReveal(), 'bukhari:7000');
  // renders while the book is a skeleton keep it pending
  trackHadithReveal('bukhari:7000');
  assert.equal(pendingHadithReveal(), 'bukhari:7000');
  completeHadithReveal('bukhari:7000');
  assert.equal(pendingHadithReveal(), null);
});

test('target absent: no number means nothing pending, and it clears a stale link', () => {
  resetReadingTokensForTests();
  trackHadithReveal(null);
  assert.equal(pendingHadithReveal(), null);
  trackHadithReveal('muslim:5');
  trackHadithReveal(null);
  assert.equal(pendingHadithReveal(), null);
});

test('second render: the same link is not revealed again', () => {
  resetReadingTokensForTests();
  trackHadithReveal('nawawi:30');
  completeHadithReveal('nawawi:30');
  for (let i = 0; i < 5; i++) trackHadithReveal('nawawi:30');
  assert.equal(pendingHadithReveal(), null, 'unrelated re-renders stay put');
  // a different link, or reopening after leaving the view, reveals again
  trackHadithReveal('nawawi:31');
  assert.equal(pendingHadithReveal(), 'nawawi:31');
  completeHadithReveal('nawawi:31');
  trackHadithReveal(null);
  trackHadithReveal('nawawi:31');
  assert.equal(pendingHadithReveal(), 'nawawi:31');
});

test('a Back step that restored a saved offset wins over the reveal', () => {
  resetReadingTokensForTests();
  trackHadithReveal('bukhari:1', true);
  assert.equal(pendingHadithReveal(), null);
});

test('the wait for the skeleton is bounded by a time, not a frame count', () => {
  // (v5.17.319, C119) Forty frames was a budget the mushaf rejected for the
  // same job in v5.17.236, because frames are not time: 667ms on a 60Hz display,
  // several seconds on a starved thread. The bound is now the same 15s, and it
  // is asserted from both sides so a wait that never ends cannot pass.
  resetReadingTokensForTests();
  trackHadithReveal('qudsi:3');
  const armedAt = performance.now();
  assert.equal(hadithRevealMayContinue(armedAt), true, 'a fresh reveal may wait');
  assert.equal(
    hadithRevealMayContinue(armedAt + 60000),
    false,
    'the wait must end, or a card that never arrives polls for the life of the page'
  );
  completeHadithReveal('qudsi:3');
  assert.equal(hadithRevealMayContinue(armedAt), false, 'a completed reveal waits for nothing');
});

test('the renderer wires the reveal after render, through the shared watch', () => {
  // (v5.17.325, C120) The hadith reveal is the shared watch now: it asks for the
  // card, the alignment rule and focus, and app/keepInView.js does the scrolling.
  const src = readFileSync(new URL('../js/app/renderer.js', import.meta.url), 'utf8');
  const watch = readFileSync(new URL('../js/app/keepInView.js', import.meta.url), 'utf8');
  assert.match(src, /selector: '\[data-hadith-target\]'/);
  assert.match(src, /block: \(el\) => hadithRevealBlock\(/, 'a tall card still aligns nearest');
  assert.match(src, /trackHadithReveal\(hId && hN != null/);
  assert.match(src, /focus: true/, 'focus on the card is asked for');
  assert.match(
    watch,
    /target\.focus\?\.\(\{ preventScroll: true \}\)/,
    'and the watch focuses without moving the page'
  );
});

test('scroll alignment: a card taller than the viewport is not centred', () => {
  // (v5.17.202, C29c) centring a card taller than the screen pushes its own
  // header off the top; it takes the minimal-scroll alignment instead.
  assert.equal(hadithRevealBlock(600, 844), 'center');
  assert.equal(hadithRevealBlock(844, 844), 'center', 'exactly a viewport still centres');
  assert.equal(hadithRevealBlock(845, 844), 'nearest');
  assert.equal(hadithRevealBlock(2000, 390), 'nearest');
  // Unmeasurable input degrades to the old behaviour, never to a guess.
  assert.equal(hadithRevealBlock(NaN, 844), 'center');
  assert.equal(hadithRevealBlock(600, 0), 'center');
  assert.equal(hadithRevealBlock(undefined, undefined), 'center');
});
