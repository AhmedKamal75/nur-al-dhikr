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
  const key = mushafFitKey({ autoFit: true, fontScale: 16 }, { w: 390, h: 760 });
  rememberMushafFit(1.241, key);
  assert.equal(committedFitScale(key), '1.241');
  assert.equal(committedFitStyle(key), '--mushaf-fit-scale:1.241;');
});

test('the size slider is a decision: a fit measured at another setting is not held', () => {
  resetMushafFit();
  rememberMushafFit(1.241, mushafFitKey({ autoFit: true, fontScale: 16 }, { w: 390, h: 760 }));
  assert.equal(
    committedFitScale(mushafFitKey({ autoFit: true, fontScale: 22 }, { w: 390, h: 760 })),
    ''
  );
  assert.equal(
    committedFitStyle(mushafFitKey({ autoFit: true, fontScale: 22 }, { w: 390, h: 760 })),
    ''
  );
});

test('switching between automatic and manual fitting is also a decision', () => {
  resetMushafFit();
  rememberMushafFit(1.241, mushafFitKey({ autoFit: true, fontScale: 16 }, { w: 390, h: 760 }));
  assert.equal(
    committedFitStyle(mushafFitKey({ autoFit: false, fontScale: 16 }, { w: 390, h: 760 })),
    ''
  );
});

test('a page turn keeps the held fit: same decision, same box', () => {
  resetMushafFit();
  const key = mushafFitKey({ autoFit: true, fontScale: 16 }, { w: 390, h: 760 });
  rememberMushafFit(1.241, key);
  assert.equal(committedFitStyle(key), '--mushaf-fit-scale:1.241;');
});

test('a rotation is a decision too: the same slider in a different box drops it', () => {
  resetMushafFit();
  const portrait = mushafFitKey({ autoFit: true, fontScale: 16 }, { w: 390, h: 760 });
  rememberMushafFit(1.241, portrait);
  const landscape = mushafFitKey({ autoFit: true, fontScale: 16 }, { w: 844, h: 320 });
  assert.equal(committedFitStyle(landscape), '');
  // Measured: 1.241 in the landscape box overflows the sheet by 115px on a
  // 390px-high viewport, where the landscape fit (0.966) overflows by nothing.
  assert.equal(committedFitStyle(portrait), '--mushaf-fit-scale:1.241;');
});

test('nothing is remembered before the first commit', () => {
  resetMushafFit();
  assert.equal(
    committedFitStyle(mushafFitKey({ autoFit: true, fontScale: 16 }, { w: 390, h: 760 })),
    ''
  );
});
