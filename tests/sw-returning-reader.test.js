/**
 * tests/sw-returning-reader.test.js - (v5.17.328, C105)
 *
 * A reader who already has the app was not getting new code. Two faults, both
 * in the worker, both invisible on a clean browser:
 *
 *  1. `activate` counted the new shell's entries by comparing
 *     `new URL(req.url).pathname` - `/nur-al-dhikr/js/app.js` on a project
 *     deployment - against APP_SHELL's `js/app.js`. Neither lookup stripped the
 *     scope, so the count was 0 of 324 on every activation, the "incomplete"
 *     branch was always taken, and no stale shell cache was ever deleted.
 *  2. `cacheFirst` used `caches.match`, which searches every cache in creation
 *     order, so the worker served the oldest copy of a file it found - a 327
 *     worker handing the page 326's bytes.
 *
 * sw.js cannot be imported, so it runs here in a vm with a fake worker global
 * and recording caches, at the subpath scope the real deployment uses.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SW_SRC = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const VERSION = SW_SRC.match(/const VERSION = '([^']+)'/)[1];
const SCOPE = 'https://app.test/nur-al-dhikr/';
const SHELL_NAME = SW_SRC.match(/const SHELL_CACHE = `([^`]+)`/)[1].replace('${VERSION}', VERSION);
const OLD_SHELL = 'nur-al-dhikr-v0.0.0-shell';
// (2026-12-27) The array literal only, up to its own closing bracket. This
// used to slice to the END of the file and scrape every quoted string in it,
// which worked while nothing quoted lived below APP_SHELL. The cache contract
// added a worker message type and a log line further down, both quoted, and
// the scraper started seeding the fake cache with '' and a log prefix - so the
// tests failed on a URL that was never in the shell. The array is what this
// constant means, so the slice is bounded to it.
const APP_SHELL_LITERAL = SW_SRC.slice(
  SW_SRC.indexOf('const APP_SHELL = ['),
  SW_SRC.indexOf('\n];', SW_SRC.indexOf('const APP_SHELL = [')) + 3
);
const APP_SHELL = [...APP_SHELL_LITERAL.matchAll(/'([^']+)'/g)].map((m) => m[1]);

function makeWorker() {
  const stores = new Map();
  const cacheFor = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    return stores.get(name);
  };
  const response = (body) => ({ status: 200, ok: true, body, clone: () => response(body) });
  const caches = {
    keys: async () => [...stores.keys()],
    open: async (name) => {
      const map = cacheFor(name);
      return {
        keys: async () => [...map.keys()].map((url) => ({ url })),
        match: async (req) => map.get(typeof req === 'string' ? req : req.url),
        put: async (req, res) => {
          map.set(typeof req === 'string' ? req : req.url, res);
        },
        delete: async (req) => map.delete(typeof req === 'string' ? req : req.url),
      };
    },
    // The global search that caused fault 2: every cache, creation order.
    match: async (req) => {
      const key = typeof req === 'string' ? req : req.url;
      for (const name of stores.keys()) {
        const hit = stores.get(name).get(key);
        if (hit) return hit;
      }
      return undefined;
    },
    delete: async (name) => stores.delete(name),
  };
  const listeners = {};
  const self = {
    location: { origin: 'https://app.test', href: `${SCOPE}sw.js` },
    registration: { scope: SCOPE },
    clients: { claim: async () => {}, matchAll: async () => [] },
    skipWaiting: () => {},
    addEventListener: (type, fn) => {
      (listeners[type] ||= []).push(fn);
    },
  };
  const sandbox = {
    self,
    caches,
    fetch: async () => response('network'),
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
  return { listeners, cacheFor, stores };
}

async function activate(w) {
  const scheduled = [];
  for (const fn of w.listeners.activate || []) fn({ waitUntil: (p) => scheduled.push(p) });
  await Promise.all(scheduled);
  await new Promise((r) => setTimeout(r, 10));
}

/** The new shell as the browser stores it: every entry under the scope path. */
function seedCompleteShell(w, entries = APP_SHELL) {
  const shell = w.cacheFor(SHELL_NAME);
  for (const entry of entries)
    shell.set(new URL(entry, SCOPE).toString(), { status: 200, body: entry });
}

test('activate deletes a stale shell on a subpath deployment', async () => {
  const w = makeWorker();
  seedCompleteShell(w);
  w.cacheFor(OLD_SHELL).set(`${SCOPE}js/core/config.js`, { status: 200, body: 'old' });
  await activate(w);
  assert.equal(
    w.stores.has(OLD_SHELL),
    false,
    'the stale shell survived activate: the completeness check counted 0 of the entries because it did not strip the scope'
  );
});

test('the completeness guard still keeps old caches when the new shell is short', async () => {
  const w = makeWorker();
  seedCompleteShell(w, APP_SHELL.slice(0, 5));
  w.cacheFor(OLD_SHELL).set(`${SCOPE}js/core/config.js`, { status: 200, body: 'old' });
  await activate(w);
  assert.equal(
    w.stores.has(OLD_SHELL),
    true,
    'an incomplete new shell must keep the old caches - that guard is why no reader loses the app'
  );
});

test('cacheFirst serves from this worker shell cache, never an older one', async () => {
  const w = makeWorker();
  const url = `${SCOPE}js/core/config.js`;
  // The old cache is created FIRST, as it is in a browser that has been used
  // before: that is the order `caches.match` walks, and the order that made it
  // hand a 327 worker 326's bytes.
  w.cacheFor(OLD_SHELL).set(url, { status: 200, body: 'old bytes' });
  seedCompleteShell(w);
  w.cacheFor(SHELL_NAME).set(url, { status: 200, body: 'current bytes' });
  const event = {
    request: { method: 'GET', url, mode: 'no-cors' },
    waitUntil: () => {},
    respondWith: (p) => {
      event._response = p;
    },
  };
  for (const fn of w.listeners.fetch || []) fn(event);
  const res = await event._response;
  assert.equal(
    res.body,
    'current bytes',
    'the worker served bytes out of a cache it did not create'
  );
});
