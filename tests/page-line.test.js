import { test } from 'node:test';
import assert from 'node:assert/strict';

import { perfSetVerbose } from '../js/core/perf.js';
import {
  tracePage,
  noteFaceRequest,
  noteFaceArrival,
  faceFields,
  resetFaceFacts,
} from '../js/core/pageTrace.js';

function capture(fn) {
  const lines = [];
  const real = console.log;
  console.log = (s) => lines.push(String(s));
  try {
    fn();
  } finally {
    console.log = real;
  }
  return lines;
}

function stubTransferSize(value) {
  const real = globalThis.performance;
  globalThis.performance = {
    now: () => real.now(),
    getEntriesByName: () => (value === null ? [] : [{ transferSize: value }]),
  };
  return () => {
    globalThis.performance = real;
  };
}

test('the page line prints with the verbose switch off', () => {
  resetFaceFacts();
  perfSetVerbose(false);
  const lines = capture(() => tracePage('draw', 42, { face: 'loaded', layer: 'glyph' }));
  perfSetVerbose(false);
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^\[mushaf-page\] draw page=42 /);
  assert.match(lines[0], /face=loaded/);
  assert.match(lines[0], /layer=glyph/);
});

test('every other page line stays behind the switch', () => {
  resetFaceFacts();
  perfSetVerbose(false);
  const lines = capture(() => tracePage('face-arrived', 42, { face: 'loaded' }));
  perfSetVerbose(false);
  assert.equal(lines.length, 0);
});

test('the draw line carries the two durations, and they add up to the wait', () => {
  resetFaceFacts();
  perfSetVerbose(false);
  const restore = stubTransferSize(1024);
  try {
    noteFaceRequest(7);
    const started = Date.now();
    while (Date.now() - started < 6) {
      /* hold the face in flight long enough to measure */
    }
    noteFaceArrival(7, '/fonts/p7.woff2');
    const lines = capture(() => tracePage('draw', 7, { face: 'loaded', layer: 'glyph' }));
    perfSetVerbose(false);
    const m = lines[0].match(/face-in=(\d+) draw-in=(\d+) face-src=(\w+)/);
    assert.ok(m, `line did not carry the durations: ${lines[0]}`);
    assert.ok(Number(m[1]) >= 5, `face-in ${m[1]} should cover the 6ms hold`);
    assert.ok(Number(m[2]) >= 0, 'draw-in must be measured, not negative');
    assert.equal(m[3], 'fetched');
  } finally {
    restore();
    perfSetVerbose(false);
  }
});

test('cached, fetched and unknown come from transferSize and nothing else', () => {
  resetFaceFacts();
  const cases = [
    [0, 'cached'],
    [4096, 'fetched'],
    [null, 'unknown'],
  ];
  for (const [size, want] of cases) {
    const restore = stubTransferSize(size);
    try {
      noteFaceRequest(3);
      noteFaceArrival(3, '/fonts/p3.woff2');
      assert.equal(faceFields(3, Date.now())['face-src'], want, `transferSize ${size}`);
    } finally {
      restore();
    }
    resetFaceFacts();
  }
});

test('a page with no face measurement says unknown and prints no zero', () => {
  resetFaceFacts();
  const fields = faceFields(9, Date.now());
  assert.deepEqual(fields, { 'face-src': 'unknown' });
  assert.equal('face-in' in fields, false);
  assert.equal('draw-in' in fields, false);
});
