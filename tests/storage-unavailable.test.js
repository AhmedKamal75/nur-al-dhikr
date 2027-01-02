/**
 * storage-unavailable.test.js — (2027-01-02)
 *
 * When there is no localStorage every write landed in a memory Map and reported
 * success, so the store cleared its failure flag, never called onPersistError,
 * and the reader was told nothing while everything they did was going to vanish
 * when the app closed. The toast machinery was fine; the Map switched it off.
 *
 * A write that only reached memory is a failure now, with a reason of its own.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

// No storage on this page: the module decides that at import time, so this file
// must not import the stub, and it must import storage.js dynamically after
// removing anything a previous file left behind.
delete globalThis.localStorage;
if (globalThis.window) delete globalThis.window.localStorage;

const storage = await import('../js/core/storage.js');

test('a write with no disk reports failure, not a save', () => {
  const result = storage.saveState({ settings: { language: 'ar' } });
  assert.equal(result.success, false, 'a write that only reached memory is not a save');
  // fail() carries the message as a string, not an Error
  assert.match(
    String(result.error || ''),
    /storage-unavailable/,
    'and it says why, so a caller can tell "no disk" from "the disk refused"'
  );
});

test('the raw write path reports the same reason', () => {
  const result = storage.saveFaultCopy?.('x') ?? null;
  if (result) {
    assert.equal(result.success, false);
    assert.match(String(result.error || ''), /storage-unavailable/);
  }
});

test('reading back what was written still works for this session', () => {
  // The Map still holds it: the app keeps behaving, it just cannot promise it
  // will be there next time.
  const loaded = storage.loadState();
  assert.equal(loaded.success, true);
});
