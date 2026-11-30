/**
 * C29b: the mute chip mirrors an audio-engine flag that navigation never
 * touches, so NAVIGATE must not reset it. (The webkit player-chrome "m"
 * flake: a mushaf bookmark sync NAVIGATE landing after the key left the
 * audio muted and the chip reading "unmuted".)
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { reduce } from '../js/core/state/reducer.js';
import { initialState } from '../js/core/state/initial.js';

const nav = (s, view = 'mushaf') => reduce(s, { type: 'NAVIGATE', view, params: {} });

test('muted survives a NAVIGATE through the real reducer', () => {
  let s = reduce(initialState(), { type: 'AUDIO_MUTED_SET', on: true });
  assert.equal(s.ui.audioMuted, true);
  s = nav(s);
  assert.equal(s.ui.audioMuted, true, 'chip state still says muted');
  s = nav(s, 'home');
  assert.equal(s.ui.audioMuted, true);
});

test('unmuted stays unmuted, and manage mode still dies on navigation', () => {
  let s = reduce(initialState(), { type: 'CONTENT_MANAGE_TOGGLE' });
  assert.equal(s.ui.contentManage, true);
  s = nav(s);
  assert.equal(s.ui.contentManage, false);
  assert.notEqual(s.ui.audioMuted, true);
});
