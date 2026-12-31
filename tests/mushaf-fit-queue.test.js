/**
 * tests/mushaf-fit-queue.test.js — a fit that arrives during a settle waits, it is not dropped.
 *
 * THE FAULT THIS HOLDS. fitOneWrap returned and wrote NOTHING when the wrap said
 * 'settling'. Dropping the arriving fit is the one path that leaves a page with no inline
 * --mushaf-row-pitch, and a page with no pitch of its own draws at the inherited CSS
 * default 8.05cqw - 46.4px at 576 wide, the value in the owner's recording - with nothing
 * to retry it. So the answer to "I am busy" is "then": the key is kept and the commit runs
 * it.
 *
 * WHY IT IS TESTED HERE AND NOT IN fitOneWrap. The repo has no DOM harness, and fitOneWrap
 * reads layout, rAF and the store, so a test that drove it would need a fake document that
 * drifts from the real one. The two decisions the queue makes are pure on the wrap object,
 * so they live in domain/mushafFit.js and are tested there; the wiring inside fitOneWrap is
 * covered by the panel's own count of live pages painted without a pitch.
 *
 * The module is imported weakly so the tree this guards against fails on BEHAVIOUR - the
 * arriving fit is dropped and nothing runs - rather than on a missing export.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

const memory = await import('../js/domain/mushafFit.js').catch(() => ({}));
const admitFit = memory.admitFit ?? (() => 'run');
const flushQueuedFit = memory.flushQueuedFit ?? (() => false);
const FIT_STALL_MS = memory.FIT_STALL_MS ?? 8000;

/** A wrap as the engine sees it: a dataset, and nothing else the queue needs. */
const wrap = (state, at) => ({
  dataset: state ? { mushafFit: state, mushafFitAt: String(at) } : {},
});

test('a fit arriving during a settle is queued, not dropped', () => {
  const w = wrap('settling', Date.now());
  assert.equal(admitFit(w, 'auto:1:576x1280'), 'queue');
  assert.equal(w.dataset.mushafFitQueued, 'auto:1:576x1280', 'the key was not kept');
});

test('the queued fit runs when the settle ends, with the key it arrived with', () => {
  const w = wrap('settling', Date.now());
  admitFit(w, 'auto:1:576x1280');
  const ran = [];
  w.dataset.mushafFit = 'committed';
  assert.equal(
    flushQueuedFit(w, (key) => ran.push(key)),
    true,
    'the commit did not run the fit that was waiting'
  );
  assert.deepEqual(ran, ['auto:1:576x1280']);
  assert.equal(w.dataset.mushafFitQueued, undefined, 'the queue was not cleared');
});

test('a commit with nothing queued runs nothing', () => {
  const w = wrap('committed', Date.now());
  const ran = [];
  assert.equal(
    flushQueuedFit(w, (key) => ran.push(key)),
    false
  );
  assert.deepEqual(ran, []);
});

test('a wrap that has been settling too long runs the arriving fit instead of queueing', () => {
  const w = wrap('settling', Date.now() - FIT_STALL_MS - 1);
  assert.equal(admitFit(w, 'auto:1:576x1280'), 'run');
  assert.equal(w.dataset.mushafFitQueued, undefined, 'a stuck wrap queued instead of running');
});

test('a wrap that is not settling runs the fit immediately', () => {
  assert.equal(admitFit(wrap('committed', Date.now()), 'k'), 'run');
  assert.equal(admitFit({ dataset: {} }, 'k'), 'run');
});
