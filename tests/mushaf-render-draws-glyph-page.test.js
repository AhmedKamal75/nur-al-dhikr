/**
 * tests/mushaf-render-draws-glyph-page.test.js — the view can be made to draw
 * the print page in a test at all.
 *
 * (2026-12-29) Three times today an assertion about this surface could not be
 * written: the kashida spec could not drive a real turn, the reveal guard could
 * not find a host, and the render test drew the loading skeleton. The last one
 * was not the font - it was a state with no route in it (see
 * tests/helpers/mushaf-page.mjs). This file holds the fixture itself in place,
 * so the next assertion on this surface starts from a page that is actually
 * there.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { renderMushaf } from '../js/views/mushafReader.js';
import { rowsForPage } from '../js/domain/mushafGlyphRows.js';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mushafStateWithPage, mushafStateWithoutRoute } from './helpers/mushaf-page.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GLYPHS = JSON.parse(readFileSync(join(ROOT, 'data', 'mushaf', 'glyphs.json'), 'utf8'));

/** Every row the print has, drawn as a line. Exact, not a floor: a dropped row
 *  pulls fifteen lines of Qur'an up the page and nothing else would notice. */
function linesInHost(html) {
  const start = html.indexOf('class="mushaf-glyph-host"');
  assert.ok(start >= 0, 'a glyph host was drawn');
  const end = html.indexOf('<div class="mushaf-lines"', start);
  const host = html.slice(start, end < 0 ? undefined : end);
  return (host.match(/class="mushaf-line[ "]/g) ?? []).length;
}

test('the fixture draws the print page: a glyph host, hidden, with its rows', () => {
  const html = renderMushaf(mushafStateWithPage(2), {});
  assert.ok(!html.includes('mushaf-loading'), 'the page rendered rather than the skeleton');
  assert.match(html, /<div class="mushaf-glyph-host" data-glyph-page="2" hidden>/);
  const rows = rowsForPage(GLYPHS, 2).length;
  assert.equal(rows, 8, 'page 2 is eight rows: the surah band, the basmala, six of verse');
  assert.equal(linesInHost(html), rows, 'every row the print has is a line on the page');
  assert.match(html, /class="mushaf-lines mushaf-lines--glyph"/, 'the rows sit in the glyph root');
});

test('the text page is drawn underneath, so the fallback is the reader s page', () => {
  const html = renderMushaf(mushafStateWithPage(2), {});
  // The host is immediately followed by the text block the reveal hides. If this
  // sibling ever disappears, a failed face leaves a blank page instead.
  const host = html.indexOf('class="mushaf-glyph-host"');
  const after = html.slice(host);
  assert.match(after, /<\/div><div class="mushaf-lines"/, 'the text layer follows the host');
});

test('a light page draws too, so a guard on two pages is a guard on the render', () => {
  const html = renderMushaf(mushafStateWithPage(13), {});
  assert.match(html, /<div class="mushaf-glyph-host" data-glyph-page="13" hidden>/);
  const rows = rowsForPage(GLYPHS, 13).length;
  assert.equal(rows, 15, 'page 13 is a full fifteen-row page');
  assert.equal(linesInHost(html), rows, 'a full page draws all fifteen');
});

test('without the route there is no page, which is what made the old tests vacuous', () => {
  // The negative half, and the reason this file exists: the same state minus
  // activeParams is the skeleton. A test written on that state asserts nothing
  // about the reader, so this asserts the difference explicitly.
  const html = renderMushaf(mushafStateWithoutRoute(2), {});
  assert.ok(html.includes('mushaf-loading'), 'no route, no page');
  assert.ok(!html.includes('mushaf-glyph-host'), 'and no host to assert on');
});
