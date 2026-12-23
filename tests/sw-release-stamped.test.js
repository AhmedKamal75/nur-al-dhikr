/**
 * tests/sw-release-stamped.test.js - (v5.17.327, C100a)
 *
 * migrateDataCache copies every old data entry forward, which is right for
 * content and wrong for the release list: the copy carried from the previous
 * version is what the reader already saw, so the first load after updating
 * showed the old notes. The worker now re-fetches the release-stamped files
 * at activate, on top of the migrated copy so an offline reader still has one.
 *
 * sw.js cannot be imported, so it runs here in a vm with a fake worker global
 * and a recording cache - the real activate handler, not a copy of the logic.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import vm from 'node:vm';

const SW_SRC = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const VERSION = SW_SRC.match(/const VERSION = '([^']+)'/)[1];
const SHELL_NAME = SW_SRC.match(/const SHELL_CACHE = `([^`]+)`/)[1].replace('${VERSION}', VERSION);
const DATA_NAME = SHELL_NAME.replace(/-shell$/, '-data');
const OLD_DATA_NAME = 'nur-al-dhikr-v0.0.0-data';
const STAMPED = [
  ...SW_SRC.match(/const RELEASE_STAMPED_DATA = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g),
].map((m) => m[1]);
const APP_SHELL = [...SW_SRC.slice(SW_SRC.indexOf('const APP_SHELL = [')).matchAll(/'([^']+)'/g)]
  .map((m) => m[1])
  .slice(0, 20);

function makeWorker({ online = true } = {}) {
  const stores = new Map();
  const fetched = [];
  const cacheFor = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    return stores.get(name);
  };
  const response = (body) => ({
    status: 200,
    ok: true,
    body,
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
          map.set(typeof req === 'string' ? req : req.url, res);
        },
        delete: async (req) => map.delete(typeof req === 'string' ? req : req.url),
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
    fetch: async (url) => {
      fetched.push(url);
      if (!online) throw new Error('offline');
      return response(`fresh bytes for ${url}`);
    },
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
  return { listeners, fetched, cacheFor, stores };
}

/** Run the real activate handler and wait for everything it scheduled. */
async function activate(w) {
  const scheduled = [];
  const event = { waitUntil: (p) => scheduled.push(p) };
  for (const fn of w.listeners.activate || []) fn(event);
  await Promise.all(scheduled);
  await new Promise((r) => setTimeout(r, 10));
}

function seed(w, { stampedBody = 'previous release list', corpusBody = 'surah 1' } = {}) {
  const shell = w.cacheFor(SHELL_NAME);
  for (const entry of APP_SHELL) {
    shell.set(new URL(entry, 'https://app.test/').toString(), { status: 200, ok: true });
  }
  const old = w.cacheFor(OLD_DATA_NAME);
  for (const path of STAMPED) old.set(`https://app.test/${path}`, { body: stampedBody });
  old.set('https://app.test/data/quran/1.json', { body: corpusBody });
}

test('the release list is re-fetched at activate, over the migrated copy', async () => {
  const w = makeWorker();
  seed(w);
  await activate(w);
  const data = w.cacheFor(DATA_NAME);
  for (const path of STAMPED) {
    const url = `https://app.test/${path}`;
    assert.ok(w.fetched.includes(url), `${path} must be fetched when the worker activates`);
    assert.match(data.get(url).body, /fresh bytes/, `${path} must hold this version's bytes`);
  }
  // Content still migrates: the offline promise is the reason migration exists.
  assert.equal(
    data.get('https://app.test/data/quran/1.json').body,
    'surah 1',
    'a downloaded corpus file must survive the upgrade'
  );
});

test('offline at activate keeps the migrated copy instead of emptying the list', async () => {
  const w = makeWorker({ online: false });
  seed(w);
  await activate(w);
  const data = w.cacheFor(DATA_NAME);
  for (const path of STAMPED) {
    assert.equal(
      data.get(`https://app.test/${path}`).body,
      'previous release list',
      'with no network the reader keeps the notes they had'
    );
  }
});

test('every release-stamped path is a file the release actually ships', async () => {
  assert.ok(STAMPED.length > 0, 'the list must not be empty, or the fix is a no-op');
  for (const path of STAMPED) {
    assert.ok(
      existsSync(new URL(`../${path}`, import.meta.url)),
      `${path} is listed as release-stamped but does not exist in the tree`
    );
  }
});
