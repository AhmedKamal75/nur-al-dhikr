/**
 * tests/cross-tab.test.js — (v5.17.226, C41) two tabs, one snapshot.
 *
 * The failure this covers is silent: the whole persisted app is one
 * localStorage key, so a second tab's write replaces the first tab's notes,
 * journal and hifz records with no error anywhere. These tests pin the
 * halves of the fix against the real modules:
 *   1. detection — a storage event for that key marks this tab stale, once;
 *   2. preservation — while stale, the store's saves go to THIS TAB's
 *      recovery copy and never to the shared snapshot;
 *   3. no clobbering — two stale tabs keep two copies, and discarding one
 *      leaves the other (the single-slot bug this replaced);
 *   4. recovery — restoring adopts one copy, writes it to the shared
 *      snapshot and clears that copy; the banner copy exists in EN and AR.
 */
// FIRST, before anything imports storage.js: these tests are about what happens
// when a real disk is there, and storage.js decides that at import time.
import './_localStorage-stub.js';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { initCrossTab, isForeignWrite } from '../js/core/crossTab.js';
import { staleBannerHTML } from '../js/ui/staleBanner.js';
import { actions, store } from '../js/core/state.js';
import {
  clearAllRecoveries,
  lastWrittenSnapshot,
  loadRecoveryCopies,
  loadState,
  RECOVERY_INDEX_KEY,
  RECOVERY_PREFIX,
  saveRecovery,
  saveState,
} from '../js/core/storage.js';
import { wipeAppDataForReset } from '../js/app/drawer.js';
import { pickPersisted } from '../js/core/state/initial.js';

const KEY = 'nurAlDhikr:v2:state';

/** A window stand-in that records listeners and can dispatch an event. */
function fakeWindow() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    emit(type, event) {
      for (const fn of listeners.get(type) || []) fn(event);
    },
    count(type) {
      return listeners.get(type)?.size || 0;
    },
  };
}

const copyIds = () => loadRecoveryCopies().map((c) => c.id);
const copyOf = (id) => loadRecoveryCopies().find((c) => c.id === id);

describe('crossTab detection', () => {
  test('only a write to the shared snapshot counts', () => {
    assert.equal(isForeignWrite({ key: KEY }), true, 'the shared key is a foreign write');
    assert.equal(isForeignWrite({ key: 'nurAlDhikr:v2:other' }), false, 'another key is not');
    assert.equal(isForeignWrite({ key: null }), true, 'a clear from another tab is a change');
    assert.equal(isForeignWrite(null), false, 'no event, nothing to do');
    assert.equal(
      isForeignWrite({ key: KEY, storageArea: {} }, { area: {} }),
      false,
      'a different storage area (sessionStorage) is not the shared snapshot'
    );
  });

  test('the first foreign write marks the tab stale, later ones are ignored', () => {
    const win = fakeWindow();
    let calls = 0;
    const detach = initCrossTab({ win, onStale: () => (calls += 1) });
    win.emit('storage', { key: 'unrelated' });
    assert.equal(calls, 0, 'an unrelated key never marks the tab stale');
    win.emit('storage', { key: KEY });
    win.emit('storage', { key: KEY });
    win.emit('storage', { key: null });
    assert.equal(calls, 1, 'the banner is shown once, not once per write');
    detach();
    assert.equal(win.count('storage'), 0, 'detach removes the listener');
    win.emit('storage', { key: KEY });
    assert.equal(calls, 1, 'nothing fires after detach');
  });

  test('a window without addEventListener is a no-op, not a throw', () => {
    assert.doesNotThrow(() => initCrossTab({ win: {}, onStale: () => {} }));
    assert.doesNotThrow(() => initCrossTab({ win: null, onStale: () => {} }));
  });

  test('a write that lands before the listener is attached is still caught', () => {
    // The window between hydrate and addEventListener is real: a tab booting
    // while another tab writes never receives that event. Comparing the
    // snapshot it hydrated against the one on disk closes it.
    let raw = 'v1';
    const win = {
      addEventListener: () => {},
      removeEventListener: () => {},
      localStorage: { getItem: (k) => (k === KEY ? raw : null) },
    };
    let fired = 0;
    const onStale = () => {
      fired += 1;
    };
    initCrossTab({ win, baseline: 'v1', onStale });
    assert.equal(fired, 0, 'nothing changed: no false alarm on a normal boot');

    raw = 'v2';
    initCrossTab({ win, baseline: 'v1', onStale });
    assert.equal(fired, 1, 'the snapshot changed under it: it is stale');

    fired = 0;
    initCrossTab({ win, onStale });
    assert.equal(fired, 0, 'no baseline means no check, as before');

    // The caller can rule out its own boot-time writes: this tab dispatches
    // while it boots (library index, dangling-ref prune), which changes the
    // stored string without another tab being open.
    fired = 0;
    initCrossTab({ win, baseline: 'v1', isForeign: () => false, onStale });
    assert.equal(fired, 0, 'a change this tab made itself is not another tab');
    initCrossTab({ win, baseline: 'v1', isForeign: () => true, onStale });
    assert.equal(fired, 1, 'and a real foreign change still counts');
  });

  test('a snapshot is foreign only when it holds what this tab does not', () => {
    // The decision behind the boot window. A tab's own dispatch during boot
    // must not read as another tab, or a single-tab reader gets a false
    // "changed in another tab" and stops writing the shared snapshot.
    // No persist here: the shared snapshot must stay untouched for the
    // tests that assert a stale tab never wrote it.
    const own = JSON.stringify(pickPersisted(store.getState()));

    assert.equal(store.isForeignSnapshot(own), false, 'this tab’s own write');
    const other = JSON.stringify({
      ...pickPersisted(store.getState()),
      favorites: ['something-this-tab-does-not-have'],
    });
    assert.equal(store.isForeignSnapshot(other), true, 'a snapshot holding more than this tab');
    assert.equal(store.isForeignSnapshot(null), true, 'a snapshot removed under it');
    assert.equal(store.isForeignSnapshot('not json'), true, 'an unreadable snapshot');
  });
});

describe('a stale tab never overwrites the newer snapshot', () => {
  test('saves go to this tab’s own copy, and restoring moves them back', () => {
    clearAllRecoveries();
    assert.equal(store.isStale(), false, 'a fresh page is not stale');

    assert.equal(store.markStale(), true, 'the first foreign write marks it stale');
    assert.equal(store.markStale(), false, 'and only the first');
    assert.equal(store.isStale(), true);

    // What the reader does after the banner: keep working. This is a
    // persisted slice, so it is exactly the kind of edit that used to be
    // written over the other tab's newer snapshot.
    store.dispatch(actions.updateSettings({ fontScale: 1.15 }));
    store.flushPersist();

    const shared = loadState();
    assert.equal(
      shared.success && shared.value,
      null,
      'the shared snapshot was not touched by the stale tab'
    );
    const copies = loadRecoveryCopies();
    assert.equal(copies.length, 1, 'one copy, for this tab');
    assert.equal(copies[0].state.settings?.fontScale, 1.15, 'the post-banner work is in the copy');
    const id = copies[0].id;

    // Reload-equivalent: the reader is offered the copy and takes it.
    assert.deepEqual(
      store.restoreRecovery(id),
      { restored: true, replaced: false, saved: true },
      'restore adopts the copy'
    );
    assert.equal(store.isStale(), false, 'the tab is no longer stale after a restore');
    assert.equal(store.getState().settings.fontScale, 1.15, 'the restored work is live state');
    assert.equal(
      loadState().value?.settings?.fontScale,
      1.15,
      'and it was written to the shared snapshot'
    );
    assert.deepEqual(copyIds(), [], 'the copy is cleared once restored');

    store.dispatch(actions.updateSettings({ fontScale: 1 }));
    store.flushPersist();
  });

  test('two stale tabs keep two copies: one discard never erases the other', () => {
    clearAllRecoveries();
    // Two tabs that both went stale and both kept working.
    saveRecovery('tabA', { schemaVersion: 2, settings: { fontScale: 1.05 } });
    saveRecovery('tabB', { schemaVersion: 2, settings: { fontScale: 1.3 } });
    assert.deepEqual(copyIds().sort(), ['tabA', 'tabB'], 'both copies exist side by side');
    assert.equal(copyOf('tabA').state.settings.fontScale, 1.05, 'A keeps its own work');
    assert.equal(copyOf('tabB').state.settings.fontScale, 1.3, 'B keeps its own work');

    assert.equal(store.discardRecovery('tabA'), true, 'discarding A');
    assert.deepEqual(copyIds(), ['tabB'], 'B is untouched by A’s discard');
    assert.equal(copyOf('tabB').state.settings.fontScale, 1.3, 'and still holds B’s work');
    clearAllRecoveries();
  });

  test('restoring an older copy keeps what it replaces', async () => {
    clearAllRecoveries();
    // A copy from before the other tab's write, then a newer shared snapshot.
    saveRecovery('older', { schemaVersion: 2, settings: { fontScale: 1.05 } });
    await new Promise((r) => setTimeout(r, 5));
    saveState({ schemaVersion: 2, settings: { fontScale: 1.3 } });
    await new Promise((r) => setTimeout(r, 5));

    const result = store.restoreRecovery('older');
    assert.equal(result.restored, true, 'the copy is adopted');
    assert.equal(result.replaced, true, 'the snapshot holds work this copy lacks');
    assert.equal(store.getState().settings.fontScale, 1.05, 'the copy is live now');
    const kept = loadRecoveryCopies().filter((c) => c.id.startsWith('keep-'));
    assert.equal(kept.length, 1, 'what it replaced is kept as a copy, not destroyed');
    assert.equal(kept[0].state.settings?.fontScale, 1.3, 'and it holds the newer live work');
    clearAllRecoveries();
    store.dispatch(actions.updateSettings({ fontScale: 1 }));
    store.flushPersist();
  });

  test('the other tab’s snapshot is kept even when the copy is the newer one', async () => {
    clearAllRecoveries();
    // The ORDINARY order: another tab writes first (that is what makes the
    // other tabs stale), then each stale tab writes its own copy after it. So
    // the copy is newer than the snapshot it is about to replace — a clock
    // comparison would keep nothing and lose the other tab's saved work.
    saveState({ schemaVersion: 2, settings: { fontScale: 1.05, themeMode: 'dark' } });
    await new Promise((r) => setTimeout(r, 5));
    saveRecovery('tabA', { schemaVersion: 2, settings: { fontScale: 1.2 } });
    await new Promise((r) => setTimeout(r, 5));
    saveRecovery('tabB', { schemaVersion: 2, settings: { fontScale: 1.4 } });
    await new Promise((r) => setTimeout(r, 5));

    assert.equal(loadRecoveryCopies()[0].id, 'tabB', 'the newest copy is offered first');
    const result = store.restoreRecovery('tabB');
    assert.equal(result.restored, true);
    assert.equal(result.replaced, true, 'the snapshot holds work this copy lacks');
    assert.equal(store.getState().settings.fontScale, 1.4, 'the copy is live now');
    const kept = loadRecoveryCopies().filter((c) => c.id.startsWith('keep-'));
    assert.equal(kept.length, 1, 'the other tab’s saved work is kept, not overwritten');
    assert.equal(kept[0].state.settings?.fontScale, 1.05, 'and it is exactly that snapshot');
    assert.equal(kept[0].state.settings?.themeMode, 'dark', 'with everything else it held');
    clearAllRecoveries();
    store.dispatch(actions.updateSettings({ fontScale: 1, themeMode: 'light' }));
    store.flushPersist();
  });

  test('a restore of an identical snapshot keeps nothing', () => {
    clearAllRecoveries();
    const snap = { schemaVersion: 2, settings: { fontScale: 1.25 } };
    saveState(snap);
    saveRecovery('same', snap);
    const result = store.restoreRecovery('same');
    assert.equal(result.restored, true);
    assert.equal(result.replaced, false, 'nothing differs, so nothing is kept');
    assert.deepEqual(
      loadRecoveryCopies().filter((c) => c.id.startsWith('keep-')),
      [],
      'no noise copy for a restore that replaces nothing'
    );
    clearAllRecoveries();
    store.dispatch(actions.updateSettings({ fontScale: 1 }));
    store.flushPersist();
  });

  test('a second restore does not destroy the first one’s result', async () => {
    clearAllRecoveries();
    saveRecovery('older', { schemaVersion: 2, settings: { fontScale: 1.05 } });
    await new Promise((r) => setTimeout(r, 5));
    saveRecovery('newer', { schemaVersion: 2, settings: { fontScale: 1.4 } });
    await new Promise((r) => setTimeout(r, 5));
    saveState({ schemaVersion: 2, settings: { fontScale: 1.9 } });

    assert.equal(store.restoreRecovery('older').restored, true);
    assert.equal(store.getState().settings.fontScale, 1.05, 'the first restore is live');
    const second = store.restoreRecovery('newer');
    assert.equal(second.restored, true);
    assert.equal(second.replaced, true, 'it replaces the first restore’s write');
    assert.equal(store.getState().settings.fontScale, 1.4, 'the second copy is live now');
    const kept = loadRecoveryCopies().filter((c) => c.id.startsWith('keep-'));
    assert.deepEqual(
      kept.map((c) => c.state.settings?.fontScale).sort(),
      [1.05, 1.9],
      'both the first restore and the newer shared snapshot are still recoverable'
    );
    clearAllRecoveries();
    store.dispatch(actions.updateSettings({ fontScale: 1 }));
    store.flushPersist();
  });

  test('a reset sweeps every recovery key, index included', async () => {
    const disk = new Map();
    const realLS = globalThis.localStorage;
    globalThis.localStorage = {
      get length() {
        return disk.size;
      },
      key: (i) => [...disk.keys()][i] ?? null,
      getItem: (k) => (disk.has(k) ? disk.get(k) : null),
      setItem: (k, v) => disk.set(k, String(v)),
      removeItem: (k) => disk.delete(k),
    };
    try {
      // Real key shapes, exactly as two stale tabs leave them.
      disk.set(`${KEY}:recovery:tabone`, '{}');
      disk.set(`${KEY}:recovery:tabtwo`, '{}');
      disk.set(`${KEY}:recovery-index`, '{"tabone":1,"tabtwo":2}');
      disk.set(KEY, '{}');
      const result = await wipeAppDataForReset();
      assert.deepEqual([...disk.keys()], [], 'no recovery copy and no index survives a reset');
      assert.ok(
        result.localRemoved.includes(`${KEY}:recovery:tabone`),
        'and the sweep reports what it removed'
      );
    } finally {
      if (realLS === undefined) delete globalThis.localStorage;
      else globalThis.localStorage = realLS;
    }
  });

  test('the index and the copies live under their own keys', () => {
    assert.equal(RECOVERY_PREFIX, `${KEY}:recovery:`);
    assert.equal(RECOVERY_INDEX_KEY, `${KEY}:recovery-index`);
    clearAllRecoveries();
    saveRecovery('tabC', { schemaVersion: 2 });
    assert.deepEqual(copyIds(), ['tabC']);
    clearAllRecoveries();
    assert.deepEqual(copyIds(), [], 'a reset clears every copy');
  });

  test('a reset drops the copies too, so none is offered back', () => {
    saveRecovery('tabD', { schemaVersion: 2, settings: { fontScale: 1.2 } });
    assert.deepEqual(copyIds(), ['tabD']);
    store.clearAllRecoveries();
    assert.deepEqual(copyIds(), [], 'reset means reset');
  });
});

describe('the banner copy, in both languages', () => {
  test('EN: one honest line, Reload and Hide', () => {
    const html = staleBannerHTML({ mode: 'stale', lang: 'en' });
    assert.match(html, /changed in another tab/i);
    assert.match(html, /not saved to the shared data/i);
    assert.match(html, /data-stale-action="reload"/);
    assert.match(html, /data-stale-action="hide"/);
    assert.match(html, />Reload</);
  });

  test('AR: the same line in Arabic, no English left in it', () => {
    const html = staleBannerHTML({ mode: 'stale', lang: 'ar' });
    assert.match(html, /تبويب آخر/);
    assert.match(html, /البيانات المشتركة/);
    assert.doesNotMatch(html, /another tab/i);
    assert.match(html, /data-stale-action="reload"/);
  });

  test('compact keeps saying work is not being saved, and cannot be hidden again', () => {
    const html = staleBannerHTML({ mode: 'compact', lang: 'en' });
    assert.match(html, /not saved to the shared data/i);
    assert.doesNotMatch(html, /data-stale-action="hide"/, 'hiding twice would hide the fact');
    assert.match(html, /data-stale-action="reload"/);
  });

  test('failed says nothing is saved anywhere and offers no reload', () => {
    const en = staleBannerHTML({ mode: 'failed', lang: 'en' });
    assert.match(en, /not even the separate copy/i);
    assert.match(en, /keep this tab open/i);
    assert.doesNotMatch(en, /data-stale-action="reload"/, 'a reload would lose the work');
    assert.doesNotMatch(en, /data-stale-action="hide"/);
    const ar = staleBannerHTML({ mode: 'failed', lang: 'ar' });
    assert.match(ar, /الذاكرة ممتلئة/);
    assert.doesNotMatch(ar, /not even the separate copy/i);
  });

  test('recovery offers Restore and Discard, and counts the copies still waiting', () => {
    const en = staleBannerHTML({ mode: 'recovery', lang: 'en' });
    assert.match(en, /data-stale-action="restore"/);
    assert.match(en, /data-stale-action="discard"/);
    assert.match(en, /not saved here/i);
    const more = staleBannerHTML({ mode: 'recovery', lang: 'en', more: 2 });
    assert.match(more, /2 more copies from another tab/);
    const ar = staleBannerHTML({ mode: 'recovery', lang: 'ar' });
    assert.match(ar, /استعادة/);
    assert.match(ar, /تجاهل/);
    assert.doesNotMatch(ar, /not saved here/i);
  });
});

// Last on purpose: this writes the shared snapshot, and the tests above assert
// a stale tab never touched it.
test('the snapshot this tab wrote itself is remembered', () => {
  saveState({ schemaVersion: 2, settings: { fontScale: 1.05 } });
  const mine = lastWrittenSnapshot();
  assert.equal(
    mine,
    JSON.stringify({ schemaVersion: 2, settings: { fontScale: 1.05 } }),
    'the exact raw string this tab wrote'
  );
  saveState({ schemaVersion: 2, settings: { fontScale: 1.1 } });
  assert.notEqual(lastWrittenSnapshot(), mine, 'the newest own write is the one remembered');
});
