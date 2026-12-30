import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

/**
 * (2026-12-27) The cache contract, as a test rather than as a habit.
 *
 * On 5.17.357 a reader who updated with a tab open was served two versions at
 * once: the old worker answered for the shell and the stylesheet out of its own
 * cache while the composite pages' assets - absent from that version's
 * APP_SHELL - missed and came back fresh from the network. Page 537 drew
 * correctly beside page 536 drawn by another version's stylesheet, and the app
 * still reported the new release. A page of the Qur'an looked broken and the
 * version number lied.
 *
 * The contract that makes that impossible has four parts, and each one is
 * asserted here against the worker's own source, because these are properties
 * of the file rather than of any single request:
 *
 *   1. Both caches are named by the running VERSION.
 *   2. install precaches, and only then takes over (skipWaiting), so a client
 *      is never left on an old worker for want of a tap.
 *   3. activate deletes every cache that is not the running version's, and
 *      claims its clients, in the same activation.
 *   4. A precached asset missing from the precache is reported, not fetched
 *      over silently - the silence is what let a mixed session read as a
 *      broken page instead of a broken worker.
 */

const read = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const sw = read('sw.js');

test('both cache names are derived from the running VERSION', () => {
  assert.match(sw, /const SHELL_CACHE = `\$\{VERSION\}-shell`/);
  assert.match(sw, /const DATA_CACHE = `\$\{VERSION\}-data`/);
});

test('install takes over only after the precache completes', () => {
  // The order is the contract: precache, then skipWaiting. A worker that
  // claims before its cache is whole is the same fault wearing a new hat.
  assert.match(
    sw,
    /event\.waitUntil\(precacheShell\(\)\.then\(\(\) => self\.skipWaiting\(\)\)\)/,
    'install must precache and then take over'
  );
  // And the retry path, which re-runs the precache from the page's toast.
  assert.match(sw, /precacheShell\(\)\s*\n\s*\.then\(\(\) => self\.skipWaiting\(\)\)/);
});

test('activate deletes every cache that is not the running version, then claims', () => {
  // (2026-12-30) The face bucket joins the two versioned caches in the keep
  // list, and it is the only unversioned one: 94MB of the reader's data does not
  // get thrown away because a shell shipped. Every OTHER cache - including the
  // previous version's shell, data and face buckets - is still deleted here, so
  // the exemption is one named cache and not "keep everything".
  assert.match(
    sw,
    /keys\s*\.filter\(\(k\) => k !== SHELL_CACHE && k !== DATA_CACHE && k !== MUSHAF_FONT_CACHE\)\s*\.map\(\(k\) => caches\.delete\(k\)\)/
  );
  assert.match(sw, /\.then\(\(\) => self\.clients\.claim\(\)\)/);
  // Claiming only happens on the branch that has proved the new shell whole.
  const activate = sw.slice(sw.indexOf("self.addEventListener('activate'"));
  const incompleteGuard = activate.indexOf('new shell incomplete');
  const claim = activate.indexOf('self.clients.claim()');
  assert.ok(
    incompleteGuard > -1 && claim > incompleteGuard,
    'claim must follow the completeness guard'
  );
});

test('a precached asset missing from the precache is reported, not fetched over silently', () => {
  const cacheFirst = sw.slice(sw.indexOf('async function cacheFirst'));
  const guard = cacheFirst.indexOf('isPrecachedShellPath(');
  const network = cacheFirst.indexOf('await fetch(request)');
  assert.ok(guard > -1, 'cacheFirst must check whether the miss is a precached asset');
  assert.ok(network > guard, 'the report must come before the network fetch');
  assert.match(sw, /function reportShellMiss/);
  assert.match(sw, /type: 'shell-miss'/);
});

test('the shell heals itself before a page is drawn, and on activate', () => {
  // (2026-12-27) A complete precache is not a permanent one. The browser
  // reclaims cache storage under pressure, and a shell that has lost entries
  // serves a page that is half this version and half the network's - the state
  // that drew one mushaf page in the wrong face beside a correct neighbour.
  assert.match(sw, /async function healShell\(\)/, 'the worker must be able to heal its own shell');
  const nav = sw.slice(sw.indexOf('async function cachedShellNavigation'));
  assert.ok(
    nav.indexOf('healShell(') > -1 &&
      nav.indexOf('healShell(') < nav.indexOf("shellMatch('index.html')"),
    'the navigation must heal BEFORE it serves the cached page'
  );
  const activate = sw.slice(sw.indexOf("self.addEventListener('activate'"));
  assert.ok(activate.indexOf('healShell(') > -1, 'activate must heal as well');
  // The report stays: a shell that had to heal is a fact worth counting.
  assert.match(sw, /'healed ' \+ healed/, 'a healed shell is reported, not mended in silence');
});

test('the page can still ask a waiting worker to take over', () => {
  // The install-time skipWaiting is the route now; this stays as the fallback
  // for a claim that could not happen, so a reader is told rather than left
  // on an old shell.
  assert.match(sw, /event\.data === 'SKIP_WAITING'/);
});
