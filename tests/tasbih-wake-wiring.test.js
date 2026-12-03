/**
 * (v5.17.217, C33) Tasbih keep-screen-on WIRING, planner round 2: the four
 * mutants that survived the first slice lived here — the visibilitychange
 * and pagehide listeners from initTasbihWake, the stopTasbihWake on
 * RESET_ALL/RESTORE_STATE in stateSub, and the syncTasbihWake(state) call
 * that releases the lock on view-leave.
 *
 * Listeners are tested BEHAVIORALLY: this file stubs document/window/
 * navigator before importing the module, fires the captured handlers, and
 * watches the lock through the real store. The stateSub/events wiring is
 * source-pinned, the discipline of listen-all.test.js, because stateSub is
 * DOM-bound past its imports.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/* Stubs must exist before the module (and its controller) is created. */
const listeners = { document: {}, window: {} };
let visibleState = 'visible';
const pending = [];
globalThis.document = {
  get visibilityState() {
    return visibleState;
  },
  addEventListener: (event, fn) => {
    listeners.document[event] = fn;
  },
};
globalThis.window = {
  addEventListener: (event, fn) => {
    listeners.window[event] = fn;
  },
};
Object.defineProperty(globalThis, 'navigator', {
  value: { wakeLock: { request: () => new Promise((resolve) => pending.push(resolve)) } },
  configurable: true,
});

const { store } = await import('../js/core/state.js');
const wake = await import('../js/app/tasbihWakeLock.js');

const grant = () => {
  const fns = [];
  return {
    released: false,
    releases: 0,
    addEventListener: (event, fn) => fns.push(fn),
    release() {
      this.releases++;
      this.released = true;
      fns.forEach((fn) => fn());
    },
  };
};
const flush = () => new Promise((resolve) => setImmediate(resolve));
const readProject = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('init registers visibilitychange + pagehide; hide releases, return re-acquires, pagehide stops', async () => {
  wake.initTasbihWake();
  assert.equal(typeof listeners.document.visibilitychange, 'function');
  assert.equal(typeof listeners.window.pagehide, 'function');

  store.dispatch({ type: 'NAVIGATE', view: 'tasbih' });
  wake.syncTasbihWake(store.getState());
  wake.toggleTasbihWake();
  assert.equal(pending.length, 1);
  const first = grant();
  pending.shift()(first);
  await flush();
  assert.deepEqual(store.getState().tasbihWake, { enabled: true, status: 'active' });

  visibleState = 'hidden';
  listeners.document.visibilitychange();
  assert.equal(first.releases, 1);
  assert.equal(store.getState().tasbihWake.status, 'waiting');

  visibleState = 'visible';
  listeners.document.visibilitychange();
  assert.equal(pending.length, 1, 'returning to a visible tab re-acquires while opted in');
  const second = grant();
  pending.shift()(second);
  await flush();
  assert.equal(store.getState().tasbihWake.status, 'active');

  listeners.window.pagehide();
  assert.equal(second.releases, 1);
  assert.deepEqual(store.getState().tasbihWake, { enabled: false, status: 'off' });
});

test('stateSub stops the tasbih wake lock on RESET_ALL/RESTORE_STATE and syncs it on every change', () => {
  const sub = readProject('js/app/stateSub.js');
  assert.ok(
    /RESET_ALL' \|\| action\?\.type === 'RESTORE_STATE'\) stopTasbihWake\(\);/.test(sub),
    'RESET_ALL/RESTORE_STATE stops the tasbih wake lock'
  );
  const focusSync = sub.indexOf('syncFocusWake(state);');
  const tasbihSync = sub.indexOf('syncTasbihWake(state);');
  assert.ok(tasbihSync > -1, 'stateSub syncs the tasbih wake session on state change');
  assert.ok(focusSync > -1 && tasbihSync > focusSync, 'tasbih sync rides the same wake block');
});

test('boot registers the tasbih wake lifecycle next to the focus one', () => {
  const ev = readProject('js/app/events.js');
  const at = ev.indexOf('initFocusWake();');
  assert.ok(at > -1);
  assert.ok(ev.indexOf('initTasbihWake();') > at, 'initTasbihWake runs at boot');
});
