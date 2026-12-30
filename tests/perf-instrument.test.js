/**
 * tests/perf-instrument.test.js — the instrument the app and the tests share.
 *
 * The reader asked for print lines with timestamps and method names on his own
 * phone, and the reason it matters is that his number and ours must be the same
 * number. These tests pin the two properties that makes true: the record keeps
 * a slow operation even when the switch is off, and the switch only widens what
 * is kept - it never changes the names, the shape or the clock.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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

test('a slow operation is recorded with the switch off, and a fast one is not', () => {
  perfReset();
  perfSetVerbose(false);
  perfMark('mushafSwipe.surfaces', 611, { built: 'incoming', page: 5 });
  perfMark('mushafSwipe.paint', 4, { dx: 60 });
  const entries = perfBuffer();
  assert.equal(entries.length, 1, 'only the slow one is kept with the switch off');
  assert.equal(entries[0].name, 'mushafSwipe.surfaces');
  assert.equal(entries[0].ms, 611);
  assert.equal(entries[0].built, 'incoming');
  assert.equal(entries[0].page, 5);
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

test('the slowest operation of the session is kept even below every threshold', () => {
  perfReset();
  perfSetVerbose(false);
  perfMark('mushafSwipe.paint', 31, { dx: 60 });
  perfMark('mushafSwipe.paint', 12, { dx: 100 });
  const snapshot = perfSnapshot();
  assert.equal(snapshot.kept, 0, 'neither is kept as an entry');
  assert.equal(snapshot.slowest.name, 'mushafSwipe.paint');
  assert.equal(snapshot.slowest.ms, 31, 'the slowest is still named in the snapshot');
});

test('the ring is bounded and says how much it dropped', () => {
  perfReset();
  perfSetVerbose(true);
  for (let i = 0; i < 450; i++) perfMark('mushafSwipe.paint', 1, { dx: i });
  const snapshot = perfSnapshot();
  assert.equal(snapshot.kept, 400);
  assert.equal(snapshot.dropped, 50);
  assert.equal(snapshot.entries.at(-1).dx, 449, 'the newest survives');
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
  assert.match(text, /mushafSwipe\.surfaces {2}built=incoming page=5/);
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
  scope.__nurPerf.mark('mushafSwipe.commit', 700, { turn: 'next' });
  assert.equal(scope.__nurPerf.buffer().length, 1, 'the harness reads the app buffer');
  listeners.error?.({ message: 'boom', filename: 'js/app/mushafSwipe.js' });
  const names = scope.__nurPerf.buffer().map((entry) => entry.name);
  assert.ok(names.includes('window.error'), 'errors are recorded with the switch off');
});

test('the gesture itself is instrumented in the shipped code, not only in a test', () => {
  const source = readFileSync('js/app/mushafSwipe.js', 'utf8');
  // The four numbers a reader feels, each recorded where the work happens.
  for (const name of [
    'mushafSwipe.surfaces',
    'mushafSwipe.paint',
    'mushafSwipe.firstMove',
    'mushafSwipe.commit',
  ]) {
    assert.ok(source.includes(name), `mushafSwipe.js records ${name}`);
  }
  assert.ok(source.includes('perfInstall()'), 'the always-on layer is installed by the swipe');
});
