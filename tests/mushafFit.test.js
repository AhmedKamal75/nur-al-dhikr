import test from 'node:test';
import assert from 'node:assert/strict';
import {
  rememberMushafFit,
  committedFitScale,
  committedFitStyle,
  mushafFitKey,
  resetMushafFit,
} from '../js/domain/mushafFit.js';

test('a held fit is rendered back for the setting it was measured under', () => {
  resetMushafFit();
  const key = mushafFitKey({ autoFit: true, fontScale: 16 });
  rememberMushafFit(1.241, key);
  assert.equal(committedFitScale(key), '1.241');
  assert.equal(committedFitStyle(key), '--mushaf-fit-scale:1.241;');
});

test('the size slider is a decision: a fit measured at another setting is not held', () => {
  resetMushafFit();
  rememberMushafFit(1.241, mushafFitKey({ autoFit: true, fontScale: 16 }));
  assert.equal(committedFitScale(mushafFitKey({ autoFit: true, fontScale: 22 })), '');
  assert.equal(committedFitStyle(mushafFitKey({ autoFit: true, fontScale: 22 })), '');
});

test('switching between automatic and manual fitting is also a decision', () => {
  resetMushafFit();
  rememberMushafFit(1.241, mushafFitKey({ autoFit: true, fontScale: 16 }));
  assert.equal(committedFitStyle(mushafFitKey({ autoFit: false, fontScale: 16 })), '');
});

test('a page turn and a viewport change keep the held fit', () => {
  resetMushafFit();
  const key = mushafFitKey({ autoFit: true, fontScale: 16 });
  rememberMushafFit(1.241, key);
  assert.equal(committedFitStyle(key), '--mushaf-fit-scale:1.241;');
});

test('nothing is remembered before the first commit', () => {
  resetMushafFit();
  assert.equal(committedFitStyle(mushafFitKey({ autoFit: true, fontScale: 16 })), '');
});
