/**
 * tests/cross-tab.test.js — (v5.17.226, C41) two tabs, one snapshot.
 *
 * The failure this covers is silent: the whole persisted app is one
 * localStorage key, so a second tab's write replaces the first tab's notes,
 * journal and hifz records with no error anywhere. These tests pin the three
 * halves of the fix against the real modules:
 *   1. detection — a storage event for that key marks this tab stale, once;
 *   2. preservation — while stale, the store's saves go to the recovery copy
 *      and never to the shared snapshot;
 *   3. recovery — restoring adopts the copy, writes it to the shared
 *      snapshot and clears the copy; the banner copy exists in EN and AR.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { initCrossTab, isForeignWrite } from '../js/core/crossTab.js';
import { staleBannerHTML } from '../js/ui/staleBanner.js';
import { actions, store } from '../js/core/state.js';
import { clearRecovery, loadRecovery, loadState, RECOVERY_KEY } from '../js/core/storage.js';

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
});

describe('a stale tab never overwrites the newer snapshot', () => {
  test('saves go to the recovery copy, and restoring moves them back', () => {
    clearRecovery();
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
    const recovery = loadRecovery();
    assert.ok(recovery.success, 'the recovery copy was written');
    assert.equal(
      recovery.value.settings?.fontScale,
      1.15,
      'the post-banner work is in the recovery copy'
    );

    // Reload-equivalent: the reader is offered the copy and takes it.
    assert.equal(store.restoreFromRecovery(), true, 'restore adopts the copy');
    assert.equal(store.isStale(), false, 'the tab is no longer stale after a restore');
    assert.equal(store.getState().settings.fontScale, 1.15, 'the restored work is live state');
    assert.equal(
      loadState().value?.settings?.fontScale,
      1.15,
      'and it was written to the shared snapshot'
    );
    const after = loadRecovery();
    assert.equal(after.success && after.value, null, 'the copy is cleared once restored');

    store.dispatch(actions.updateSettings({ fontScale: 1 }));
    store.flushPersist();
  });

  test('discarding drops the copy without touching the shared snapshot', () => {
    clearRecovery();
    store.markStale();
    store.dispatch(actions.updateSettings({ fontScale: 1.3 }));
    store.flushPersist();
    assert.ok(loadRecovery().value, 'a copy exists to discard');
    assert.equal(store.discardRecovery(), true);
    assert.equal(loadRecovery().value, null, 'the copy is gone');
    // Leave the tab fresh for any later test in this file (a new page is
    // never stale): the restore path is the only way back, so use it.
    store.dispatch(actions.updateSettings({ fontScale: 1.3 }));
    store.flushPersist();
    assert.equal(store.restoreFromRecovery(), true);
    assert.equal(store.isStale(), false);
    store.dispatch(actions.updateSettings({ fontScale: 1 }));
    store.flushPersist();
  });

  test('the recovery key is its own key, never the shared one', () => {
    assert.equal(RECOVERY_KEY, `${KEY}:recovery`);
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

  test('recovery offers Restore and Discard in both languages', () => {
    const en = staleBannerHTML({ mode: 'recovery', lang: 'en' });
    assert.match(en, /data-stale-action="restore"/);
    assert.match(en, /data-stale-action="discard"/);
    assert.match(en, /not saved here/i);
    const ar = staleBannerHTML({ mode: 'recovery', lang: 'ar' });
    assert.match(ar, /استعادة/);
    assert.match(ar, /تجاهل/);
    assert.doesNotMatch(ar, /not saved here/i);
  });
});
