/**
 * tests/route-css-scope.test.js - (C302) route-scoped stylesheets.
 *
 * A route sheet is injected on first entry to a route that needs it and never
 * removed, so a view that renders one of its classes from a route that does not
 * load it renders it unstyled. That has been found twice: the tajweed course
 * written into quran.css, and the reveal notice on the hadith book.
 *
 * This is the static half. It reads the route table from the pure module the
 * renderer injects from, takes each sheet's class list, and fails when a module
 * outside that sheet's route set renders one of its classes and no global sheet
 * styles it. It resolves literal tokens only; the dynamic half is the e2e route
 * census, which opens each route in a fresh context.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { ROUTE_CSS, GLOBAL_SHEETS } from '../js/core/config/routeCss.js';
import { VIEWS } from '../js/core/config/views.js';

const root = path.resolve(import.meta.dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

const renderer = read('js/app/renderer.js');

/** `[VIEWS.X]: ident` in VIEW_TABLE, resolved through the static view imports. */
function parseViewTable() {
  const start = renderer.indexOf('const VIEW_TABLE = {');
  const end = renderer.indexOf('const LAZY_VIEW_LOADERS');
  const block = renderer.slice(start, end);
  const staticImports = new Map();
  for (const m of renderer.matchAll(/import \{([^}]+)\} from '\.\.\/views\/([^']+)';/g)) {
    for (const name of m[1].split(',').map((s) => s.trim())) {
      if (name) staticImports.set(name, `js/views/${m[2]}`);
    }
  }
  const out = new Map();
  for (const m of block.matchAll(/\[VIEWS\.([A-Z_0-9]+)\]:\s*(\w+)/g)) {
    const mod = staticImports.get(m[2]);
    if (mod) out.set(VIEWS[m[1]], mod);
  }
  return out;
}

/** `[VIEWS.X]: ... import('../views/y.js')` in LAZY_VIEW_LOADERS. */
function parseLazyViews() {
  const block = renderer.slice(renderer.indexOf('const LAZY_VIEW_LOADERS = {'));
  const out = new Map();
  for (const m of block.matchAll(
    /\[VIEWS\.([A-Z_0-9]+)\]:[\s\S]{0,200}?import\('\.\.\/views\/([^']+)'\)/g
  )) {
    out.set(VIEWS[m[1]], `js/views/${m[2]}`);
  }
  return out;
}

const staticViews = parseViewTable();
const lazyViews = parseLazyViews();
const moduleByView = new Map([...staticViews, ...lazyViews]);
const routeViewModules = new Set(moduleByView.values());

test('every view id resolves to a module, and every module to a view id', () => {
  const declared = new Set(
    [...read('js/core/config/views.js').matchAll(/^ {2}([A-Z_0-9]+): '/gm)].map((m) => VIEWS[m[1]])
  );
  const resolved = new Set(moduleByView.keys());
  const missing = [...declared].filter((v) => !resolved.has(v));
  const extra = [...resolved].filter((v) => !declared.has(v));
  assert.deepEqual(missing, [], 'views declared in views.js with no renderer entry');
  assert.deepEqual(extra, [], 'renderer entries for view ids views.js does not declare');
});

test('GLOBAL_SHEETS and index.html agree in both directions', () => {
  const html = read('index.html');
  const linked = [...html.matchAll(/href="assets\/css\/([a-z-]+\.css)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(linked, [...GLOBAL_SHEETS].sort(), 'index.html and GLOBAL_SHEETS disagree');
});

/**
 * Modules bound on a reader route that render panels INTO it. The route view's
 * own import closure cannot reach them: the reader opens its tafsir panel, page
 * find and practice lesson from handlers, by dynamic import, so a closure that
 * starts at the view sees those modules as strangers and reports every class
 * they render as a violation. Naming the two seeds is the honest version of
 * that fact - a list that grows only when a reader route gains a handler.
 */
const READER_HANDLER_SEEDS = ['js/app/handlers/quran.js', 'js/app/practice.js'];

/** Import closure of a module, static and dynamic edges; stops at another route view. */
function closure(entry) {
  const seen = new Set();
  const roots = new Set([entry, ...READER_HANDLER_SEEDS]);
  const stack = [...roots];
  while (stack.length) {
    const rel = stack.pop();
    if (seen.has(rel)) continue;
    if (!roots.has(rel) && routeViewModules.has(rel)) continue;
    seen.add(rel);
    let src;
    try {
      src = read(rel);
    } catch {
      continue;
    }
    for (const m of src.matchAll(/(?:from|import)\s*\(?\s*'(\.\.?\/[^']+)'/g)) {
      const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[1]));
      if (!seen.has(resolved)) stack.push(resolved);
    }
  }
  return seen;
}

function allJs() {
  const out = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(path.join(root, dir))) {
      const rel = `${dir}/${name}`;
      if (fs.statSync(path.join(root, rel)).isDirectory()) walk(rel);
      else if (name.endsWith('.js')) out.push(rel);
    }
  };
  walk('js');
  return out;
}

function sheetClasses(rel) {
  const out = new Set();
  for (const m of read(rel).matchAll(/\.([a-zA-Z][a-zA-Z0-9_-]*)/g)) out.add(m[1]);
  return out;
}

const globalClasses = new Set();
for (const sheet of GLOBAL_SHEETS)
  for (const c of sheetClasses(`assets/css/${sheet}`)) globalClasses.add(c);

function renderedClasses(rel) {
  const src = read(rel);
  const tokens = new Set();
  const push = (value) => {
    for (const t of value.split(/\s+/)) if (t && !t.includes('${')) tokens.add(t);
  };
  for (const m of src.matchAll(/class="([^"`]*)"/g)) push(m[1]);
  for (const m of src.matchAll(/className\s*=\s*['"]([^'"`]+)['"]/g)) push(m[1]);
  for (const m of src.matchAll(/classList\.(?:add|remove|toggle|replace)\(([^)]*)\)/g)) {
    for (const q of m[1].matchAll(/['"]([^'"`$]+)['"]/g)) push(q[1]);
  }
  for (const m of src.matchAll(/setAttribute\('class',\s*['"]([^'"`]+)['"]\)/g)) push(m[1]);
  const dynamic = (src.match(/class="[^"]*\$\{/g) || []).length;
  return { tokens, dynamic };
}

/**
 * The work queue, not an exemption list. Each entry is a known hit with the
 * card that closes it, and the test fails when an entry stops reproducing, so
 * none of them can outlive its defect.
 */
const KNOWN = new Map([
  ['mushaf-sheet__row', 'row 108: Offline renders it'],
  ['mushaf-sheet__label', 'row 108: Offline'],
  ['mushaf-sheet__row--toggle', 'row 108: Offline'],
  ['review-digest__rows', 'row 108: Home'],
  ['review-digest__row', 'row 108: Home'],
  ['panel--review-digest', 'row 108: Home'],
  ['panel--hifz', 'row 108: Home'],
  ['hifz-due', 'row 108: Home'],
  ['tajweed-legend__swatch', 'row 108: the course list renders it'],
  ['tajweed-legend__swatch--plain', 'row 108: the course list'],
  ['mushaf-folder-chip-wrap', 'row 108: Settings'],
  ['tajweed-underlines-off', 'row 108: a body state, inert'],
  // The other two body states are applied by modules inside the reader
  // closure (app/fullscreen.js), so they never reproduce here and do not
  // belong on this list. Both did, until the closure learned to follow the
  // reader's handlers; the stale-entry check is what caught it.
  ['is-mushaf-dragging', 'row 108: a body state, inert'],
]);

test('route-scoped CSS: every literal class rendered outside a reader route is globally styled', () => {
  const problems = [];
  let dynamicSites = 0;
  const seen = new Set();
  const all = allJs();

  for (const [key, entry] of Object.entries(ROUTE_CSS)) {
    const sheet = path.posix.basename(entry.href);
    const classes = sheetClasses(entry.href);
    const readerModules = new Set();
    for (const view of entry.views) {
      const mod = moduleByView.get(view);
      if (mod) for (const m of closure(mod)) readerModules.add(m);
    }
    for (const rel of all) {
      if (readerModules.has(rel)) continue;
      const { tokens, dynamic } = renderedClasses(rel);
      dynamicSites += dynamic;
      for (const token of tokens) {
        if (!classes.has(token) || globalClasses.has(token)) continue;
        seen.add(token);
        if (KNOWN.has(token)) continue;
        problems.push(
          `<${token}> is styled only in assets/css/${sheet}, which the ${key} routes never load, but ${rel} renders it. Fix: move the rule to a global sheet (components.css or cards.css), or add the view to ROUTE_CSS.${key}.views if the whole view belongs there.`
        );
      }
    }
  }

  const stale = [...KNOWN.keys()].filter((cls) => !seen.has(cls));
  assert.deepEqual(
    stale,
    [],
    'KNOWN entries that no longer reproduce - remove them from the queue'
  );
  const sorted = problems.sort();
  assert.deepEqual(sorted, [], `route-scoped CSS hits:\n  ${sorted.join('\n  ')}`);
  assert.ok(dynamicSites > 0, 'the dynamic-site count is the guard diagnostic and must be counted');
});
