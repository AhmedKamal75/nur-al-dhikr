import { test } from 'node:test';
import assert from 'node:assert/strict';

import { newTraceToken, subscribeTraceIngest, traceReport } from '../js/core/traceChannel.js';
import {
  perfIngest,
  perfReset,
  perfSetTraceToken,
  perfSetVerbose,
  perfSnapshot,
} from '../js/core/perf.js';
import { coverage } from '../js/core/traceSurfaces.js';

// (2027-01-01, Main) WAIT ON THE SIGNAL, NOT ON A CLOCK. This was a fixed 25ms setTimeout, and in
// the full suite at --test-concurrency=8 the delivery had not always happened by then, so the test
// was red one run in N on a tree where nothing was wrong. A retry would have hidden the same race;
// this waits for the thing the assertion is about, with a ceiling so a real fault still fails fast.
const tick = () => new Promise((resolve) => setTimeout(resolve, 25));

const waitForEntry = async (predicate, ms = 2000) => {
  const started = Date.now();
  while (Date.now() - started < ms) {
    if (predicate()) return true;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  return predicate();
};

/**
 * THE CLAIM THIS HEAD EXISTS FOR, as a test: a line written in another thread arrives in
 * the page's ring, and the page reading only its own snapshot reports that channel as
 * arrived. The mark is the session token the page issued, so a line carrying the worker's
 * NAME but not its token must never count - otherwise a marker string is all it takes and
 * the panel's sentence is worth nothing.
 */
test('a line carrying this session token arrives in the ring, and the channel reads arrived', async () => {
  perfReset();
  perfSetVerbose(true);
  const token = newTraceToken();
  perfSetTraceToken(token);
  const stop = subscribeTraceIngest(token, (line) => perfIngest(line));
  try {
    assert.equal(coverage(perfSnapshot()).arrivedChannels.includes('worker'), false);
    traceReport(token, 'worker', 'jsonParse', 42, { bytes: 1000 });
    await waitForEntry(() => perfSnapshot().entries.some((entry) => entry.channel === 'worker'));
    const snapshot = perfSnapshot();
    const line = snapshot.entries.find((entry) => entry.channel === 'worker');
    assert.ok(line, 'the worker line is in the page ring');
    assert.equal(line.source, 'channel');
    assert.equal(line.ms, 42);
    assert.equal(line.bytes, 1000, 'its facts travel with it');
    assert.equal(line.token, undefined, 'the token is the mark, not a fact about the work');
    assert.ok(
      coverage(snapshot).arrivedChannels.includes('worker'),
      'and the page, reading only its own snapshot, reports the worker as arrived'
    );
  } finally {
    stop();
    perfReset();
    perfSetVerbose(false);
  }
});

test('a line with the wrong token, or no token, never arrives', async () => {
  perfReset();
  perfSetVerbose(true);
  const token = newTraceToken();
  perfSetTraceToken(token);
  const stop = subscribeTraceIngest(token, (line) => perfIngest(line));
  try {
    traceReport('not-this-session', 'worker', 'jsonParse', 10);
    traceReport('', 'worker', 'jsonParse', 10);
    // and the page writing the worker's NAME itself, which is what a marker string buys
    perfIngest({ channel: 'worker', name: 'jsonParse', ms: 10 });
    await tick();
    const snapshot = perfSnapshot();
    assert.equal(
      snapshot.entries.filter((entry) => entry.channel === 'worker').length,
      0,
      'nothing forged or stale reached the ring through the transport'
    );
  } finally {
    stop();
    perfReset();
    perfSetVerbose(false);
  }
});

test('the transport is silent with the log off', async () => {
  perfReset();
  perfSetVerbose(false);
  const token = newTraceToken();
  perfSetTraceToken(token);
  const stop = subscribeTraceIngest(token, (line) => perfIngest(line));
  try {
    traceReport(token, 'worker', 'jsonParse', 42);
    await tick();
    assert.equal(perfSnapshot().entries.length, 0, 'the switch gates the transport too');
  } finally {
    stop();
    perfReset();
  }
});
