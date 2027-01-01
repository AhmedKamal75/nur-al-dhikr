/**
 * tests/debug-panel.test.js — the panel reads as a reader's, not an engineer's.
 *
 * He opens it once, on a phone, in Arabic. So: a number always carries its unit,
 * a slow operation always carries the real name of the function that was slow,
 * and the panel says plainly when nothing has been recorded rather than showing
 * a zero that looks like a measurement.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { perfMark, perfReset, perfSetVerbose } from '../js/core/perf.js';
import {
  buildDebugPanelHTML,
  debugExportText,
  gestureSummary,
  shouldFade,
  channelRows,
} from '../js/views/debugPanel.js';

const labels = {
  title: 'الوقت',
  slowest: 'الأبطأ',
  kept: 'محفوظ',
  firstMove: 'من اللمس لأول حركة',
  surfaces: 'بناء الصفحة',
  drag: 'السحب',
  commit: 'وصول الصفحة',
  empty: 'مفيش لمسة متسجلة',
  page: 'صفحة',
  send: 'ابعت السجل',
  clear: 'امسح',
};

test('before anything is recorded the panel says so instead of showing a zero', () => {
  perfReset();
  perfSetVerbose(true);
  const summary = gestureSummary();
  assert.equal(summary, null);
  const html = buildDebugPanelHTML(labels);
  assert.ok(html.includes(labels.empty), 'says nothing is recorded');
  assert.ok(!/\b0 ms\b/.test(html), 'no zero dressed up as a measurement');
});

test('the summary names the part of the gesture that took the time', () => {
  perfReset();
  perfSetVerbose(true);
  perfMark('mushafSwipe.firstMove', 874, { page: 4 });
  perfMark('mushafSwipe.surfaces', 611, { built: 'incoming', page: 5 });
  perfMark('mushafSwipe.paint', 4, { dx: 60 });
  perfMark('mushafSwipe.commit', 310, { turn: 'next' });
  const summary = gestureSummary();
  assert.equal(summary.name, 'mushafSwipe.firstMove');
  assert.equal(summary.ms, 874);
  assert.equal(summary.rows.length, 4, 'all four parts of the gesture are listed');
  assert.equal(summary.rows.find((r) => r.name === 'mushafSwipe.commit').ms, 310);
  perfSetVerbose(false);
});

test('every number in the panel carries its unit, and the page where there is one', () => {
  perfReset();
  perfSetVerbose(true);
  perfMark('mushafSwipe.firstMove', 874, { page: 4 });
  perfMark('mushafSwipe.commit', 310, { turn: 'next' });
  const html = buildDebugPanelHTML(labels);
  assert.ok(html.includes('874 ms'), html);
  assert.ok(html.includes('310 ms'), html);
  assert.ok(html.includes(`${labels.page} 4`), 'the page a gesture started on is shown');
  assert.ok(!/>\s*874\s*</.test(html), 'no bare number without a unit');
  perfSetVerbose(false);
});

test('the heading carries the count, and the count is the rows it counts', () => {
  // (2026-12-31, Main) THE COUNT IS COMPUTED, NOT WRITTEN. The fade is a hint a reader can miss
  // and can also read as a row's own state; the number answers the question directly - but only
  // if it is the number of rows that are actually there.
  perfReset();
  perfSetVerbose(true);
  const html = buildDebugPanelHTML(labels);
  const heading =
    /<p class="debug-panel__units">What we measure and what is not yet \u00b7 (\d+)<\/p>/.exec(
      html
    );
  assert.ok(heading, 'the heading states the count');
  // The rows the heading counts are the two channel lists, not every <li> in the panel.
  const listed =
    (html.match(/data-debug-surfaces>([\s\S]*?)<\/ul>/) || ['', ''])[1].split('<li').length -
    1 +
    ((html.match(/data-debug-channels>([\s\S]*?)<\/ul>/) || ['', ''])[1].split('<li').length - 1);
  assert.equal(
    Number(heading[1]),
    listed,
    `the heading says ${heading[1]} and the panel lists ${listed} rows`
  );
  perfSetVerbose(false);
});

test('the panel uses the labels it is given and never invents Arabic', () => {
  perfReset();
  perfSetVerbose(true);
  perfMark('mushafSwipe.firstMove', 874, { page: 4 });
  const html = buildDebugPanelHTML(labels);
  for (const value of [labels.title, labels.firstMove, labels.send, labels.clear]) {
    assert.ok(html.includes(value), `panel shows ${value}`);
  }
  // With no labels the panel falls back to the English it was written with, which
  // is visible and wrong rather than silently missing.
  const bare = buildDebugPanelHTML({});
  assert.ok(bare.includes('Touch to first movement'), 'English fallback is visible');
  perfSetVerbose(false);
});

test('the export is what the panel showed, then the raw record', () => {
  // (2026-12-30, verdict on acc8819d) THE FILE HE SENDS HAS TO BE THE PANEL HE
  // READ. The export used to be the raw ring alone: no gesture summary, no page
  // lines, and a slowest that did not exclude the harness the way the panel's
  // does - so the file could name a different slowest from the screen. It now
  // opens with the panel's own rows, rendered from the same functions, and the
  // raw record follows underneath for detail.
  perfReset();
  perfSetVerbose(true);
  perfMark('mushafSwipe.surfaces', 611, { built: 'incoming', page: 5 });
  const text = debugExportText(
    { title: 'Timing', slowest: 'Slowest', kept: 'Kept', methods: 'Methods', page: 'page' },
    'en',
    'ms'
  );
  assert.match(text, /^Timing/, 'the panel title opens the file');
  assert.ok(text.includes('Slowest: 611 ms'), "the panel's own slowest line is in the file");
  assert.ok(text.includes('--- raw record'), 'the raw record follows it');
  assert.ok(text.includes('nur-al-dhikr perf v1'), 'the raw header is intact');
  assert.ok(text.includes('mushafSwipe.surfaces'), 'the real name survives to the export');
  assert.ok(text.includes('built=incoming'), 'the detail survives too');
  perfSetVerbose(false);
});

/**
 * (2026-12-31, verdict YES on fcbfaa0b) THE ORDER WAS NEVER ASSERTED. Five tests were green and
 * none of them looked at document order, so a head could put the coverage table back on top of
 * the numbers - the exact fault the reviewer found at 390x844, where the panel opened showing no
 * numbers at all - and everything would stay green. This asserts the order the reader gets.
 */
test('the numbers come before the coverage table, in document order', () => {
  perfReset();
  perfSetVerbose(true);
  const html = buildDebugPanelHTML({}, 'en', 'ms', '');
  const firstNumber = html.indexOf('debug-panel__line');
  const coverage = html.indexOf('data-debug-surfaces');
  assert.ok(firstNumber > -1, 'the panel renders a number line');
  assert.ok(coverage > -1, 'the panel renders the coverage table');
  assert.ok(
    firstNumber < coverage,
    `the first number (${firstNumber}) must precede the coverage table (${coverage})`
  );
});

/**
 * (2026-12-31) A LIST THAT CONTINUES MUST SAY SO, and the rule is a reading of the box: on while
 * there is more below, off when the reader reaches the end, with two pixels of slack for the
 * phones whose fractional heights round differently.
 */
test('the fade is on only while there is more below', () => {
  assert.equal(shouldFade({ scrollHeight: 1457, scrollTop: 0, clientHeight: 564 }), true);
  assert.equal(shouldFade({ scrollHeight: 1457, scrollTop: 400, clientHeight: 564 }), true);
  assert.equal(
    shouldFade({ scrollHeight: 1457, scrollTop: 893, clientHeight: 564 }),
    false,
    'at the end there is nothing below to hint at'
  );
  assert.equal(
    shouldFade({ scrollHeight: 564, scrollTop: 0, clientHeight: 564 }),
    false,
    'a panel that fits does not fade'
  );
});

test('a channel row separates the name from the state in its TEXT, not only in the CSS', () => {
  // (2027-01-01, Main) Two adjacent spans read as "workerarrived" to anything that takes the text -
  // a copy, a screen reader, an agent reading the panel - and the nightly's trace report carried
  // exactly that string. The text export has always written "worker: arrived".
  const labels = {
    'debug.channelArrived': 'arrived',
    'debug.channelWiredQuiet': 'wired, nothing yet',
    'debug.channelUnwired': 'not wired',
  };
  const snapshot = { entries: [{ source: 'channel', channel: 'worker' }] };
  const html = channelRows(labels, snapshot);
  assert.ok(html.includes('worker'), 'the row names the channel');
  const text = html.replace(/<[^>]+>/g, '');
  assert.match(
    text,
    /worker: arrived/,
    `the row's text reads "worker: arrived", got: ${text.slice(0, 80)}`
  );
  assert.doesNotMatch(text, /workerarrived/);
});
