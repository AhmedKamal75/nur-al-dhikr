/**
 * tests/sw-worker-guards.test.js — 5.17.291.
 *
 * Five faults in the worker, all of them a write reaching the data caches when
 * it should not, or a guard that could not see the marker:
 *   1. the 30-second grace applied on the normal end path, which refused the
 *      writes a download makes straight after a clear;
 *   2. bumpRecency deleting and re-inserting an entry the clear had just removed;
 *   3. cacheFirstCrossOrigin writing with no marker check at all;
 *   4. the marker read cached as a boolean set before its await, so a second
 *      caller during the read saw no grace;
 *   5. the clear marker inflating the shell-completeness count, which let
 *      activate delete the old caches over an incomplete shell.
 *
 * sw.js is a service worker: it cannot be imported, so it is run here in a vm
 * with a fake worker global and a recording cache. Each test drives the real
 * handler, not a copy of the logic.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SW_SRC = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const APP_SHELL = (() => {
  const body = SW_SRC.slice(SW_SRC.indexOf('const APP_SHELL = ['));
  const literal = body.slice(0, body.indexOf('];'));
  return [...literal.matchAll(/'([^']+)'/g)].map((m) => m[1]);
})();
const TAFSIR_HOST = SW_SRC.match(/const TAFSIR_REMOTE_HOST = '([^']+)'/)?.[1];

function makeWorker({ shellEntries = [], marker = null } = {}) {
  const stores = new Map();
  const writes = [];
  const cacheFor = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    return stores.get(name);
  };
  const response = (body) => ({
    status: 200,
    ok: true,
    clone: () => response(body),
    json: async () => JSON.parse(body),
    text: async () => String(body),
  });
  const caches = {
    keys: async () => [...stores.keys()],
    open: async (name) => {
      const map = cacheFor(name);
      return {
        keys: async () => [...map.keys()].map((url) => ({ url })),
        match: async (req) => map.get(typeof req === 'string' ? req : req.url) || undefined,
        put: async (req, res) => {
          const url = typeof req === 'string' ? req : req.url;
          writes.push({ cache: name, url });
          map.set(url, res);
        },
        delete: async (req) => {
          const url = typeof req === 'string' ? req : req.url;
          writes.push({ cache: name, url, del: true });
          return map.delete(url);
        },
      };
    },
    delete: async (name) => stores.delete(name),
  };

  const listeners = {};
  const self = {
    location: { origin: 'https://app.test', href: 'https://app.test/sw.js' },
    registration: { scope: 'https://app.test/' },
    clients: { claim: async () => {}, matchAll: async () => [] },
    skipWaiting: () => {},
    addEventListener: (type, fn) => {
      (listeners[type] ||= []).push(fn);
    },
  };
  const sandbox = {
    self,
    caches,
    fetch: async () => response('fresh'),
    Response: function Response(body) {
      return response(body);
    },
    Request: function Request(url) {
      return { url: String(url) };
    },
    URL,
    console,
    setTimeout,
    clearTimeout,
    Date,
    Promise,
    MessageChannel,
    JSON,
    Math,
    Set,
    Map,
    Object,
    Array,
    String,
    Number,
    Boolean,
    Error,
    isNaN,
    parseInt,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(SW_SRC, sandbox, { filename: 'sw.js' });

  // Seed the shell cache after the worker has defined its names.
  const shellName = [...SW_SRC.matchAll(/const SHELL_CACHE = `([^`]+)`/g)][0]?.[1]?.replace(
    /\$\{VERSION\}/,
    SW_SRC.match(/const VERSION = '([^']+)'/)[1]
  );
  const dataName = shellName.replace(/-shell$/, '-data');
  const shell = cacheFor(shellName);
  for (const entry of shellEntries) shell.set(entry, response('shell'));
  if (marker) shell.set('/__data-clear-marker', response(JSON.stringify({ at: marker })));

  return {
    listeners,
    writes,
    stores,
    cacheFor,
    shellName,
    dataName,
    dataCacheWrites: () => writes.filter((w) => w.cache === dataName),
    dataCacheWritesAfter: (n) => writes.slice(n).filter((w) => w.cache === dataName),
    message: async (data) => {
      const ports = [];
      const event = {
        data,
        ports: [{ postMessage: (m) => ports.push(m) }],
        waitUntil: (p) => p,
      };
      for (const fn of listeners.message || []) fn(event);
      await new Promise((r) => setTimeout(r, 20));
      return ports;
    },
    fetchData: async (url) => {
      const event = {
        request: { method: 'GET', url, mode: 'no-cors' },
        waitUntil: () => {},
        respondWith: (p) => {
          event._response = p;
        },
      };
      for (const fn of listeners.fetch || []) fn(event);
      if (event._response) await event._response;
      await new Promise((r) => setTimeout(r, 20));
    },
  };
}

test('1. after the clear ends, a download can write again straight away', async () => {
  const w = makeWorker({ shellEntries: APP_SHELL });
  await w.message({ type: 'DATA_CLEAR_BEGIN' });
  await w.message({ type: 'DATA_CLEAR_END' });
  const before = w.writes.length;
  await w.fetchData('https://app.test/data/quran/1.json');
  assert.ok(
    w.dataCacheWritesAfter(before).length > 0,
    'the write a download makes right after a clear must land, not be refused by a grace period'
  );
});

test('2. the recency bump does not re-insert an entry during a clear', async () => {
  const w = makeWorker({ shellEntries: APP_SHELL });
  const data = w.cacheFor(w.dataName);
  data.set('https://app.test/data/quran/1.json', { status: 200, ok: true, clone: () => ({}) });
  await w.message({ type: 'DATA_CLEAR_BEGIN' });
  const before = w.writes.length;
  await w.fetchData('https://app.test/data/quran/1.json');
  const touched = w.dataCacheWritesAfter(before);
  assert.deepEqual(touched, [], 'a cache hit during a clear must not be deleted and re-put');
});

test('3. the cross-origin path does not write during a clear', async () => {
  const w = makeWorker({ shellEntries: APP_SHELL });
  await w.message({ type: 'DATA_CLEAR_BEGIN' });
  const before = w.writes.length;
  await w.fetchData(`https://${TAFSIR_HOST}/tafsir/1.json`);
  assert.deepEqual(
    w.dataCacheWritesAfter(before),
    [],
    'a cross-origin response must not be cached while a clear is in flight'
  );
});

test('4. two writers entering during the marker read both see the grace', async () => {
  const w = makeWorker({ shellEntries: APP_SHELL, marker: Date.now() - 1000 });
  const before = w.writes.length;
  await Promise.all([
    w.fetchData('https://app.test/data/quran/1.json'),
    w.fetchData('https://app.test/data/quran/2.json'),
  ]);
  assert.deepEqual(
    w.dataCacheWritesAfter(before),
    [],
    'a second caller during the marker read must not slip through with the grace unset'
  );
});

test('5. the marker does not make an incomplete shell look complete', async () => {
  const w = makeWorker({ shellEntries: APP_SHELL.slice(1), marker: Date.now() - 1000 });
  // An old shell cache: migration ignores it and the cleanup deletes it, so it
  // is the honest witness for "the new shell is complete".
  w.cacheFor('nur-al-dhikr-v0.0.1-shell');
  const event = { waitUntil: (p) => p };
  for (const fn of w.listeners.activate || []) fn(event);
  await new Promise((r) => setTimeout(r, 60));
  assert.ok(
    w.stores.has('nur-al-dhikr-v0.0.1-shell'),
    'a shell missing a real entry is incomplete, so activate must keep the old caches'
  );
});
