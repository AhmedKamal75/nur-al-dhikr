import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SURFACES, CHANNELS, surfaceOf, coverage } from '../js/core/traceSurfaces.js';
import { surfaceGroups, surfaceStateRows, buildDebugPanelHTML } from '../js/views/debugPanel.js';
import { perfMark, perfReset, perfSetVerbose, perfSnapshot } from '../js/core/perf.js';
import { SETTINGS_SECTIONS, SETTINGS_GROUPS } from '../js/views/settings.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

function walk(dir) {
  const out = [];
  for (const name of readdirSync(join(ROOT, dir))) {
    const full = join(dir, name);
    const st = statSync(join(ROOT, full));
    if (st.isDirectory()) out.push(...walk(full));
    else if (full.endsWith('.js')) out.push(full);
  }
  return out;
}

test('the instrument has one door, in Settings -> Developer options', () => {
  const section = SETTINGS_SECTIONS.find((s) => s.id === 'settings-sec-developer');
  assert.ok(section, 'Developer options is a settings section');
  const owners = SETTINGS_GROUPS.filter((g) =>
    (g.sections || []).includes('settings-sec-developer')
  );
  assert.equal(owners.length, 1, 'the section belongs to exactly one group');
  const settings = read('js/views/settings.js');
  assert.match(
    settings,
    /id="settings-sec-developer"[\s\S]{0,800}data-action="debug-open"/,
    'the section carries the door: a row that opens the timing log'
  );
});

/**
 * A CALL, NOT A MENTION. The first version of this guard asked whether the source
 * contained the string `'render.hadith'`, so a comment saying "render.hadith is the next
 * head's wrapper" made a surface that has no wrapper pass as covered - and the coverage
 * claim is the thing a reader will trust. Main's mutant found it. The pattern below
 * requires the trace call itself, with the name as its first argument.
 */
const TRACE_CALL =
  /(?:traced|traceSync|traceAsync|traceMark|traceRoute|traceDrawn|perfSpan|perfMark)\(\s*['"`]/;

/**
 * COMMENTS ARE NOT CALLS. Main's second mutant on this guard quoted the call inside a
 * comment - `// traceSync('render.hadith', {}, () => null) is the next head` - and the regex
 * matched the quotation. The pattern now reads the source with its comments removed, so a
 * note about the next head cannot stand in for the call it describes.
 */
const withoutComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

function wrappedIn(sources, name) {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const shape = name.endsWith('.')
    ? new RegExp(`${TRACE_CALL.source}${esc}[A-Za-z0-9_.]*['"\`]`)
    : new RegExp(`${TRACE_CALL.source}${esc}['"\`]`);
  return shape.test(withoutComments(sources));
}

test('every surface declared traced is actually wrapped, and every wrap is declared', () => {
  // js/ AND sw.js: the service worker lives outside js/, and leaving it out of the walk is
  // how a channel the panel reports on could have had no guard at all.
  const sources = [...walk('js'), 'sw.js'].map((f) => read(f)).join('\n');
  for (const surface of SURFACES) {
    assert.ok(
      !surface.traced || (surface.wrapped || []).length > 0,
      `${surface.id}: a traced surface names the call that wraps it`
    );
    for (const name of surface.wrapped || []) {
      assert.equal(
        wrappedIn(sources, name),
        surface.traced,
        `${surface.id}: registry says traced=${surface.traced}, the code ${wrappedIn(sources, name) ? 'calls' : 'does not call'} a trace wrapper for ${name}`
      );
    }
  }
  // A CHANNEL CANNOT BE FLIPPED BY SOURCE TEXT AT ALL. Main's mutant: the service worker
  // declared traced with a `perfMark('sw.cache', ...)` inside a function nothing calls, in a
  // page module rather than in the worker - a source match that proves nothing, and the panel
  // would stop naming a channel it still cannot see. So the guard refuses: a channel stays
  // untraced until a test shows a line from that channel arriving in the page's snapshot.
  const declaredTraced = CHANNELS.filter((c) => c.traced).map((c) => c.id);
  assert.deepEqual(
    declaredTraced,
    [],
    `a channel may only be declared traced with a runtime arrival test behind it; none exists yet, and a source match must never flip one: ${declaredTraced.join(', ')}`
  );
});

test('the panel says which surfaces and channels it does not cover', () => {
  const untraced = SURFACES.filter((s) => !s.traced).map((s) => s.id);
  assert.ok(untraced.length > 0, 'this head does not cover the whole app, and says so');
  const rows = surfaceStateRows({}, { entries: [] });
  for (const id of untraced) {
    assert.ok(rows.includes(id), `the not-covered rows name ${id}`);
  }
  const html = buildDebugPanelHTML({}, 'en', 'ms', '');
  for (const channel of CHANNELS) {
    assert.ok(html.includes(channel.id), `the arrived list names ${channel.id}`);
  }
  assert.match(html, /data-debug-channels/, 'the channel list is in the panel');
  assert.match(html, /data-debug-surfaces/, 'and so is the screen list');
  // (2026-12-30, Main) ONE VOCABULARY: the screens use the channels' three words, in the
  // same shape, instead of a prose line with a colon and a middle dot eight lines above.
  // Read the RENDERED text, not the source: the comment explaining the change quotes the old
  // sentence, and a check that cannot tell a comment from a line is the fault this whole night
  // has been about.
  const rendered = html.replace(/<!--[\s\S]*?-->/g, '');
  assert.ok(rendered.includes('not wired'), 'the panel says not wired, in the panel he opens');
  assert.ok(!rendered.includes('Not traced yet'), 'and the old prose line is gone');
});

test('a traced surface with no lines reads wired and nothing yet, not missing', () => {
  const snapshot = { entries: [{ name: 'render.tasbih', ms: 3, at: 100 }] };
  const state = coverage(snapshot);
  assert.ok(state.quiet.includes('search'), 'search is traced and had no work: quiet');
  assert.ok(!state.untraced.includes('search'), 'and it is not reported as untraced');
  const rows = surfaceStateRows({}, snapshot);
  assert.match(
    rows,
    /search<\/span>(?:<span class="debug-panel__channel-sep"[^>]*>[^<]*<\/span>)?<span class="debug-panel__channel-state">wired, nothing yet/
  );
  assert.match(
    rows,
    /tasbih<\/span>(?:<span class="debug-panel__channel-sep"[^>]*>[^<]*<\/span>)?<span class="debug-panel__channel-state">arrived/
  );
  assert.match(
    rows,
    /hadith<\/span>(?:<span class="debug-panel__channel-sep"[^>]*>[^<]*<\/span>)?<span class="debug-panel__channel-state">not wired/
  );
});

test('the panel groups by surface, and the surface he just used is first', () => {
  const snapshot = {
    entries: [
      { name: 'mushafSwipe.commit', ms: 4, at: 100 },
      { name: 'render.tasbih', ms: 9, at: 300 },
      { name: 'offline.batch', ms: 240, at: 200 },
      { name: 'render.tasbih', ms: 7, at: 250 },
    ],
  };
  const groups = surfaceGroups(snapshot);
  assert.deepEqual(
    groups.map((g) => g.id),
    ['tasbih', 'download', 'mushaf'],
    'newest line first, so the last turn is at the top'
  );
  assert.equal(groups[0].count, 2, 'the count is every line for that surface, not the shown ones');
  assert.match(groups[0].lines[0].text, /dur=9ms/, 'and the lines inside run newest first');
});

test('a line is attributed to the surface that wrote it', () => {
  assert.equal(surfaceOf({ name: 'mushafSwipe.firstMove' }), 'mushaf');
  assert.equal(surfaceOf({ name: 'mushaf.page.drawn' }), 'mushaf');
  assert.equal(surfaceOf({ name: 'render.search' }), 'search');
  assert.equal(surfaceOf({ name: 'render.library' }), 'library');
  assert.equal(surfaceOf({ name: 'offline.batch' }), 'download');
  assert.equal(surfaceOf({ name: 'method.something' }), 'app');
});

/**
 * (2026-12-30, Main's NO on 6bcc0a1b) THE HEADLINE CAN BE THE STALL. `!always` kept the
 * slowest line away from every felt stall, because since the long-task fix a stall carries
 * always:true - so the panel showed "Slowest 13ms render.library" above a list containing a
 * 151ms main.longtask. This is the measured case, as a test.
 */
test('the slowest line can be the felt stall, not just the slowest method', () => {
  perfReset();
  perfSetVerbose(true);
  try {
    perfMark('main.longtask', 151, { always: true, after: 'boot' });
    perfMark('method.render.library', 13, { screen: 'library' });
    const snapshot = perfSnapshot();
    assert.ok(snapshot.slowest, 'a slowest line exists');
    assert.equal(snapshot.slowest.name, 'main.longtask', 'the 151ms stall is the headline');
    assert.equal(snapshot.slowest.ms, 151);
  } finally {
    perfReset();
    perfSetVerbose(false);
  }
});

/**
 * (2026-12-30, Main, reading his own phone) A ZERO THAT MEANS "NOT MEASURED" MUST NOT PRINT AS
 * A ZERO THAT MEANS "FREE". Every mushaf.page.* line printed dur=0ms and the real cost landed
 * in the long task behind it. An event is marked `stage: 1` and the panel prints it without a
 * duration at all.
 */
test('an event prints as a stage, never as a zero-duration measurement', () => {
  perfReset();
  perfSetVerbose(true);
  try {
    perfMark('mushaf.page.draw', 0, { page: 540, layer: 'glyph', stage: 1 });
    const groups = surfaceGroups(perfSnapshot());
    const line = groups.find((group) => group.id === 'mushaf').lines[0].text;
    assert.match(line, /stage/, 'the event says it is a stage');
    assert.ok(!/dur=/.test(line), `and carries no duration: ${line}`);
  } finally {
    perfReset();
    perfSetVerbose(false);
  }
});
