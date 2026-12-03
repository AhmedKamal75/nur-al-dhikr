/**
 * (v5.17.217, C33) the Tasbih session-only keep-screen-on switch.
 * The lock mechanics come from the shared pattern (app/focusWakeLock.js);
 * these tests pin what Tasbih adds on top: the view-owned session key,
 * off-by-default with no persistence, acquire/release on toggle and on
 * leaving the view, the honest unsupported line, and re-acquire when the
 * tab comes back while opted in.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFocusWakeLock } from '../js/app/focusWakeLock.js';
import { tasbihWakeSessionKey } from '../js/app/tasbihWakeLock.js';
import { initialState, pickPersisted } from '../js/core/state/initial.js';
import { VIEWS } from '../js/core/config.js';
import { reduceShell } from '../js/core/state/slices/shell.js';

function fixture(supported = true) {
  let visible = true;
  const pending = [],
    statuses = [];
  const owner = createFocusWakeLock({
    request: supported
      ? () => new Promise((resolve, reject) => pending.push({ resolve, reject }))
      : null,
    visible: () => visible,
    publish: (value) => statuses.push(value),
  });
  const grant = () => {
    const listeners = [];
    return {
      released: false,
      releases: 0,
      addEventListener: (event, fn) => listeners.push(fn),
      release() {
        this.releases++;
        this.released = true;
        listeners.forEach((fn) => fn());
      },
    };
  };
  return {
    owner,
    pending,
    statuses,
    grant,
    hide: () => {
      visible = false;
      owner.visibilityChanged();
    },
    show: () => {
      visible = true;
      owner.visibilityChanged();
    },
  };
}
const flush = () => new Promise((resolve) => setImmediate(resolve));

test('session key belongs to the Tasbih view and nothing else', () => {
  const state = initialState();
  assert.equal(tasbihWakeSessionKey({ ...state, activeView: VIEWS.TASBIH }), 'tasbih');
  for (const view of [VIEWS.HOME, VIEWS.FOCUS, VIEWS.QURAN, VIEWS.SETTINGS])
    assert.equal(tasbihWakeSessionKey({ ...state, activeView: view }), null);
  assert.equal(tasbihWakeSessionKey({ ...state, activeView: undefined }), null);
});

test('off by default; toggling acquires; leaving the view releases and forgets the opt-in', async () => {
  const f = fixture();
  f.owner.sync(tasbihWakeSessionKey({ activeView: VIEWS.TASBIH }));
  assert.equal(f.pending.length, 0);
  assert.deepEqual(f.owner.snapshot(), { enabled: false, status: 'off' });
  f.owner.toggle();
  assert.equal(f.owner.snapshot().status, 'requesting');
  const lock = f.grant();
  f.pending[0].resolve(lock);
  await flush();
  assert.equal(f.owner.snapshot().status, 'active');
  // navigating away ends the session: the lock is released and the opt-in is gone
  f.owner.sync(tasbihWakeSessionKey({ activeView: VIEWS.HOME }));
  assert.equal(lock.releases, 1);
  assert.deepEqual(f.owner.snapshot(), { enabled: false, status: 'off' });
  // coming back starts a fresh, OFF session — nothing carries over
  f.owner.sync(tasbihWakeSessionKey({ activeView: VIEWS.TASBIH }));
  assert.equal(f.pending.length, 1);
  assert.equal(f.owner.snapshot().enabled, false);
});

test('unsupported browser gets the honest line and never claims active', () => {
  const f = fixture(false);
  f.owner.sync(tasbihWakeSessionKey({ activeView: VIEWS.TASBIH }));
  f.owner.toggle();
  assert.equal(f.owner.snapshot().enabled, true);
  assert.equal(f.owner.snapshot().status, 'unsupported');
  assert.ok(f.statuses.some((s) => s.status === 'unsupported'));
  assert.ok(!f.statuses.some((s) => s.status === 'active'));
});

test('hidden tab releases; returning re-acquires only while still opted in', async () => {
  const f = fixture();
  f.owner.sync(tasbihWakeSessionKey({ activeView: VIEWS.TASBIH }));
  f.owner.toggle();
  const lock = f.grant();
  f.pending[0].resolve(lock);
  await flush();
  f.hide();
  assert.equal(lock.releases, 1);
  assert.equal(f.owner.snapshot().status, 'waiting');
  f.show();
  assert.equal(f.pending.length, 2);
  const live = f.grant();
  f.pending[1].resolve(live);
  await flush();
  assert.equal(f.owner.snapshot().status, 'active');
  // opted out while hidden: no re-request on return
  const g = fixture();
  g.owner.sync(tasbihWakeSessionKey({ activeView: VIEWS.TASBIH }));
  g.owner.toggle();
  g.pending[0].resolve(g.grant());
  await flush();
  g.hide();
  g.owner.toggle();
  g.show();
  assert.equal(g.pending.length, 1);
});

test('TASBIH_WAKE_STATUS reduces like its Focus twin and rejects unknown statuses', () => {
  const state = initialState();
  const next = reduceShell(state, {
    type: 'TASBIH_WAKE_STATUS',
    value: { enabled: true, status: 'active' },
  });
  assert.deepEqual(next.tasbihWake, { enabled: true, status: 'active' });
  const rejected = reduceShell(next, {
    type: 'TASBIH_WAKE_STATUS',
    value: { enabled: false, status: 'bogus' },
  });
  assert.equal(rejected, next);
});

test('the opt-in is session-only: initial state is off and nothing persists', () => {
  const state = initialState();
  assert.deepEqual(state.tasbihWake, { enabled: false, status: 'off' });
  assert.ok(
    !('tasbihWake' in pickPersisted({ ...state, tasbihWake: { enabled: true, status: 'active' } }))
  );
});
