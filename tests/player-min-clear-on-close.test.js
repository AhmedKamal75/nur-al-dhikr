/**
 * playerMin clears when the player or recitation closes. v5.17.209 made
 * the minimized pill survive NAVIGATE (mirroring the C29b mute chip);
 * closing the audio is the one transition that must still clear it —
 * playerMin mirrors chrome around LIVE audio, and a surviving "minimized"
 * would otherwise open the NEXT session as a pill. The flag stays
 * ephemeral: it is not in PERSISTED_KEYS, so a reload always opens the
 * full bar.
 *
 * Handler bodies are not importable in node (they own live audio
 * services), so the handler half is pinned as a source contract, the
 * same convention as tests/dhikr-audio.test.js; the state half runs
 * through the real reducer.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { reduce } from '../js/core/state/reducer.js';
import { initialState, pickPersisted } from '../js/core/state/initial.js';

const ROOT = join(import.meta.dirname, '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

describe('both close paths clear the minimized flag', () => {
  test('player-close (file player) dispatches playerMinSet(false)', () => {
    const src = read('js/app/handlers/audio.js');
    const body = src.match(/'player-close': \(\) => \{[\s\S]*?\n  \},\n/);
    assert.ok(body, 'player-close handler found');
    assert.match(body[0], /playerMinSet\(false\)/, 'close clears the minimized flag');
  });
  test('recite-stop (recitation console) dispatches playerMinSet(false)', () => {
    const src = read('js/app/handlers/quranAudio.js');
    const body = src.match(/'recite-stop': \(\) => \{[\s\S]*?\n  \},\n/);
    assert.ok(body, 'recite-stop handler found');
    assert.match(body[0], /playerMinSet\(false\)/, 'stop clears the minimized flag');
  });
});

describe('close-then-navigate through the real reducer', () => {
  test('a cleared flag stays cleared across NAVIGATE (no resurrection)', () => {
    let s = reduce(initialState(), { type: 'PLAYER_MIN_SET', on: true });
    assert.equal(s.ui.playerMin, true);
    // The close dispatch the handlers now make…
    s = reduce(s, { type: 'PLAYER_MIN_SET', on: false });
    assert.equal(s.ui.playerMin, false);
    // …survives the page turn that follows it.
    s = reduce(s, { type: 'NAVIGATE', view: 'mushaf', params: {} });
    assert.notEqual(s.ui?.playerMin, true);
    s = reduce(s, { type: 'NAVIGATE', view: 'home', params: {} });
    assert.notEqual(s.ui?.playerMin, true);
  });
});

describe('the flag stays ephemeral', () => {
  test('playerMin never enters the persisted snapshot', () => {
    const s = reduce(initialState(), { type: 'PLAYER_MIN_SET', on: true });
    const persisted = pickPersisted(s);
    assert.ok(!('ui' in persisted), 'ui slice is not persisted at all');
    assert.ok(!('playerMin' in persisted), 'the flag itself is not persisted');
  });
});
