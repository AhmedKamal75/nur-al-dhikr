/**
 * event-registries.test.js — Blueprint D gates: the change/input arms
 * moved out of events.js into feature-owned { sel, run } registries.
 * Pins completeness (no arm lost in the move), selector uniqueness
 * (first-match-wins stays unambiguous), and the rejection boundary.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  changeRegistry,
  inputRegistry,
  matchRegistry,
  dispatchRegistry,
} from '../js/app/events.js';
import { actions, store } from '../js/core/state.js';

function fakeEl(sel) {
  return {
    value: '',
    checked: false,
    dataset: {},
    closest: () => null,
    matches: (s) => s === sel,
  };
}

test('D: every arm survived the move (43 change + 23 input)', () => {
  // 42 = 36 inherited + city-preset change arm + the two storage switches
  // + the tajweed course's guided/open radio + the need-selection checkbox
  // + the adhkar reminder lead-time select (v5.17.188); 22 inputs include
  // gift history and hidden-hadith recovery filters.
  // which moved OFF the click table in v5.17.17 because a click-dispatched
  // checkbox has its native toggle cancelled; 20 = 18 inherited +
  // verse-volume live input (v5.17.5); 23 = 22 + the My-notes filter (C61,
  // dispatch-only: its query is transient and never a URL param).
  // 43 = 42 + the Favorites sort radio group (CR-104), whose native selection
  // fires change rather than a delegated click.
  // 44 = 43 + the Offline download-limit switch (v5.17.433), a checkbox whose
  // native toggle fires change; it is the state, and the slider beside it is
  // only the value, so they are two arms rather than one.
  assert.equal(changeRegistry.length, 44);
  assert.equal(inputRegistry.length, 23);
});

test('D: registry entries are well-formed with unique selectors', () => {
  for (const [name, registry] of [
    ['change', changeRegistry],
    ['input', inputRegistry],
  ]) {
    const sels = [];
    for (const entry of registry) {
      assert.equal(typeof entry.sel, 'string', `${name} sel`);
      assert.ok(entry.sel.length > 0, `${name} sel non-empty`);
      assert.equal(typeof entry.run, 'function', `${name}:${entry.sel} run`);
      sels.push(entry.sel);
    }
    assert.deepEqual([...new Set(sels)], sels, `${name} selectors unique`);
  }
});

test('D: first matching selector wins', () => {
  const order = [];
  const registry = [
    { sel: 'a', run: () => order.push('a') },
    { sel: 'b', run: () => order.push('b') },
  ];
  const el = { matches: (s) => s === 'a' || s === 'b' };
  assert.equal(matchRegistry(registry, el).sel, 'a');
  assert.equal(matchRegistry(registry, { matches: () => false }), null);
  assert.equal(matchRegistry(registry, null), null);
  void order;
});

test('D: prayer-method change round-trips through the registry', () => {
  const entry = changeRegistry.find((e) => e.sel === '[data-bind="prayer-method"]');
  assert.ok(entry);
  const before = store.getState().settings.prayer.method;
  entry.run({}, { ...fakeEl(), value: 'ISNA' });
  assert.equal(store.getState().settings.prayer.method, 'ISNA');
  store.dispatch(actions.updatePrayerSettings({ method: before }));
  assert.equal(store.getState().settings.prayer.method, before);
});

test('D: prayer-iqama change clamps 0..60, drops zeros and sunrise', () => {
  const entry = changeRegistry.find((e) => e.sel === '[data-bind="prayer-iqama"]');
  assert.ok(entry);
  const before = store.getState().settings.prayer.iqama;
  entry.run({ prayer: 'fajr' }, { ...fakeEl(), value: '99' });
  assert.equal(store.getState().settings.prayer.iqama.fajr, 60);
  entry.run({ prayer: 'fajr' }, { ...fakeEl(), value: '0' });
  assert.equal(store.getState().settings.prayer.iqama.fajr, undefined);
  entry.run({ prayer: 'sunrise' }, { ...fakeEl(), value: '10' });
  assert.equal(store.getState().settings.prayer.iqama.sunrise, undefined);
  entry.run({ prayer: 'nope' }, { ...fakeEl(), value: '10' });
  store.dispatch(actions.updatePrayerSettings({ iqama: before || {} }));
});

test('D: city preset change fills trusted coordinates', () => {
  const entry = changeRegistry.find((e) => e.sel === 'select[name="cityPreset"]');
  assert.ok(entry);
  const fields = {
    '[name="latitude"]': { value: '' },
    '[name="longitude"]': { value: '' },
    '[name="locationName"]': { value: '' },
  };
  const form = { querySelector: (selector) => fields[selector] || null };
  entry.run({}, { value: 'cairo', closest: () => form });
  assert.equal(fields['[name="latitude"]'].value, '30.0444');
  assert.equal(fields['[name="longitude"]'].value, '31.2357');
  assert.ok(fields['[name="locationName"]'].value);
});

test('D: home-panel-toggle hides and re-shows', () => {
  const entry = changeRegistry.find((e) => e.sel === '[data-action="home-panel-toggle"]');
  assert.ok(entry);
  const ds = { id: 'verse' };
  entry.run(ds, { ...fakeEl(), checked: false });
  assert.equal(store.getState().settings.hiddenHome?.verse, true);
  entry.run(ds, { ...fakeEl(), checked: true });
  assert.equal(store.getState().settings.hiddenHome?.verse, undefined);
});

test('D: fontScale input round-trips through the registry', () => {
  const entry = inputRegistry.find((e) => e.sel === '[data-bind="fontScale"]');
  assert.ok(entry);
  const before = store.getState().settings.fontScale;
  entry.run({}, { ...fakeEl(), value: '1.5' });
  assert.equal(store.getState().settings.fontScale, 1.5);
  store.dispatch(actions.updateSettings({ fontScale: before }));
});

test('D: file volume commits through change, previews through input (v5.12.0)', () => {
  globalThis.Audio = class {
    constructor() {
      this.volume = 1;
    }
    addEventListener() {}
  };
  try {
    const change = changeRegistry.find((e) => e.sel === '[data-player-volume]');
    const input = inputRegistry.find((e) => e.sel === '[data-player-volume]');
    assert.ok(change && input, 'both arms registered');
    const before = store.getState().settings.audio?.fileVolume;
    change.run({}, { ...fakeEl(), value: '40' });
    assert.equal(store.getState().settings.audio.fileVolume, 0.4, 'change persists 0..1');
    change.run({}, { ...fakeEl(), value: 'junk' });
    assert.equal(
      store.getState().settings.audio.fileVolume,
      0,
      'hostile commits silence, never NaN'
    );
    input.run({}, { ...fakeEl(), value: '80' });
    assert.equal(
      store.getState().settings.audio.fileVolume,
      0,
      'input previews without persisting'
    );
    store.dispatch(actions.setAudioPrefs({ fileVolume: before ?? 1 }));
  } finally {
    delete globalThis.Audio;
  }
});

test('D: verse volume commits through change, previews through input (v5.17.5)', () => {
  globalThis.Audio = class {
    constructor() {
      this.volume = 1;
    }
    addEventListener() {}
  };
  try {
    const change = changeRegistry.find((e) => e.sel === '[data-bind="recite-volume"]');
    const input = inputRegistry.find((e) => e.sel === '[data-bind="recite-volume"]');
    assert.ok(change && input, 'both verse-volume arms registered');
    const before = store.getState().settings.audio?.verseVolume;
    change.run({}, { ...fakeEl(), value: '40' });
    assert.equal(store.getState().settings.audio.verseVolume, 0.4, 'change persists 0..1');
    change.run({}, { ...fakeEl(), value: 'junk' });
    assert.equal(
      store.getState().settings.audio.verseVolume,
      0,
      'hostile commits silence, never NaN'
    );
    input.run({}, { ...fakeEl(), value: '80' });
    assert.equal(
      store.getState().settings.audio.verseVolume,
      0,
      'input previews without persisting'
    );
    store.dispatch(actions.setAudioPrefs({ verseVolume: before ?? 1 }));
  } finally {
    delete globalThis.Audio;
  }
});

test('D: every feature-owned arm is merged (no silent dead controls)', () => {
  // v5.17.5 lesson: quranAudio.js exported changeHandlers for a year while
  // events.js never spread it — the verse slider rendered but did nothing,
  // and the count-pinning test above kept passing. This guard compares each
  // module's exports against the merged registries by selector, so a
  // dropped merge fails loudly instead of shipping a dead control.
  const mods = {
    audio: () => import('../js/app/handlers/audio.js'),
    content: () => import('../js/app/handlers/content.js'),
    items: () => import('../js/app/handlers/items.js'),
    location: () => import('../js/app/handlers/location.js'),
    navigation: () => import('../js/app/handlers/navigation.js'),
    offline: () => import('../js/app/handlers/offline.js'),
    quran: () => import('../js/app/handlers/quran.js'),
    quranAudio: () => import('../js/app/handlers/quranAudio.js'),
    system: () => import('../js/app/handlers/system.js'),
    worship: () => import('../js/app/handlers/worship.js'),
    zakat: () => import('../js/app/handlers/zakat.js'),
  };
  return (async () => {
    const mergedChange = new Set(changeRegistry.map((e) => e.sel));
    const mergedInput = new Set(inputRegistry.map((e) => e.sel));
    for (const [name, load] of Object.entries(mods)) {
      const mod = await load();
      for (const arm of mod.changeHandlers || []) {
        assert.ok(
          mergedChange.has(arm.sel),
          `${name} change arm "${arm.sel}" is exported but not merged`
        );
      }
      for (const arm of mod.inputHandlers || []) {
        assert.ok(
          mergedInput.has(arm.sel),
          `${name} input arm "${arm.sel}" is exported but not merged`
        );
      }
    }
  })();
});

test('D: audio-cache-limit change clamps 50..500 and persists', () => {
  const entry = changeRegistry.find((e) => e.sel === '[data-bind="audio-cache-limit"]');
  assert.ok(entry, 'offline cache arm registered');
  const before = store.getState().settings.audio.audioCacheMB;
  entry.run({}, { ...fakeEl(), value: '9999' });
  assert.equal(store.getState().settings.audio.audioCacheMB, 500);
  entry.run({}, { ...fakeEl(), value: '10' });
  assert.equal(store.getState().settings.audio.audioCacheMB, 50);
  entry.run({}, { ...fakeEl(), value: '150' });
  assert.equal(store.getState().settings.audio.audioCacheMB, 150);
  store.dispatch(actions.setAudioPrefs({ audioCacheMB: before ?? 200 }));
});

test('D: a throwing run surfaces through the boundary instead of escaping', () => {
  globalThis.document = { getElementById: () => null };
  try {
    const registry = [
      {
        sel: 'x',
        run: () => {
          throw new Error('boom');
        },
      },
    ];
    const el = { dataset: {}, matches: (s) => s === 'x' };
    assert.equal(dispatchRegistry('change', registry, { target: el }), true);
    assert.equal(dispatchRegistry('change', registry, { target: { matches: () => false } }), false);
  } finally {
    delete globalThis.document;
  }
});
