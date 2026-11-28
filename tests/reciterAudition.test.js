/**
 * tests/reciterAudition.test.js — (v5.17.191, C21) audition a reciter
 * before choosing: one small play/stop control per catalog row playing a
 * fixed short sample (Surah 112 from that reciter's own server via the
 * catalog's surahUrl), one at a time, with a visible playing state on
 * the row.
 *
 * What is pinned:
 *  1. the driver — single-shot (a second sample stops the first),
 *     streaming-only (preload none, no IDB), ended/error callbacks,
 *     autoplay rejection, unsupported host.
 *  2. the engine — the toggle never changes settings.reciter, never
 *     marks downloads, never writes history or statistics; a playing
 *     row's own tap stops; a second row displaces the first; any other
 *     voice via claimSpeaker stops the sample; an unreachable or
 *     CORS-blocked server lands on the honest "sample unavailable".
 *  3. the stops — selecting a reciter ends its audition (both select
 *     handlers), navigation ends it (stateSub NAVIGATE ownership).
 *  4. the store — AUDIO_AUDITION_SET sanitize + no-op discipline.
 *  5. rendering — the row control, the playing state, the error chip,
 *     EN/AR labels.
 *
 * No real audio is fetched: every case uses fixture servers
 * (https://example.com/…) and an injected fake element.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  playAudition,
  stopAudition,
  auditioningId,
  resetAuditionForTests,
} from '../js/services/reciterAudition.js';
import { surahUrl } from '../js/services/audioCatalog.js';
import { mergedClickHandlers } from '../js/app/events.js';
import { renderAudio } from '../js/views/audioManager.js';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';

const ROOT = join(import.meta.dirname, '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const FIXTURE = {
  id: 'custom-fixture-voice',
  nameEn: 'Fixture Voice',
  nameAr: 'قارئ تجريبي',
  server: 'https://example.com/audio/fixture/',
  rewaya: 'Hafs',
  source: 'custom',
};
const FIXTURE_B = { ...FIXTURE, id: 'custom-fixture-voice-b', nameEn: 'Fixture Voice B' };

/* ------------------------------------------------------------------ */
/* 1. Driver                                                           */
/* ------------------------------------------------------------------ */

// Fixture element: records lifecycle calls, fires handlers on demand.
function makeHarness(playImpl = () => Promise.resolve()) {
  const listeners = {};
  const instances = [];
  class FakeAudio {
    constructor() {
      this.preload = 'auto';
      this.src = '';
      this.paused = false;
      this.removedSrc = false;
      instances.push(this);
    }
    addEventListener(name, fn) {
      listeners[name] = fn;
    }
    removeEventListener(name) {
      delete listeners[name];
    }
    removeAttribute(name) {
      if (name === 'src') this.removedSrc = true;
    }
    pause() {
      this.paused = true;
    }
    play() {
      return playImpl();
    }
  }
  return { FakeAudio, listeners, instances };
}

describe('driver: single-shot, streaming-only, honest failures', () => {
  test('a sample starts once, streams (preload none), owns the identity', () => {
    resetAuditionForTests();
    const h = makeHarness();
    const res = playAudition(
      { id: 'a', url: 'https://example.com/audio/112.mp3' },
      { AudioImpl: h.FakeAudio }
    );
    assert.equal(res, 'started');
    assert.equal(auditioningId(), 'a');
    assert.equal(h.instances.length, 1);
    assert.equal(h.instances[0].preload, 'none');
    assert.equal(h.instances[0].src, 'https://example.com/audio/112.mp3');
    resetAuditionForTests();
  });

  test('one at a time: a second sample stops the first', () => {
    resetAuditionForTests();
    const h = makeHarness();
    playAudition({ id: 'a', url: 'https://example.com/a.mp3' }, { AudioImpl: h.FakeAudio });
    playAudition({ id: 'b', url: 'https://example.com/b.mp3' }, { AudioImpl: h.FakeAudio });
    assert.equal(h.instances[0].paused, true, 'first element paused');
    assert.equal(auditioningId(), 'b');
    resetAuditionForTests();
  });

  test('ended fires onEnd with the finished id and clears the identity', () => {
    resetAuditionForTests();
    const h = makeHarness();
    const ends = [];
    playAudition(
      { id: 'a', url: 'https://example.com/a.mp3' },
      { AudioImpl: h.FakeAudio, onEnd: (id) => ends.push(id) }
    );
    h.listeners.ended();
    assert.deepEqual(ends, ['a']);
    assert.equal(auditioningId(), null);
    resetAuditionForTests();
  });

  test('error fires onError and clears; a stale error after a newer play is ignored', () => {
    resetAuditionForTests();
    const h1 = makeHarness();
    const errs = [];
    playAudition(
      { id: 'a', url: 'https://example.com/a.mp3' },
      { AudioImpl: h1.FakeAudio, onError: (e) => errs.push(e.message) }
    );
    // A second generation starts before the first errors.
    const h2 = makeHarness();
    playAudition(
      { id: 'b', url: 'https://example.com/b.mp3' },
      { AudioImpl: h2.FakeAudio, onError: (e) => errs.push(e.message) }
    );
    if (h1.listeners.error) h1.listeners.error();
    assert.deepEqual(errs, [], 'stale generation must not report');
    assert.equal(auditioningId(), 'b');
    h2.listeners.error();
    assert.deepEqual(errs, ['audio-error']);
    assert.equal(auditioningId(), null);
    resetAuditionForTests();
  });

  test('autoplay rejection reports instead of hanging', async () => {
    resetAuditionForTests();
    const h = makeHarness(() => Promise.reject(new Error('NotAllowedError')));
    const errs = [];
    playAudition(
      { id: 'a', url: 'https://example.com/a.mp3' },
      { AudioImpl: h.FakeAudio, onError: (e) => errs.push(e.message) }
    );
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(errs, ['play-rejected']);
    assert.equal(auditioningId(), null);
    resetAuditionForTests();
  });

  test('no Audio in this host: unsupported, and the caller hears the failure', () => {
    resetAuditionForTests();
    const errs = [];
    const res = playAudition(
      { id: 'a', url: 'https://example.com/a.mp3' },
      { AudioImpl: null, onError: (e) => errs.push(e.message) }
    );
    assert.equal(res, 'unsupported');
    assert.deepEqual(errs, ['audio-unsupported']);
    resetAuditionForTests();
  });
});

/* ------------------------------------------------------------------ */
/* 2. Engine + stops (singleton store — one describe, restored after)  */
/* ------------------------------------------------------------------ */

describe('engine: the toggle, the one-voice stop, the selection stop', async () => {
  const { store, actions } = await import('../js/core/state.js');
  const { toggleReciterAudition, stopReciterAudition, claimSpeaker, AUDITION_SAMPLE_SURAH } =
    await import('../js/app/audioEngine.js');

  const clean = () => {
    resetAuditionForTests();
    store.dispatch(actions.setAudioAudition(null));
  };

  test('starting a sample marks the row playing and never touches settings, downloads or statistics', async () => {
    clean();
    store.dispatch(actions.addCustomReciter(FIXTURE));
    const before = store.getState();
    const reciterBefore = before.settings.reciter;
    const moshafBefore = before.settings.audio?.moshafId;
    const downloadsBefore = JSON.stringify(before.audioDownloads || {});
    const statsBefore = JSON.stringify(before.statistics || {});
    const historyBefore = JSON.stringify(before.history || {});

    const h = makeHarness();
    const res = await toggleReciterAudition(FIXTURE.id, { AudioImpl: h.FakeAudio });
    assert.equal(res, 'started');
    const after = store.getState();
    assert.deepEqual(after.audioManager.audition, { id: FIXTURE.id, status: 'playing' });
    assert.equal(h.instances[0].src, surahUrl(FIXTURE.server, AUDITION_SAMPLE_SURAH));
    assert.equal(h.instances[0].src, 'https://example.com/audio/fixture/112.mp3');
    assert.equal(after.settings.reciter, reciterBefore, 'settings.reciter unchanged');
    assert.equal(after.settings.audio?.moshafId, moshafBefore, 'selected moshaf unchanged');
    assert.equal(JSON.stringify(after.audioDownloads || {}), downloadsBefore, 'no download marks');
    assert.equal(JSON.stringify(after.statistics || {}), statsBefore, 'no statistics writes');
    assert.equal(JSON.stringify(after.history || {}), historyBefore, 'no history writes');
  });

  test("a playing row's own tap stops its sample", async () => {
    const h = makeHarness();
    const res = await toggleReciterAudition(FIXTURE.id, { AudioImpl: h.FakeAudio });
    assert.equal(res, 'stopped');
    assert.equal(store.getState().audioManager.audition, null);
    assert.equal(auditioningId(), null);
  });

  test('a second row displaces the first, one at a time', async () => {
    clean();
    store.dispatch(actions.addCustomReciter(FIXTURE_B));
    const h = makeHarness();
    await toggleReciterAudition(FIXTURE.id, { AudioImpl: h.FakeAudio });
    await toggleReciterAudition(FIXTURE_B.id, { AudioImpl: h.FakeAudio });
    assert.equal(h.instances[0].paused, true, 'first sample stopped');
    assert.deepEqual(store.getState().audioManager.audition, {
      id: FIXTURE_B.id,
      status: 'playing',
    });
  });

  test('any other playback via claimSpeaker stops the sample', async () => {
    const displaced = claimSpeaker('verse');
    assert.ok(displaced.includes('audition'));
    assert.equal(store.getState().audioManager.audition, null);
    assert.equal(auditioningId(), null);
  });

  test('an unreachable or CORS-blocked server lands on "sample unavailable"', async () => {
    clean();
    const h = makeHarness();
    await toggleReciterAudition(FIXTURE.id, { AudioImpl: h.FakeAudio });
    h.listeners.error();
    assert.deepEqual(store.getState().audioManager.audition, {
      id: FIXTURE.id,
      status: 'error',
    });
    // Natural end clears instead.
    clean();
    const h2 = makeHarness();
    await toggleReciterAudition(FIXTURE.id, { AudioImpl: h2.FakeAudio });
    h2.listeners.ended();
    assert.equal(store.getState().audioManager.audition, null);
  });

  test('an unknown moshaf starts nothing', async () => {
    clean();
    const res = await toggleReciterAudition('no-such-reciter', {
      AudioImpl: makeHarness().FakeAudio,
    });
    assert.equal(res, 'missing');
    assert.equal(store.getState().audioManager.audition, null);
    assert.equal(auditioningId(), null);
  });

  test('selecting a reciter ends its audition (both select paths)', async () => {
    clean();
    const h = makeHarness();
    await toggleReciterAudition(FIXTURE.id, { AudioImpl: h.FakeAudio });
    mergedClickHandlers['audio-select-moshaf']({ id: FIXTURE.id });
    assert.equal(store.getState().audioManager.audition, null);
    assert.equal(auditioningId(), null);
    assert.equal(store.getState().settings.audio.moshafId, FIXTURE.id, 'selection still lands');

    await toggleReciterAudition(FIXTURE.id, { AudioImpl: makeHarness().FakeAudio });
    // audio-pick-moshaf also navigates; the router wants a window.
    const hadWindow = typeof globalThis.window !== 'undefined';
    if (!hadWindow) {
      globalThis.window = { location: { hash: '' }, scrollTo() {}, history: { state: null } };
    }
    try {
      mergedClickHandlers['audio-pick-moshaf']({ id: FIXTURE.id });
    } finally {
      if (!hadWindow) delete globalThis.window;
    }
    assert.equal(store.getState().audioManager.audition, null);
    assert.equal(auditioningId(), null);
  });

  test('navigation ends the audition (stateSub owns the view-leave stop)', () => {
    // stateSub's render pipeline needs a DOM, so the ownership is pinned
    // at its source: the NAVIGATE guard dispatches the engine stop.
    const src = read('js/app/stateSub.js');
    assert.match(src, /NAVIGATE' && store\.getState\(\)\.audioManager\?\.audition/);
    assert.match(src, /stopReciterAudition\(\)/);
  });

  test('the toggle resolves in the delegation table (no orphan button)', () => {
    assert.equal(typeof mergedClickHandlers['audio-audition-toggle'], 'function');
    assert.equal(typeof mergedClickHandlers['audio-select-moshaf'], 'function');
  });

  test('cleanup: customs and audition state leave no trace', () => {
    clean();
    stopReciterAudition();
    store.dispatch({ type: 'AUDIO_CUSTOM_REMOVE', id: FIXTURE.id });
    store.dispatch({ type: 'AUDIO_CUSTOM_REMOVE', id: FIXTURE_B.id });
    store.dispatch(actions.setAudioPrefs({ moshafId: null }));
    assert.equal(store.getState().audioManager.audition, null);
  });
});

/* ------------------------------------------------------------------ */
/* 3. Store: sanitize + no-op discipline                               */
/* ------------------------------------------------------------------ */

describe('store: AUDIO_AUDITION_SET', async () => {
  const { store, actions } = await import('../js/core/state.js');

  test('hostile shapes normalize to null; a real value survives', () => {
    store.dispatch(actions.setAudioAudition(null));
    store.dispatch(actions.setAudioAudition({ id: '__proto__', status: 'playing' }));
    assert.equal(store.getState().audioManager.audition, null);
    store.dispatch(actions.setAudioAudition({ id: 'x', status: 'buffering' }));
    assert.equal(store.getState().audioManager.audition, null);
    store.dispatch(actions.setAudioAudition('playing'));
    assert.equal(store.getState().audioManager.audition, null);
    store.dispatch(actions.setAudioAudition({ id: 'x', status: 'error' }));
    assert.deepEqual(store.getState().audioManager.audition, { id: 'x', status: 'error' });
  });

  test('an unchanged dispatch is a no-op (no render loop)', () => {
    store.dispatch(actions.setAudioAudition({ id: 'x', status: 'error' }));
    const before = store.getState();
    store.dispatch(actions.setAudioAudition({ id: 'x', status: 'error' }));
    assert.equal(store.getState(), before, 'same state reference');
    store.dispatch(actions.setAudioAudition(null));
    store.dispatch(actions.setAudioAudition(null));
    assert.equal(store.getState().audioManager.audition, null);
  });
});

/* ------------------------------------------------------------------ */
/* 4. Rendering                                                        */
/* ------------------------------------------------------------------ */

const viewState = (audition, lang = 'en') => ({
  settings: {
    language: lang,
    customReciters: [FIXTURE],
    audio: { moshafId: null },
    reciter: 'someone-else',
  },
  audioManager: { visibleCount: 60, query: '', catalogReady: true, audition },
  audioDownloads: {},
  audioVerse: {},
  quran: { meta: { surahs: [] } },
});

describe('rendering: the row control and its states', () => {
  test('every catalog row carries the audition control with its handler', () => {
    const html = renderAudio(viewState(null));
    assert.ok(html.includes('data-action="audio-audition-toggle"'), 'control present');
    assert.ok(html.includes(`data-id="${FIXTURE.id}"`));
    assert.ok(html.includes(`aria-label="${en['audio.auditionPlay']}"`));
    assert.ok(html.includes('aria-pressed="false"'));
    assert.ok(!html.includes('is-playing'), 'no playing state when idle');
  });

  test('the playing row shows the stop glyph, pressed state and tint class', () => {
    const html = renderAudio(viewState({ id: FIXTURE.id, status: 'playing' }));
    assert.ok(html.includes('is-playing'));
    assert.ok(html.includes('aria-pressed="true"'));
    assert.ok(html.includes(`aria-label="${en['audio.auditionStop']}"`));
    assert.ok(!html.includes(en['audio.sampleUnavailable']), 'no error chip while playing');
  });

  test('a failed sample shows the honest unavailable chip and keeps the control', () => {
    const html = renderAudio(viewState({ id: FIXTURE.id, status: 'error' }));
    assert.ok(html.includes(en['audio.sampleUnavailable']));
    assert.ok(html.includes('data-action="audio-audition-toggle"'), 'retry stays one tap');
    assert.ok(!html.includes('is-playing'));
    // Another row's error does not stain this row.
    const other = renderAudio(viewState({ id: 'someone-else', status: 'error' }));
    assert.ok(!other.includes(en['audio.sampleUnavailable']));
  });

  test('AR renders Arabic labels', () => {
    const idle = renderAudio(viewState(null, 'ar'));
    assert.ok(idle.includes(`aria-label="${ar['audio.auditionPlay']}"`));
    const failed = renderAudio(viewState({ id: FIXTURE.id, status: 'error' }, 'ar'));
    assert.ok(failed.includes(ar['audio.sampleUnavailable']));
  });
});
