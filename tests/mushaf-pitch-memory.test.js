/**
 * tests/mushaf-pitch-memory.test.js — a page drawn twice keeps the pitch it was fitted at.
 *
 * THE FAULT THIS HOLDS (owner's recording, 31 December 18:04, page 525 at 576x1280):
 * the fit scale is remembered and rendered back on every draw, and the row pitch was
 * not - it was written straight onto the page element by pitchEachPage. So a page that
 * is drawn a second time (the text-to-glyph redraw when the face arrives, a patch, any
 * re-render) came back at the CSS default 8.05cqw - 46.4px at 576 wide - while the type
 * stayed fitted. Measured on that page: rows at 46px with a committed scale of 1.448,
 * the text stopping three quarters down the page, and nothing re-fits a committed page,
 * so the reader keeps it until they turn off it.
 *
 * The property, not the line: after a page has been fitted, ANY later draw of that page
 * carries the fitted pitch, and a page that was never fitted does not inherit it.
 */
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

import {
  committedFitStyle,
  rememberMushafFit,
  resetMushafFit,
  mushafFitKey,
} from '../js/domain/mushafFit.js';
import { mushafPageArticle } from '../js/views/mushafPageArticle.js';

// THE PITCH MEMORY IS IMPORTED WEAKLY ON PURPOSE. A test that cannot even load on the
// tree it is meant to indict fails for the wrong reason - "no such export" - and says
// nothing about what a reader saw. With the fallback, the same tree renders the page,
// the second draw comes back without its pitch, and the failure names the fault.
const pitchMemory = await import('../js/domain/mushafFit.js').catch(() => ({}));
const committedPitchStyle = pitchMemory.committedPitchStyle ?? (() => '');
const memory = pitchMemory;
const rememberMushafPitch = pitchMemory.rememberMushafPitch ?? (() => {});

const KEY = mushafFitKey({ autoFit: true, fontScale: 1 }, { w: 576, h: 1280 });
const FITTED_PITCH = '80.93px';
const FITTED_SCALE = '1.448';

/** The style string the reader hands the article for one page. */
const styleFor = (pageNum) => `--mushaf-font-scale:1;${committedPitchStyle(KEY, pageNum)}`;

/** The page as it reaches the DOM, which is what a reader sees. */
const drawPage = (pageNum) =>
  mushafPageArticle({
    pageNum,
    doc: null,
    dir: '',
    fsAnim: '',
    prefs: { pageFlipAnimation: false },
    pageStyleVars: styleFor(pageNum),
    fontAttr: '',
    juzLabel: '',
    rowsHTML: '<div class="mushaf-line"></div>',
    gridFailed: false,
    lang: 'ar',
  });

test('a fitted page is drawn again at its own pitch, not at the print default', () => {
  resetMushafFit();
  // The first draw: the fit measured this page and committed both values.
  rememberMushafFit(FITTED_SCALE, KEY, '525');
  rememberMushafPitch(FITTED_PITCH, KEY, '525');
  // The second draw - the redraw the face's arrival causes.
  const html = drawPage(525);
  assert.match(
    html,
    /--mushaf-row-pitch:80\.93px;/,
    'the second draw of page 525 came back without its fitted row pitch'
  );
  assert.doesNotMatch(html, /--mushaf-row-pitch:8\.05cqw/);
  // And the scale it was fitted with is still there beside it.
  assert.equal(committedFitStyle(KEY, '525'), `--mushaf-fit-scale:${FITTED_SCALE};`);
});

test('a page that was never fitted takes the surface pitch rather than the print default', () => {
  // (2026-12-31, Main) SUBSTITUTION, NOT SILENCE. A page with no pitch of its own used
  // to fall through to the CSS default 8.05cqw - the print's own pitch, and the value in
  // the owner's recording. A legal pitch from this surface is the better frame; what it
  // must not be is quiet, which the next test holds.
  resetMushafFit();
  rememberMushafPitch(FITTED_PITCH, KEY, '525');
  assert.equal(committedPitchStyle(KEY, '526'), `--mushaf-row-pitch:${FITTED_PITCH};`);
  assert.doesNotMatch(drawPage(526), /--mushaf-row-pitch:8\.05cqw/);
});

test('the pitch is remembered per surface key, like the scale', () => {
  resetMushafFit();
  rememberMushafPitch(FITTED_PITCH, KEY, '525');
  const otherBox = mushafFitKey({ autoFit: true, fontScale: 1 }, { w: 576, h: 900 });
  assert.equal(
    committedPitchStyle(otherBox, '525'),
    '',
    'a pitch measured in one box must not answer in another'
  );
});

test('reset forgets the pitches as well as the scales', () => {
  rememberMushafPitch(FITTED_PITCH, KEY, '525');
  resetMushafFit();
  assert.equal(committedPitchStyle(KEY, '525'), '');
});

test('a page with no pitch of its own is drawn at the surface last pitch, and says so', () => {
  resetMushafFit();
  rememberMushafPitch(FITTED_PITCH, KEY, '525');
  const warns = [];
  const real = console.warn;
  console.warn = (...args) => warns.push(args.join(' '));
  let html;
  try {
    html = drawPage(526);
  } finally {
    console.warn = real;
  }
  assert.match(html, /--mushaf-row-pitch:80\.93px;/, 'the page fell through to the print default');
  assert.doesNotMatch(html, /--mushaf-row-pitch:8\.05cqw/);
  assert.ok(
    warns.some((line) => /substituting/.test(line)),
    'a substitution that says nothing makes a skipped page invisible again'
  );
});

test('with no pitch on the surface at all, nothing is substituted', () => {
  resetMushafFit();
  assert.equal(committedPitchStyle(KEY, '526'), '');
});

test('the fit actually writes the pitch memory - the memory is not dead code', () => {
  // (2026-12-31) THE MEMORY WAS DEAD ONCE TODAY. byPagePitch existed, the page article
  // rendered from it, and the tests passed - because the tests call rememberMushafPitch
  // themselves and nothing in the fit ever did. A writer that is never called is the same
  // fault as a guard that is never run, so the wiring is asserted where it lives.
  // WHAT THIS PROVES: autoFit.js calls the writer from pitchEachPage.
  // WHAT IT DOES NOT PROVE: that the call is reached on a given page - that is the
  // panel's count of live pages painted without a pitch, and the runtime trace.
  const src = readFileSync(new URL('../js/app/autoFit.js', import.meta.url), 'utf8');
  assert.match(src, /rememberMushafPitch\(/, 'pitchEachPage does not write the pitch memory');
  assert.match(src, /function pitchEachPage\(wrap, fitKey/, 'pitchEachPage does not take the key');
});

test('every substitution is counted, and a walk where each page has its own pitch counts zero', () => {
  const subs = memory.mushafPitchSubstitutions ?? (() => -1);
  const resetSubs = memory.resetMushafPitchSubstitutions ?? (() => {});
  resetMushafFit();
  resetSubs();
  rememberMushafPitch(FITTED_PITCH, KEY, '525');
  assert.equal(subs(), 0, 'nothing borrowed yet');
  committedPitchStyle(KEY, '526');
  committedPitchStyle(KEY, '527');
  assert.equal(subs(), 2, 'two pages borrowed a pitch and the counter did not see it');
  // a page with its own pitch never borrows
  committedPitchStyle(KEY, '525');
  assert.equal(subs(), 2);
});
