import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  ADHAN_MOSHAF_ID,
  enforceAudioCacheCap,
  planCacheEviction,
} from '../js/services/audioStore.js';

/**
 * A cap nobody set is not a policy.
 *
 * The audio cache used to fall back to 200 MiB whenever no budget was stored,
 * applied at boot - so a reader who never touched the slider had his downloads
 * deleted, oldest first, at a number he never chose. The cap is now null until
 * he sets one, and eviction without a cap happens only when the DEVICE reports
 * it is short, against a fraction of the quota it reports.
 *
 * The two cases that matter most are the last two: an unreadable device evicts
 * nothing, and user recordings still never evict.
 */
const rows = (n, each = 10 * 1024 * 1024) =>
  Array.from({ length: n }, (_, i) => ({ key: `k${i}`, moshafId: 'm', bytes: each, ts: i }));
const deps = (list, removed) => ({
  list: async () => list,
  remove: async (key) => removed.push(key),
});

describe('no budget set', () => {
  test('a device with room keeps everything', async () => {
    const removed = [];
    const out = await enforceAudioCacheCap({
      ...deps(rows(10), removed),
      cap: null,
      estimate: async () => ({ usage: 100, quota: 1000 }),
    });
    assert.deepEqual(out, []);
    assert.deepEqual(removed, []);
  });

  test('a device below the free-quota floor drops the oldest until it clears', async () => {
    const removed = [];
    // 10 x 10 MiB = 100 MiB used; quota 100 MiB, floor 5% = 5 MiB, free 0.
    const out = await enforceAudioCacheCap({
      ...deps(rows(10), removed),
      cap: null,
      estimate: async () => ({ usage: 100 * 1024 * 1024, quota: 100 * 1024 * 1024 }),
    });
    assert.ok(out.length > 0, 'something had to go');
    assert.equal(out[0], 'k0', 'oldest first');
    assert.ok(removed.length === out.length);
  });

  test('a device that will not report a quota evicts nothing', async () => {
    const removed = [];
    const out = await enforceAudioCacheCap({
      ...deps(rows(10), removed),
      cap: null,
      estimate: async () => null,
    });
    assert.deepEqual(out, []);
    assert.deepEqual(removed, []);
  });

  test('user recordings are never evicted, cap or no cap', () => {
    const withAdhan = [
      ...rows(3),
      { key: 'adhan:mine', moshafId: ADHAN_MOSHAF_ID, bytes: 50 * 1024 * 1024, ts: 0 },
    ];
    const drop = planCacheEviction(withAdhan, 1);
    assert.ok(!drop.includes('adhan:mine'), 'a recording the reader made is not cache');
  });
});

describe('a budget the reader set still holds', () => {
  test('evicts to the cap, oldest first', async () => {
    const removed = [];
    const out = await enforceAudioCacheCap({
      ...deps(rows(10), removed),
      cap: 30 * 1024 * 1024,
      estimate: async () => ({ usage: 0, quota: 1e12 }),
    });
    assert.equal(out.length, 7);
    assert.equal(out[0], 'k0');
  });
});
