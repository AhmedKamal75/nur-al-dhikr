/**
 * hygiene-gates.test.js — F-004/F-005/F-006, permanent:
 * 1. every runtime fetch() goes through the timeout layer
 *    (js/core/fetch.js is the single legal site);
 * 2. every precached JS file is reachable from js/app.js
 *    (precached -> reachable: no orphan dead weight ships with every install);
 * 3. every module reachable from js/app.js is precached
 *    (reachable -> precached: nothing the app can load is missing from the
 *    offline shell).
 *
 * 2 and 3 are the two directions of one contract — the set of modules the app
 * can reach and the set it precaches must be the same set. Each test names its
 * direction because the pair is easy to mistake for one another: until v5.17.261
 * only 2 existed, and a rebase that dropped a precache entry passed every gate.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const readProject = (rel) => readFileSync(ROOT + rel, 'utf8');

function walkJs(dir, out = []) {
  for (const entry of readdirSync(ROOT + dir, { withFileTypes: true })) {
    const p = `${dir}/${entry.name}`;
    if (entry.isDirectory()) walkJs(p, out);
    else if (entry.name.endsWith('.js')) out.push(p);
  }
  return out;
}

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
}

test('F-004: no raw fetch() outside js/core/fetch.js', () => {
  const offenders = [];
  for (const f of walkJs('js')) {
    if (f === 'js/core/fetch.js') continue;
    const src = stripComments(readProject(f));
    for (const m of src.matchAll(/(^|[^.\w])fetch\s*\(/g)) {
      const line = src.slice(0, m.index).split('\n').length;
      offenders.push(`${f}:${line}`);
    }
  }
  assert.deepEqual(
    offenders,
    [],
    `raw fetch() bypasses the timeout layer — route through app/net.js or core/fetch.js: ${offenders.join(', ')}`
  );
});

function reachableFrom(entry) {
  const seen = new Set();
  const visit = (rel) => {
    if (seen.has(rel)) return;
    if (!existsSync(ROOT + rel)) return;
    seen.add(rel);
    const src = readProject(rel);
    // Three syntaxes, and the third was missing until F-006: a side-effect
    // import (`import './x.js'`) carries no `from`, so a walker that only
    // matched `from` and `import(` would have called that module unreachable
    // in BOTH directions and let it ship unprecached. Nothing in the tree uses
    // it today, which is exactly why it would have gone unnoticed.
    const specs = [
      ...src.matchAll(/from\s+['"](\.[^'"]+)['"]/g),
      ...src.matchAll(/import\s*\(\s*['"](\.[^'"]+)['"]/g),
      ...src.matchAll(/^\s*import\s+['"](\.[^'"]+)['"]/gm),
    ].map((m) => m[1]);
    for (const spec of specs) {
      const target = normalize(join(dirname(rel), spec)).replace(/\\/g, '/');
      const withExt = target.endsWith('.js') ? target : `${target}.js`;
      visit(withExt);
    }
  };
  visit(entry);
  return seen;
}

test('F-005: every precached JS file is reachable from js/app.js', () => {
  const sw = readProject('sw.js');
  const shellBlock = /const APP_SHELL = \[([\s\S]*?)\];/.exec(sw)?.[1] || '';
  const shellJs = [...shellBlock.matchAll(/'((?:js\/)[^']+)'/g)].map((m) => m[1]);
  assert.ok(shellJs.length > 100, `suspiciously small shell: ${shellJs.length}`);
  const seen = reachableFrom('js/app.js');
  const orphans = shellJs.filter((f) => !seen.has(f));
  assert.deepEqual(orphans, [], `APP_SHELL ships unreachable modules: ${orphans.join(', ')}`);
});

/**
 * F-006: the converse of F-005 — every module the app can load on a cold start
 * is precached.
 *
 * F-005 proves APP_SHELL ships nothing unreachable. It cannot see the opposite
 * failure: a module that js/app.js imports, that a first visit installs a
 * service worker without, so the app cannot boot offline afterwards. That is
 * not hypothetical — v5.17.260's branch lost `js/domain/ayahClipboard.js` from
 * APP_SHELL in a rebase, and every gate stayed green, because the only precache
 * contract checked a fixed required set (entry module, CSS, fonts, icons) and
 * the absence of phantoms. A missing entry is neither.
 *
 * The two directions together pin the set exactly: reachable == precached.
 */
test('F-006: every module reachable from js/app.js is precached', () => {
  const sw = readProject('sw.js');
  const shellBlock = /const APP_SHELL = \[([\s\S]*?)\];/.exec(sw)?.[1] || '';
  const shellJs = new Set([...shellBlock.matchAll(/'((?:js\/)[^']+)'/g)].map((m) => m[1]));
  assert.ok(shellJs.size > 100, `suspiciously small shell: ${shellJs.size}`);
  const seen = reachableFrom('js/app.js');
  const unprecached = [...seen].filter((f) => !shellJs.has(f)).sort();
  assert.deepEqual(
    unprecached,
    [],
    `modules the app imports but the service worker never caches (they will fail to load offline): ${unprecached.join(', ')}`
  );
});
