/**
 * (v5.17.219, C36) palette typing controller: a burst runs one search, a
 * stale run is dropped, Enter flushes, IME composition is never debounced,
 * aria-busy follows the pending search, and the palette is wired to it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPaletteTyping, PALETTE_DEBOUNCE_MS } from '../js/app/paletteTyping.js';

function fixture() {
  let runs = 0;
  const busy = [];
  const timers = new Map();
  let id = 0;
  const typing = createPaletteTyping({
    run: () => runs++,
    setBusy: (b) => busy.push(b),
    schedule: (fn, ms) => {
      timers.set(++id, { fn, ms });
      return id;
    },
    cancel: (h) => timers.delete(h),
  });
  const fire = () => {
    for (const [h, t] of [...timers]) {
      timers.delete(h);
      t.fn();
    }
  };
  return { typing, busy, timers, fire, runs: () => runs };
}

test('a typing burst runs exactly one search, after the debounce', () => {
  const f = fixture();
  f.typing.input();
  f.typing.input();
  f.typing.input();
  assert.equal(f.runs(), 0, 'nothing runs on the keystroke path');
  assert.equal(f.timers.size, 1, 'one live timer, earlier ones cancelled');
  assert.equal([...f.timers.values()][0].ms, PALETTE_DEBOUNCE_MS);
  assert.equal(PALETTE_DEBOUNCE_MS, 100);
  f.fire();
  assert.equal(f.runs(), 1);
});

test('a stale scheduled run is dropped by the token', () => {
  const f = fixture();
  f.typing.input();
  const stale = [...f.timers.values()][0].fn;
  f.typing.input(); // newer input supersedes; cancel() removed the old timer
  stale(); // a timer that still fires late must do nothing
  assert.equal(f.runs(), 0);
  f.fire();
  assert.equal(f.runs(), 1);
});

test('Enter flushes a pending search now, and does nothing when idle', () => {
  const f = fixture();
  f.typing.flush();
  assert.equal(f.runs(), 0, 'idle flush is a no-op');
  f.typing.input();
  f.typing.flush();
  assert.equal(f.runs(), 1);
  assert.equal(f.timers.size, 0, 'the pending timer is cancelled');
  f.fire();
  assert.equal(f.runs(), 1, 'no second search later');
});

test('composition is never debounced and ends with a search', () => {
  const f = fixture();
  f.typing.compositionStart();
  f.typing.input();
  assert.equal(f.runs(), 1, 'mid-composition input runs immediately');
  assert.equal(f.timers.size, 0);
  f.typing.input();
  assert.equal(f.runs(), 2);
  f.typing.compositionEnd();
  assert.equal(f.runs(), 3, 'compositionend lands the final text');
  f.typing.input();
  assert.equal(f.runs(), 3, 'debounce is back after composition');
  assert.equal(f.timers.size, 1);
});

test('aria-busy is set while pending and cleared on run, flush and stop', () => {
  const f = fixture();
  f.typing.input();
  assert.deepEqual(f.busy, [true]);
  assert.equal(f.typing.isPending(), true);
  f.fire();
  assert.deepEqual(f.busy, [true, false]);
  assert.equal(f.typing.isPending(), false);
  f.typing.input();
  f.typing.stop();
  assert.equal(f.busy.at(-1), false);
  f.fire();
  assert.equal(f.runs(), 1, 'a stopped palette never searches');
});

test('the palette is wired to the controller', () => {
  const src = readFileSync(new URL('../js/app/palette.js', import.meta.url), 'utf8');
  assert.ok(/addEventListener\('input', \(\) => typing\.input\(\)\)/.test(src), 'input debounced');
  assert.ok(/compositionstart', \(\) => typing\.compositionStart\(\)/.test(src));
  assert.ok(/compositionend', \(\) => typing\.compositionEnd\(\)/.test(src));
  assert.ok(/e\.key === 'Enter'\) typing\.flush\(\)/.test(src), 'Enter flushes');
  assert.ok(/typing\.stop\(\);/.test(src), 'close stops');
  assert.ok(/setAttribute\('aria-busy', 'true'\)/.test(src));
  assert.ok(!/addEventListener\('input', updatePalette\)/.test(src), 'no direct sync search');
});
