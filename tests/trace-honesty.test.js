import { test } from 'node:test';
import assert from 'node:assert/strict';

import { perfExport, perfMark, perfReset, perfSetVerbose, perfSnapshot } from '../js/core/perf.js';
import { CHANNELS, coverage, surfaceOf } from '../js/core/traceSurfaces.js';
import { traceDrawn, traceRoute } from '../js/core/methodTrace.js';
import { buildDebugPanelHTML, channelRows } from '../js/views/debugPanel.js';

/**
 * THE THREE FIXES FROM THE NO ON 4491e343, each as a test that fails for the reason the
 * verdict gave. A guard you have not seen fail is not a guard: every one of these was run
 * against the behaviour it refuses before it was kept.
 */

// (1) THE DRAW'S LINE IS NOT A METHOD LINE. traceDrawn used to finish through record(),
// which writes `method.<name>`: the line became `method.route.drawn`, the mushaf's 220-302ms
// draw surfaced under `app`, and it won the Slowest headline - one-voice-per-surface undone
// by the fix meant to stop a false zero. The name is `route.drawn` and the surface is carried.
test('the draw keeps its own name and carries its surface, not the prefix', () => {
  perfReset();
  perfSetVerbose(true);
  traceDrawn(540, 'glyph');
  // No rAF in node: traceDrawn writes the line immediately, which is the same path.
  const drawn = perfSnapshot().entries.filter((entry) => /drawn$/.test(entry.name));
  assert.equal(drawn.length, 1, 'one draw, one line');
  assert.equal(drawn[0].name, 'route.drawn', 'no method. prefix on a span the route owns');
  assert.equal(drawn[0].screen, 'mushaf', 'the surface travels with the line');
  assert.equal(drawn[0].route, 1, 'and it is part of the turn, which is how the route reads it');
  assert.equal(drawn[0].stage, undefined, 'a span, not a stage: it measured the paint');
  assert.equal(surfaceOf(drawn[0]), 'mushaf', 'and it groups under the mushaf');
  assert.equal(surfaceOf({ name: 'route.drawn' }), 'mushaf', 'the prefix still works alone');
});

test('a carried screen wins over a prefix that would misfile the line', () => {
  // The exact shape that broke: a name whose prefix says `app`, whose screen says otherwise.
  assert.equal(surfaceOf({ name: 'method.route.drawn', screen: 'mushaf' }), 'mushaf');
  assert.equal(surfaceOf({ name: 'method.route.drawn' }), 'app', 'and with no screen it is app');
});

// (2) THE EXPORT AND THE PANEL AGREE ABOUT WHETHER A LINE HAS A DURATION. The panel was
// right and the raw record printed 0 in the ms column for a stage; he pastes the record.
test('the export prints stage, never a zero, for a line that measured nothing', () => {
  perfReset();
  perfSetVerbose(true);
  traceRoute('gesture', 540, {});
  perfMark('render.library', 13, {});
  const text = perfExport();
  const stageLine = text.split('\n').find((line) => line.includes('route.gesture'));
  assert.ok(stageLine, 'the stage is in the record');
  assert.match(stageLine, /\bstage\b/, 'the ms column says stage');
  assert.doesNotMatch(stageLine, /\s0\s{2}\s*route\.gesture/, 'and never prints it as 0');
  const spanLine = text.split('\n').find((line) => /^\s*\d+\s+\d+\s+render\.library/.test(line));
  assert.ok(spanLine, 'the span is in the table');
  assert.match(spanLine, /\s13\s/, 'a real span keeps its number');
});

// (3) THREE STATES FOR CHANNELS. With two, a channel with no wire at all read the same as a
// wired channel that was quiet, so the moment worker said arrived the four beside it read as
// measured and silent - the two-silences distinction collapsed for channels.
test('a channel is not wired, wired and nothing yet, or arrived', () => {
  perfReset();
  const state = coverage(perfSnapshot());
  assert.deepEqual(state.arrivedChannels, [], 'nothing has arrived in a fresh session');
  assert.deepEqual(state.wiredQuietChannels, ['worker'], 'worker has a wire and is quiet');
  assert.deepEqual(
    state.unwiredChannels,
    ['service worker', 'storage', 'network', 'background work'],
    'the other four have no wire at all'
  );
  assert.equal(
    CHANNELS.filter((channel) => channel.wired).length,
    1,
    'exactly one channel is wired today, and the panel says so'
  );
});

test('the panel says the three states with three different words', () => {
  perfReset();
  const html = channelRows({}, perfSnapshot());
  assert.match(
    html,
    /worker<\/span>(?:<span class="debug-panel__channel-sep"[^>]*>[^<]*<\/span>)?<span class="debug-panel__channel-state">wired, nothing yet/
  );
  assert.match(
    html,
    /service worker<\/span>(?:<span class="debug-panel__channel-sep"[^>]*>[^<]*<\/span>)?<span class="debug-panel__channel-state">not wired/,
    'an unwired channel does not borrow the word for a quiet one'
  );
  assert.doesNotMatch(html, /not arrived/, 'the old two-state word is gone');
});

// (2026-12-30, the first build of the three states) The HTML still asked for the old label
// keys after they were renamed, and a missing label falls back to its own KEY - so the panel
// printed `arrivedHeading` and `arrivedCaveat` to the reader. The row test did not see it,
// because the rows were right. This asserts the whole panel: every label it renders is a
// word, and no label key survives into the HTML.
test('no label key reaches the panel as its own text', () => {
  perfReset();
  const html = buildDebugPanelHTML({}, 'en', 'ms');
  for (const key of [
    'channelHeading',
    'channelArrived',
    'channelWiredQuiet',
    'channelUnwired',
    'channelCaveat',
    'arrivedHeading',
    'arrivedCaveat',
    'title',
    'units',
  ]) {
    assert.ok(!html.includes(`>${key}<`), `the panel renders a word, not the key ${key}`);
    assert.ok(!html.includes(`${key}</p>`), `the panel renders a word, not the key ${key}`);
  }
  assert.match(html, /What we measure and what is not yet/, 'the heading is in words');
  assert.match(html, /Not arrived does not mean slow/, 'and so is the caveat');
});
