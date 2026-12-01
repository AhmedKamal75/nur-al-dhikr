// C30 (B): the one quiet persistent-storage request.
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { initialState } from '../js/core/state/initial.js';
import { reduce } from '../js/core/state/reducer.js';
import { actions } from '../js/core/state/actions.js';
import { DEFAULT_SETTINGS, sanitizeSettings } from '../js/core/config.js';
import { requestPersistenceOnce } from '../js/app/persistRequest.js';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';

let realLS;
beforeEach(() => {
  realLS = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    configurable: true,
    writable: true,
  });
});
afterEach(() => {
  if (realLS) Object.defineProperty(globalThis, 'localStorage', realLS);
  else delete globalThis.localStorage;
});

const favs = (n) => Array.from({ length: n }, (_, i) => ({ id: `f${i}` }));

// A tiny harness: real reducer for the stamp, recorded storage calls and toasts.
function harness({ n = 5, lang = 'en', asked = false, storage } = {}) {
  const base = initialState();
  let state = {
    ...base,
    favorites: favs(n),
    settings: { ...base.settings, language: lang, persistAsked: asked },
  };
  const log = { toasts: [], persistCalls: 0, stamps: 0 };
  const deps = {
    getState: () => state,
    stamp: () => {
      log.stamps += 1;
      state = reduce(state, actions.updateSettings({ persistAsked: true }));
    },
    notify: (key, l) => log.toasts.push([key, l]),
    storage:
      storage === undefined
        ? {
            persisted: async () => false,
            persist: async () => {
              log.persistCalls += 1;
              return true;
            },
          }
        : storage,
  };
  return { deps, log, get: () => state };
}

describe('C30 (B): persistence request decision', () => {
  test('no content: no request, no stamp, no toast', async () => {
    const h = harness({ n: 2 });
    assert.equal(await requestPersistenceOnce(h.deps), 'no-content');
    assert.equal(h.log.persistCalls, 0);
    assert.equal(h.log.stamps, 0);
    assert.deepEqual(h.log.toasts, []);
  });

  test('grant is silent and stamps the flag', async () => {
    const h = harness();
    assert.equal(await requestPersistenceOnce(h.deps), 'granted');
    assert.equal(h.log.persistCalls, 1);
    assert.deepEqual(h.log.toasts, []);
    assert.equal(h.get().settings.persistAsked, true);
  });

  test('never asks twice: a second run does nothing', async () => {
    const h = harness();
    await requestPersistenceOnce(h.deps);
    assert.equal(await requestPersistenceOnce(h.deps), 'asked-before');
    assert.equal(h.log.persistCalls, 1);
  });

  test('a stamped flag from a previous session blocks the ask', async () => {
    const h = harness({ asked: true });
    assert.equal(await requestPersistenceOnce(h.deps), 'asked-before');
    assert.equal(h.log.persistCalls, 0);
  });

  test('already persistent: silent, stamped, no persist() call', async () => {
    const h = harness({
      storage: {
        persisted: async () => true,
        persist: async () => {
          throw new Error('must not be called');
        },
      },
    });
    assert.equal(await requestPersistenceOnce(h.deps), 'already');
    assert.deepEqual(h.log.toasts, []);
    assert.equal(h.get().settings.persistAsked, true);
  });

  test('declined: one honest toast, stamped (en)', async () => {
    const h = harness({ storage: { persisted: async () => false, persist: async () => false } });
    assert.equal(await requestPersistenceOnce(h.deps), 'declined');
    assert.deepEqual(h.log.toasts, [['offline.persistenceDeclined', 'en']]);
    assert.equal(h.get().settings.persistAsked, true);
  });

  test('unsupported platform: one honest toast, stamped (ar)', async () => {
    const h = harness({ lang: 'ar', storage: null });
    assert.equal(await requestPersistenceOnce(h.deps), 'unsupported');
    assert.deepEqual(h.log.toasts, [['offline.persistenceUnsupported', 'ar']]);
    assert.equal(h.get().settings.persistAsked, true);
  });

  test('a throwing browser API is a declined toast, never an uncaught error', async () => {
    const h = harness({
      storage: {
        persisted: async () => false,
        persist: async () => {
          throw new Error('boom');
        },
      },
    });
    assert.equal(await requestPersistenceOnce(h.deps), 'declined');
    assert.equal(h.get().settings.persistAsked, true);
  });

  test('both toast keys exist in en and ar', () => {
    for (const k of ['offline.persistenceDeclined', 'offline.persistenceUnsupported']) {
      assert.ok(en[k] && ar[k], k);
    }
  });
});

describe('C30 (B): the settings flag', () => {
  test('defaults to false and sanitizes to a strict boolean', () => {
    assert.equal(DEFAULT_SETTINGS.persistAsked, false);
    assert.equal(sanitizeSettings({}).persistAsked, false);
    assert.equal(sanitizeSettings({ persistAsked: true }).persistAsked, true);
    assert.equal(sanitizeSettings({ persistAsked: 'yes' }).persistAsked, false);
  });
});

describe('C30 (B): the request never delays boot', () => {
  test('boot imports persistRequest at fire time, inside the timer, without awaiting it', () => {
    const src = readFileSync(new URL('../js/app/boot.js', import.meta.url), 'utf8');
    const a = src.indexOf('(v5.17.207, C30 B)');
    const b = src.indexOf('wireInstallPrompt();', a);
    assert.ok(a > 0 && b > a, 'markers found');
    const slice = src.slice(a, b);
    assert.ok(!/await\s+import\(\s*'\.\/persistRequest\.js'/.test(slice), 'no awaited import');
    assert.ok(
      /\(\)\s*=>\s*import\(\s*'\.\/persistRequest\.js'/.test(slice),
      'the import is wrapped in a function, so it runs at fire time'
    );
    assert.ok(slice.includes('setTimeout('), 'a timer defers the ask');
    assert.ok(!/^import .*persistRequest/m.test(src), 'no static import');
  });
});
