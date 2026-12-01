/**
 * A minimized audio player stays minimized across page turns. Minimizing
 * collapses the chrome around audio that keeps playing, and NAVIGATE never
 * stops playback — so dropping playerMin on navigation un-minimized a
 * player the person deliberately collapsed (a mushaf page turn, a hash
 * change). Same mirror semantics as the mute chip (C29b,
 * mute-survives-navigate.test.js): ephemeral per visit, never persisted,
 * but not reset by navigation.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { reduce } from '../js/core/state/reducer.js';
import { initialState } from '../js/core/state/initial.js';

const nav = (s, view = 'mushaf') => reduce(s, { type: 'NAVIGATE', view, params: {} });

test('minimized player survives a NAVIGATE through the real reducer', () => {
  let s = reduce(initialState(), { type: 'PLAYER_MIN_SET', on: true });
  assert.equal(s.ui.playerMin, true);
  s = nav(s);
  assert.equal(s.ui.playerMin, true, 'player still minimized after a page turn');
  s = nav(s, 'home');
  assert.equal(s.ui.playerMin, true);
});

test('playerMin toggles off normally, and manage mode still dies on navigation', () => {
  let s = reduce(initialState(), { type: 'PLAYER_MIN_SET', on: true });
  s = nav(s);
  assert.equal(s.ui.playerMin, true);
  s = reduce(s, { type: 'PLAYER_MIN_TOGGLE' });
  assert.equal(s.ui.playerMin, false, 'an explicit toggle still un-minimizes');
  s = nav(s, 'settings');
  assert.notEqual(s.ui.playerMin, true);

  let m = reduce(initialState(), { type: 'CONTENT_MANAGE_TOGGLE' });
  assert.equal(m.ui.contentManage, true);
  m = nav(m);
  assert.equal(m.ui.contentManage, false);
  assert.notEqual(m.ui.playerMin, true);
});
