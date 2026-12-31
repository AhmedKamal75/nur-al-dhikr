/**
 * mushafRenderKey.js — the render key for the mushaf page, extracted when the draw-count work took
 * mushafReader.js over its 800-line cap (the repo's rule for that file: extracted, not exempted).
 * It reads only the state renderMushaf reads, and it imports layers, never the facade it came from.
 */
import { glyphFontReady, glyphFaceInDocument, glyphRowsFor } from '../domain/mushafGlyphRows.js';
import { mushafRoutePage, mushafSpreadActive } from '../services/mushaf.js';

// (2026-12-31, Main) NO DRAW MAY CARRY A GUESSED TRIGGER. The default is the word for "nobody said
// why", so a caller that has not been threaded shows up in the trace as `trigger=untriggered` instead
// of passing as `initial` and leaving the instrument with a hole the next fault arrives through.
/**
 * (2026-12-31, Main) A RENDER KEY DERIVED FROM WHAT THE PAGE DRAWS, NOT A LIST OF ACTIONS.
 *
 * One tap of next drew the same page four times - for MUSHAF_BOOKMARK_SET, NAVIGATE,
 * MUSHAF_PAGE_LOADED and QURAN_WORDS_LOADED - and "these four actions do not affect the mushaf" would be
 * the fifth enumeration of the night: right about the four we have seen, silent about the fifth. So the
 * renderer asks this function instead. It reads exactly the state renderMushaf below reads, and the
 * renderer skips the rebuild when the answer has not changed. An action nobody has thought of costs
 * nothing when it changes none of these, and re-renders when it changes one of them - including an
 * action that does not exist yet.
 *
 * WHAT IS IN IT, and it is the list of what the page actually touches: the route (page, surah, ayah),
 * the page documents for the sheet (their verse counts stand in for their contents), the glyph rows for
 * the page, whether the face is ready and in the document, the reader's mushaf prefs, the language, the
 * fullscreen flag, load errors, playback state, the study tray, the hifz session and the ayah bookmarks.
 * Deliberately NOT in it: state.mushafBookmark, which the page does not read - the reader's last place
 * is written for Home and for the jump drawer, and writing it does not change a single thing the page
 * draws.
 */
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
    state?.settings?.mushafPrefs ?? null,
    // the field the page reads is `language`; `lang` here was a wrong name the key's own test caught
    state?.settings?.language ?? null,
    // (2026-12-31, the reviewer's NO on a2f361ee) ELDER MODE MOVES THE PAGE'S TYPE SCALE at line 232 and
    // was not in the key, so a reader who turned it on and came back to the same page got the old scale -
    // the exact lapse v5.17.22 closed, reopened through another door.
    state?.settings?.elderMode === true,
    state?.mushafFullscreen === true,
    state?.loadErrors ? Object.keys(state.loadErrors).sort() : null,
    state?.surahPlayback?.active === true ? (state.surahPlayback.surah ?? null) : null,
    // (2026-12-31, Main) THE CHROME IS PART OF WHAT THE PAGE DRAWS. The fullscreen book renders its
    // own console (fileConsole / buildFullscreenConsole) and that console reads the player and the
    // minimized flag; the player bar's pill is mounted in the same pass. None of those were in the
    // key, so the pass was skipped, the console never reached the DOM for a session started on the
    // page, and minimizing left a stale console with no pill to restore from - a reader with audio
    // playing and nothing on screen. Key on what the chrome reads, not on the actions that touch it.
    state?.player
      ? [state.player.moshafId ?? null, state.player.surah ?? null, state.player.playing === true]
      : null,
    state?.ui?.playerMin === true,
    state?.ui?.reciteMore === true,
    state?.studyTray ?? null,
    state?.hifzSession ?? null,
    Array.isArray(state?.ayahBookmarks)
      ? state.ayahBookmarks.map((mark) => `${mark?.surah}:${mark?.ayah}`).join(',')
      : null,
  ]);
}
