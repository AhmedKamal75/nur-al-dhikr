import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SURFACES, CHANNELS, surfaceOf, coverage } from '../js/core/traceSurfaces.js';
import { surfaceGroups, coverageLine, buildDebugPanelHTML } from '../js/views/debugPanel.js';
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

test('every surface declared traced is actually wrapped, and every wrap is declared', () => {
  // The registry is a claim about the code, so the code is read: a surface that is
  // declared traced with no trace call behind it would make the panel claim coverage it
  // does not have, which is the fault this file exists to prevent.
  // The registry itself names every signal, so it is not evidence that a wrapper exists.
  const sources = walk('js')
    .filter((f) => !f.endsWith(join('core', 'traceSurfaces.js')))
    .map((f) => read(f))
    .join('\n');
  for (const surface of SURFACES) {
    for (const signal of surface.signal) {
      if (signal === 'mushaf.page.' || signal === 'route.') continue; // internal to the reader
      const wrapped = sources.includes(`'${signal}'`) || sources.includes(`"${signal}"`);
      assert.equal(
        wrapped,
        surface.traced,
        `${surface.id}: registry says traced=${surface.traced}, the code ${wrapped ? 'writes' : 'does not write'} a ${signal} line`
      );
    }
  }
});

test('the panel says which surfaces and channels it does not cover', () => {
  const untraced = SURFACES.filter((s) => !s.traced).map((s) => s.id);
  assert.ok(untraced.length > 0, 'this head does not cover the whole app, and says so');
  const line = coverageLine({}, { entries: [] });
  for (const id of untraced) {
    assert.ok(line.includes(id), `the not-covered line names ${id}: ${line}`);
  }
  for (const channel of CHANNELS.filter((c) => !c.traced)) {
    assert.ok(line.includes(channel.id), `the not-covered line names ${channel.id}: ${line}`);
  }
  const html = buildDebugPanelHTML({}, 'en', 'ms', '');
  assert.match(html, /data-debug-coverage/, 'the panel renders the line');
  assert.ok(
    html.includes('Not traced yet'),
    'and it is in the panel he opens, not only in the export'
  );
});

test('a traced surface with no lines is reported as quiet, not as missing', () => {
  const snapshot = { entries: [{ name: 'render.tasbih', ms: 3, at: 100 }] };
  const state = coverage(snapshot);
  assert.ok(state.quiet.includes('search'), 'search is traced and had no work: quiet');
  assert.ok(!state.untraced.includes('search'), 'and it is not reported as untraced');
  const line = coverageLine({}, snapshot);
  assert.ok(line.includes('quiet') || line.includes('nothing recorded'), line);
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
