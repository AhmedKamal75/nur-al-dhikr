/**
 * tests/mushaf-reveal-survives-render.test.js — a re-render must not put the
 * text page back under a reader who is reading the print page.
 *
 * (2026-12-30) THE DEFECT, measured on the page at 390x844 with 4x CPU: the
 * print page is drawn, and then it flips to the text typeface and back - at
 * 17.9s, 23.4s and 29.0s in one run, each time for about 120ms. Wrapping the
 * store's dispatch named the triggers: OFFLINE_PROGRESS_SET, then
 * SETTINGS_UPDATE + OFFLINE_PROGRESS_SET, then MUSHAF_PAGE_VISITED.
 *
 * THE LAST ONE IS THE POINT: the reader's own page turn re-renders the view and
 * breaks the page they just turned to. So this was never "a background job
 * annoys the reader" - every dispatch is a trigger.
 *
 * THE MECHANISM, and it is not a new node: the host element survives (a JS
 * expando on it survives every flip), but `patchElement` in the renderer
 * reconciles ATTRIBUTES against the render's HTML - which carries `hidden` and
 * no `data-revealed`/`data-ready` - so the patcher re-applies `hidden` and
 * DELETES the two attributes the reveal wrote. The reveal pass then runs again
 * 100-150ms later and puts them back. That is the typeface change.
 *
 * SO THE GUARD CANNOT BE NODE IDENTITY, which never changes and would have been
 * green right through this. It has to be the attributes: after a render, a page
 * whose face has arrived must still be revealed, still not hidden, and still
 * carry data-ready. The only way a render can guarantee that is to EMIT those
 * attributes itself, which is what these tests hold in place.
 *
 * And the one-line cause of the first attempt at this fix failing on the page:
 * `markGlyphFontReady` was called in lazyData.js without being imported, so the
 * call threw inside the fetch's .then, the .catch swallowed it and returned
 * { ok: false }, EVERY page font reported failure, and the print page never
 * revealed at all. lint says it in one line (no-undef); this file says it too,
 * because a rule that lives only in a leg is a rule that comes back.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { renderMushaf } from '../js/views/mushafReader.js';
import { markGlyphFontReady } from '../js/domain/mushafGlyphRows.js';
import { mushafStateWithPage } from './helpers/mushaf-page.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * (2026-12-30) "The face has arrived" now means IN THE DOCUMENT, not just fetched.
 * markGlyphFontReady records bytes in hand; the render asks document.fonts.check
 * as well, because a face the browser has not loaded draws the fallback - the
 * font's inventory. These tests model the whole state, not half of it.
 */
const stubFace = (page, status = 'loaded') => {
  // THE BROWSER'S REAL SHAPE, INCLUDING ITS LIE. document.fonts is an iterable of
  // FontFace records, and check() answers TRUE for a family that is not in the
  // set at all - the reviewer measured that on the live build with a family name
  // that does not exist. A stub whose check() answers false for other families
  // models the browser backwards: it makes the gate look like it works.
  const faces = page == null ? [] : [{ family: `"qcf-v2-p${page}"`, status }];
  faces.check = () => true;
  globalThis.document = { fonts: faces };
};
const clearFace = () => {
  delete globalThis.document;
};

const hostTag = (html) => {
  const i = html.indexOf('class="mushaf-glyph-host"');
  return i < 0 ? '' : html.slice(i, html.indexOf('>', i) + 1);
};

test('a page whose face has arrived renders revealed, with the text layer hidden', () => {
  stubFace(2);
  markGlyphFontReady(2);
  const html = renderMushaf(mushafStateWithPage(2), {});
  const tag = hostTag(html);
  assert.match(tag, /data-revealed="1"/, 'the render emits the reveal the pass would write');
  assert.match(tag, /data-ready="1"/, 'and the ready mark the pass would write');
  assert.ok(!/\shidden[\s>]/.test(tag), 'a ready page is not rendered hidden');
  assert.ok(
    html.includes('<div class="mushaf-lines" hidden>'),
    'the text page underneath is rendered hidden, so it cannot show through'
  );
});

test('a face that is declared but still loading is not a face to draw', () => {
  // The reviewer's case: the family is in the set, its status is not 'loaded',
  // and the page must still be the text page. check() says true for it - the
  // stub models that - so this test fails for any code that asks check().
  stubFace(2, 'loading');
  markGlyphFontReady(2);
  const html = renderMushaf(mushafStateWithPage(2), {});
  const tag = hostTag(html);
  assert.ok(tag.includes('hidden'), 'a loading face does not reveal the print page');
  assert.ok(!html.includes('<div class="mushaf-lines" hidden>'), 'the text page is what is shown');
});

test('a page whose bytes arrived but whose face is not loaded draws the TEXT page', () => {
  // THE FAULT AHMED PHOTOGRAPHED. markGlyphFontReady records bytes in hand; a
  // face the browser has not loaded paints every glyph in the fallback, which is
  // the font's own inventory ("مع مخ مج لي لخ") instead of the surah. So a page
  // is drawn as the print only when document.fonts.check says the face is there,
  // and this is the state that used to draw the inventory.
  clearFace();
  markGlyphFontReady(2);
  const html = renderMushaf(mushafStateWithPage(2), {});
  const tag = hostTag(html);
  assert.ok(tag.includes('hidden'), 'the glyph layer waits');
  assert.ok(!tag.includes('data-ready'), 'and claims nothing');
  assert.ok(
    !html.includes('<div class="mushaf-lines" hidden>'),
    'the text page is what the reader sees - readable Arabic, never the inventory'
  );
});

test('a page whose face has NOT arrived still renders hidden, text page first', () => {
  // The fallback is not a casualty of the fix: a page waiting for its face is
  // the text page, and it must stay that way.
  const html = renderMushaf(mushafStateWithPage(13), {});
  const tag = hostTag(html);
  assert.match(tag, /\shidden[\s>]/, 'an unready page waits, hidden');
  assert.ok(!tag.includes('data-revealed'), 'and claims nothing it has not got');
  assert.ok(!html.includes('<div class="mushaf-lines" hidden>'), 'the text page is visible');
});

test('the render emits exactly the attributes the reveal writes, so a patch has nothing to undo', () => {
  // The invariant the whole fix rests on. revealReadyGlyphPages() sets
  // host.hidden = false, dataset.revealed = '1', dataset.ready = '1'. If the
  // render emits a subset, the patcher strips the rest on the next dispatch.
  stubFace(2);
  markGlyphFontReady(2);
  const tag = hostTag(renderMushaf(mushafStateWithPage(2), {}));
  for (const attr of ['data-revealed', 'data-ready']) {
    assert.ok(tag.includes(attr), `the render carries ${attr}`);
  }
  assert.ok(!/\shidden[\s>]/.test(tag), 'and does not carry hidden');
});

test('a revealed page carries its own face, not just the attributes', () => {
  // (2026-12-30, reviewer) THE ATTRIBUTES WERE GREEN ON A PAGE OF CIRCLES. On a
  // warm load the face is already in document.fonts, so the render claims the
  // page revealed on the first paint - and the reveal pass, which used to write
  // the family, had nothing to do for a revealed host. The elements carried no
  // qcf-v2-pN at all and every glyph drew as a numbered circle. So the guard has
  // to assert the FACE, not the flag.
  stubFace(2);
  markGlyphFontReady(2);
  const html = renderMushaf(mushafStateWithPage(2), {});
  assert.match(
    html,
    /class="mushaf-lines mushaf-lines--glyph" style="--mushaf-glyph-family: &quot;qcf-v2-p2&quot;"/,
    "the glyph root carries the page's own family"
  );
});

test('lazyData imports what it calls - the one-line bug that cost a day', () => {
  // 69c86bc1 called markGlyphFontReady without importing it: the throw was
  // swallowed by the fetch's .catch, every font reported failure, and the page
  // never revealed. lint catches it; so does this, in the same run as the rest.
  const src = readFileSync(join(ROOT, 'js', 'app', 'lazyData.js'), 'utf8');
  assert.match(
    src,
    /import\s*\{[^}]*markGlyphFontReady[^}]*\}\s*from\s*'\.\.\/domain\/mushafGlyphRows\.js'/,
    'markGlyphFontReady is called in lazyData and must be imported there'
  );
});
