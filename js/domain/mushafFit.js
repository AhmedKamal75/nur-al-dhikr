/**
 * domain/mushafFit.js - the last committed fullscreen mushaf fit. (v5.17.258, B160)
 *
 * Why this exists at all: the fullscreen page wrap's `style` attribute belongs
 * to the TEMPLATE (it carries the paper colours), and patchElement rewrites a
 * live attribute whenever it differs from the template's string. So a
 * --mushaf-fit-scale the auto-fit engine wrote on the node is wiped by the next
 * render, and the sheet draws at the fallback size until the engine's next pass
 * commits a frame later. Measured on a phone page turn: one frame without a
 * scale, 149ms wide, on the surface where text size is the whole point.
 *
 * Rendering the committed value back into the template is what keeps the sheet
 * scaled across the patch: the old scale stays on screen until the engine's
 * next pass measures the new page and overwrites it, which is the behaviour a
 * page turn needs. There is deliberately no page key - a value remembered for
 * the page you just left is a better scale to draw for one frame than no scale
 * at all, and it is replaced before the frame is committed to.
 */

let last = { scale: '', key: '' };
/**
 * The fit measured for a page, under a surface key. The single slot above answers
 * "what was the last fit on this surface", which is right for a forward turn -
 * the prepared stage measures the page about to be shown - and wrong for a
 * backward one, where the last fit belongs to the page the reader is leaving.
 * Measured: prev painted page 2 at 1.493 while the same page in the same box was
 * 1.828 from the forward pass, because 1.493 was page 4's prepared scale.
 */
const byPage = new Map();
// The cap has to be above the book's 604 pages or a backward jump past the cap
// answers with another page's scale - the fault the map exists to prevent, held
// inside the module that claims to prevent it.
const PAGE_MEMORY_MAX = 1024;

/**
 * (2026-12-31, the owner's video at 18:04) THE ROW PITCH HAS THE SAME MEMORY AS THE
 * FIT SCALE, BECAUSE IT HAD NONE AND A PAGE DRAWN TWICE CAME BACK UNFITTED.
 *
 * The scale survives a re-render because the template renders it back from here
 * (committedFitStyle). The pitch did not: pitchEachPage wrote it straight onto the
 * page element, and every path that re-creates that element - the text-to-glyph
 * redraw when the face arrives, a patch, a second draw of a page already drawn -
 * brought it back at the CSS default 8.05cqw while the type stayed fitted. Measured
 * on page 525 at 576x1280: rows at 46px (the default) with the scale committed, and
 * nothing re-fits a committed page, so the reader keeps a page whose type and rows
 * disagree until they turn off it.
 */
const byPagePitch = new Map();

/**
 * (2026-12-31, Main) THE SUBSTITUTION, AND IT IS LOUD ON PURPOSE. A page with no pitch
 * of its own used to fall through to the CSS default 8.05cqw - the print's own pitch,
 * 46.4px at 576 wide, which is the value in the owner's recording - and on a surface
 * that has been fitted that is the one value the page must never wear. So the last pitch
 * this surface wrote answers for a page that has none: a legal pitch from a neighbour is
 * a better frame than the print's default, exactly as a remembered scale is.
 *
 * What it must not do is make a skipped page invisible. The reader stops complaining when
 * the page looks plausible, and we stop knowing - so every substitution writes its line
 * and the guard in tests/ stays red on a page that had to be substituted.
 */
let lastPitch = { pitch: '', key: '' };
/**
 * (2026-12-31, Main) THE SUBSTITUTION IS COUNTED, NOT JUST APPLIED. A console line cannot be
 * counted from a test, and a mechanism that reports its own good intentions is not a
 * measurement: a walk over the book can assert this counter is zero, and the debug panel shows
 * it beside the page audit.
 */
let substitutions = 0;
/**
 * The last substitution, as a fact rather than a count. The panel said "pages that borrowed
 * a neighbour pitch: 2" and there was no line anywhere naming a page - a number with nothing
 * behind it. This is what the panel prints beside it.
 */
let pitchTrace = null;
/**
 * (2027-01-01, Main) THE LAST FEW, NOT JUST THE LAST. The panel printed "pages that borrowed a
 * neighbour pitch: 2" and one line naming whichever page borrowed most recently, so the second
 * page in a session could never be named: a count and a last is not a record. A small ring of the
 * recent substitutions keeps both facts, bounded like every other trace in this app, so the next
 * log he sends names the pages rather than the last page.
 */
const PITCH_TRACE_MAX = 8;
const pitchTraces = [];

function recordPitchTrace(entry) {
  pitchTrace = entry;
  pitchTraces.push(entry);
  while (pitchTraces.length > PITCH_TRACE_MAX) pitchTraces.shift();
}

/** How long a fit may sit in 'settling' before a later fit stops deferring to it. */
export const FIT_STALL_MS = 8000;

/**
 * (2026-12-31) WHETHER AN ARRIVING FIT RUNS NOW, OR WAITS FOR THE ONE IN FLIGHT.
 *
 * The guard that answered this used to return and write nothing: a fit that arrived
 * while the wrap was settling was DROPPED, and dropping it is the one path that leaves
 * a page with no pitch of its own - it then draws at the inherited CSS default 8.05cqw,
 * 46.4px at 576 wide, and nothing retries. So the answer is 'queue' rather than silence,
 * and the key the arriving fit was asked for is kept on the wrap for the commit to run.
 *
 * A wrap that has been 'settling' longer than FIT_STALL_MS is not settling any more: it
 * is stuck, and a stuck fit must not refuse every later one. Pure on the wrap object so
 * the decision can be tested without a DOM - the wiring inside fitOneWrap cannot be.
 */
export function admitFit(wrap, key = '', now = Date.now()) {
  if (!wrap || !wrap.dataset) return 'run';
  if (wrap.dataset.mushafFit !== 'settling') return 'run';
  const since = Number(wrap.dataset.mushafFitAt || 0);
  if (!since || now - since >= FIT_STALL_MS) return 'run';
  wrap.dataset.mushafFitQueued = String(key || '');
  return 'queue';
}

/** Run the fit that was queued while this wrap was settling. True when one ran. */
export function flushQueuedFit(wrap, run) {
  const queued = wrap?.dataset?.mushafFitQueued;
  if (queued === undefined) return false;
  delete wrap.dataset.mushafFitQueued;
  run(queued);
  return true;
}

/** Remember a page's fitted row pitch, under the same surface key as its scale. */
export function rememberMushafPitch(pitch, key = '', page = '') {
  const pg = String(page ?? '');
  const value = pitch == null || pitch === '' ? '' : String(pitch);
  if (!pg || !value) return;
  const k = String(key);
  const id = `${k}#${pg}`;
  byPagePitch.delete(id);
  byPagePitch.set(id, value);
  if (byPagePitch.size > PAGE_MEMORY_MAX) byPagePitch.delete(byPagePitch.keys().next().value);
  if (k) lastPitch = { pitch: value, key: k };
}

/** The style fragment a page renders so its fitted pitch survives being redrawn. */
export function committedPitchStyle(key = '', page = '') {
  const k = String(key);
  const value = byPagePitch.get(`${k}#${String(page ?? '')}`);
  if (value) return `--mushaf-row-pitch:${value};`;
  if (lastPitch.pitch && lastPitch.key === k) {
    substitutions += 1;
    recordPitchTrace({
      page: String(page ?? ''),
      path: 'pitch',
      pitch: lastPitch.pitch,
      surface: k,
    });
    if (typeof console !== 'undefined')
      console.warn(
        `[mushaf-fit] page ${String(page ?? '') || '(none)'} has no pitch of its own under ${k}; substituting ${lastPitch.pitch} from this surface`
      );
    return `--mushaf-row-pitch:${lastPitch.pitch};`;
  }
  return '';
}

/** The decision a fit was measured under. A page turn and a viewport change are
 *  neighbours of the right answer, so a held scale is a better frame than none;
 *  the size slider is a DECISION, and a scale measured at another setting is a
 *  fact about a different thing. The key is what makes that distinction
 *  enforceable: a held value is only rendered for the setting it was measured
 *  under, so changing the slider drops it and the rebuild shows the fallback
 *  size for one frame rather than a scale computed for the old setting. */
export function mushafFitKey(prefs, box) {
  const p = prefs || {};
  const w = Math.round(Number(box?.w) || 0);
  const h = Math.round(Number(box?.h) || 0);
  return `${p.autoFit === false ? 'manual' : 'auto'}:${p.fontScale ?? ''}:${w}x${h}`;
}

/** The key for the surface on screen right now, read from the wrap itself.
 *  The wrap's box, not window.innerWidth/innerHeight: the fit is computed
 *  against the wrap, so its dimensions are the identity that matters, and a
 *  window number can move for reasons the reader did not cause. The fullscreen
 *  surface is sized in dvh (quran.css, `.view--mushaf-fullscreen`), so a mobile
 *  toolbar collapse really does change this box - and then re-measuring is the
 *  correct answer, not a flicker to live with. */
export function surfaceFitKey(prefs, selector = '[data-mushaf-fs] .mushaf-page-wrap') {
  // (2026-12-31) A PARTIAL document IS NOT A DOCUMENT. The reader now asks for the surface
  // key on every page render, and the render tests supply a fake `document` with one or two
  // properties; a guard on `typeof document` alone threw inside surfaceFitKey there.
  if (typeof document === 'undefined' || typeof document.querySelector !== 'function')
    return mushafFitKey(prefs, null);
  const el = document.querySelector(selector);
  return mushafFitKey(prefs, el ? { w: el.clientWidth, h: el.clientHeight } : null);
}

/** Called by the auto-fit engine on every commit. */
export function rememberMushafFit(scale, key = '', page = '') {
  const k = String(key);
  // (2026-12-31) AN UNKEYED COMMIT IS NOT A CLAIM ABOUT THE SURFACE ON SCREEN.
  // The prepared stage's fit runs with no key, and it used to overwrite the
  // remembered key with '' - so the very next render of the live wrap found no
  // committed fit for its own key and painted the page at BASE type: measured on
  // a page turn, 12.558px against the page's own 22.956px, held for 2.6s because
  // nothing re-fits a page that has already been shown. The prepared measurement
  // is real, but it is about a stage, and a stage does not get to erase what the
  // surface renders from.
  if (!k && last.key) {
    // A fence against reintroducing the unkeyed commit, not a live branch: every
    // call site passes a key today. It logs because dropping a measurement
    // silently is how the original fault stayed invisible.
    console.warn(`[mushaf-fit] unkeyed commit dropped (scale=${scale}); keeping ${last.key}`);
    return;
  }
  const s = scale == null || scale === '' ? '' : String(scale);
  last = { scale: s, key: k };
  const pg = String(page ?? '');
  if (pg && s) {
    // delete-before-set is what makes the eviction an LRU rather than a FIFO: a
    // page that is re-measured moves to the newest position instead of keeping
    // its old one and being evicted while it is still in use.
    const id = `${k}#${pg}`;
    byPage.delete(id);
    byPage.set(id, s);
    if (byPage.size > PAGE_MEMORY_MAX) byPage.delete(byPage.keys().next().value);
  }
}

/** The last committed scale for this setting, or '' when there is none. */
export function committedFitScale(key = '', page = '') {
  const k = String(key);
  const pg = String(page ?? '');
  if (pg) {
    const exact = byPage.get(`${k}#${pg}`);
    if (exact) return exact;
  }
  if (last.scale && last.key === k) {
    // (2026-12-31) THE SILENT PATH THE WHOLE REPAIR WAS FOR. This branch answers
    // with a legal scale that belongs to a different page, and it used to do it
    // without a word: commit page 2 at 1.828, ask for page 999, get 1.828 and no
    // trace. A reader sees a page drawn at another page's size and nothing in the
    // console says which page answered.
    substitutions += 1;
    recordPitchTrace({ page: pg, path: 'scale', pitch: last.scale, surface: k });
    if (typeof console !== 'undefined')
      console.warn(
        `[mushaf-fit] surface fallback: page ${pg || '(none)'} has no fit under ${k}; answering ${last.scale} from ${last.key}`
      );
    return last.scale;
  }
  return '';
}

/** The style fragment a fullscreen wrap renders so a patch cannot drop it. */
export function committedFitStyle(key = '', page = '') {
  const scale = committedFitScale(key, page);
  return scale ? `--mushaf-fit-scale:${scale};` : '';
}

/** How many times a page borrowed this surface's pitch instead of having its own. */
export function mushafPitchSubstitutions() {
  return substitutions;
}

/** The last substitution: which page, which of the two paths, and the value it borrowed. */
export function mushafPitchTrace() {
  return pitchTrace ? { ...pitchTrace } : null;
}

/** The recent substitutions, oldest first: which page, which path, what it borrowed. */
export function mushafPitchTraces() {
  return pitchTraces.map((t) => ({ ...t }));
}

/** Test hook: forget the substitutions as well as the values. */
export function resetMushafPitchSubstitutions() {
  substitutions = 0;
  pitchTrace = null;
  pitchTraces.length = 0;
}

/** Test hook: forget the remembered fit. */
export function resetMushafFit() {
  last = { scale: '', key: '' };
  byPagePitch.clear();
  lastPitch = { pitch: '', key: '' };
  substitutions = 0;
  // The map has to go too, or a suite that resets between cases still answers
  // from the previous one and the eviction path cannot be tested at all.
  byPage.clear();
}
