/**
 * tests/e2e-tiering.test.js - the coverage assertion for the viewport tiering.
 *
 * The tiering moves tests off projects, which is the one thing that can narrow
 * coverage silently: a test that stops running somewhere fails nothing, it just
 * stops. So the tags are checked against what each test actually does, and the
 * project configuration is checked against the rule the tags encode.
 *
 * The scan is deliberately the same one that produced the tags - a test is
 * pinned when it calls setViewportSize or a local helper that does. If the two
 * ever disagree, this test is the one that is right: a tagged test that no
 * longer pins anything would be running on one project for no reason, and an
 * untagged test that pins is on all four, which costs runs but loses nothing.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const E2E = path.join(ROOT, 'tests/e2e');
const GEOM =
  /getBoundingClientRect|boundingBox|toHaveCSS|scrollWidth|clientWidth|offsetWidth|getComputedStyle|elementFromPoint|probeLayout|innerWidth|getClientRects|toHaveScreenshot/;

/** Local helpers whose body pins a viewport, so a call to one pins the test. */
function pinningHelpers(src) {
  const names = new Set();
  const patterns = [
    /(?:async\s+)?function\s+(\w+)\s*\([^)]*\)\s*\{/g,
    /(?:const|let)\s+(\w+)\s*=\s*async\s*\([^)]*\)\s*=>\s*\{/g,
  ];
  for (const re of patterns) {
    for (const m of src.matchAll(re)) {
      let depth = 1;
      let i = m.index + m[0].length;
      const start = i;
      while (i < src.length && depth > 0) {
        if (src[i] === '{') depth += 1;
        else if (src[i] === '}') depth -= 1;
        i += 1;
      }
      if (src.slice(start, i).includes('setViewportSize')) names.add(m[1]);
    }
  }
  return names;
}

function scan() {
  const files = readdirSync(E2E)
    .filter((f) => f.endsWith('.spec.js'))
    .sort();
  const rows = [];
  for (const file of files) {
    const src = readFileSync(path.join(E2E, file), 'utf8');
    const helpers = pinningHelpers(src);
    const titleRe = /\btest\s*(?:\.\w+\s*)?\(\s*([`'"])((?:[^`'"\\]|\\.){0,200}?)\1/g;
    for (const m of src.matchAll(titleRe)) {
      const title = m[2];
      const start = m.index;
      const rest = src.slice(m.index + m[0].length);
      const next = rest.search(/\n\s*(?:test|test\.describe)\s*[(`]/);
      const body = src.slice(start, next === -1 ? src.length : m.index + m[0].length + next);
      const pinned =
        body.includes('setViewportSize') ||
        [...helpers].some((h) => new RegExp(`\\b${h}\\s*\\(`).test(body));
      rows.push({ file, title, pinned, geometry: GEOM.test(body), body });
    }
  }
  return rows;
}

test('every tagged test pins a viewport, and every pinned test is tagged', () => {
  const rows = scan();
  assert.ok(
    rows.length > 300,
    `scanned ${rows.length} tests - the scan itself must find the suite`
  );

  // Pinned and judged too thin to classify: they stay untagged on purpose and
  // run everywhere. Listed so a new one cannot join them silently.
  const UNTAGGED_BY_DESIGN = new Set([
    'audio-ticket-races.spec.js',
    'mushaf-memorize-layout.spec.js',
    'shared-sleep-timer.spec.js',
  ]);

  const problems = [];
  for (const row of rows) {
    const tagged = /@geometry|@state/.test(row.title);
    if (tagged && !row.pinned) {
      problems.push(`${row.file}: tagged but pins nothing - "${row.title}"`);
    }
    if (row.pinned && !tagged && !UNTAGGED_BY_DESIGN.has(row.file)) {
      problems.push(`${row.file}: pins a viewport and carries no tier tag - "${row.title}"`);
    }
    if (/@state/.test(row.title) && row.geometry) {
      problems.push(`${row.file}: tagged @state but asserts geometry - "${row.title}"`);
    }
  }
  assert.deepEqual(problems, [], `tiering disagreements:\n${problems.join('\n')}`);
});

test('the tiering keeps the coverage it claims', () => {
  const config = readFileSync(path.join(ROOT, 'playwright.config.js'), 'utf8');

  // Every project except desktop excludes @state: a state-only pinned test runs
  // once, on desktop.
  assert.match(
    config,
    /name: 'phone',\s*grepInvert: \/@state\//,
    'phone must exclude @state so a state-only test runs on desktop alone'
  );
  // The two narrow viewports exclude both tiers, so they run exactly the
  // unpinned tests - the 274 that measure nothing they pinned.
  for (const project of ['phone-landscape', 'tablet']) {
    assert.match(
      config,
      new RegExp(`name: '${project}',\\s*grepInvert: /@state\\|@geometry/`),
      `${project} must exclude both tiers so it runs only unpinned tests`
    );
  }
  // No include-grep anywhere: exclusion-only is what makes "untagged runs
  // everywhere" true by construction rather than by inspection.
  const includes = config.match(/\bgrep:\s*\//g) ?? [];
  assert.equal(includes.length, 0, 'no project may use an include-grep');
});

test('the tag counts are the ones the commit message reports', () => {
  const rows = scan();
  const state = rows.filter((r) => /@state/.test(r.title)).length;
  const geometry = rows.filter((r) => /@geometry/.test(r.title)).length;
  const untagged = rows.length - state - geometry;
  // Reported in the release commit: 42 state, 50 geometry, 3 pinned-but-thin,
  // and the rest unpinned. A change here is a change to the tiering, and the
  // commit message that says otherwise would be wrong. (v5.17.314) the
  // first-run card's viewport-pinning tests joined the tiers: one @state,
  // three @geometry.
  // (v5.17.323) C119 added three @state tests: a page that grows after landing
  // keeps the verse on screen, a successful reveal leaves the give-up silent,
  // and the give-up is visible wherever the failure leaves the reader. (v5.17.324)
  // a fourth: the notice goes when the reader finds the verse and does not come
  // back. (v5.17.325) C120 added two more for the hadith reveal: its give-up is
  // visible where the failure leaves the reader, and a successful reveal leaves
  // it silent. None pins a viewport, so they belong to the state tier. 42 -> 48.
  // (2026-12-25, C114) 48 -> 49: settings-sheet-discard pins 1440x900 because
  // the adhan sheet is opened from the desktop view menu, and asserts state -
  // the sheet closed and no discard prompt appeared - never a pixel.
  // (2026-12-30) 49 -> 50: debug-gesture-trace pins 390x844 and reads the app's
  // own snapshot of a real drag - the four parts and their source - so it asserts
  // state, not geometry. It shipped pinned and untagged; this is the test doing
  // its job on the spec that landed this morning.
  assert.equal(state, 50, `@state count moved to ${state}`);
  // (v5.17.319) C119 added one @geometry test: the reveal's disarmed half pins a
  // viewport to ask whether an off-screen target stays off screen, so it joins
  // the geometry tier. 49 -> 50.
  // (v5.17.333) 50 -> 51: nav-drawer-escape-boot's bound-once test pins 393x852
  // because the drawer is the phone surface.
  // (2026-12-26) 54 -> 55: mushaf-page-fit walks all 604 pages at 390x844 and
  // measures each page's bottom edge, so it is a geometry test and says so. It
  // was pinned and untagged since it landed, which is what this test is for.
  // (2026-12-28) 55 -> 57: mushaf-zoom pins 360x800 and measures the sheet's own
  // geometry - its width, its type, its row count, whether a row leaves it, and
  // whether the far edge is reachable - so it is a geometry test and says so. It
  // was pinned and untagged, which is what this test is for.
  // (2026-12-28) 57 -> 58: mushaf-face-registered pins 390x844, the phone the
  // mushaf is read on, and reads the computed style of the page's text - the
  // face in document.fonts, the family it resolves to, and its opacity. It is
  // the test that would have caught the @font-face the parser discarded and the
  // dimming rule that escaped its selector, both of which every other mushaf
  // test passed through.
  // (2026-12-28) 58 -> 59: mushaf-fullscreen-nothing-over-the-page pins 360x800
  // and measures rects - the juz medallion's box against every other element's -
  // so it is a geometry test. It is the one that caught the floating language
  // button lying on the medallion.
  // (2026-12-28) 59 -> 60: mushaf-fit-draws-what-it-solved pins 360x800 and
  // compares the drawn line-height and row height against the pitch the engine
  // wrote, so it is a geometry test. It is the one that would have caught the
  // 2.4 line-height that outranked the fit and the shrinkable flex row.
  // (2026-12-29) 60 -> 62: mushaf-verse-first pins 390x844 twice - the verse tap
  // that must leave the chrome alone, and the two gestures that bring it back.
  // (5.17.385) 62 -> 63: mushaf-kashida-cost measures a page turn's forced
  // layouts and main-thread task time on two pages at 390x844 - a dense one and
  // a light one - because the cost was a property of the loop and a guard that
  // only watched the light page would have been green while the reader waited a
  // second on the dense one. The scan counts test DECLARATIONS, and those two
  // runs come from one declaration inside a loop over the two page numbers, so
  // the count moves by one.
  // (2026-12-30) 63 -> 64: mushaf-fonts-row-states pins 320 and 390 and measures
  // whether anything reaches past the edge - the faces row's not-downloaded
  // state has to fit the narrowest phone the app supports, and a sentence that
  // wraps into a sideways scroll is a layout fault, not a wording one. The scan
  // counts declarations, and the two widths come from one declaration in a loop,
  // so the count moves by one.
  // (2026-12-31) 64 -> 68: mushaf-reveal-contract was rewritten because the old six asserted a
  // scroll model the app left. It carried two tagged tests and now carries six, every one pinned at
  // 390x844 and measuring rects or the wrap's scroll position - the sixth is the frame trace that
  // says the reveal glides rather than teleports.
  // (2027-01-01) 69 -> 71: hadith-count-grouping and count-grouping-sweep each declare their
  // @geometry tests once and walk both locales through them, so the count moves by two and every
  // width stays in one declaration.
  // (2 Jan 2027) 71 -> 73, two new geometry tests, each measuring a box or a
  // painted pixel: e2e/mushaf-font-preview-box.spec.js measures the four faces'
  // line boxes against the box that holds them at 390x844 (it shipped pinned and
  // untagged), and e2e/palette-tiles-paint-the-palette.spec.js reads the
  // computed background of the eleven palette tiles in both modes.
    // (2027-01-02, 5.17.434) 72 -> 77: mushaf-medallion-hit pins 844x390 and
  // 390x844 and measures where a tap lands - a verse number's own centre, a
  // word's centre, paper with no ink on it, and every number above the fold on
  // two pages in both orientations. Five tests, all geometry.
  // (2027-01-02, 5.17.435) 77 -> 78: mushaf-word-tap-reveals-chrome pins the
  // phone viewport and measures where a finger lands on a word - that a touch
  // tap opens the word and brings the bar back with it. One test, geometry.
  assert.equal(geometry, 78, `@geometry count moved to ${geometry}`);
  assert.ok(untagged > 250, `untagged count moved to ${untagged}`);
});
