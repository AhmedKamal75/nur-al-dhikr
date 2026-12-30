/**
 * The prepared drag stage is not the reader's page.
 *
 * (2026-12-30) mushafSwipe builds the next gesture's surfaces while the page sits
 * still and keeps them in a hidden, inert stage inside `document.body`. That one
 * append is the only reason two unfiltered queries cannot see it: the settle wait
 * in the same file reads `#main .mushaf-book`, and mushafDwell reads
 * `#main .view--mushaf .mushaf-page[data-page]`. If the stage ever moves inside
 * #main, the settle loop reads the DESTINATION page off the clone's
 * `data-mushaf-page` and exits believing the route rendered before it has, and
 * dwell credits a page the reader never turned to after fifteen seconds. Neither
 * failure throws; both are quiet.
 *
 * So this file holds the two properties that keep it safe: the stage is appended
 * to body, and both queries filter it. It also holds the adoption guard for the
 * fit scale, because that is the drift the harness caught (9px on one paper, 18px
 * on another) and the box check cannot see a custom property move.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

test('the prepared stage is appended to body, never inside #main', () => {
  const swipe = read('js/app/mushafSwipe.js');
  assert.match(
    swipe,
    /document\.body\.append\(stage\)/,
    'the stage must be appended to document.body: the two queries below rely on it'
  );
  assert.doesNotMatch(
    swipe,
    /#main[^;\n]*\.append\(stage\)/,
    'the stage must never be appended inside #main'
  );
});

test('the settle wait reads a book that is not the stage', () => {
  const swipe = read('js/app/mushafSwipe.js');
  assert.match(
    swipe,
    /querySelectorAll\('#main \.mushaf-book'\)[\s\S]{0,160}closest\('\.mushaf-drag-prepared'\)/,
    "the settle loop must skip the stage: a clone's data-mushaf-page holds the destination page"
  );
});

test('dwell does not credit a page the reader never turned to', () => {
  const dwell = read('js/app/mushafDwell.js');
  assert.match(
    dwell,
    /closest\('\.mushaf-drag-prepared'\)/,
    'noteMushafDrawn must filter the prepared stage out of its page list'
  );
});

test('adoption compares the fit scale the incoming page was drawn at', () => {
  const swipe = read('js/app/mushafSwipe.js');
  const adopt = swipe.slice(swipe.indexOf('function adoptPrepared'));
  const body = adopt.slice(0, adopt.indexOf('\n  }'));
  assert.match(
    body,
    /p\.fitScale\s*!==\s*live\.getPropertyValue\('--mushaf-fit-scale'\)/,
    'adoptPrepared must COMPARE the prepared --mushaf-fit-scale against the live wrap: it moves without the box moving'
  );
  assert.match(
    swipe,
    /g\.fitScale = inherited\.getPropertyValue\('--mushaf-fit-scale'\)/,
    'the prepared record must carry the scale it was built at'
  );
  assert.match(
    body,
    /dropPrepared\(\)/,
    'a preparation that no longer matches must be thrown away, not used'
  );
});

test('adoption compares the surah-names face and the strip it changes', () => {
  const swipe = read('js/app/mushafSwipe.js');
  const adopt = swipe.slice(swipe.indexOf('function adoptPrepared'));
  const body = adopt.slice(0, adopt.indexOf('\n  }'));
  assert.match(
    body,
    /p\.faceLoaded !== surahNamesReady\(\)/,
    'the surah-names face is the one face-dependent change that is not a custom property'
  );
  assert.match(
    body,
    /p\.cartouche !== liveCartouche\(\)/,
    'the strip the face stamps is the observable a reader sees: 20.8px against 23.8px'
  );
  assert.match(
    swipe,
    /g\.faceLoaded = surahNamesReady\(\)/,
    'the prepared record must carry the face state it was built at'
  );
});
