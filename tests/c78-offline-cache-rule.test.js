/**
 * tests/c78-offline-cache-rule.test.js — C78.
 *
 * Three places decide what counts as a data cache. After 5.17.285 they share one
 * rule in app/dataCache.js, except the function that decides whether to warn the
 * reader before destroying their files, which kept its own unanchored copy. A
 * name the clear would not delete could therefore ask for a confirmation about
 * files the clear could not touch, and a name the clear would delete could be
 * missed.
 *
 * The second case: a failed post-clear check sets the unknown flag, and a later
 * successful probe must clear it - including when the probe returns the very
 * measurement already held, where the reducer's early return used to leave the
 * flag standing.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { store, actions } from '../js/core/state.js';
import { downloadedTextPresent } from '../js/app/handlers/offline.js';
import { dataCacheName } from './helpers/dataCacheName.mjs';

function stubCaches(map) {
  globalThis.caches = {
    keys: async () => Object.keys(map),
    open: async (key) => ({ keys: async () => (map[key] || []).map((url) => ({ url })) }),
    delete: async () => true,
  };
}

test('the warning uses the same cache rule as the clear', async () => {
  stubCaches({ [dataCacheName()]: ['data/quran/1.json'] });
  assert.equal(await downloadedTextPresent(), true, "the app's own data cache counts");

  // The app's rule is anchored at the front. This name ends in `-data` and
  // carries the app's prefix inside it, but is not a name the clear would ever
  // delete, so the warning must not claim there is something to lose. The old
  // unanchored copy matched it; the shared rule does not.
  stubCaches({ [`x${dataCacheName()}`]: ['data/quran/1.json'] });
  assert.equal(
    await downloadedTextPresent(),
    false,
    'a cache outside the app prefix is not study text the clear would remove'
  );

  stubCaches({ 'nur-al-dhikr-audio': ['a.mp3'] });
  assert.equal(await downloadedTextPresent(), false, 'audio is not study text');

  delete globalThis.caches;
  assert.equal(await downloadedTextPresent(), null, 'no Cache API is unknown, not empty');
});

test('a successful probe clears the unknown flag even when the answer is unchanged', () => {
  const probe = { quran: { present: 2, total: 2 } };
  store.dispatch(actions.setOfflineProbe(probe));
  store.dispatch(actions.setOfflineProbeUnknown(true));
  assert.equal(store.getState().offlineProbeUnknown, true, 'the fixture really is unknown');

  store.dispatch(actions.setOfflineProbe(probe));
  assert.equal(
    store.getState().offlineProbeUnknown,
    false,
    'the check answered, so the unknown badge may not stand'
  );
});
