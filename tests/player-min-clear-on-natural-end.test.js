/**
 * playerMin clears when audio ends WITHOUT a close gesture (B77).
 * v5.17.210 cleared the minimized flag on player-close and recite-stop,
 * but three no-gesture paths also end live audio while the flag stays
 * set — and a surviving "minimized" opens the NEXT session as a pill:
 *
 *   1. A verse session's natural end (last ayah played out): the engine
 *      notifies (null, null) and the boot mirror is the ONLY app-code
 *      path that runs — no handler fires.
 *   2. The full-surah player's dead-moshaf fallback, which nulls
 *      player.moshafId after the failure toast.
 *   3. Removing the custom reciter that is currently playing, whose
 *      reducer nulls player.moshafId.
 *
 * Handler/wiring bodies are not importable in node (they own live audio
 * services), so those halves are pinned as source contracts — the same
 * convention as tests/player-min-clear-on-close.test.js and
 * tests/dhikr-audio.test.js. The state half runs the dispatches those
 * sites make through the real reducer.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { reduce } from '../js/core/state/reducer.js';
import { initialState, pickPersisted } from '../js/core/state/initial.js';

const ROOT = join(import.meta.dirname, '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

describe('the three no-gesture end paths clear the minimized flag', () => {
  test('verse-session mirror: session over (ayah == null) clears the flag', () => {
    // The mirror lives in app/surahPlaybackMirror.js (extracted from
    // boot.js so tests can drive the real wiring). The clear is deferred
    // to a microtask and guarded by isActive(): start() stops the old
    // session first, which notifies (null, null) synchronously, and only
    // a microtask can see the replacement session already exists.
    const boot = read('js/app/boot.js');
    assert.match(boot, /wireAudioMirrors\(/, 'boot installs the audio mirrors');
    assert.match(
      read('js/app/audioMirrors.js'),
      /wireSurahPlaybackMirror\(/,
      'which wires the extracted mirror'
    );
    const src = read('js/app/surahPlaybackMirror.js');
    assert.match(src, /if \(ayah == null\)/, 'session-over branch found');
    assert.match(src, /queueMicrotask/, 'the clear is deferred past replacement');
    assert.match(
      src,
      /!surahPlayback\.isActive\(\)\) store\.dispatch\(actions\.playerMinSet\(false\)\)/,
      'session-over with NO replacement clears the minimized flag'
    );
  });

  test('dead-moshaf fallback clears the flag before nulling the player', () => {
    const src = read('js/app/audioEngine.js');
    // Two `if (!moshaf)` blocks exist; the failure fallback is the one
    // that toasts.
    const body = src.match(/if \(!moshaf\) \{\n\s*showToast[\s\S]*?\n  \}/);
    assert.ok(body, 'failure fallback found');
    assert.match(body[0], /playerMinSet\(false\)/, 'fallback clears the minimized flag');
    assert.match(body[0], /moshafId: null/, 'fallback still nulls the player');
  });

  test('removing the playing custom reciter clears the flag', () => {
    const src = read('js/app/handlers/audio.js');
    const body = src.match(/'audio-remove-custom': \(ds\) => \{[\s\S]*?\n  \},\n/);
    assert.ok(body, 'audio-remove-custom handler found');
    assert.match(
      body[0],
      /p\?\.moshafId === ds\.id\) store\.dispatch\(actions\.playerMinSet\(false\)\)/,
      'clearing is conditional on the removed voice being the live one'
    );
  });
});

describe('the cleared flag holds through the real reducer', () => {
  const minimized = () => reduce(initialState(), { type: 'PLAYER_MIN_SET', on: true });

  test('natural end of a verse session: mirror dispatches land and survive NAVIGATE', () => {
    let s = minimized();
    s = reduce(s, {
      type: 'SURAH_PLAYBACK_SET',
      patch: { active: true, surah: 1, ayah: 7 },
    });
    assert.equal(s.surahPlayback.active, true);
    // The natural-end mirror dispatches exactly these two (boot.js).
    s = reduce(s, {
      type: 'SURAH_PLAYBACK_SET',
      patch: { active: false, surah: null, ayah: null },
    });
    s = reduce(s, { type: 'PLAYER_MIN_SET', on: false });
    s = reduce(s, { type: 'NAVIGATE', view: 'mushaf', params: {} });
    assert.notEqual(s.ui?.playerMin, true, 'no pill resurrection on the next page');
    s = reduce(s, { type: 'NAVIGATE', view: 'home', params: {} });
    assert.notEqual(s.ui?.playerMin, true);
  });

  test('dead-moshaf fallback dispatches land and survive NAVIGATE', () => {
    let s = minimized();
    s = reduce(s, {
      type: 'AUDIO_SET_PLAYER',
      patch: { moshafId: null, surah: null, playing: false },
    });
    s = reduce(s, { type: 'PLAYER_MIN_SET', on: false });
    s = reduce(s, { type: 'NAVIGATE', view: 'quran', params: {} });
    assert.notEqual(s.ui?.playerMin, true);
  });

  test('removing the live custom reciter nulls the player; the clear survives NAVIGATE', () => {
    let s = minimized();
    s = reduce(s, {
      type: 'AUDIO_CUSTOM_ADD',
      entry: { id: 'custom-x', name: 'X' },
    });
    s = reduce(s, {
      type: 'AUDIO_SET_PLAYER',
      patch: { moshafId: 'custom-x', surah: 1, playing: true },
    });
    s = reduce(s, { type: 'AUDIO_CUSTOM_REMOVE', id: 'custom-x' });
    assert.equal(s.player.moshafId, null, 'reducer nulls the removed live player');
    s = reduce(s, { type: 'PLAYER_MIN_SET', on: false });
    s = reduce(s, { type: 'NAVIGATE', view: 'home', params: {} });
    assert.notEqual(s.ui?.playerMin, true);
  });

  test('removing a NON-playing reciter keeps the live pill alone', () => {
    let s = minimized();
    s = reduce(s, {
      type: 'AUDIO_SET_PLAYER',
      patch: { moshafId: 'mp3-118-118', surah: 2, playing: true },
    });
    // The handler only clears when the removed id IS the live one; for any
    // other reciter no PLAYER_MIN_SET dispatch happens and the flag stays.
    s = reduce(s, { type: 'AUDIO_CUSTOM_REMOVE', id: 'custom-other' });
    assert.equal(s.player.moshafId, 'mp3-118-118', 'live player untouched');
    assert.equal(s.ui.playerMin, true, 'pill still minimized');
  });

  test('playerMin never enters the persisted snapshot', () => {
    const persisted = pickPersisted(minimized());
    assert.ok(!('playerMin' in persisted), 'the flag itself is not persisted');
  });
});
