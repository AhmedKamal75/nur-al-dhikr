/**
 * tests/helpers/mushaf-page.mjs — a state that actually draws a glyph page.
 *
 * (2026-12-29) Why this file exists. Every attempt today to assert something
 * about the print page failed for the same reason and it was not the font: the
 * view was handed a state with no route in it, so `mushafRoutePage()` returned
 * no page, the page document was looked up under the wrong key, and
 * `renderMushaf()` returned the loading skeleton. A test built on that state
 * passes or fails for reasons that have nothing to do with the reader, which is
 * worse than no test.
 *
 * The five things a glyph page needs, in the order they are missed:
 *   - state.activeParams.page, the route. Without it there is no page at all.
 *   - state.mushaf.meta, the index (data/mushaf-meta.json).
 *   - state.mushaf.lines, the printed line grid (data/mushaf/lines.json). A page
 *     cannot draw its rows without it, and the render says so rather than
 *     guessing.
 *   - state.mushaf.pages[page], the verses (data/mushaf/<page>.json).
 *   - state.mushaf.glyphs, the print's own glyph stream (data/mushaf/glyphs.json).
 *
 * No font is involved: the host renders hidden and the face decides only when it
 * is revealed. That is why the render can be asserted in a unit test at all, and
 * why the fixture needs no font set - one page's face is enough for the e2e half,
 * where a real face is required.
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { initialState } from '../../js/core/state/initial.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readJSON = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));

let shared = null;
function data() {
  if (!shared) {
    shared = {
      meta: readJSON('data/mushaf-meta.json'),
      lines: readJSON('data/mushaf/lines.json'),
      glyphs: readJSON('data/mushaf/glyphs.json'),
      pages: new Map(),
    };
  }
  return shared;
}

/**
 * A state that renders `page` as the reader sees it: the glyph host present and
 * hidden, the text page drawn underneath it.
 *
 * @param {number} page  1..604
 * @param {(s: object) => object} [mutate]  applied before rendering, for a test
 *   that needs a preference or a fullscreen flag.
 */
export function mushafStateWithPage(page, mutate) {
  const d = data();
  const key = String(Number(page));
  if (!d.pages.has(key)) d.pages.set(key, readJSON(`data/mushaf/${key}.json`));
  const state = initialState();
  state.mushaf.meta = d.meta;
  state.mushaf.lines = d.lines;
  state.mushaf.glyphs = d.glyphs;
  state.mushaf.pages = { ...state.mushaf.pages, [key]: d.pages.get(key) };
  // The route is what makes this a page rather than a skeleton.
  state.activeParams = { page: key };
  return mutate ? mutate(state) : state;
}

/** The same state minus the route: the skeleton every earlier test got. */
export function mushafStateWithoutRoute(page) {
  const state = mushafStateWithPage(page);
  state.activeParams = {};
  return state;
}
