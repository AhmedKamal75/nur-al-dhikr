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
const viewsSrc = read('js/core/config/views.js');

/** `[VIEWS.X]: ident` entries in VIEW_TABLE, resolved through the static imports. */
function parseViewTable() {
  const block = renderer.slice(
    renderer.indexOf('const VIEW_TABLE = {'),
    renderer.indexOf('const LAZY_VIEW_LOADERS')
  );
  const staticImports = new Map();
  for (const m of renderer.matchAll(/import \{ ([^}]+) \} from '\.\.\/views\/([^']+)';/g)) {
    for (const name of m[1].split(',').map((s) => s.trim())) {
      staticImports.set(name, `js/views/${m[2]}`);
    }
  }
  const out = new Map();
  for (const m of block.matchAll(/\[VIEWS\.([A-Z_0-9]+)\]: (\w+)/g)) {
    const mod = staticImports.get(m[2]);
    if (mod) out.set(m[1], mod);
  }
  return out;
}

/** `[VIEWS.X]: ... import('../views/y.js')` entries in LAZY_VIEW_LOADERS. */
function parseLazyViews() {
  const block = renderer.slice(renderer.indexOf('const LAZY_VIEW_LOADERS = {'));
  const out = new Map();
  for (const m of block.matchAll(
    /\[VIEWS\.([A-Z_0-9]+)\]:[\s\S]{0,160}?import\('\.\.\/views\/([^']+)'\)/g
  )) {
    out.set(m[1], `js/views/${m[2]}`);
  }
  return out;
}

// Keyed by the VIEWS *value* ('mushaf'), because that is what ROUTE_CSS.views
// holds; the parse yields the property name.
const viewModule = new Map(
  [...parseViewTable(), ...parseLazyViews()].map(([prop, mod]) => [VIEWS[prop], mod])
);

test('every view id resolves to a module, and every module to a view id', () => {
  const declared = [...viewsSrc.matchAll(/^  ([A-Z_0-9]+): '/gm)].map((m) => m[1]);
  const resolved = [...parseViewTable().keys(), ...parseLazyViews().keys()];
  const missing = declared.filter((id) => !viewModule.has(id));
  const extra = resolved.filter((id) => !declared.includes(id));
  assert.deepEqual(missing, [], 'views declared but with no renderer entry');
  assert.deepEqual(extra, [], 'renderer entries for view ids that views.js does not declare');
});

test('GLOBAL_SHEETS and index.html agree in both directions', () => {
  const html = read('index.html');
  const linked = [...html.matchAll(/href="assets\/css\/([a-z-]+\.css)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(linked, [...GLOBAL_SHEETS].sort(), 'index.html and GLOBAL_SHEETS disagree');
});

/** Static import closure of a module, staying inside the given stop set. */
function closure(entry, stopAt) {
  const seen = new Set();
  const stack = [entry];
  while (stack.length) {
    const rel = stack.pop();
    if (seen.has(rel)) continue;
    if (rel !== entry && stopAt.has(rel)) continue;
    seen.add(rel);
    let src;
    try {
      src = read(rel);
    } catch {
      continue;
    }
    for (const m of src.matchAll(/from '(\.\.?\/[^']+)'/g)) {
      const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[1]));
      if (!seen.has(resolved)) stack.push(resolved);
    }
  }
  return seen;
}

const routeViewModules = new Set(viewModule.values());

/** Class tokens defined by a stylesheet. */
function sheetClasses(rel) {
  const src = read(rel);
  const out = new Set();
  for (const m of src.matchAll(/\.([a-zA-Z][a-zA-Z0-9_-]*)/g)) out.add(m[1]);
  return out;
}

const globalClasses = new Set();
for (const sheet of GLOBAL_SHEETS)
  for (const c of sheetClasses(`assets/css/${sheet}`)) globalClasses.add(c);

/** Literal class tokens a module renders, plus how many dynamic sites it has. */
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
 * card that closes it; the test fails when a hit stops reproducing, so an entry
 * cannot outlive its defect.
 */
const KNOWN = new Map([
  ['mushaf-sheet__row', 'row 108: Offline renders it; move the rule to a global sheet'],
  ['mushaf-sheet__label', 'row 108: Offline'],
  ['mushaf-sheet__row--toggle', 'row 108: Offline'],
  ['review-digest__rows', 'row 108: Home renders it'],
  ['review-digest__row', 'row 108: Home'],
  ['panel--review-digest', 'row 108: Home'],
  ['panel--hifz', 'row 108: Home'],
  ['hifz-due', 'row 108: Home'],
  ['tajweed-legend__swatch', 'row 108: the course list renders it'],
  ['tajweed-legend__swatch--plain', 'row 108: the course list'],
  ['mushaf-folder-chip-wrap', 'row 108: Settings renders it'],
]);

test('route-scoped CSS: every literal class rendered outside a reader route is globally styled', () => {
  const problems = [];
  let dynamicSites = 0;
  const seenHits = new Set();

  for (const [key, entry] of Object.entries(ROUTE_CSS)) {
    const sheet = path.posix.basename(entry.href);
    const classes = sheetClasses(entry.href);
    const readerModules = new Set();
    for (const view of entry.views) {
      const mod = moduleByViewValue.get(view);
      if (mod) for (const m of closure(mod, routeViewModules)) readerModules.add(m);
    }
    for (const rel of allJs()) {
      if (readerModules.has(rel)) continue;
      const { tokens, dynamic } = renderedClasses(rel);
      dynamicSites += dynamic;
      for (const token of tokens) {
        if (!classes.has(token) || globalClasses.has(token)) continue;
        seenHits.add(token);
        if (KNOWN.has(token)) continue;
        problems.push(
          `<${token}> is styled only in assets/css/${sheet}, which the ${key} routes never load, but ${rel} renders it. Fix: move the rule to a global sheet (components.css or cards.css), or add the view to ROUTE_CSS.${key}.views if the whole view belongs there.`
        );
      }
    }
  }

  const stale = [...KNOWN.keys()].filter((cls) => !seenHits.has(cls));
  assert.deepEqual(
    stale,
    [],
    'KNOWN entries that no longer reproduce - remove them from the queue'
  );
  assert.deepEqual(
    problems.sort(),
    [],
    `route-scoped CSS hits (dynamic class sites skipped: ${dynamicSites}):\n  ${problems.sort().join('\n  ')}`
  );
});

function allJs() {
  const out = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(path.join(root, dir))) {
      const rel = `${dir}/${name}`;
      const full = path.join(root, rel);
      if (fs.statSync(full).isDirectory()) walk(rel);
      else if (name.endsWith('.js')) out.push(rel);
    }
  };
  walk('js');
  return out;
}
