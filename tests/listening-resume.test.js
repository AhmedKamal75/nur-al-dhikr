/**
 * C37 (v5.17.220): "Continue listening" — listening picks up where you stopped.
 *
 * Drives the REAL engine (fake audio driver), the REAL boot wiring
 * (app/surahPlaybackMirror.js + app/listeningStamp.js), the REAL reducer and
 * the REAL Home panel renderer. No re-typed copies.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { reduce } from '../js/core/state/reducer.js';
import { initialState } from '../js/core/state/initial.js';
import { actions } from '../js/core/state/actions.js';
import * as surahPlayback from '../js/services/surahPlayback.js';
import { configureDriver } from '../js/services/recitation.js';
import { wireAudioMirrors } from '../js/app/audioMirrors.js';
import { STAMP_THROTTLE_MS } from '../js/app/listeningStamp.js';
import {
  sanitizeListening,
  readListeningPosition,
  readListeningList,
  sanitizeLastPosition,
  defaultLastPosition,
  LISTENING_MAX,
  LISTENING_RECENT_MS,
} from '../js/domain/lastPosition.js';
import { resumePanelHTML } from '../js/views/home.js';
import { renderAudio, AUDIO_RECENT_MAX } from '../js/views/audioManager.js';
import { surahNameFrom } from '../js/domain/surahName.js';
import { sanitizeRestoredPayload, persistedSnapshot } from '../js/core/state/restore.js';

const SURAHS = [
  { number: 1, ayahCount: 7 },
  { number: 2, ayahCount: 286 },
];
const NOW = 1_800_000_000_000;

function makeDriver() {
  const d = { played: [], endedCb: null, currentTime: 0 };
  d.play = (url, key) => d.played.push({ url, key });
  d.setRate = () => {};
  d.pause = () => {};
  d.resume = () => {};
  d.stop = () => {};
  d.onEnded = (cb) => {
    d.endedCb = cb;
  };
  d.onError = () => {};
  d.end = (key) => d.endedCb?.(key);
  return d;
}

function makeStore() {
  let s = initialState();
  const store = {
    flushes: 0,
    getState: () => s,
    dispatch: (a) => {
      s = reduce(s, a);
      return a;
    },
    batch: (fn) => fn(),
    flushPersist: () => {
      store.flushes += 1;
    },
  };
  return store;
}

const noops = {
  mediaSession: { syncMetadata() {}, clearMetadata() {}, verseMetadata: () => ({}) },
  gapTelemetry: { markDispatch() {} },
  showToast: () => {},
};
const tick = () => new Promise((resolve) => setImmediate(resolve));

function wire() {
  const driver = makeDriver();
  configureDriver(driver);
  const store = makeStore();
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const win = new EventTarget();
  let clock = NOW;
  // the SAME helper boot calls, so a dropped hook fails here
  wireAudioMirrors({ surahPlayback, store, actions, ...noops, doc, win, now: () => clock });
  return {
    driver,
    store,
    doc,
    win,
    advance: (ms) => {
      clock += ms;
    },
  };
}

const start = (o = {}) =>
  surahPlayback.start({
    surah: 2,
    from: 1,
    total: 286,
    reciterId: 'ar.alafasy',
    surahsMeta: SURAHS,
    ...o,
  });
const rec = (o = {}) => ({
  surah: 2,
  from: 1,
  ayah: 5,
  positionSec: 3,
  updatedAt: NOW - 1000,
  ...o,
});

describe('the record is validated and recent', () => {
  test('a valid fresh record reads back; stale and future ones are hidden', () => {
    const fresh = { lastPosition: { listening: rec() } };
    assert.deepEqual(readListeningPosition(fresh, NOW), rec());
    const stale = {
      lastPosition: { listening: rec({ updatedAt: NOW - LISTENING_RECENT_MS - 1 }) },
    };
    assert.equal(readListeningPosition(stale, NOW), null, 'stale hidden');
    const future = { lastPosition: { listening: rec({ updatedAt: NOW + 3_600_000 }) } };
    assert.equal(readListeningPosition(future, NOW), null, 'future-dated hidden');
  });

  test('the seven-day boundary, in literal numbers', () => {
    const MIN = 60 * 1000;
    const week = 7 * 24 * 60 * MIN; // 604,800,000 ms
    assert.equal(LISTENING_RECENT_MS, 604_800_000);
    const at = (age) => ({ lastPosition: { listening: rec({ updatedAt: NOW - age }) } });
    assert.ok(readListeningPosition(at(week - MIN), NOW), '7 days minus a minute shows');
    assert.equal(readListeningPosition(at(week + MIN), NOW), null, '7 days plus a minute hides');
    assert.equal(readListeningPosition(at(70 * 24 * 60 * MIN), NOW), null, '70 days hides');
    assert.ok(readListeningPosition(at(-4 * MIN), NOW), '4 minutes of clock skew shows');
    assert.equal(readListeningPosition(at(-6 * MIN), NOW), null, '6 minutes in the future hides');
  });

  test('invalid shapes are hidden', () => {
    const bad = [
      null,
      'x',
      [],
      rec({ surah: 0 }),
      rec({ surah: 115 }),
      rec({ surah: 'abc' }),
      rec({ ayah: 0 }),
      rec({ ayah: 287 }),
      rec({ from: 9, ayah: 5 }),
      rec({ updatedAt: 'soon' }),
      rec({ updatedAt: 0 }),
      rec({ surah: { toString: () => '2' } }),
    ];
    for (const b of bad) {
      assert.equal(sanitizeListening(b), null, JSON.stringify(b));
      assert.equal(readListeningPosition({ lastPosition: { listening: b } }, NOW), null);
    }
    // a hostile positionSec is clamped, never trusted
    assert.equal(sanitizeListening(rec({ positionSec: 1e12 })).positionSec, 3600);
    assert.equal(sanitizeListening(rec({ positionSec: -4 })).positionSec, 0);
    assert.equal(sanitizeListening(rec({ positionSec: 'NaN' })).positionSec, 0);
  });

  test('backup restore keeps a valid record and drops a hostile one', () => {
    assert.deepEqual(sanitizeLastPosition({ listening: rec() }).listening, [rec()]);
    assert.deepEqual(sanitizeLastPosition({ listening: rec({ surah: 999 }) }).listening, []);
    assert.deepEqual(defaultLastPosition().listening, []);
    assert.deepEqual(sanitizeLastPosition(undefined).listening, []);
  });

  test('the reducer refuses a malformed record and no-ops an unchanged one', () => {
    const s0 = initialState();
    assert.equal(reduce(s0, actions.setListeningPosition(rec({ surah: 0 }))), s0);
    const s1 = reduce(s0, actions.setListeningPosition(rec()));
    assert.deepEqual(s1.lastPosition.listening, [rec()]);
    assert.equal(reduce(s1, actions.setListeningPosition(rec({ updatedAt: NOW }))), s1);
    assert.notEqual(reduce(s1, actions.setListeningPosition(rec({ ayah: 6 }))), s1);
  });
});

describe('stamping through the real wiring', () => {
  test('pause stamps the ayah and the playhead', async () => {
    const { driver, store, advance } = wire();
    start({ from: 3 });
    await tick();
    assert.equal(store.getState().lastPosition.listening[0].ayah, 3, 'start stamps the first ayah');
    driver.currentTime = 4.7;
    advance(1000);
    surahPlayback.pause();
    await tick();
    const l = store.getState().lastPosition.listening[0];
    assert.equal(l.surah, 2);
    assert.equal(l.ayah, 3);
    assert.equal(l.from, 3);
    assert.equal(l.positionSec, 4);
    assert.equal(l.updatedAt, NOW + 1000);
    surahPlayback.stop();
  });

  test('a track change stamps, and the stamp is throttled inside the window', async () => {
    const { driver, store, advance } = wire();
    start();
    await tick();
    driver.end('2:1');
    await tick();
    assert.equal(store.getState().lastPosition.listening[0].ayah, 1, 'throttled: ayah 2 waits');
    advance(STAMP_THROTTLE_MS + 1);
    driver.end('2:2');
    await tick();
    assert.equal(store.getState().lastPosition.listening[0].ayah, 3, 'after the window it lands');
    surahPlayback.stop();
  });

  test('a pause inside the throttle window still stamps the ayah being heard', async () => {
    const { driver, store, advance } = wire();
    start();
    await tick();
    advance(1000);
    driver.end('2:1');
    await tick();
    assert.equal(store.getState().lastPosition.listening[0].ayah, 1, 'ayah 2 throttled');
    advance(500);
    surahPlayback.pause();
    await tick();
    assert.equal(store.getState().lastPosition.listening[0].ayah, 2, 'pause is never throttled');
    surahPlayback.stop();
  });

  test('a stopped session leaves the last stamp alone on page hide', async () => {
    const { store, win, advance } = wire();
    start({ from: 6 });
    await tick();
    const before = store.getState().lastPosition.listening;
    surahPlayback.stop();
    await tick();
    advance(60_000);
    win.dispatchEvent(new Event('pagehide'));
    assert.deepEqual(store.getState().lastPosition.listening, before);
    assert.equal(store.flushes, 0);
  });

  test('pagehide and hidden visibility stamp the live ayah and flush the persist', async () => {
    const { driver, store, doc, win, advance } = wire();
    start({ from: 4 });
    await tick();
    driver.currentTime = 2.2;
    advance(2000);
    doc.visibilityState = 'visible';
    doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(store.flushes, 0, 'a visible change stamps nothing');
    doc.visibilityState = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    assert.equal(store.getState().lastPosition.listening[0].positionSec, 2);
    assert.equal(store.flushes, 1);
    advance(1000);
    driver.currentTime = 6.9;
    win.dispatchEvent(new Event('pagehide'));
    assert.equal(store.getState().lastPosition.listening[0].positionSec, 6);
    assert.equal(store.flushes, 2);
    surahPlayback.stop();
  });

  test('no session, no stamp, and nothing ever autoplays', async () => {
    const { driver, store, doc, win } = wire();
    surahPlayback.stop();
    doc.visibilityState = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    win.dispatchEvent(new Event('pagehide'));
    assert.deepEqual(store.getState().lastPosition.listening, []);
    assert.equal(store.flushes, 0);
    assert.equal(driver.played.length, 0, 'wiring never starts playback');
    // a saved record plus a render does not start audio either
    const s = reduce(store.getState(), actions.setListeningPosition(rec()));
    resumePanelHTML(s, { now: NOW });
    assert.equal(driver.played.length, 0);
  });
});

/* ------------------------------------------------------------------ */
/* C42 (v5.17.252): the slot is a bounded list, newest first           */
/* ------------------------------------------------------------------ */

describe('C42 the recently-listened list', () => {
  test('a single record from an older build reads as a one-item list', () => {
    // the exact shape v5.17.251 and earlier wrote, and what a backup carries
    const legacy = { listening: rec() };
    assert.deepEqual(sanitizeLastPosition(legacy).listening, [rec()]);
    assert.deepEqual(readListeningList({ lastPosition: legacy }, NOW), [rec()]);
    assert.deepEqual(readListeningPosition({ lastPosition: legacy }, NOW), rec());
  });

  test('the same surah and ayah is updated in place and moves to the head', () => {
    const other = rec({ surah: 3, ayah: 7, from: 1, updatedAt: NOW - 5000 });
    const s0 = {
      ...initialState(),
      lastPosition: { ...defaultLastPosition(), listening: [other, rec()] },
    };
    const next = rec({ positionSec: 9, updatedAt: NOW });
    const s1 = reduce(s0, actions.setListeningPosition(next));
    assert.equal(s1.lastPosition.listening.length, 2, 'no duplicate row for the same place');
    assert.deepEqual(s1.lastPosition.listening[0], next);
    assert.deepEqual(s1.lastPosition.listening[1], other, 'the other place keeps its order');
  });

  test('the list is bounded, and the oldest place is the one that goes', () => {
    let s = initialState();
    for (let i = 1; i <= LISTENING_MAX + 2; i += 1) {
      s = reduce(s, actions.setListeningPosition(rec({ ayah: i, updatedAt: NOW + i * 1000 })));
    }
    assert.equal(s.lastPosition.listening.length, LISTENING_MAX);
    assert.equal(s.lastPosition.listening[0].ayah, LISTENING_MAX + 2, 'newest at the head');
    const kept = s.lastPosition.listening.map((r) => r.ayah);
    assert.ok(!kept.includes(1) && !kept.includes(2), 'the two oldest are gone');
  });

  test('the reader sorts newest first and drops stale and hostile entries only', () => {
    const fresh = rec({ ayah: 9, updatedAt: NOW - 1000 });
    const older = rec({ ayah: 4, updatedAt: NOW - 60_000 });
    const stale = rec({ ayah: 6, updatedAt: NOW - LISTENING_RECENT_MS - 1 });
    const hostile = { surah: 999, ayah: 1, positionSec: 0, updatedAt: NOW };
    const state = {
      lastPosition: { listening: [older, stale, hostile, fresh] },
    };
    assert.deepEqual(readListeningList(state, NOW), [fresh, older]);
  });
});

describe('boot installs the wiring', () => {
  test('boot calls the shared helper (the one the tests above drive)', async () => {
    const { readFileSync } = await import('node:fs');
    const boot = readFileSync(new URL('../js/app/boot.js', import.meta.url), 'utf8');
    assert.match(boot, /wireAudioMirrors\(\{ surahPlayback, store, actions,/);
    assert.doesNotMatch(boot, /wireSurahPlaybackMirror\(/, 'no second, hook-less wiring');
  });
});

describe('the Home row', () => {
  const withRec = (o, extra = {}) => ({
    ...initialState(),
    ...extra,
    lastPosition: { ...defaultLastPosition(), listening: o },
  });

  test('a recent valid record shows one tap-to-play row', () => {
    const html = resumePanelHTML(withRec(rec()), { now: NOW });
    assert.match(html, /Continue listening/);
    assert.match(html, /data-action="surah-play" data-surah="2" data-from="5"/);
    assert.match(html, /ayah\u00a05/);
    assert.equal((html.match(/data-action="surah-play"/g) || []).length, 1);
  });

  test('stale, invalid or already-playing records show nothing', () => {
    for (const s of [
      withRec(rec({ updatedAt: NOW - LISTENING_RECENT_MS - 5 })),
      withRec(rec({ surah: 500 })),
      withRec(null),
      withRec(rec(), { surahPlayback: { ...initialState().surahPlayback, active: true } }),
    ]) {
      assert.doesNotMatch(resumePanelHTML(s, { now: NOW }), /surah-play/);
    }
  });

  test('tap restores: the real surah-play handler starts at the saved ayah', async () => {
    const { clickHandlers } = await import('../js/app/handlers/quranAudio.js');
    const { store: appStore } = await import('../js/core/state.js');
    const html = resumePanelHTML(withRec(rec()), { now: NOW });
    const ds = {
      surah: /data-surah="(\d+)"/.exec(html)[1],
      from: /data-from="(\d+)"/.exec(html)[1],
    };
    const played = [];
    configureDriver({
      play: (u, k) => played.push(k),
      stop() {},
      onEnded() {},
      onError() {},
      pause() {},
      resume() {},
      setRate() {},
    });
    appStore.dispatch(actions.setQuranMeta({ surahs: SURAHS }));
    appStore.dispatch(actions.setMushafMeta({}));
    globalThis.document = {
      getElementById: () => ({
        querySelector: () => null,
        classList: { remove() {} },
        innerHTML: '',
      }),
      querySelector: () => null,
      body: { classList: { remove() {} } },
      removeEventListener() {},
      addEventListener() {},
      contains: () => false,
    };
    try {
      assert.equal(played.length, 0, 'nothing plays until the tap');
      await clickHandlers['surah-play'](ds);
      await tick();
      assert.equal(played[0], '2:5', 'resumes at the saved ayah, not ayah 1');
    } finally {
      surahPlayback.stop();
      delete globalThis.document;
    }
  });
});

describe('C42 the Recently listened list on the audio view', () => {
  // the audio view reads the live clock (it takes no `now`), so these records
  // are stamped against it; the Home assertion below passes the same instant.
  const listState = (n, pos = 4, now = Date.now()) => {
    const listening = [];
    for (let i = 1; i <= n; i += 1) {
      listening.push(rec({ ayah: i, positionSec: pos, updatedAt: now - i * 1000 }));
    }
    return { ...initialState(), lastPosition: { ...defaultLastPosition(), listening } };
  };
  const recentSection = (html) => {
    const m = html.match(/<section class="panel panel--recent"[\s\S]*?<\/section>/);
    assert.ok(m, 'the audio view renders the Recently listened section');
    return m[0];
  };

  test('one place shows one row', () => {
    const sec = recentSection(renderAudio(listState(1)));
    assert.match(sec, /Recently listened/);
    assert.equal((sec.match(/data-action="surah-play"/g) || []).length, 1);
  });

  test('the list is bounded, newest first, and every row carries its saved second', () => {
    const sec = recentSection(renderAudio(listState(7)));
    assert.equal(
      (sec.match(/data-action="surah-play"/g) || []).length,
      AUDIO_RECENT_MAX,
      'five places, newest first'
    );
    assert.match(sec, /data-surah="2" data-from="1" data-position="4"/);
    assert.match(sec, /data-surah="2" data-from="5" data-position="4"/);
    assert.doesNotMatch(sec, /data-from="6"/, 'the sixth place is outside the bound');
  });

  test('a saved second of zero is left off the row rather than sent as a seek', () => {
    assert.doesNotMatch(recentSection(renderAudio(listState(2, 0))), /data-position=/);
  });

  test('no section at all when there is nothing recent to show', () => {
    const empty = {
      ...initialState(),
      lastPosition: { ...defaultLastPosition(), listening: [] },
    };
    assert.doesNotMatch(renderAudio(empty), /panel--recent/);
  });

  test('Home keeps only the head row, however long the list is', () => {
    const now = Date.now();
    const html = resumePanelHTML(listState(7, 4, now), { now });
    assert.match(html, /Continue listening/);
    assert.equal(
      (html.match(/data-action="surah-play"/g) || []).length,
      1,
      'the head row alone; the list lives on the audio view'
    );
    assert.match(html, /data-position="4"/, 'the head row still carries its saved second');
  });
});

describe('C42 one name for the surah across the panel', () => {
  // numbers as strings on purpose: the meta list's `number` type is not
  // guaranteed, and a strict comparison silently fell back to "Surah N".
  const META = [
    { number: '1', nameEn: 'Al-Fatiha', nameTransliteration: 'Al-Fātiḥah', nameAr: 'الفاتحة' },
    { number: '2', nameEn: 'Al-Baqarah', nameTransliteration: 'Al-Baqarah', nameAr: 'البقرة' },
  ];
  const stateWith = ({ lang = 'en', meta = META, listening = [], bookmark = null }) => ({
    ...initialState(),
    settings: { ...initialState().settings, language: lang },
    quran: { ...initialState().quran, meta: meta ? { surahs: meta } : null },
    quranBookmark: bookmark
      ? { ...initialState().quranBookmark, surah: bookmark, ts: 1 }
      : initialState().quranBookmark,
    lastPosition: { ...defaultLastPosition(), listening },
  });

  test('the listening row names the surah, and the number is only the fallback', () => {
    const now = Date.now();
    const named = resumePanelHTML(stateWith({ listening: [rec({ surah: 2, updatedAt: now })] }), {
      now,
    });
    assert.match(named, /Al-Baqarah/);
    assert.doesNotMatch(named, /Surah 2/);
    const bare = resumePanelHTML(
      stateWith({ meta: null, listening: [rec({ surah: 2, updatedAt: now })] }),
      { now }
    );
    assert.match(bare, /Surah 2/, 'the honest fallback while the meta list is in flight');
  });

  test('the reading card and the listening row name the same surah', () => {
    const now = Date.now();
    const html = resumePanelHTML(
      stateWith({ bookmark: '2', listening: [rec({ surah: 2, updatedAt: now })] }),
      { now }
    );
    assert.equal(
      [...html.matchAll(/Al-Baqarah/g)].length,
      2,
      'one name on the card, the same name on the row'
    );
    assert.doesNotMatch(html, /Surah 2/);
  });

  test('Arabic takes the Arabic name', () => {
    const now = Date.now();
    const html = resumePanelHTML(
      stateWith({ lang: 'ar', listening: [rec({ surah: 2, updatedAt: now })] }),
      { now }
    );
    assert.match(html, /البقرة/);
  });

  test('surahNameFrom matches the number whatever type it arrives as', () => {
    assert.equal(surahNameFrom(META, 2, 'en'), 'Al-Baqarah');
    assert.equal(surahNameFrom([{ ...META[1], number: 2 }], '2', 'en'), 'Al-Baqarah');
    assert.equal(surahNameFrom(META, 2, 'ar'), 'البقرة');
    assert.equal(surahNameFrom([], 2, 'en'), '', 'empty list: caller keeps its fallback');
    assert.equal(surahNameFrom(undefined, 2, 'en'), '');
  });
});

describe('C42 backup and restore keep the list', () => {
  test('an old-shaped snapshot restores as a one-item list, place intact', () => {
    const old = {
      settings: { language: 'en' },
      lastPosition: { listening: rec({ positionSec: 41 }) },
    };
    const restored = sanitizeRestoredPayload(old);
    assert.deepEqual(restored.lastPosition.listening, [rec({ positionSec: 41 })]);
    assert.deepEqual(readListeningPosition(restored, NOW), rec({ positionSec: 41 }));
  });

  test('a full list round-trips through the snapshot, order and seconds intact', () => {
    const listening = [
      rec({ ayah: 3, positionSec: 12, updatedAt: NOW - 1000 }),
      rec({ ayah: 2, positionSec: 0, updatedAt: NOW - 2000 }),
      rec({ surah: 3, ayah: 9, positionSec: 7, updatedAt: NOW - 3000 }),
    ];
    const state = { ...initialState(), lastPosition: { ...defaultLastPosition(), listening } };
    const restored = sanitizeRestoredPayload(JSON.parse(JSON.stringify(persistedSnapshot(state))));
    assert.deepEqual(restored.lastPosition.listening, listening);
  });

  test('a hostile list is trimmed on restore: bad entries dropped, the cap held', () => {
    const many = [];
    for (let i = 1; i <= LISTENING_MAX + 3; i += 1) {
      many.push(rec({ ayah: i, updatedAt: NOW - i }));
    }
    many.push({ surah: 999, ayah: 1, positionSec: 0, updatedAt: NOW });
    many.push('junk');
    const restored = sanitizeRestoredPayload({ lastPosition: { listening: many } });
    assert.equal(restored.lastPosition.listening.length, LISTENING_MAX);
    assert.ok(
      restored.lastPosition.listening.every((r) => r.surah >= 1 && r.surah <= 114),
      'no hostile surah survives'
    );
  });
});
