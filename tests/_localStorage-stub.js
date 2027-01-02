/**
 * tests/_localStorage-stub.js — a localStorage that behaves, for the tests that
 * are about what happens when it is there.
 *
 * storage.js decides at import time whether the disk exists, and it now reports
 * a write that only reached its memory Map as a FAILURE - because a save that
 * will not survive the tab closing is not a save. Tests that exercise cross-tab
 * behaviour are tests about a real disk, so they need one before the module is
 * imported: import this file first and the module sees a working localStorage.
 */
class StorageStub {
  #map = new Map();

  get length() {
    return this.#map.size;
  }

  key(index) {
    return [...this.#map.keys()][index] ?? null;
  }

  getItem(key) {
    return this.#map.has(String(key)) ? this.#map.get(String(key)) : null;
  }

  setItem(key, value) {
    this.#map.set(String(key), String(value));
  }

  removeItem(key) {
    this.#map.delete(String(key));
  }

  clear() {
    this.#map.clear();
  }
}

if (!globalThis.window) globalThis.window = globalThis;
if (!globalThis.window.localStorage) globalThis.window.localStorage = new StorageStub();
if (!globalThis.localStorage) globalThis.localStorage = globalThis.window.localStorage;
