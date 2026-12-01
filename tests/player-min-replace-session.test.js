/**
 * B77 behavior test (planner HOLD on #118): replacing a minimized verse
 * session must KEEP the pill minimized, while a session that truly ends
 * (natural end or manual stop) must clear it.
 *
 * The regression: start() calls stop() first, which notifies (null, null)
 * synchronously — the first B77 cut cleared playerMin on that signal, so
 * every session replacement un-minimized the pill. The fix defers the
 * clear to a microtask guarded by surahPlayback.isActive(): the engine
 * creates the replacement session synchronously inside start(), so the
 * microtask sees it and skips.
 *
 * This drives the REAL engine (fake audio driver) through the REAL boot
 * wiring (app/surahPlaybackMirror.js) against the REAL reducer — no
 * re-typed copies.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { reduce } from '../js/core/state/reducer.js';
import { initialState } from '../js/core/state/initial.js';
import { actions } from '../js/core/state/actions.js';
import * as surahPlayback from '../js/services/surahPlayback.js';
import { configureDriver } from '../js/services/recitation.js';
import { wireSurahPlaybackMirror } from '../js/app/surahPlaybackMirror.js';

const SURAHS = [
  { number: 1, ayahCount: 7 },
  { number: 2, ayahCount: 286 },
];

/** Same fake-driver shape as tests/surahPlayback.test.js. */
function makeDriver() {
  const d = { played: [], stopped: 0, endedCb: null, errorCb: null };
  d.play = (url, key) => {
    d.played.push({ url, key });
  };
  d.setRate = () => {};
  d.pause = () => {};
  d.resume = () => {};
  d.stop = () => {
    d.stopped += 1;
  };
  d.onEnded = (cb) => {
    d.endedCb = cb;
  };
  d.onError = (cb) => {
    d.errorCb = cb;
  };
  d.end = (key) => d.endedCb?.(key);
  return d;
}

/** A minimal store over the real reducer (batch runs inline). */
function makeStore() {
  let s = initialState();
  return {
    getState: () => s,
    dispatch: (a) => {
      s = reduce(s, a);
      return a;
    },
    batch: (fn) => fn(),
  };
}

const noops = {
  mediaSession: { syncMetadata() {}, clearMetadata() {}, verseMetadata: () => ({}) },
  gapTelemetry: { markDispatch() {} },
  showToast: () => {},
};

/** Microtasks (source resolution + the deferred clear) fully drained. */
const tick = () => new Promise((resolve) => setImmediate(resolve));

function wire() {
  const driver = makeDriver();
  configureDriver(driver);
  const store = makeStore();
  wireSurahPlaybackMirror({ surahPlayback, store, actions, ...noops });
  return { driver, store };
}

describe('replace-while-minimized keeps the pill (B77 regression)', () => {
  test('starting a new session over a minimized one stays minimized', async () => {
    const { store } = wire();
    surahPlayback.start({ surah: 1, total: 7, reciterId: 'ar.alafasy', surahsMeta: SURAHS });
    await tick();
    assert.equal(surahPlayback.isActive(), true);
    store.dispatch(actions.playerMinSet(true));
    assert.equal(store.getState().ui.playerMin, true);

    // The replacement: stop() notifies (null, null) synchronously INSIDE
    // start(), then the new session exists before any microtask runs.
    surahPlayback.start({ surah: 2, total: 286, reciterId: 'ar.alafasy', surahsMeta: SURAHS });
    await tick();

    assert.equal(surahPlayback.isActive(), true, 'replacement session live');
    assert.equal(store.getState().surahPlayback.surah, 2, 'mirror followed the replacement');
    assert.equal(store.getState().ui.playerMin, true, 'pill stays minimized');
    surahPlayback.stop();
    await tick();
  });

  test('a natural end still clears the pill', async () => {
    const { driver, store } = wire();
    // Last two ayahs of Al-Fatiha: end 6 -> plays 7, end 7 -> session over.
    surahPlayback.start({
      surah: 1,
      from: 6,
      to: 7,
      total: 7,
      reciterId: 'ar.alafasy',
      surahsMeta: SURAHS,
    });
    await tick();
    store.dispatch(actions.playerMinSet(true));

    driver.end('1:6');
    await tick();
    assert.equal(surahPlayback.isActive(), true, 'still on ayah 7');
    driver.end('1:7');
    await tick();

    assert.equal(surahPlayback.isActive(), false, 'session ended naturally');
    assert.equal(store.getState().surahPlayback.active, false, 'mirror saw the end');
    assert.equal(store.getState().ui.playerMin, false, 'pill cleared');
  });

  test('a manual stop with no replacement clears the pill', async () => {
    const { store } = wire();
    surahPlayback.start({ surah: 1, total: 7, reciterId: 'ar.alafasy', surahsMeta: SURAHS });
    await tick();
    store.dispatch(actions.playerMinSet(true));

    surahPlayback.stop();
    await tick();

    assert.equal(store.getState().ui.playerMin, false, 'pill cleared');
  });
});
