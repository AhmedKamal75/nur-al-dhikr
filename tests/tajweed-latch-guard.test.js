/**
 * (v5.17.234, C28b) Behaviour test: a tajweed pool fetch that is in flight keeps
 * its latch through store notifications; a stale latch (no fetch) is still cleared.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { store, actions } from '../js/core/state.js';
import { rt } from '../js/app/rt.js';
import * as lazy from '../js/app/lazyData.js';
import { resetStaleFetchGuards } from '../js/app/stateSub.js';

const json = (v) =>
  new Response(JSON.stringify(v), { headers: { 'Content-Type': 'application/json' } });

test('tajweed latch survives guard runs mid-fetch, clears when stale', async () => {
  const realFetch = globalThis.fetch;
  try {
    store.dispatch(actions.resetAll());
    lazy.invalidateLazyFetches();
    rt.tajweedPoolCooldownUntil = 0;
    let release;
    const gate = new Promise((r) => (release = r));
    globalThis.fetch = async () => {
      await gate;
      return json({});
    };
    const run = lazy.ensureTajweedPool(store.getState());
    assert.equal(lazy.isTajweedPoolFetchInFlight(), true);
    assert.equal(rt.tajweedPoolFetchStarted, true);
    for (let i = 0; i < 5; i++) resetStaleFetchGuards(store.getState());
    assert.equal(rt.tajweedPoolFetchStarted, true, 'latch held while fetch in flight');
    release();
    assert.equal(await run, true);
    assert.equal(lazy.isTajweedPoolFetchInFlight(), false);
    // stale: slice gone, nothing in flight -> cleared
    store.dispatch(actions.resetAll());
    rt.tajweedPoolFetchStarted = true;
    resetStaleFetchGuards(store.getState());
    assert.equal(rt.tajweedPoolFetchStarted, false, 'stale latch cleared');
  } finally {
    globalThis.fetch = realFetch;
    store.dispatch(actions.resetAll());
  }
});
