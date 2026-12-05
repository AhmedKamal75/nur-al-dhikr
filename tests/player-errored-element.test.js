/**
 * player-errored-element.test.js — v5.17.225. A browser element that failed
 * to load keeps `paused === false` and gets a MediaError. The player used to
 * report that as "playing": the error event reverted the store, then the
 * rejected play() unwound through notifyState() and flipped it back, leaving
 * a "Playback failed" toast over a store that said playing.
 *
 * FakeAudio models the browser order: bad src -> `error` event (a.error set,
 * paused still false) -> THEN play() rejects (NotSupportedError). A good src
 * clears a.error, as assigning a new src does in a real element.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

class FakeAudio {
  constructor() {
    this._src = '';
    this.paused = true;
    this.ended = false;
    this.error = null;
    this.playbackRate = 1;
    this.currentTime = 0;
    this.duration = 0;
    this.readyState = 4;
    this.buffered = { length: 0 };
    this.__nurWired = false;
    this.__nurSeq = 0;
    this._listeners = {};
  }
  get src() {
    return this._src;
  }
  set src(v) {
    this._src = String(v);
    this.error = null; // a new source resets the error, as in browsers
  }
  get currentSrc() {
    return this._src;
  }
  addEventListener(type, fn) {
    (this._listeners[type] ||= []).push(fn);
  }
  fire(type) {
    for (const fn of this._listeners[type] || []) fn();
  }
  pause() {
    this.paused = true;
  }
  play() {
    this.paused = false;
    if (this._src.includes('bad')) {
      return new Promise((_, reject) => {
        setTimeout(() => {
          this.error = { code: 4 }; // MEDIA_ERR_SRC_NOT_SUPPORTED; paused stays false
          this.fire('error');
          const err = new Error('The element has no supported sources.');
          err.name = 'NotSupportedError';
          reject(err);
        }, 5);
      });
    }
    return Promise.resolve();
  }
  removeAttribute(name) {
    if (name === 'src') this._src = '';
  }
  load() {
    this.paused = true;
  }
}

async function loadPlayer() {
  globalThis.Audio = FakeAudio;
  return import('../js/services/player.js');
}

// the audioEngine wiring, reduced to the store flag: error handler reverts,
// the element-state callback follows the element
function wireStore(player) {
  const store = { playing: true, errors: 0, sequence: [] };
  player.onPlayerError(() => {
    store.errors += 1;
    store.playing = false;
    store.sequence.push('error->false');
  });
  player.onPlayingStateChange((playing) => {
    store.sequence.push(`state->${playing}`);
    if (store.playing !== playing) store.playing = playing;
  });
  return store;
}

const flush = (ms = 30) => new Promise((r) => setTimeout(r, ms));

test('a failed load leaves the store not playing, and says so once', async () => {
  const player = await loadPlayer();
  try {
    player.resetPlayerForTests();
    player.setAudioFetcher(async () => null);
    const store = wireStore(player);
    const r = await player.play('m', 1, 'https://cdn/bad-001.mp3');
    await flush();
    assert.equal(store.errors, 1, 'the error handler (the toast) ran once');
    assert.equal(store.playing, false, `store must stay stopped: ${store.sequence.join(',')}`);
    assert.ok(!store.sequence.includes('state->true'), store.sequence.join(','));
    assert.equal(typeof r.error, 'boolean');
  } finally {
    player.resetPlayerForTests();
  }
});

test('a retry with a working source reaches playing cleanly', async () => {
  const player = await loadPlayer();
  try {
    player.resetPlayerForTests();
    player.setAudioFetcher(async () => null);
    const store = wireStore(player);
    await player.play('m', 1, 'https://cdn/bad-001.mp3');
    await flush();
    assert.equal(store.playing, false);
    store.sequence.length = 0;
    const r = await player.play('m', 1, 'https://cdn/good-001.mp3');
    await flush();
    assert.deepEqual(r, { offline: false, error: false });
    assert.equal(store.playing, true, store.sequence.join(','));
    assert.equal(store.errors, 1, 'the retry raised no second error');
  } finally {
    player.resetPlayerForTests();
  }
});

test('notifyState keeps reporting the element truthfully when it is healthy', async () => {
  const player = await loadPlayer();
  try {
    player.resetPlayerForTests();
    player.setAudioFetcher(async () => null);
    const seen = [];
    player.onPlayingStateChange((p) => seen.push(p));
    await player.play('m', 1, 'https://cdn/good-002.mp3');
    await flush();
    assert.equal(seen.at(-1), true);
  } finally {
    player.resetPlayerForTests();
  }
});
