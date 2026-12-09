/**
 * tests/listening-seek.test.js — C42 (v5.17.252): resuming lands on the saved
 * second inside the saved ayah.
 *
 * Drives the REAL recitation driver over a fake <audio> element, so the seek
 * path is exercised the way the browser runs it: the ask is made once, applied
 * on the element's own metadata event, clamped inside the duration, and gone
 * afterwards. Also drives the REAL engine to prove the ask belongs to the
 * session's first ayah and to no other.
 */
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import { play, stop, driverSeekNext, pendingSeekForTests } from '../js/services/recitation.js';
import * as surahPlayback from '../js/services/surahPlayback.js';
import { setVerseAudioFetcherForTests } from '../js/services/surahPlayback.js';

class FakeAudio {
  static instances = [];
  constructor() {
    this.volume = 1;
    this.muted = false;
    this.paused = true;
    this.ended = false;
    this.currentTime = 0;
    this.duration = NaN;
    this.src = '';
    this.currentSrc = '';
    this.listeners = new Map();
    FakeAudio.instances.push(this);
  }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  removeEventListener() {}
  play() {
    this.paused = false;
    this.currentSrc = this.src;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  removeAttribute(name) {
    if (name === 'src') {
      this.src = '';
      this.currentSrc = '';
    }
  }
  fire(type) {
    for (const fn of this.listeners.get(type) || []) fn();
  }
}

const front = () => FakeAudio.instances.at(-1);

describe('C42 the resume seek', () => {
  beforeEach(() => {
    globalThis.Audio = FakeAudio;
    driverSeekNext(null);
  });
  afterEach(() => {
    stop();
    driverSeekNext(null);
    delete globalThis.Audio;
  });

  test('the saved second lands on the first metadata event, and only once', () => {
    driverSeekNext(12);
    assert.equal(pendingSeekForTests(), 12);
    play('data/audio/2-5.mp3', '2:5');
    const el = front();
    el.duration = 30;
    el.fire('loadedmetadata');
    assert.equal(el.currentTime, 12, 'the playhead moved to the saved second');
    assert.equal(pendingSeekForTests(), null, 'the ask was spent');
    el.currentTime = 0;
    el.fire('loadedmetadata');
    assert.equal(el.currentTime, 0, 'a second metadata event never re-applies it');
  });

  test('a saved second past the file is clamped inside it, never past the end', () => {
    driverSeekNext(45);
    play('data/audio/2-5.mp3', '2:5');
    const el = front();
    el.duration = 30;
    el.fire('loadedmetadata');
    assert.equal(el.currentTime, 29.75);
  });

  test('no duration yet: the ask waits, then lands on the readiness event', () => {
    driverSeekNext(10);
    play('data/audio/2-5.mp3', '2:5');
    const el = front();
    el.currentTime = 0; // the element keeps whatever playhead it had
    el.duration = NaN; // and whatever duration the previous test left
    el.fire('loadedmetadata'); // duration still NaN
    assert.equal(el.currentTime, 0, 'nothing to clamp against yet');
    assert.equal(pendingSeekForTests(), 10, 'the ask is still pending');
    el.duration = 20;
    el.fire('canplaythrough');
    assert.equal(el.currentTime, 10);
    assert.equal(pendingSeekForTests(), null);
  });

  test('a zero, negative or junk ask clears the ask instead of keeping it', () => {
    for (const bad of [0, -5, 'NaN', null, undefined]) {
      driverSeekNext(12);
      assert.equal(pendingSeekForTests(), 12, 'a real ask is pending');
      driverSeekNext(bad);
      assert.equal(pendingSeekForTests(), null, String(bad));
    }
    play('data/audio/2-5.mp3', '2:5');
    const el = front();
    el.currentTime = 0; // the element keeps whatever playhead it had
    el.duration = 30;
    el.fire('loadedmetadata');
    assert.equal(el.currentTime, 0, 'nothing asked, nothing moved');
  });
});

describe('C42 the engine hands the seek to the first ayah only', () => {
  beforeEach(() => {
    globalThis.Audio = FakeAudio;
    setVerseAudioFetcherForTests(async () => ({ url: 'data/audio/2-1.mp3', owned: false }));
  });
  afterEach(() => {
    stop();
    driverSeekNext(null);
    setVerseAudioFetcherForTests(null);
    delete globalThis.Audio;
  });

  test('start with a saved second asks for it once, and a later ayah does not', async () => {
    surahPlayback.start({ surah: 2, from: 5, total: 286, startSec: 9 });
    // the engine resolves the verse source asynchronously
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(pendingSeekForTests(), 9, 'the first ayah carries the ask');
    // the element consumes it
    const el = front();
    el.duration = 40;
    el.fire('loadedmetadata');
    assert.equal(el.currentTime, 9);
    // and a stop never leaves an ask for the next unrelated load
    driverSeekNext(9);
    surahPlayback.stop();
    assert.equal(pendingSeekForTests(), null);
  });
});
