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
  pendingHadithReveal,
  resetReadingTokensForTests,
  spendHadithRevealFrame,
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

test('the wait for the skeleton is bounded', () => {
  resetReadingTokensForTests();
  trackHadithReveal('qudsi:3');
  let frames = 0;
  while (spendHadithRevealFrame()) frames += 1;
  assert.equal(frames, 40);
  assert.equal(spendHadithRevealFrame(), false);
});

test('the renderer wires the reveal after render and focuses with preventScroll', () => {
  const src = readFileSync(new URL('../js/app/renderer.js', import.meta.url), 'utf8');
  assert.match(src, /querySelector\('\[data-hadith-target\]'\)/);
  assert.match(src, /block: 'center'/);
  assert.match(src, /trackHadithReveal\(hId && hN != null/);
  assert.match(src, /el\.focus\?\.\(\{ preventScroll: true \}\)/);
});
