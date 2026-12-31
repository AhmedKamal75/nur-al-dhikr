/**
 * mushafRenderKey.js — the render key for the mushaf page, extracted when the draw-count work took
 * mushafReader.js over its 800-line cap (the repo's rule for that file: extracted, not exempted).
 * It reads only the state renderMushaf reads, and it imports layers, never the facade it came from.
 */
import { glyphFontReady, glyphFaceInDocument, glyphRowsFor } from '../domain/mushafGlyphRows.js';
import { mushafRoutePage, mushafSpreadActive } from '../services/mushaf.js';

/**
 * (2026-12-31, Main) THE KEY IS DERIVED FROM THE SLICES THE VIEW READS, NOT FROM A LIST OF FIELDS.
 *
 * Three rounds of the same finding is what settled this. The key started as a list of fields someone
 * remembered, and it was short: the spread was read from a field nobody sets, elder mode was missing,
 * and then the fullscreen chrome's own inputs were missing - player, playerMin, then audioMuted, the
 * custom reciters and the surah names. Each round was a release cycle and each round found more.
 *
 * A list of names is a claim about which properties matter, written by the same person who forgot
 * one. A whole slice is a claim about which OBJECT matters, and an object that gains a field changes
 * its hash without anyone remembering to add it. So the slices are hashed whole: settings (which
 * carries the mushaf prefs, the language, elder mode and the custom reciters), player, ui, quran.meta
 * (the surah names arrive asynchronously), the fullscreen flag, load errors, the recitation session,
 * the study tray, the hifz session and the ayah bookmarks.
 *
 * THE TRADE IS NOT SYMMETRIC, which is why it goes this way only: over-breadth costs one redraw that
 * was not needed, and a redraw is what this work made cheap; under-breadth costs a reader a screen
 * that never updates. There is no version of that trade where naming fewer fields is the safe side.
 *
 * THE ONE SLICE NOT HASHED WHOLE IS state.mushaf.pages, and the reason is weight, not memory: the
 * loaded page documents are megabytes of verse text, and stringifying them on a page turn is the cost
 * this whole release removed. What stands in for them is PRESENCE, NOT CONTENT: the value hashed is
 * `pages[key].length ?? Object.keys(pages[key]).length`, and every page document has exactly three
 * top-level keys (page, juz, chapters), so it says a document is here and nothing about what is in it.
 * That is safe for the reason it is safe and not for the reason it used to claim: page documents are
 * static, fetched once, dispatched under the key they were fetched for, and served from the cache
 * afterwards. The residual it leaves, written down rather than papered over: a document stored under
 * a page number whose contents are not that page's would not redraw. Nothing produces one today; if
 * something ever does, the key will not notice.
 *
 * The hash is cached by object identity. State is updated immutably, so an unchanged slice is the
 * same object and costs a map lookup; a changed one is a new object and is re-serialised once.
 */
const SLICE_CACHE = new WeakMap();

/** JSON with sorted keys, so two equal slices never differ by property order. */
function sortedJSON(value) {
  return JSON.stringify(value, (key, val) => {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const out = {};
      for (const name of Object.keys(val).sort()) out[name] = val[name];
      return out;
    }
    return val;
  });
}

function sliceKey(value) {
  if (value === null || typeof value !== 'object') return sortedJSON(value ?? null);
  const cached = SLICE_CACHE.get(value);
  if (cached !== undefined) return cached;
  let text;
  try {
    text = sortedJSON(value);
  } catch {
    // A slice with a cycle or a getter that throws is not a reason to skip a redraw: fail toward
    // drawing, never toward a stale screen.
    text = 'unhashable';
  }
  SLICE_CACHE.set(value, text);
  return text;
}

// (2026-12-31, Main) NO DRAW MAY CARRY A GUESSED TRIGGER. The default is the word for "nobody said
// why", so a caller that has not been threaded shows up in the trace as `trigger=untriggered` instead
// of passing as `initial` and leaving the instrument with a hole the next fault arrives through.
export function mushafRenderKey(state) {
  const { page, surah, ayah } = mushafRoutePage(state);
  const pages = state?.mushaf?.pages || {};
  // (2026-12-31, the reviewer's NO on a2f361ee) THE SPREAD WAS READ FROM A FIELD NOBODY SETS. The key
  // branched on state.mushaf.spread, which no state ever carries; the page decides with
  // mushafSpreadActive(prefs) = prefs.spread && wideLayout, and wideLayout is module-level and moves on
  // a breakpoint crossing. So on a wide screen the page drew two pages while the key hashed one, and a
  // resize that flipped the spread - or the facing page's document arriving - moved neither.
  const spread = mushafSpreadActive(state?.settings?.mushafPrefs);
  const sheet = [String(page)];
  const left = spread ? String(Number(page) - 1) : null;
  if (left) sheet.push(left);
  const glyphRows = glyphRowsFor(state, page);
  return JSON.stringify([
    page,
    surah ?? null,
    ayah ?? null,
    sheet.map((key) => (pages[key] ? (pages[key].length ?? Object.keys(pages[key]).length) : null)),
    glyphRows ? (glyphRows.length ?? glyphRows.size ?? true) : false,
    glyphFontReady(page) === true,
    glyphFaceInDocument(page) === true,
    // the slices, whole. A field added to any of them moves the key without anyone listing it.
    sliceKey(state?.settings ?? null),
    sliceKey(state?.player ?? null),
    sliceKey(state?.ui ?? null),
    sliceKey(state?.quran?.meta ?? null),
    // (2026-12-31, the reviewer's NO on 5f98c44e) THE GRID'S ARRIVAL IS A DRAW. The line grid is a
    // separate fetch from the page document and it was not in the key, so a grid that arrived late -
    // after a failed first attempt and a successful retry - changed nothing the key watched and the
    // page kept its skeleton. Presence, not content: the grid is fetched once and never rewritten,
    // and a grid whose rows changed in place would be the mutation the identity cache cannot see.
    state?.mushaf?.lines ? true : false,
    sliceKey(state?.mushafFullscreen ?? null),
    sliceKey(state?.loadErrors ?? null),
    sliceKey(state?.surahPlayback ?? null),
    sliceKey(state?.studyTray ?? null),
    sliceKey(state?.hifzSession ?? null),
    sliceKey(state?.ayahBookmarks ?? null),
  ]);
}
