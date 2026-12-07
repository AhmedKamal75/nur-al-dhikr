// (v5.17.239, B127) the future-payload guard.
//
// What these pin, in the order the guard decides them:
//   1. a payload stamped by a newer shell makes persistence read-only, and the
//      bytes on disk stay byte-identical after a save that would otherwise land;
//   2. that refusal does not depend on the rescue copy: a copy that fails to
//      write does not unlock writing;
//   3. the rescue copy is written once, not once per persist;
//   4. bytes that will not parse are rescued and recorded as a parse failure,
//      and the app carries on saving — with the original bytes still in the
//      slot afterwards;
//   5. unparseable-and-stamped is a parse failure, not a future one;
//   6. a factory reset sweeps the rescue slot.
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// The stub must exist before storage.js is imported: `hasLocalStorage` is
// resolved at module load, and every write here goes through it. It is checked
// through `window.localStorage` (utils.storageAvailable reads `window[kind]`),
// so both the global and `window` have to point at it.
const mem = new Map();
const failKeys = new Set();
let writes = [];
const stub = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => {
    if (failKeys.has(k)) throw new DOMException('quota', 'QuotaExceededError');
    writes.push(k);
    mem.set(k, String(v));
  },
  removeItem: (k) => mem.delete(k),
  clear: () => mem.clear(),
  key: (i) => [...mem.keys()][i] ?? null,
  get length() {
    return mem.size;
  },
};
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: stub });
Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: { localStorage: stub },
});

const { STORAGE_KEY, SCHEMA_VERSION } = await import('../js/core/config.js');
const { store, actions } = await import('../js/core/state.js');
const { FAULT_RESCUE_PREFIX, loadFaultRescue } = await import('../js/core/storage.js');
const { wipeAppDataForReset } = await import('../js/app/drawer.js');
const { en } = await import('../js/core/i18n/en.js');
const { ar } = await import('../js/core/i18n/ar.js');

/** One past what this build reads: derived, so a bump does not have to edit it. */
const FUTURE_VERSION = SCHEMA_VERSION + 1;
/** A payload this build cannot read: one schema past it, and real notes in it. */
const FUTURE = JSON.stringify({
  schemaVersion: FUTURE_VERSION,
  appVersion: '9.9.9',
  ayahNotes: { '2:255': 'a note only a newer shell can read' },
  duaJournal: [{ id: 'j1', ts: 1, date: '2026-12-07', text: 'kept', answered: false }],
});
/** Truncated JSON: no shell can read this, whatever version wrote it. */
const CORRUPT = '{"schemaVersion":2,"ayahNotes":{"2:255":"a note';
/** Unparseable AND stamped future: recorded as a parse failure (the ordering). */
const CORRUPT_FUTURE = `{"schemaVersion":${FUTURE_VERSION},"ayahNotes":{"2:255":"a note`;

function reset(payload, { fail = [] } = {}) {
  mem.clear();
  failKeys.clear();
  writes = [];
  if (payload !== undefined) mem.set(STORAGE_KEY, payload);
  for (const key of fail) failKeys.add(key);
  // Test-only: the rescue latch is session-scoped, so each case starts a session.
  store._faultRescued = false;
  store.hydrate();
}

/** One persisted change, flushed synchronously. */
function save() {
  const current = store.getState().settings.language;
  store.dispatch(actions.updateSettings({ language: current === 'ar' ? 'en' : 'ar' }));
  store.flushPersist();
}

describe('the future-payload guard', () => {
  test('a payload from a newer shell makes persistence read-only, and the bytes stay identical', () => {
    reset(FUTURE);
    assert.deepEqual(store.storageFault, {
      cause: 'future',
      stampedVersion: FUTURE_VERSION,
      copyKept: true,
    });

    save();

    assert.equal(mem.get(STORAGE_KEY), FUTURE, 'the stored bytes must not be rewritten');
  });

  test('a future payload boots as a fresh install, so an Arabic device gets Arabic', () => {
    // The payload is unreadable, so nothing is adopted and the boot is a fresh
    // install: it gets the same one-time OS-language courtesy as any other.
    // Without it the strip and the notes page arrive in English to a reader who
    // cannot read them — the case _freshInstall exists to prevent.
    const before = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { languages: ['ar-EG'], language: 'ar-EG' },
    });
    try {
      reset(FUTURE);
      assert.equal(store.getState().settings.language, 'ar', 'the OS language applies once');
      assert.equal(store.storageFault.cause, 'future', 'and the guard is still up');

      save();
      assert.equal(mem.get(STORAGE_KEY), FUTURE, 'and the payload is still read-only');
    } finally {
      if (before) Object.defineProperty(globalThis, 'navigator', before);
      else delete globalThis.navigator;
    }
  });

  test('a hydrate of a future payload writes nothing but the rescue copy', () => {
    // The read-only branch is not the only writer that could exist on this
    // path, so pin the whole path rather than one decision in it: hydrate alone
    // (no dispatch, no flush, no save) must touch the rescue slot and nothing
    // else, and the payload must be byte-identical straight after it.
    reset(FUTURE);
    assert.deepEqual(
      writes,
      [`${FAULT_RESCUE_PREFIX}${FUTURE_VERSION}`],
      'the rescue copy is the only write hydrate makes'
    );
    assert.equal(mem.get(STORAGE_KEY), FUTURE, 'byte-identical straight after hydrate');

    save();
    assert.equal(mem.get(STORAGE_KEY), FUTURE, 'and still identical after a real dispatch');
  });

  test('a rescue copy that cannot be written does not unlock writing', () => {
    reset(FUTURE, { fail: [`${FAULT_RESCUE_PREFIX}${FUTURE_VERSION}`] });
    assert.equal(store.storageFault.cause, 'future');

    save();

    assert.equal(mem.get(STORAGE_KEY), FUTURE, 'the refusal must not depend on the copy');
    assert.equal(loadFaultRescue(FUTURE_VERSION), null, 'the copy really did fail to land');
  });

  test('the rescue copy is written once per session, not once per persist', () => {
    reset(FUTURE);
    const rescueWrites = () =>
      writes.filter((k) => k === `${FAULT_RESCUE_PREFIX}${FUTURE_VERSION}`).length;
    assert.equal(rescueWrites(), 1, 'hydrate keeps one copy');

    store.hydrate();
    assert.equal(rescueWrites(), 1, 'a re-hydrate must not write a second copy');

    save();
    save();

    assert.equal(rescueWrites(), 1, 'a save must not rewrite the copy');
    assert.equal(
      loadFaultRescue(FUTURE_VERSION),
      FUTURE,
      'and the copy is the exact original bytes'
    );
  });

  test('bytes that will not parse are rescued, and the app saves again', () => {
    reset(CORRUPT);
    assert.deepEqual(store.storageFault, {
      cause: 'parse',
      stampedVersion: null,
      copyKept: true,
    });
    assert.equal(loadFaultRescue(null), CORRUPT, 'the exact bytes are kept');

    save();

    assert.notEqual(mem.get(STORAGE_KEY), CORRUPT, 'a fresh install must be able to save');
    assert.equal(loadFaultRescue(null), CORRUPT, 'and the copy still holds the original');
  });

  test('unparseable and stamped future is a parse failure', () => {
    reset(CORRUPT_FUTURE);
    assert.equal(store.storageFault.cause, 'parse');
    assert.equal(loadFaultRescue(null), CORRUPT_FUTURE);
    assert.equal(loadFaultRescue(FUTURE_VERSION), null, 'nothing is filed under the future slot');
  });

  test('the reset the app calls sweeps the rescue slot', async () => {
    // Not store.clearAllRecoveries(): nothing in the app calls that on a reset,
    // and a test that exercises a method no path reaches proves a function
    // works, not that the reader's reset does anything.
    reset(FUTURE);
    assert.equal(loadFaultRescue(FUTURE_VERSION), FUTURE);

    await wipeAppDataForReset();

    assert.equal(loadFaultRescue(FUTURE_VERSION), null, 'a reset means reset');
    assert.equal(mem.get(STORAGE_KEY), undefined, 'and the payload goes with it');
  });

  test('a copy that could not be kept says so, and the notice has no second half', () => {
    // The one case where nothing of the old notes remains must not be described
    // with the sentence that promises a copy.
    reset(CORRUPT, { fail: [`${FAULT_RESCUE_PREFIX}parse`] });
    assert.equal(store.storageFault.cause, 'parse');
    assert.equal(store.storageFault.copyKept, false);
    assert.equal(loadFaultRescue(null), null);

    assert.match(en['stale.parseBodyNoCopy'], /wasn't room/);
    assert.doesNotMatch(en['stale.parseBodyNoCopy'], /copy has been kept/i);
    assert.notEqual(ar['stale.parseBodyNoCopy'], ar['stale.parseBody']);
  });

  test('a readable payload leaves no fault behind', () => {
    reset(JSON.stringify({ schemaVersion: 2, appVersion: '5.17.239', ayahNotes: { '1:1': 'ok' } }));
    assert.equal(store.storageFault, null);
    assert.equal(store.getState().ayahNotes['1:1'], 'ok');
  });
});

describe('the guard speaks in both languages', () => {
  const keys = [
    'stale.futureBody',
    'stale.parseBody',
    'stale.parseBodyNoCopy',
    'stale.futureNoUpdate',
    'stale.futureUpdatePending',
    'notes.futureTitle',
    'notes.futureHint',
    'settings.resetConfirmFuture',
    'settings.resetConfirmFutureFinal',
    'settings.resetFutureErase',
  ];

  test('every new string exists in en and ar', () => {
    for (const key of keys) {
      assert.equal(typeof en[key], 'string', `en is missing ${key}`);
      assert.equal(typeof ar[key], 'string', `ar is missing ${key}`);
      assert.ok(en[key].length > 10 && ar[key].length > 10, `${key} is too short to be a sentence`);
    }
  });

  test('the update handshake is the bare string sw.js listens for', async () => {
    // The message shape is the whole contract between the strip and the worker.
    // sw.js matches a string; anything else falls through its listener and the
    // waiting worker never skips, which reads as a plain reload.
    const fs = await import('node:fs');
    const read = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
    const sw = read('sw.js');
    assert.match(sw, /event\.data === 'SKIP_WAITING'/, 'sw.js must keep listening for the string');

    const staleTab = read('js/app/staleTab.js');
    assert.match(staleTab, /postMessage\('SKIP_WAITING'\)/, 'the strip must post the string');
    assert.doesNotMatch(
      staleTab,
      /type: 'SKIP_WAITING'/,
      'the object shape is what made the button a plain reload'
    );

    // And nothing else in js/ may reintroduce it.
    const walk = (dir) =>
      fs
        .readdirSync(new URL(`../${dir}/`, import.meta.url), { withFileTypes: true })
        .flatMap((e) => {
          const rel = `${dir}/${e.name}`;
          if (e.isDirectory()) return walk(rel);
          return e.name.endsWith('.js') ? [rel] : [];
        });
    const offenders = walk('js').filter((rel) => /type: 'SKIP_WAITING'/.test(read(rel)));
    assert.deepEqual(offenders, [], 'no module may post SKIP_WAITING as an object');
  });

  test('the Arabic strip keeps the sentence the product decided on', () => {
    assert.ok(ar['stale.futureBody'].includes('ولم يحفظ التطبيق شيئًا فوقها'));
  });

  test('neither parse sentence tells the reader to update', () => {
    // The future case is fixable by updating; the parse case is not, and an
    // instruction that cannot help is worse than no instruction.
    for (const key of ['stale.parseBody', 'stale.parseBodyNoCopy']) {
      assert.ok(!/update/i.test(en[key]), `en ${key}`);
      assert.ok(!/تحديث|حدّث/.test(ar[key]), `ar ${key}`);
    }
  });

  // (v5.17.242) The bump has a promise and a cost, and the promise is the one
  // that can lose a reader's notes: every payload already on disk is stamped 2.
  test('the stamp moved to 3, one past the 2 every existing payload carries', () => {
    assert.equal(SCHEMA_VERSION, 3, 'a bump is a decision, not a drift');
  });

  test('a payload stamped by the previous schema still hydrates, notes and all', () => {
    // The 2 is a literal on purpose. It is what every payload on disk today
    // carries, so it must not move with SCHEMA_VERSION: if the stamp ever
    // lands BELOW the payloads in the wild, this test has to go red rather
    // than follow the constant down and stay green.
    reset(
      JSON.stringify({
        schemaVersion: 2,
        ayahNotes: { '2:255': 'a note from the older shell' },
      })
    );
    assert.equal(store.storageFault, null, 'an older payload is not a fault');
    assert.equal(store.getState().ayahNotes?.['2:255'], 'a note from the older shell');

    save();

    assert.equal(
      JSON.parse(mem.get(STORAGE_KEY)).schemaVersion,
      SCHEMA_VERSION,
      'the next save re-stamps it forward'
    );
  });
});
