/**
 * tests/perf-instrument.test.js — the instrument the app and the tests share.
 *
 * The reader asked for print lines with timestamps and method names on his own
 * phone, and the reason it matters is that his number and ours must be the same
 * number. These tests pin the two properties that makes true: the record keeps
 * a slow operation even when the switch is off, and the switch only widens what
 * is kept - it never changes the names, the shape or the clock.
 */
// THESE TESTS ARE NOT THE GUARD FOR THE GESTURE INSTRUMENT.
//
// The reviewer blinded both `mushafSwipe.firstMove` and `mushafSwipe.paint` in
// mushafSwipe.js and this file still passed 16 of 16, while
// tests/e2e/debug-gesture-trace.spec.js went red naming the missing mark. What
// lives here is the ring's own behaviour - rotation, thresholds, the snapshot
// contract, source tagging. What proves the app records its gesture is the e2e,
// because only it drives a finger. Read this file as a unit test of the buffer,
// never as evidence that the instrument is wired.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  perfBuffer,
  perfExport,
  perfInstall,
  perfMark,
  perfReset,
  perfSetVerbose,
  perfSnapshot,
  perfSpan,
} from '../js/core/perf.js';

test('with the switch off nothing is recorded, slow or fast', () => {
  // (2026-12-30, verdict on acc8819d) THE SWITCH GATES THE WHOLE PATH. This test
  // used to assert that a slow operation was kept with the switch off, and the
  // reviewer measured what that cost: the body built the entry, spread `extra`,
  // re-spread `slowest` and pushed anything over ALWAYS_MS - 0.281us a call - and
  // the panel's Slowest line could name work the reader never switched on. Off
  // now means one boolean and a return.
  perfReset();
  perfSetVerbose(false);
  perfMark('mushafSwipe.surfaces', 611, { built: 'incoming', page: 5 });
  perfMark('mushafSwipe.paint', 4, { dx: 60 });
  assert.equal(perfBuffer().length, 0, 'nothing is kept with the switch off');
  assert.equal(perfSnapshot().slowest, null, 'and nothing is named as the slowest');
});

test('the switch widens what is kept and never changes the names', () => {
  perfReset();
  perfSetVerbose(true);
  perfMark('mushafSwipe.paint', 4, { dx: 60 });
  perfMark('mushafSwipe.firstMove', 18, { page: 4 });
  const names = perfBuffer().map((entry) => entry.name);
  assert.deepEqual(names, ['mushafSwipe.paint', 'mushafSwipe.firstMove']);
  perfSetVerbose(false);
});

test('the slowest operation of the session is kept while the switch is on', () => {
  // Same verdict: the slowest used to be written off-path, which is how a panel
  // could name an operation the reader had not switched the trace on to record.
  perfReset();
  perfSetVerbose(false);
  perfMark('mushafSwipe.paint', 31, { dx: 60 });
  assert.equal(perfSnapshot().slowest, null, 'off: nothing is named');
  perfSetVerbose(true);
  perfMark('mushafSwipe.paint', 31, { dx: 60 });
  perfMark('mushafSwipe.paint', 12, { dx: 100 });
  const snapshot = perfSnapshot();
  assert.equal(snapshot.slowest.name, 'mushafSwipe.paint');
  assert.equal(snapshot.slowest.ms, 31, 'the slowest is named in the snapshot');
  perfSetVerbose(false);
});

test('the ring is bounded and says how much it dropped', () => {
  perfReset();
  perfSetVerbose(true);
  // (2027-01-01) THE BOUND IS THE CAPACITY THE SNAPSHOT REPORTS, NOT THE NUMBER 400. The
  // property this holds is "kept + dropped = what was pushed, and the newest survives" -
  // the ring's size was raised from 400 to 2000 on the owner's log, which dropped 464 of
  // 864 marks, and a test pinned to the old number would have called that fix a fault.
  const capacity = perfSnapshot().capacity;
  for (let i = 0; i < capacity + 50; i++) perfMark('mushafSwipe.paint', 1, { dx: i });
  const snapshot = perfSnapshot();
  assert.equal(snapshot.kept, capacity);
  assert.equal(snapshot.dropped, 50);
  assert.equal(snapshot.kept + snapshot.dropped, capacity + 50);
  assert.equal(snapshot.entries.at(-1).dx, capacity + 49, 'the newest survives');
  perfSetVerbose(false);
});

test('a span times the block it wraps, once', () => {
  perfReset();
  perfSetVerbose(true);
  const end = perfSpan('mushafSwipe.surfaces', { built: 'stage' });
  end({ page: 5 });
  end({ page: 6 });
  const entries = perfBuffer();
  assert.equal(entries.length, 1, 'calling the end twice does not record twice');
  assert.equal(entries[0].built, 'stage');
  assert.equal(entries[0].page, 5);
  perfSetVerbose(false);
});

test('the export is text a reader can send, with the names and the slowest', () => {
  perfReset();
  perfSetVerbose(true);
  perfMark('mushafSwipe.surfaces', 611, { built: 'incoming', page: 5 });
  const text = perfExport();
  assert.match(text, /^nur-al-dhikr perf v1/);
  assert.match(text, /slowest mushafSwipe\.surfaces 611ms/);
  assert.ok(text.includes('built=incoming'), text);
  assert.ok(text.includes('page=5'), text);
  perfSetVerbose(false);
});

test('installing exposes the same record to the app and to a harness', () => {
  const listeners = {};
  const scope = {
    addEventListener: (type, handler) => {
      listeners[type] = handler;
    },
  };
  assert.equal(perfInstall(scope), true, 'installs on the given scope');
  assert.equal(perfInstall(scope), false, 'installs once');
  assert.equal(typeof scope.__nurPerf.mark, 'function');
  assert.equal(typeof scope.__nurPerf.export, 'function');
  perfReset();
  perfSetVerbose(true);
  scope.__nurPerf.mark('mushafSwipe.commit', 700, { turn: 'next' });
  assert.equal(scope.__nurPerf.buffer().length, 1, 'the harness reads the app buffer');
  listeners.error?.({ message: 'boom', filename: 'js/app/mushafSwipe.js' });
  const names = scope.__nurPerf.buffer().map((entry) => entry.name);
  assert.ok(names.includes('window.error'), 'errors are recorded with the switch off');
  perfSetVerbose(false);
});

test('the band that reads as jank is kept while the switch is on, and not off', () => {
  // (2026-12-30, verdict on acc8819d) The band is still the band - 120ms is a
  // stall a reader feels - but it is kept by the switch rather than around it,
  // because keeping it off-path is what made the off-path cost real.
  perfReset();
  perfSetVerbose(false);
  perfMark('mushafSwipe.paint', 120, { dx: 60 });
  assert.equal(perfBuffer().length, 0, 'off: the jank band is not kept');
  perfSetVerbose(true);
  perfMark('mushafSwipe.paint', 120, { dx: 60 });
  assert.equal(perfBuffer().length, 1, 'on: a 120ms operation is kept');
  perfSetVerbose(false);
});

test('an error is kept with the switch off and is never reported as the slowest', () => {
  perfReset();
  perfSetVerbose(false);
  perfMark('window.error', 0, { always: true, message: 'boom' });
  const snapshot = perfSnapshot();
  assert.equal(snapshot.kept, 1, 'the error is kept with the switch off');
  assert.equal(snapshot.slowest, null, 'but it is not a statement about time');
  perfSetVerbose(true);
  perfMark('mushafSwipe.commit', 90, { turn: 'next' });
  assert.equal(perfSnapshot().slowest.name, 'mushafSwipe.commit');
  perfSetVerbose(false);
});

test('the slowest operation survives rotation in the snapshot, which is the contract', () => {
  perfReset();
  perfSetVerbose(true);
  perfMark('mushafSwipe.commit', 900, { turn: 'next' });
  // One more than the ring holds, whatever the ring holds today.
  for (let i = 0; i < perfSnapshot().capacity + 1; i++) perfMark('mushafSwipe.paint', 2, { dx: i });
  const snapshot = perfSnapshot();
  assert.equal(snapshot.slowest.name, 'mushafSwipe.commit');
  assert.equal(snapshot.slowest.ms, 900);
  assert.equal(
    snapshot.entries.some((entry) => entry.ms === 900),
    false,
    'the entry itself rotated out - which is why snapshot() is the read surface'
  );
  perfSetVerbose(false);
});

test('a harness mark is tagged, so the reader record stays his', async () => {
  const scope = { addEventListener: () => {} };
  perfReset();
  perfSetVerbose(true);
  perfInstall(scope);
  scope.__nurPerf.mark('mushafSwipe.commit', 700, { turn: 'next' });
  const entry = scope.__nurPerf.buffer().at(-1);
  assert.equal(entry.source, 'harness', 'a mark written by a harness says so');
  perfMark('mushafSwipe.commit', 300, { turn: 'next' });
  assert.equal(perfBuffer().at(-1).source, 'app', 'the app mark is the app');
  perfSetVerbose(false);
});
