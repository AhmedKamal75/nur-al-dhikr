/**
 * app/autoFit.js — (v5.4.0, P0-3 — ported from the v5.3.0 audit,
 * replacing the v5.2.87 dispatch-based fit engine) the Mushaf
 * fullscreen auto-fit engine.
 *
 * Contract (docs/APP-FLOW.md §fullscreen): in TRUE fullscreen the page
 * must fit the viewport with ZERO vertical overflow on every device —
 * the printed mushaf is a fixed page, and vertical scrolling a page is
 * the failure mode this engine exists to kill. Horizontal page-flip
 * (swipe, arrows, keyboard) is the ONLY navigation inside fullscreen.
 *
 * How it works, honestly:
 *  1. computeFitScale() — pure, unit-tested binary search: given the
 *     box height and a monotonic heightAt(scale) measure callback, find
 *     the largest scale in [FIT_MIN, FIT_MAX] whose page height fits.
 *  2. The DOM half measures the REAL page: it writes a trial
 *     --mushaf-fit-scale on each page wrap, reads back the scrollHeight
 *     of every text block inside, and binary-searches between renders
 *     (a handful of layout reads per fit, rAF-throttled). A spread
 *     fits its TIGHTEST page — one scale per wrap, min across texts.
 *  3. Fullscreen has two honest modes under prefs.autoFit (default true):
 *     AUTO fills the page: the committed scale is the measured fill,
 *     clamped to [FIT_MIN, FIT_MAX] — the slider only governs windowed
 *     reading. MANUAL hands the scale back to the person: the engine
 *     commits prefs.fontScale through the same var (pinch / ctrl+wheel /
 *     the Settings slider all dispatch updateMushafPrefs({ fontScale })),
 *     and the text column becomes vertically scrollable. The first
 *     manual zoom gesture in fullscreen flips autoFit off by itself;
 *     the Mushaf settings toggle flips it back.
 *
 * Side effects only here (view = pure template): a ResizeObserver on the
 * page wrap + resize/orientation listeners, all removed on deactivate;
 * the store subscription decides when the engine runs (mushafFullscreen
 * on the mushaf view with a loaded page).
 */
import { VIEWS } from '../core/config.js';
import { actions, store } from '../core/state.js';
import {
  admitFit,
  committedFitScale,
  flushQueuedFit,
  rememberMushafFit,
  rememberMushafPitch,
  mushafFitKey,
} from '../domain/mushafFit.js';
import { installCleanCopy, stretchAll, unstretch } from './kashida.js';
import { MEASURE_PX, fontFamilyFor, metricsFor } from '../domain/mushafGlyphRows.js';
import { fitGlyphLines } from '../views/mushafGlyphPage.js';
import { ensureGlyphFontFace, ensureSurahNamesFace } from './lazyData.js';

export const FIT_MIN = 0.6;
/** A block shorter than this is not laid out (a hidden page, a wrap not yet in flow), and
 *  solving it writes a negative pitch. 40px is far below any real page block and far above
 *  the zero a display:none ancestor reports. */
export const MIN_PITCH_BLOCK_PX = 40;
export const FIT_MAX = 2.2;

/**
 * Largest scale in [min, max] whose measured height fits boxHeight.
 * `heightAt(scale)` must be monotonic non-decreasing (real text layout
 * is); after FIT_ITERATIONS bisection steps the interval is < 0.01.
 * Returns the scale, NOT clamped to the user's intent — the caller does
 * that (min with prefs), so pinch-down to 0.6 still fits honestly.
 */
export function computeFitScale(
  boxHeight,
  heightAt,
  { min = FIT_MIN, max = FIT_MAX, iterations = 8 } = {}
) {
  const box = Math.max(0, Number(boxHeight) || 0);
  if (!box || typeof heightAt !== 'function') return min;
  const h = (s) => Math.max(0, Number(heightAt(s)) || 0);
  // Everything fits even at the max → the max is the honest answer.
  if (h(max) <= box) return max;
  // Nothing ever fits (monotonic text can't) → still return the floor.
  if (h(min) > box) return min;
  let lo = min;
  let hi = max;
  for (let i = 0; i < iterations && hi - lo > 0.01; i += 1) {
    const mid = (lo + hi) / 2;
    if (h(mid) <= box) lo = mid;
    else hi = mid;
  }
  return lo;
}

/* ------------------------------------------------------------------ */
/* DOM side of the engine (activated only in fullscreen sessions)      */
/* ------------------------------------------------------------------ */

let active = false;
let resizeObserver = null;
let refreshTimer = null;
let rafPending = false;

// (2026-12-30) THE PREPARED STAGE IS NOT THE READER'S BOOK. mushafSwipe builds
// the next gesture's surfaces while the page sits still, and that stage holds a
// clone of the book and of up to two pages: same classes, inert, hidden. A
// document-wide query for a mushaf element would find the clone, so every one in
// this module asks for the element that is NOT inside the stage. A clone that
// gets fitted, revealed or measured is a wrong page that fails quietly.
const liveMushaf = (el) => !el.closest('.mushaf-drag-prepared');

function pageWrapEls() {
  const scoped = [...document.querySelectorAll('[data-mushaf-fs] .mushaf-page-wrap')].filter(
    liveMushaf
  );
  if (scoped.length) return scoped;
  return [...document.querySelectorAll('.mushaf-page-wrap')].filter(liveMushaf);
}

/** The widest printed line's NATURAL width: the row's text shaped at its own
 *  font, spaces included, with no justification applied.
 *
 *  (2026-12-27) This is what ties the face to the measure. The height bisection
 *  below answers "does the page fit the screen", which in a fullscreen session
 *  on a tall phone answers yes and then keeps scaling the type until the lines
 *  are 163% of the measure and their tails are cut off by overflow: hidden.
 *  Measured on page 538 at 360x800: natural 482px against a 296px measure, 332px
 *  of every line laid out and unreachable. The face is solved from the measure
 *  instead, and the row follows the face (line-height 2.4 in em), so the page
 *  cannot decouple from itself. */
/** (2026-12-28) THE ROWS THAT ARE LINES OF QUR'AN. The surah banner and the
 *  basmala are CENTRED bands with their own type: the banner draws the surah's
 *  name inside a decorative frame, and at 360x800 on page 560 it measured 397px
 *  against the 334px block - so the engine, reading it as "the widest row",
 *  reported a fill of 1.189 on every surah-opening page and shrank the type to
 *  make room for a band that is not justified to the measure at all. 114 pages
 *  open a surah, so 114 pages were solved against their own heading. The
 *  measure is a property of the justified rows; the bands are centred by
 *  construction and are not evidence about the type. */
function mushafTextRows(textEl) {
  const all = [...textEl.querySelectorAll('.mushaf-line')];
  const justified = all.filter(
    (r) =>
      !r.classList.contains('mushaf-line--banner') &&
      !r.classList.contains('mushaf-line--basmala') &&
      !r.classList.contains('mushaf-line--centered') &&
      r.textContent.trim().length > 0
  );
  if (justified.length) return justified;
  // (2026-12-28) AND A PAGE WHOSE EVERY ROW IS CENTRED. Pages 1 and 2 - Al-Fatihah
  // and Al-Baqarah's opening - are set centred in the print, so with the filter
  // above they had no rows at all, the engine found nothing to solve and returned
  // without committing: measured cold at 360x800 they drew the print's base 11.59px
  // in a 344px measure while page 3 drew 17.28, and the two pages a reader opens
  // first were the only two the fit never touched. On such a page the centred rows
  // ARE the page's text, and the widest of them is what has to fit the measure.
  return all.filter(
    (r) => !r.classList.contains('mushaf-line--banner') && r.textContent.trim().length > 0
  );
}

/** The width the justified rows are laid out in. It is NOT the text block's
 *  clientWidth: the block is 334px at 360 wide and `.mushaf-lines` gives the
 *  rows 302, so dividing by the block handed the engine 32px - 10.6% - of
 *  allowance the rows never get, and a row that filled 334 was 11% outside the
 *  box it was drawn in. */
function mushafRowsMeasure(textEl) {
  const lines = textEl.querySelector('.mushaf-lines');
  const rows = mushafTextRows(textEl);
  const w = lines?.clientWidth || rows[0]?.getBoundingClientRect().width || 0;
  return w > 0 ? w : textEl.clientWidth;
}

function widestNaturalWidth(textEl) {
  const rows = mushafTextRows(textEl);
  if (!rows.length) return 0;
  const ctx = document.createElement('canvas').getContext('2d');
  let widest = 0;
  for (const row of rows) {
    const cs = getComputedStyle(row);
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const w = ctx.measureText(row.textContent).width;
    if (w > widest) widest = w;
  }
  return widest;
}

/** One honest measurement: write the trial scale as the fit var (the
 *  stylesheet consumes --mushaf-fit-scale FIRST, falling back to the
 *  user's inline scale), then read the natural content height. The
 *  scrollHeight read forces a synchronous reflow, so the trial value
 *  is genuinely laid out before measuring — never estimated. */
function measureAt(wrap, textEl, trialScale) {
  wrap.style.setProperty('--mushaf-fit-scale', String(trialScale));
  return textEl ? textEl.scrollHeight : 0;
}

/**
 * Fit ONE wrap: usable box = wrap height minus its head/footer chrome;
 * the committed scale is the tightest fitting scale across every text
 * block it holds (a spread's denser page governs). Returns the committed
 * scale, or null when nothing was measurable (wrap too small, no text).
 *
 * Two guards keep the fixed point honest:
 *  - the box never exceeds the viewport height: if CSS ever lets the
 *    chain grow past the screen again, the engine fits the SCREEN, not
 *    its own runaway box (observed: 1571px wrap "filled" at 0.92 while
 *    the viewport showed overflow);
 *  - NO tolerance is subtracted from the box: scrollHeight can never
 *    read below clientHeight, so box = client − 2 fails EVERY trial and
 *    pins the engine at the floor (observed: all pages at 0.6). The
 *    zero-overflow guarantee instead comes from committing one
 *    bisection step BELOW the found scale (FIT_STEP_DOWN) — a ~0.4px
 *    font undershoot, invisible, while binary precision alone could
 *    strand ~1px of overflow against a zero budget.
 */
const FIT_STEP_DOWN = 0.015;

/* (2026-12-28) THE INK IS MEASURED ONE FRAME AFTER THE WRITE, AND THAT IS NOT A
 * detail of this engine - it is the whole of it. Chromium recomputes the
 * justification of a nowrap line in the paint pass, so a Range read immediately
 * after a scale write returns the PREVIOUS layout's justified extent. Measured on
 * page 225: a synchronous read inside the fit said the widest row was at or under
 * its 344px box and the engine committed a scale of 1.387; the same Range on the
 * same row one frame later read 344.86, every time, and the page shipped with a
 * word 0.9px outside its box while every number in the engine said it fitted.
 *
 * So every fill this engine produced before today was solved against the previous
 * frame's page, and the canvas-versus-Range gap it kept chasing was not two
 * measures of one layout - it was two measures of two layouts. The settle below
 * is the fixed point done honestly: write, wait a frame, measure the ink, write
 * again if a row is out. It stops at FIT_MIN with the page REPORTED
 * (`data-mushaf-fit="floor"` plus the count of rows still out), because a page
 * that cannot fit at any size is a fact about the page and not something to
 * shrink into looking right.
 *
 * `data-mushaf-fit` is 'settling' until the ink check has passed and only then
 * 'committed', so anything waiting for the commit - the e2e specs and the
 * 604-page walk included - waits for the SETTLED page rather than the first
 * write. */
const INK_PASS_MAX = 12;
const INK_TOLERANCE = 0.25;
let fitGeneration = 0;

/** After the PAINT, not before it. A single rAF callback runs before the paint,
 *  and the justification of a nowrap line is recomputed DURING it - measured on
 *  page 225, a read inside one rAF still returned the previous layout (the settle
 *  read 344.0 and grew the page while the drawn row was 345.1). Two frames is the
 *  earliest moment a layout written now has actually been drawn. */
function afterPaint(fn) {
  requestAnimationFrame(() => requestAnimationFrame(fn));
}

function widestInk(textEl) {
  let ink = 0;
  let out = 0;
  const box = mushafRowsMeasure(textEl);
  for (const row of mushafTextRows(textEl)) {
    // (2026-12-28) THE NATURAL WIDTH, NOT THE DRAWN ONE. A justified row that fits
    // is drawn exactly to the box, so its drawn width says nothing about how much
    // room it needs; and when its natural width sits within a rounding of the box
    // the drawn width flips between the box and the natural width from frame to
    // frame - measured on page 94: 344 and 348 at the SAME scale, and page 117 at
    // 1.020. An un-justified copy laid out at max-content has one answer, and it is
    // the question the fit is actually asking: how wide is this line at this size.
    // (2026-12-28, 5.17.377) MEASURE THE ROW ITSELF, PUT BACK TO THE PRINT'S ROW.
    // A detached max-content clone was measured before the face had applied to it
    // on some loads (fallback metrics are ~28% wider), which set a spurious upper
    // bound and made 538 settle at 1.268 with its widest row 316 in a 344 box on
    // four loads and 1.366 on the fifth. The row is measured where it lives: its
    // kashida and residual spacing are lifted, its children's extent is read, and
    // both are put back in the same synchronous pass - no clone, no font race, and
    // the page never paints the intermediate state.
    const saved = { ws: row.style.wordSpacing, words: [] };
    for (const q of row.querySelectorAll('.qword')) {
      if (q.dataset.clean) {
        saved.words.push([q, q.textContent]);
        q.textContent = q.dataset.clean;
      }
    }
    row.style.wordSpacing = 'normal';
    const els = [...row.children].filter((e) => e.getBoundingClientRect().width > 0);
    let w = 0;
    if (els.length) {
      const rs = els.map((e) => e.getBoundingClientRect());
      w = Math.max(...rs.map((r) => r.right)) - Math.min(...rs.map((r) => r.left));
    }
    for (const [q, text] of saved.words) q.textContent = text;
    row.style.wordSpacing = saved.ws;
    if (w > ink) ink = w;
    if (w > box + INK_TOLERANCE) out += 1;
  }
  return { ink, out, box };
}

const wrapBox = (wrap) => ({ w: wrap.clientWidth, h: wrap.clientHeight });

/** The commit marker, and the fit that was queued while this wrap was settling. */
function markCommitted(wrap) {
  wrap.dataset.mushafFit = 'committed';
  // Asynchronously, so the commit that just happened finishes writing before the queued
  // fit measures it - and never into a wrap that has left the document meanwhile.
  flushQueuedFit(wrap, (queued) => {
    setTimeout(() => {
      if (!wrap.isConnected) return;
      try {
        fitOneWrap(wrap, queued);
      } catch {
        /* a queued fit must never throw into the commit that scheduled it */
      }
    }, 0);
  });
}

function fitOneWrap(wrap, fitKey = '') {
  // Which page this wrap is showing: the fit is remembered against it, so a
  // backward turn renders the page it is going TO at that page's own scale.
  const fitPage = wrap.querySelector('.mushaf-page')?.dataset.page || '';
  // (2026-12-28) A FIT DOES NOT START WHILE ONE IS SETTLING. Writing the row pitch
  // changes the wrap's content height, which fires the ResizeObserver, which asked
  // for another fit - and each new fit grew the type again from its own starting
  // point. Measured on page 225: the engine had run SIX times on one page load and
  // the last run's growth landed after the previous run's settle, so the page
  // shipped one row 0.9px outside its box. The settle is the last word; nothing
  // starts until it has had it.
  // (2026-12-31) THE ARRIVING FIT IS ADMITTED BY THE DOMAIN, NOT BY A RETURN HERE. It
  // queues while the wrap settles, runs when the wrap is not settling, and runs when the
  // settle has outlived FIT_STALL_MS - a stuck fit must not refuse every later one.
  const wasSettling = wrap.dataset.mushafFit === 'settling';
  const settlingSince = Number(wrap.dataset.mushafFitAt || 0);
  if (admitFit(wrap, fitKey) === 'queue') return lastAutoFit;
  if (wasSettling && settlingSince) {
    console.warn(
      `[mushaf-fit] a fit was left settling for ${Date.now() - settlingSince}ms; fitting again`
    );
  }
  // (2026-12-28) OUR OWN WRITES ARE NOT A REASON TO FIT AGAIN. The row pitch is
  // written to the wrap, it changes the wrap's height, the ResizeObserver sees a
  // resize and asks for another fit - which grows the type again from its own
  // starting point. Measured: six fits on one page load, and pages that were
  // committed at the measure were 5% over a moment later because a fit started
  // after the settle. `busy` is the engine's own handwriting on the page.
  wrap.dataset.mushafBusy = '1';
  // The commit marker is withdrawn the moment a fit starts, so a reader of it can
  // never see the previous page's commit: a page turn re-uses this wrap, and the
  // 604-page walk (and every e2e spec that waits for `committed`) would otherwise
  // accept the last page's settled state as this page's.
  wrap.dataset.mushafFit = 'settling';
  wrap.dataset.mushafFitAt = String(Date.now());
  const gen = (fitGeneration += 1);
  const texts = [...wrap.querySelectorAll('.mushaf-page__text')];
  if (!texts.length) return null;
  // (2026-12-30) A REVEALED GLYPH PAGE HAS NOTHING TO FIT, and solving it anyway
  // cost 150-210ms of blocking on every page turn.
  //
  // The drawn page is the QCF word-glyph rows, whose size is the face's own; the
  // fit var reaches only the text layer underneath them, which is hidden while
  // the host is revealed. Measured at 390x844 on page 8: at scale 1, 1.2, 1.5 and
  // 2 the glyph rows stay 21.95px and 366.6px wide, the block scrollHeight stays
  // 782, and the screenshots are byte-identical - 0 of 329,160 pixels differ.
  // The same var moves 43,512 pixels on a page whose face has not arrived, so the
  // fit is not dead: it is the fallback's, and it stays for the fallback. Only the
  // normal case was paying for a number nothing draws - and paying it in the same
  // frame the page turn lands in, which is where a reader feels it.
  const glyphHost = wrap.querySelector('.mushaf-glyph-host[data-revealed="1"]');
  const glyphRows = wrap.querySelector('.mushaf-lines--glyph');
  const glyphRowsDrawn = Boolean(
    glyphRows && !glyphRows.hidden && glyphRows.getClientRects().length
  );
  // WHICH ROUTES IT FIRES ON, counted rather than assumed (390x844, a counter in
  // this branch on the pushed head): a touch page turn enters fitOneWrap 4 times
  // and skips 3, a direct load enters 4 and skips 2, a resize enters 2 and skips
  // 2, and a CLICK page turn enters 2 and skips 0 - there the incoming page is
  // not revealed when the fit runs, so the condition is false and the solve is
  // the fallback's, which is the case this change deliberately keeps.
  if (glyphHost && !glyphHost.hidden && glyphRowsDrawn) {
    // The commit marker is the contract every caller waits on (`data-mushaf-fit`),
    // so a skipped solve still states the page is settled.
    markCommitted(wrap);
    delete wrap.dataset.mushafBusy;
    return lastAutoFit;
  }
  // (v5.6.0) the box is the TEXT's own constrained height
  // (clientHeight — the flex column clamps it; only scrollHeight moves
  // with the trial scale). Measuring wrap-minus-chrome instead
  // over-counted by the page paddings (~50px) and left real overflow.
  // clientHeight is trial-invariant, so the bisection fixed point is
  // the true one; a hidden sheet reports 0 and is skipped, never
  // pinning its wrap at a fake max.
  let tightest = FIT_MAX;
  let measured = false;
  for (const textEl of texts) {
    let box = textEl.clientHeight;
    // Belt and braces: the box can never honestly exceed the viewport
    // (a CSS regression that lets the chain grow again must not become
    // a runaway fixed point — the engine fits the screen, not itself).
    if (typeof window !== 'undefined' && Number.isFinite(window.innerHeight)) {
      box = Math.min(box, window.innerHeight);
    }
    if (!(box > 40)) continue;
    // (2026-12-27) SOLVED FROM THE MEASURE, NOT FROM THE BOX. The scale that
    // makes the widest line meet the measure is measure / natural-at-1, and
    // natural width is linear in the scale, so one reading is enough. The box
    // (clientHeight) stays as a sanity floor only: a scale whose page is taller
    // than the box is still committed when it is the one that fills the measure,
    // because a page 81% full and legible beats a page that fits and is clipped.
    const measure = mushafRowsMeasure(textEl);
    const naturalAt1 = (() => {
      wrap.style.setProperty('--mushaf-fit-scale', '1');
      return widestNaturalWidth(textEl);
    })();
    if (!(measure > 0) || !(naturalAt1 > 0)) continue;
    measured = true;
    // The measure sets the target, the column sets the ceiling: with the page
    // drawn at the print's own proportion the fifteen rows have to fit inside
    // it, so the smaller of the two wins. Below the ceiling the lines are a few
    // percent short of the measure, which is the stretch the kashida work
    // closes; above it they would be clipped, which is what 5.17.351 shipped.
    const byMeasure = measure / naturalAt1;
    const byHeight = computeFitScale(box, (scale) => measureAt(wrap, textEl, scale), {
      min: FIT_MIN,
      max: FIT_MAX,
    });
    const fit = Math.min(FIT_MAX, Math.max(FIT_MIN, Math.min(byMeasure, byHeight)));
    if (fit < tightest) tightest = fit;
  }
  if (!measured) return null;
  let effective = Math.min(
    FIT_MAX,
    Math.max(FIT_MIN, Math.round((tightest - FIT_STEP_DOWN) * 1000) / 1000)
  );
  // Commit: the fit var wins over the user var in fullscreen (min()
  // semantics deliberately NOT applied here — see the header contract).
  wrap.style.setProperty('--mushaf-fit-scale', String(effective));
  // (2026-12-28) THE WIDEST ROW MUST FIT THE MEASURE, checked on the laid-out
  // page rather than inferred from the bisection. With the sheet now the screen,
  // the height stopped binding and the engine settled on a scale whose widest row
  // measured 307px in a 296px measure - 11px of a line of Qur'an outside the box,
  // hidden by the text block's overflow. One corrective pass: the row widths are
  // linear in the scale, so the ratio of the measure to the widest row is the
  // factor, and the check runs until it holds or the scale reaches its floor.
  for (let pass = 0; pass < 8; pass += 1) {
    const textEl = wrap.querySelector('.mushaf-page__text');
    if (!textEl) break;
    // THE NATURAL WIDTH, from canvas with each row's computed font. A row is
    // nowrap AND justified, so scrollWidth reports the box it was justified into -
    // the measure - and a row that overflowed would read as fitting. This is the
    // same measurement the engine's own byMeasure does, applied to the committed
    // page.
    // (2026-12-28) ONLY THE JUSTIFIED ROWS, and against the box they are drawn
    // in: the banner read as the widest row on every surah-opening page (397px in
    // a 334px block) and the block is 32px wider than the rows. Both are the same
    // correction the solve above got; this pass is the check that the commit
    // landed, so it has to measure the same thing the commit was solved for.
    const rowMeasure = mushafRowsMeasure(textEl);
    const ctx = document.createElement('canvas').getContext('2d');
    let widest = 0;
    for (const row of mushafTextRows(textEl)) {
      const cs = getComputedStyle(row);
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      widest = Math.max(widest, ctx.measureText(row.textContent).width);
    }
    // (2026-12-28) AND IT SOLVES UP AS WELL AS DOWN. The reader's ruling is that
    // the type is as large as the width allows; the bisection lands conservative
    // (14.177 where the measure allows 16.41 on page 538 in the Hafs face), so the
    // widest row is driven to the measure from either side.
    if (!widest) break;
    if (widest <= rowMeasure + 0.5) {
      const grown = Math.min(
        FIT_MAX,
        Math.round(
          Number(wrap.style.getPropertyValue('--mushaf-fit-scale')) * (rowMeasure / widest) * 1000
        ) / 1000
      );
      if (Math.abs(grown - Number(wrap.style.getPropertyValue('--mushaf-fit-scale'))) < 0.002)
        break;
      wrap.style.setProperty('--mushaf-fit-scale', String(grown));
      effective = grown;
      continue;
    }
    const corrected = Math.max(
      FIT_MIN,
      Math.round(
        Number(wrap.style.getPropertyValue('--mushaf-fit-scale')) * (rowMeasure / widest) * 1000
      ) / 1000
    );
    wrap.style.setProperty('--mushaf-fit-scale', String(corrected));
    effective = corrected;
  }
  // (2026-12-28) AND THE BANDS STILL HAVE TO FIT - on their own rule, not by
  // dragging the Qur'an's type down with them. The banner measured 397px in the
  // 302px row box, which is why the engine was shrinking the page to 11.5px; the
  // 397 was NOT the cartouche on screen, it was the banner's `display:none` meta
  // line ("Makkan, 12 ayat") counted as text, so the rendered band was always
  // inside the box. Measured as drawn - the row's scrollWidth, which is the
  // rendered content, not its textContent - a band that really is wider than the
  // rows gets its own scale and the rows keep theirs.
  const bandFit = wrap.querySelector('.mushaf-page__text');
  if (bandFit) {
    const rowMeasure = mushafRowsMeasure(bandFit);
    let bandRatio = 1;
    for (const row of bandFit.querySelectorAll(
      '.mushaf-line--banner, .mushaf-line--centered, .mushaf-line--basmala'
    )) {
      const w = row.scrollWidth;
      // +2px: the cartouche is `width: 100%` and carries a 1px outline with a
      // 2px offset, so its scrollWidth reads a couple of px past the box when it is
      // not overflowing at all. A real overhang is bigger than that.
      if (w > rowMeasure + 2 && rowMeasure > 0) bandRatio = Math.min(bandRatio, rowMeasure / w);
    }
    if (bandRatio < 1) {
      wrap.style.setProperty('--mushaf-banner-fit', String(Math.round(bandRatio * 1000) / 1000));
    } else {
      wrap.style.removeProperty('--mushaf-banner-fit');
    }
  }
  lastAutoFit = effective;
  // (2026-12-28) THE ROW PITCH IS THE PRINT'S, UNLESS THE PRINT'S DOES NOT FIT.
  // The pitch is 8.05% of the page's WIDTH, which is right on a phone and absurd
  // on a wide screen: at 1280 the fifteen rows need 1546px in a 720px page, so
  // rows eight to fifteen were clipped by the text block's overflow - measured on
  // page 42 at 1280x720, the marked ayah's rect was outside the block entirely.
  // A clipped line is a lost line of Qur'an, so the pitch is the smaller of the
  // print's and the height the rows actually have.
  pitchEachPage(wrap, fitKey);
  // Test-visible proof that the COMMIT happened: measureAt() also writes
  // trial values to the same var, so a non-empty var alone cannot tell a
  // settled fit from a measurement in progress. 'settling' becomes 'committed'
  // only when the frame-after ink check has passed.
  // (2026-12-28, 5.17.377) THE ROW IS STRETCHED AT THE JOINS AFTER THE FIT HAS
  // SETTLED, because the fit is what decides the type and the measure, and the
  // stretch fills whatever the natural rows leave. The fit is solved on the
  // NATURAL widths, so a stretched row can never push the page past the measure:
  // stretchRow removes any tatweel that would.
  if (store.getState().settings?.mushafPrefs?.kashida === false) unstretch(wrap);
  else stretchAll(wrap);
  // (2026-12-28, 5.17.377) WHY THE FIT IS NOT RE-SOLVED INSIDE THE BISECTION.
  // It was tried: stretch before every ink reading, so each candidate scale is
  // measured on the row it will actually draw. The page then never commits -
  // the stretch is scale-dependent (a tatweel's width follows the type), so
  // each pass changes the ink that decided the pass, `fits` flips, and the
  // bisection cycles the scale instead of narrowing: page 339 read 1.487,
  // 1.702, and was still 'settling' after 25s on both 339 and 538. The fit
  // stays solved on the natural rows, which is sound because stretchRow only
  // ever removes tatweel to stay under the measure - it cannot push a page past
  // a box the natural row already fits.
  wrap.dataset.mushafFit = 'settling';
  wrap.dataset.mushafFitAt = String(Date.now());
  wrap.dataset.mushafFitGen = String(gen);
  rememberMushafFit(effective, fitKey, fitPage);
  // A BISECTION ON THE INK, not a ratio step. The ratio is right for a justified
  // row, whose width is proportional to the type, and wrong for a CENTRED page:
  // Al-Fatihah and Al-Baqarah's opening grow in discrete steps, so page 2 read
  // 342.9 under the box, grew, and read 346.14 over it - and the settle, stepping
  // by ratio, grew and shrank forever and never committed (it was still
  // 'settling' after three seconds). A bisection keeps the best scale known to
  // fit and narrows toward it, so it terminates on both kinds of page.
  let lo = 0;
  let hi = 0;
  // (2026-12-28, 5.17.377) THE STRETCH IS REDONE WHEN THE FIT COMMITS, and only
  // then. It cannot run inside the bisection - the stretch is scale-dependent,
  // so a pass inside the loop changes the ink that decided the pass and the page
  // never commits (measured: 339 cycled 1.487 -> 1.702, still 'settling' after
  // 25s). At the commit the scale is settled, so one stretch is measured at the
  // type that will be drawn; it cannot overflow the box because stretchRow only
  // ever removes tatweel to stay under the measure.
  const restretch = () => {
    if (!wrap.isConnected) return;
    if (store.getState().settings?.mushafPrefs?.kashida === false) unstretch(wrap);
    else stretchAll(wrap);
  };
  // (2026-12-28, 5.17.377) THE STRETCH FOLLOWS THE SCALE UNTIL IT STOPS MOVING.
  // A commit can still be followed by a scale write (the `lo` correction), and the
  // two commit branches that skip confirmation never reached the terminal stretch
  // at all - so the page drew at 1.82 rows that were stretched for 1.829, 0.5%
  // short, which is the 2 to 8.6px of left-edge wander. Stretching after every
  // scale write inside the loop runs away (measured: 2.2 and rows 396 in a 344
  // box), so the stretch is applied once per commit and then re-applied only if
  // the scale actually moved, at most six times.
  const settleStretch = (n = 0) => {
    if (!wrap.isConnected) return;
    if (wrap.dataset.mushafFitGen !== String(gen)) return;
    // A STRETCH MUST NOT LOOK LIKE A REASON TO REFIT. Widening the rows moves the
    // wrap's own scroll width by a few px, the ResizeObserver sees a change, and
    // the page gets a new generation - which on 538 settled 7.6% smaller than the
    // one before it (15.83 against 14.70 on five cold loads). The busy flag the
    // observer already honours is held for the stretch and released a frame later.
    // its OWN marker: clearing `busy` here would clear the flag of a fit that
    // started while this stretch was in flight, and two fits interleaving on one
    // wrap is how 538 came to commit at two different scales on two cold loads.
    wrap.dataset.mushafStretching = '1';
    restretch();
    const before = wrap.style.getPropertyValue('--mushaf-fit-scale');
    const again = () => {
      if (!wrap.isConnected) return;
      if (wrap.dataset.mushafFitGen !== String(gen)) return;
      delete wrap.dataset.mushafStretching;
      if (wrap.style.getPropertyValue('--mushaf-fit-scale') === before) return;
      if (n >= 6) return;
      settleStretch(n + 1);
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(again);
    else setTimeout(again, 16);
  };
  const settle = (pass) => {
    if (!wrap.isConnected) return;
    if (wrap.dataset.mushafFitGen !== String(gen)) return; // superseded by a later fit
    const el = wrap.querySelector('.mushaf-page__text');
    if (!el) {
      markCommitted(wrap);
      delete wrap.dataset.mushafBusy;
      return;
    }
    const { ink, out, box } = widestInk(el);
    const current = Number(wrap.style.getPropertyValue('--mushaf-fit-scale'));
    if (!(ink > 0) || !(box > 0)) {
      markCommitted(wrap);
      delete wrap.dataset.mushafBusy;
      return;
    }
    const fits = ink <= box + INK_TOLERANCE;
    if (!lo && !hi) {
      // First reading: bracket the answer.
      if (fits) lo = current;
      else hi = current;
    } else if (fits) {
      lo = Math.max(lo, current);
    } else {
      hi = hi ? Math.min(hi, current) : current;
    }
    if (fits && (!hi || hi - lo < 0.004)) {
      // (2026-12-28) THE INK IS A STAIRCASE, so commit the STEP, not the probe.
      // Justification rounds its word spacing, so on page 25 the widest row's ink
      // read 344.0 at scale 1.488 and 345.9 at 1.489 - a 2px jump for a 0.07%
      // change - and the bisection's last midpoint was the overflowing 1.489. The
      // largest scale known to FIT is `lo`; if the probe is not it, write `lo` and
      // let the next frame read the page that will actually be drawn.
      if (lo && Math.abs(lo - current) > 0.0005) {
        wrap.style.setProperty('--mushaf-fit-scale', String(lo));
        effective = lo;
        lastAutoFit = lo;
        rememberMushafFit(lo, fitKey, fitPage);
        afterPaint(() => settle(pass));
        return;
      }
      markCommitted(wrap);
      delete wrap.dataset.mushafBusy;
      wrap.dataset.mushafInk = `${ink.toFixed(1)}/${box}`;
      settleStretch();
      if (ink > box + INK_TOLERANCE) {
        // (2026-12-28) AN OVERHANG THAT DOES NOT SHRINK IS NOT A FIT FAILURE. On
        // page 225 the widest row read 345.06 against a 344 box at scale 1.412,
        // 1.408, 1.404 AND 1.400 - the type shrank 0.9% and the overhang did not
        // move, because the row is justified to the box and the overhang is a mark
        // drawn past the last glyph's advance, which the face does at any size. The
        // page is reported with both numbers rather than shrunk until it looks
        // right; a reader loses 1px of paper inset, not a word.
        wrap.dataset.mushafOverflow = String(out);
        wrap.dataset.mushafOverhang = (ink - box).toFixed(2);
      }
      const confirms = Number(wrap.dataset.mushafConfirmed || '0');
      if (confirms < 3) {
        wrap.dataset.mushafConfirmed = String(confirms + 1);
        setTimeout(() => {
          if (!wrap.isConnected) return;
          if (wrap.dataset.mushafFitGen !== String(gen)) return;
          const el2 = wrap.querySelector('.mushaf-page__text');
          if (!el2) return;
          const check = widestInk(el2);
          if (check.ink > check.box + INK_TOLERANCE) {
            wrap.dataset.mushafFit = 'settling';
            wrap.dataset.mushafFitAt = String(Date.now());
            wrap.dataset.mushafBusy = '1';
            lo = 0;
            hi = 0;
            afterPaint(() => settle(0));
            return;
          }
          // (2026-12-28, 5.17.377) THE STRETCH IS TERMINAL, AND IT RUNS HERE.
          // Not at the commit: a stretched row fills at every scale, so an ink
          // check that sees one has no signal to choose a type, and the fit was
          // settling on a leftover 19.46px instead of the print's ~21. The fit
          // therefore solves on the NATURAL rows - the true bound is the widest
          // natural row, since kashida can only add width, never remove it - and
          // the stretch is applied once, after the last confirmation, to a scale
          // that is already settled. Nothing measures the page afterwards, so a
          // generation cannot spawn another.
          if (confirms + 1 >= 3) restretch();
        }, 120);
      }
      return;
    }
    if (pass >= INK_PASS_MAX) {
      // OUT OF PASSES: commit the largest scale known to FIT, not whatever the
      // last probe wrote. Page 16 committed at 1.504 with the ink at 347.5 in a
      // 344 box because the bisection's last midpoint was an overflowing one and
      // the cap fired on it - a page 1% over, marked committed, by a loop that
      // knew better.
      if (lo && Math.abs(lo - current) > 0.0005) {
        wrap.style.setProperty('--mushaf-fit-scale', String(lo));
        effective = lo;
        lastAutoFit = lo;
        rememberMushafFit(lo, fitKey, fitPage);
        afterPaint(() => settle(INK_PASS_MAX));
        return;
      }
      // (2026-12-28) A PAGE THAT IS OVER IS NOT COMMITTED. This branch used to mark
      // 'committed' whenever ANY scale had fitted at some point in the bisection,
      // and on pages 94 and 117 it committed while its own recorded ink was 348.0
      // and 351.0 in a 344 box. A scale that fitted a reading is not a scale that
      // fits the page; if the page is still over when the passes run out, it is
      // reported as 'floor' with both numbers and the reader is told the truth by
      // the data rather than by the label.
      // (2026-12-28, 5.17.376) THE PITCH IS SOLVED AGAIN HERE, on the scale that is
      // about to be committed. Inside the bisection it runs at trial scales, and a
      // row's excess over its line box changes with the type: measured at 1280x900
      // the spread's second page still ran 38.1px past its box with the pitch
      // solved at a trial scale, and -3.9px once solved at the committed one.
      pitchEachPage(wrap, fitKey);
      settlePitchEverywhere();
      wrap.dataset.mushafFit = fits ? 'committed' : 'floor';
      delete wrap.dataset.mushafBusy;
      wrap.dataset.mushafInk = `${ink.toFixed(1)}/${box}`;
      if (fits) settleStretch();
      if (!lo) {
        wrap.dataset.mushafOverflow = String(out);
        wrap.dataset.mushafOverhang = (ink - box).toFixed(2);
      }
      return;
    }
    let next;
    if (lo && hi) next = (lo + hi) / 2;
    // (2026-12-28, 5.17.377) GROW BY THE RATIO, NOT BY 2%. A 2% step needs ~16
    // passes to cross from 1.0 to 1.37, and the cap fires long before that - so a
    // page that started low committed at the last scale that happened to fit
    // (538: 1.268 with the widest row at 316 in a 344 box) while the same page on
    // another load started near the answer and reached 1.366. That is the whole
    // bimodality: two starts, one cap. The ratio step lands on the box in one pass.
    else if (lo) next = Math.min(FIT_MAX, Math.max(lo + 0.004, lo * (box / Math.max(ink, 1))));
    else next = Math.max(FIT_MIN, hi * (box / ink));
    next = Math.min(FIT_MAX, Math.max(FIT_MIN, Math.round(next * 1000) / 1000));
    if (next === current) {
      // (2026-12-28) A STEP THE RATIO CANNOT TAKE. When the computed shrink rounds
      // back to the scale already committed, the loop has not run out of room - the
      // arithmetic has. A half-percent step is smaller than anything a reader can
      // see, and on pages 94 and 117 it is the difference between a row 4-7px
      // outside its box and a row inside it.
      if (!fits && current > FIT_MIN && pass < INK_PASS_MAX) {
        const stepped = Math.max(FIT_MIN, Math.round((current - 0.005) * 1000) / 1000);
        if (stepped < current) {
          wrap.style.setProperty('--mushaf-fit-scale', String(stepped));
          effective = stepped;
          lastAutoFit = stepped;
          rememberMushafFit(stepped, fitKey, fitPage);
          afterPaint(() => settle(pass + 1));
          return;
        }
      }
      // Same rule as the cap: a page that is still over is never 'committed'.
      wrap.dataset.mushafFit = fits ? 'committed' : 'floor';
      delete wrap.dataset.mushafBusy;
      wrap.dataset.mushafInk = `${ink.toFixed(1)}/${box}`;
      if (fits) settleStretch();
      if (!fits) {
        wrap.dataset.mushafOverflow = String(out);
        wrap.dataset.mushafOverhang = (ink - box).toFixed(2);
      }
      return;
    }
    wrap.dataset.fitTrace = `${wrap.dataset.fitTrace || ''}${current.toFixed(3)}:${Math.round(ink)}>${next.toFixed(3)} `;
    wrap.style.setProperty('--mushaf-fit-scale', String(next));
    effective = next;
    lastAutoFit = next;
    rememberMushafFit(next, fitKey, fitPage);
    afterPaint(() => settle(pass + 1));
  };
  if (typeof requestAnimationFrame === 'function') {
    afterPaint(() => settle(0));
  } else {
    markCommitted(wrap);
    delete wrap.dataset.mushafBusy;
  }
  return effective;
}

/** Run the bounded bisection against the live DOM and commit each wrap's
 *  result as --mushaf-fit-scale (the CSS var the stylesheet prefers).
 *  Manual mode (prefs.autoFit === false) skips measuring and commits
 *  the person's own slider scale to every wrap through the same var —
 *  one render path, no branches in the stylesheet. */
// (2026-12-28) THE LAST AUTO FIT, in module memory. The manual scale is a
// multiple of the fit, and the fit has to outlive a render: the wrap's own
// --mushaf-fit-scale is rewritten by the template on every patch, and the
// remembered fit in domain/mushafFit.js is keyed by the manual setting once the
// reader has touched the control, so neither can answer "what did this box fit
// at before the zoom". One number, written on every auto commit.
let lastAutoFit = 0;
/** The scale the sheet FITS at, captured when manual mode takes over. Kept in
 *  module memory as well as on the node, because a render can replace the node. */
let manualBase = 0;

export function refreshMushafFit() {
  if (!active) return;
  const wraps = pageWrapEls();
  if (!wraps.length) return;
  const prefs = store.getState().settings?.mushafPrefs || {};
  if (prefs.autoFit === false) {
    const manual = Math.min(FIT_MAX, Math.max(FIT_MIN, Number(prefs.fontScale) || 1));
    for (const wrap of wraps) {
      // (2026-12-28) THE MANUAL SCALE IS A MULTIPLE OF THE FITTED ONE, and the
      // page's own width carries the multiple. Writing the slider straight into
      // --mushaf-fit-scale grew the TYPE inside a page that stayed the width of
      // the screen, so the rows kept the print's 8.05cqw pitch while the glyphs
      // grew past it: measured at 360x800, scale 2.0 gave a 23.06px font on a
      // 28.8px line, ink over the top band, the corner cartouches and the next
      // row. A page cannot grow its letters and keep its width - the rows are
      // fixed words - so the page grows: --mushaf-page-zoom widens the page, and
      // every measure inside it (frame, pitch, type, cartouches, number) is a
      // fraction of that width, which is what makes them scale as one thing.
      // The base is what the sheet FITS at in this box, so the slider's 1.0 is
      // "the page as it lands". It is not re-measured here: with the page's shape
      // now held by aspect-ratio, a fit measured inside manual mode reads a
      // different box (0.916 where the sheet fits at 1.054 on a 360x800 screen),
      // and the first touch of the control then shrank the type by 5.6% - the
      // fault this whole change exists to remove. The base is captured where it
      // is known: at the moment manual mode takes over (takeoverManualZoom), or
      // from the fit this box last committed while auto-fit was on.
      let base = Number(wrap.dataset.mushafManualBase || manualBase || 0);
      if (!(base > 0)) {
        // (2026-12-28) NOT `lastAutoFit`: after a zoom that is the fit of the
        // ZOOMED box, and using it as the base made the type grow 6.6% where the
        // sheet grew 6.4% - the spec's 3.3% type/sheet gap. The base is the fit of
        // the box the reader is looking at, keyed by that box; the manual scale
        // itself is only a last resort.
        base = Number(committedFitScale(mushafFitKey({ autoFit: true }, wrapBox(wrap)))) || manual;
      }
      // (2026-12-28) THE BASE IS CAPTURED ONCE. A render can replace the wrap and
      // take its dataset with it; the base was then re-captured from a fit measured
      // inside the ZOOMED box, which moved it 1.31 -> 1.344 and made the type grow
      // 2.2% where the sheet grew 2.0%. Module memory outlives the node.
      manualBase = base;
      wrap.dataset.mushafManualBase = String(base);
      wrap.style.setProperty('--mushaf-fit-scale', String(base));
      // (2026-12-28) THE PITCH GROWS WITH THE SHEET. The auto fit caps the row
      // pitch in PIXELS against the fitted box's height (a wide screen would
      // otherwise need 1546px of rows in a 720px page). That cap is a fact about
      // the FITTED page, so leaving it on a sheet the reader has zoomed to twice
      // the width held the rows at 49px while the type doubled - the block then
      // hid 44px of the last row. Manual mode drops the cap: the sheet is taller
      // than the screen and the wrap scrolls, so the stylesheet's own 8.05cqw -
      // a fraction of the page's width - is the honest pitch.
      // The pitch is the print's 8.05cqw TIMES the scale the page is set at: the
      // type is 3.22cqw times that same scale, and the print's 2.5:1 relation
      // between pitch and type only holds at 1. Page 1 fits at 2.124, so at zoom
      // 2.0 its type was 49.24px on a 57.8px pitch - every row's glyphs 44px
      // taller than the row they were drawn in.
      wrap.style.setProperty('--mushaf-row-pitch', 'calc(8.05cqw * var(--mushaf-fit-scale, 1))');
      // (2026-12-28) THE SLIDER IS A ZOOM, NOT AN ABSOLUTE SCALE. It read
      // slider / fitted, so on a page that fits at 2.124 the slider's own 2.0
      // asked for a sheet 0.94 times the fitted one - the control said bigger and
      // the sheet SHRANK (measured: 360 -> 338.97 wide, type 14.8262 -> 14.7438).
      // The slider's 1.0 is "the page as it lands", 2.0 is twice that sheet, and
      // the fitted scale stays the base the type is solved at.
      wrap.style.setProperty('--mushaf-page-zoom', String(manual));
      markCommitted(wrap);
      rememberMushafFit(manual, mushafFitKey(prefs, wrapBox(wrap)));
      // A zoomed sheet is wider than the screen, and the page's own start is its
      // RIGHT edge (the book is RTL). The wrap is an LTR scroll container, so its
      // resting scrollLeft is the far right: without this the reader lands on the
      // end of every line and has to pan backwards to find the beginning.
      const settle = () => {
        try {
          // (2026-12-28) THE READING START IS scrollLeft 0. The wrap is RTL now (an
          // LTR scroller does not count overflow that runs to the left, which is
          // where an RTL book's lines end), so 0 IS the right edge - the start of
          // the line - and `scrollWidth - clientWidth` would open the sheet at its
          // far end.
          wrap.scrollLeft = 0;
          wrap.scrollTop = 0;
        } catch {
          /* a detached wrap cannot scroll; the next pass re-queries */
        }
      };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(settle);
      else settle();
    }
    return;
  }
  for (const wrap of wraps) {
    manualBase = 0;
    delete wrap.dataset.mushafManualBase;
    wrap.style.removeProperty('--mushaf-page-zoom');
    // Re-observe the live node every pass: the string→DOM patch may have
    // replaced the sheet after our last run — observing a dead node
    // would stall the loop one resize away from the fixed point.
    if (resizeObserver) {
      try {
        resizeObserver.observe(wrap);
      } catch {
        /* a dead node throws on observe — the next pass re-queries */
      }
    }
    fitOneWrap(wrap, mushafFitKey(prefs, wrapBox(wrap)));
  }
}

/** rAF-coalesced refresh (resize storms coalesce to one fit per frame). */
function scheduleFitRefresh() {
  if (!active || rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    refreshMushafFit();
    // (2026-12-28, 5.17.376) THE PITCH IS SOLVED AGAIN ONCE THE FACE IS IN. A row
    // is taller than its line box by however much its glyphs and marks need, and
    // that number is not knowable until the face has loaded: page 35 measured 709
    // of block before the face landed and 753.9 after, in a 742 box, so a solve
    // that ran early declared the page filled and nothing re-asked. The refit
    // above can also be skipped when a cached scale is reused, so the pitch is
    // resolved here explicitly, on every wrap, after the fonts are ready.
    settlePitchEverywhere();
  });
}

/**
 * (2026-12-28, 5.17.376) THE PITCH SETTLES OVER A FEW FRAMES, because the face
 * lands after the fit. A row is taller than its line box by whatever its glyphs
 * and marks need, and that is not knowable until the face is in: page 35 measured
 * a 709px block before the face landed and 753.9 after, in a 742px box - so a
 * solve that ran early declared the page filled and nothing re-asked. Each pass
 * re-solves every wrap and stops as soon as nothing is over; six frames is the
 * bound, and a page that is still over after them is a page the type solve has to
 * answer, which pitchEachPage does by lowering the type.
 */
function settlePitchEverywhere(passes = 6) {
  let left = passes;
  // (5.17.385) STOP WHEN THE SOLVE STOPS MOVING. This used to re-solve every
  // wrap on every one of six frames whether or not the previous frame had
  // changed anything, and each pass writes a custom property and then reads
  // geometry back - a forced layout per frame per page. The reason for the
  // frames is real (the face lands after the first fit, so the first solve can
  // be solving a page that has not finished arriving), but a page that has
  // already settled does not need five more goes at it. The signature is the
  // solve's own answer: if two consecutive frames produce the same pitch, scale
  // and bind label for every page, the face is in and the loop is done.
  let previous = null;
  const signature = (wraps) =>
    wraps
      .map((wrap) =>
        [...wrap.querySelectorAll('.mushaf-page')]
          .map((pageEl) => {
            const text = pageEl.querySelector('.mushaf-page__text');
            return [
              pageEl.dataset.mushafBind || '',
              pageEl.style.getPropertyValue('--mushaf-row-pitch'),
              pageEl.style.getPropertyValue('--mushaf-fit-scale'),
              text ? text.style.getPropertyValue('--mushaf-row-pitch') : '',
            ].join('|');
          })
          .join(',')
      )
      .join(';');
  const step = () => {
    const wraps = pageWrapEls();
    if (!wraps.length) return;
    for (const wrap of wraps) pitchEachPage(wrap);
    const now = signature(wraps);
    left -= 1;
    if (left <= 0 || now === previous) return;
    previous = now;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function pitchEachPage(wrap, fitKey = '') {
  // (2026-12-28, 5.17.376) THE PITCH IS PER PAGE, BECAUSE THE PAGES ARE NOT THE
  // SAME. In a spread both pages live in one wrap, so a pitch written on the wrap
  // is one page's solution applied to another page's rows: measured at 1280x900
  // on page 538 the first page's block was 849px in an 842 box and the second's
  // 880.5, with every row in the spread reporting the same computed line-height.
  // A pitch that fits the first page leaves the second over by its own margin and
  // the page's overflow:hidden cuts the lines instead of showing it.
  //
  // So each page solves its own: the print's pitch is the FLOOR, the box is the
  // ceiling, growth is capped at 1.5 times the print's (at that cap the leading is
  // 3.75 times the type where the print's own is 2.5, beyond which eight lines of
  // al-Fatihah stop reading as a page), and the result is corrected against the
  // height the rows ACTUALLY take - a row is taller than its line box where the
  // marks need the room, so dividing the box by the row count overshoots.
  //
  // Each page also records which constraint bound it: 'measure' when the type is
  // as large as the width allows and the pitch filled the box, 'height' when the
  // growth cap stopped the pitch short of the box. A page bound by height is a
  // page whose type is smaller than the width would allow, and the walk reports
  // that distribution rather than leaving it to be inferred.
  for (const pageEl of wrap.querySelectorAll('.mushaf-page')) {
    const pitchEl = pageEl.querySelector('.mushaf-page__text');
    if (!pitchEl) continue;
    const rowEls = [...pitchEl.querySelectorAll('.mushaf-line')];
    if (!rowEls.length) continue;
    // (2026-12-31, the reviewer's risk, measured) A BLOCK WITH NO HEIGHT MUST NOT SOLVE.
    // The rowsShown guard used to stand here, and dropping it without this one let a page
    // inside a display:none ancestor reach the solve: fittedPitch is
    // (pitchEl.clientHeight - 2) / DESIGN_ROWS, so a block that measures 0 writes a
    // NEGATIVE pitch and the rows collapse - worse than the default it replaced. The block
    // height is the honest guard: a page with no laid-out block has nothing to pitch.
    const blockHeight = pitchEl.clientHeight;
    if (!(blockHeight >= MIN_PITCH_BLOCK_PX)) continue;
    // the rows that are actually drawn (see spanOf below): the page carries a
    // hidden measuring layer whose rows measure zero
    const rowsShown = rowEls.filter((r) => r.getBoundingClientRect().height > 0);
    // (2026-12-28, 5.17.377) THE PITCH IS THE PRINT'S, NOT THE PAGE'S ROW COUNT'S.
    // The print sets every page on the same pitch: fifteen rows fill the block
    // whatever the page carries, and a page with eight rows (al-Fatihah) sits
    // inside that pitch rather than stretching to it. Dividing the block by THIS
    // page's rows made al-Fatihah's eight rows take the whole height and gave a
    // fifteen-row page a different pitch from its neighbour in a spread.
    const DESIGN_ROWS = 15;
    // The face's ink extent: measured on this build at 1.78-1.80 times the row's
    // font size (48px of ink at 26.97px on page 1, 41px at 22.9 on 339, 29px at
    // 16.28 on 538). The type is capped by it so that two rows can never touch,
    // whatever page, face or window width arrives later.
    const INK_EXTENT = 1.8;
    const fittedPitch = (blockHeight - 2) / DESIGN_ROWS;
    let pitch = fittedPitch;
    // the type ceiling the pitch implies, applied to the page's own scale
    const typeCeiling = (blockHeight - 2) / (DESIGN_ROWS * INK_EXTENT);
    const typeNow = parseFloat(getComputedStyle(pitchEl).fontSize) || 0;
    if (typeNow > typeCeiling && typeNow > 0) {
      const scaleEl = pageEl;
      const scaleWas =
        parseFloat(getComputedStyle(scaleEl).getPropertyValue('--mushaf-fit-scale')) ||
        parseFloat(wrap.style.getPropertyValue('--mushaf-fit-scale')) ||
        1;
      scaleEl.style.setProperty(
        '--mushaf-fit-scale',
        String(Math.max(0.2, scaleWas * (typeCeiling / typeNow)))
      );
    }
    pageEl.style.setProperty('--mushaf-row-pitch', `${pitch.toFixed(2)}px`);
    rememberMushafPitch(`${pitch.toFixed(2)}px`, fitKey, pageEl.dataset.page);
    // (2026-12-28, 5.17.377) THE PITCH AND THE TYPE ARE SOLVED TOGETHER, NOT ONE
    // AFTER THE OTHER. The first version corrected the pitch, then ran a second
    // loop that changed the scale AND re-derived the pitch from the block - so a
    // page could come out of the second loop with a smaller type and MORE overflow
    // than it went in with. Measured on page 339: raising the block margin from
    // 4px to 10px took it from 0.3/-0.1 to -5.0/-5.4 while its type fell from
    // 20.36 to 19.84. A smaller type cannot overflow more if the two are solved
    // against the same measurement, and that is the proof the order was wrong.
    //
    // One loop now: measure, and either the pitch has room to give or the type
    // does. The pitch may not go below the ink extent of the type it is carrying,
    // because below that the rows touch; when it would, the type comes down by the
    // ratio the height demands and the pitch is re-derived from the new type.
    // A row's ink runs past its line box, so the block is solved with a pixel of
    // margin at each end: a page that lands exactly on the box crosses it by a
    // tenth of a pixel, and a tenth of a pixel of scripture is still cut.
    const BLOCK_MARGIN = 4;
    const blockH = pitchEl.clientHeight;
    let reduced = false;
    // (5.17.385) TWO RECTS PER PASS, NOT ONE PER ROW. A CPU profile of a page
    // turn put 410ms of getBoundingClientRect in this function - the largest
    // single caller in the turn - because it read every row on every pass of a
    // loop that writes the pitch and re-reads, up to eight times.
    //
    // Two things had to be true for the first and last row to stand in for the
    // extremes, and only one of them is. The rows ARE siblings in one column, so
    // the extremes are the first and last of the rows that are actually drawn.
    // They are NOT all drawn: this page element carries a second, hidden set of
    // `.mushaf-line` rows (the layer the glyph fit measures against), whose rects
    // are all zero. Taking the last row blindly read that layer's zero bottom and
    // computed a span of -45.8px on page 4 - a negative span is "not over", so
    // the solve stopped and the page kept whatever pitch it had. The visible rows
    // are found once per call (the only place this costs a read per row) and the
    // passes then cost two reads each.
    //
    // What this does NOT fix, and the profile says so plainly: the loop still
    // dirties layout on every pass. Fewer reads per pass is a smaller constant,
    // not a smaller number of passes.
    const spanOf = () => {
      if (!rowsShown.length) return 0;
      if (rowsShown.length === 1) {
        const only = rowsShown[0].getBoundingClientRect();
        return only.height;
      }
      const first = rowsShown[0].getBoundingClientRect();
      const last = rowsShown[rowsShown.length - 1].getBoundingClientRect();
      return last.bottom - first.top;
    };
    const scaleOf = () =>
      parseFloat(getComputedStyle(pageEl).getPropertyValue('--mushaf-fit-scale')) ||
      parseFloat(wrap.style.getPropertyValue('--mushaf-fit-scale')) ||
      1;
    for (let pass = 0; pass < 8; pass += 1) {
      const span = spanOf();
      if (span <= blockH - BLOCK_MARGIN + 0.01) break;
      const over = span - (blockH - BLOCK_MARGIN);
      const typeNow2 = parseFloat(getComputedStyle(pitchEl).fontSize) || 0;
      const pitchFloor = typeNow2 * INK_EXTENT;
      const nextPitch = pitch - over / rowEls.length;
      if (nextPitch >= pitchFloor && nextPitch > 4) {
        pitch = nextPitch;
        pageEl.style.setProperty('--mushaf-row-pitch', `${pitch.toFixed(2)}px`);
        rememberMushafPitch(`${pitch.toFixed(2)}px`, fitKey, pageEl.dataset.page);
        continue;
      }
      // the pitch cannot give any more: the type comes down by the ratio the
      // height demands, and the pitch follows the type rather than the block
      const scaleWas = scaleOf();
      const nextScale = Math.max(0.2, scaleWas * ((blockH - BLOCK_MARGIN) / span));
      if (Math.abs(nextScale - scaleWas) < 0.001) break;
      pageEl.style.setProperty('--mushaf-fit-scale', String(nextScale));
      reduced = true;
      pitch = (blockH - BLOCK_MARGIN) / DESIGN_ROWS;
      pageEl.style.setProperty('--mushaf-row-pitch', `${pitch.toFixed(2)}px`);
      rememberMushafPitch(`${pitch.toFixed(2)}px`, fitKey, pageEl.dataset.page);
    }
    const span = spanOf();
    const fills = span >= blockH - BLOCK_MARGIN - 3;
    // (2026-12-28, 5.17.377) A PAGE THAT NEITHER FILLS NOR WAS REDUCED IS NOT
    // 'measure'. This label read 'measure' for anything that did not fill, so a
    // walk on this head reported every page filled while page 1 sat with 184px of
    // air above its eight rows. Three answers now: 'measure' when the rows fill
    // the block, 'height' when the type had to come down to fit, and 'short' when
    // the block is not filled and the type was not reduced - either the page
    // carries fewer rows than the block is drawn for (al-Fatihah's eight) or its
    // rows sit inside a pitch the box did not need (538, 6.7px of air at each
    // end). 'short' is the label a walk reports, not a fault.
    pageEl.dataset.mushafBind = fills ? 'measure' : reduced ? 'height' : 'short';
  }
}

export function activateMushafAutoFit() {
  if (active) {
    scheduleFitRefresh();
    return;
  }
  active = true;
  const copyRoot = [...document.querySelectorAll('.mushaf-book')].find(liveMushaf) || document.body;
  if (copyRoot && !copyRoot.dataset.mushafCleanCopy) {
    copyRoot.dataset.mushafCleanCopy = '1';
    installCleanCopy(copyRoot);
  }
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(() => {
      if (
        pageWrapEls().some(
          (w) => w.dataset.mushafBusy === '1' || w.dataset.mushafStretching === '1'
        )
      )
        return;
      scheduleFitRefresh();
    });
    for (const wrap of pageWrapEls()) resizeObserver.observe(wrap);
  }
  window.addEventListener('resize', scheduleFitRefresh, { passive: true });
  window.addEventListener('orientationchange', scheduleFitRefresh, { passive: true });
  // (2026-12-28) THE FIT MUST BE SOLVED AGAINST THE FACE THAT DRAWS THE PAGE.
  // The mushaf face is `font-display: swap` and is only requested when the page
  // first uses it, so a fit that runs at that moment measures the FALLBACK: the
  // row's natural width in KFGQPC Hafs is ~28% wider than Amiri Quran's (measured
  // on page 94: 445.7 against 348), so the type was solved against a face the
  // reader never sees, and when the real face arrived the widest row changed and
  // the page moved by a few px with nothing else having happened. `fonts.ready`
  // alone does not cover it: it resolves before a face that nothing has asked for
  // yet has even been requested. So the face is asked for by name, and the fit is
  // re-run when any face finishes loading.
  if (typeof document !== 'undefined' && document.fonts?.load) {
    document.fonts
      .load('400 16px "KFGQPC Hafs"')
      .then(() => scheduleFitRefresh())
      .catch(() => {});
  }
  if (typeof document !== 'undefined' && document.fonts?.addEventListener) {
    document.fonts.addEventListener('loadingdone', () => scheduleFitRefresh());
  }
  if (typeof document !== 'undefined' && document.fonts?.ready?.then) {
    document.fonts.ready.then(() => scheduleFitRefresh()).catch(() => {});
  }
  scheduleFitRefresh();
}

export function deactivateMushafAutoFit() {
  if (!active) return;
  active = false;
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  window.removeEventListener('resize', scheduleFitRefresh);
  window.removeEventListener('orientationchange', scheduleFitRefresh);
  if (refreshTimer) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  }
  // (v5.17.258, B160) Reaching this function means the fit genuinely ended -
  // the engine runs only for a loaded page in fullscreen mushaf, so a teardown
  // is the reader leaving - and clearing here is the right answer for that.
  // A page turn does not arrive here: counted at the top of this function
  // across a turn, it is called zero times. The value a turn used to lose was
  // dropped by the fullscreen RENDER rewriting the wrap's style attribute
  // without it, and that is fixed where it happened - the view renders the
  // last committed fit back into its own style attribute, keyed on the box and
  // the zoom decision it was measured under (domain/mushafFit.js). So a render
  // cannot strand the sheet at the fallback size, and this clear cannot hide a
  // live fit.
  for (const wrap of pageWrapEls()) {
    wrap.style.removeProperty('--mushaf-fit-scale');
    delete wrap.dataset.mushafFit;
  }
}

/**
 * THE GLYPH PAGE'S ONE POST-RENDER PASS, and the guard that makes it safe.
 *
 * The page's glyphs are drawn in the print's own font, fetched per page from the
 * CDN. The glyph page ships HIDDEN and the text page is drawn underneath it, so
 * this pass decides which of the two the reader sees:
 *
 *   - the font is fetched and its byte length checked (a truncated file renders
 *     a wrong face and reports no error, so bytes are the only honest test);
 *   - the face is loaded, and layout is awaited through document.fonts.ready,
 *     because a load event is not a promise that the page has been re-laid;
 *   - only then is the glyph page revealed and the text page hidden.
 *
 * If any of that fails the reader keeps exactly the page they had before this
 * feature existed. What must never happen is the fallback face justified to the
 * print's measure: that is a wrong page with no error attached to it.
 */
const glyphFaces = new Map();

/**
 * Register the page's face with the document and wait until it is usable.
 * FontFace.load() is the only promise that means "these bytes parsed into a
 * face"; document.fonts.load() on a CSS-declared family can resolve against a
 * face the browser has not laid out yet.
 */
async function loadGlyphFace(page) {
  const family = fontFamilyFor(page);
  const known = glyphFaces.get(page);
  if (known) return known;
  const promise = (async () => {
    const arrived = await ensureGlyphFontFace(page);
    if (!arrived.ok) return arrived;
    try {
      // (2026-12-30) FOR A FACE THIS CODE BUILT, ASK THE OBJECT YOU BUILT.
      // document.fonts.check() answers TRUE for a family that is not in the set
      // at all, and both mushaf faces are constructed here rather than declared
      // in CSS - so check() says "ready" before the woff2 has even been
      // requested. Ask the FontFace: status === 'loaded'. The surah-names face
      // hid the plain surah name behind a serif number for exactly this reason;
      // see js/domain/surahNamesFace.js.
      const face = new window.FontFace(family, arrived.buffer);
      document.fonts.add(face);
      await face.load();
      return { ...arrived, face };
    } catch (err) {
      return { ok: false, bytes: arrived.bytes, reason: `face failed: ${err?.message || err}` };
    }
  })();
  glyphFaces.set(page, promise);
  return promise;
}

let glyphRetryTimer = null;

function scheduleGlyphPagePass() {
  // (2026-12-29, reviewer NO on 5fa19b87) THE HOST IS READ WHEN THE PASS RUNS,
  // NOT WHEN IT IS SCHEDULED. Reading it at schedule time was the defect: a
  // render that lands after the dispatch leaves a fresh, hidden host, and this
  // function had already returned at its first guard because the host it saw
  // was the old revealed one - so nothing ran and nothing wrote a reason. Page
  // 604 on a cold open, and leaving fullscreen, were both this.
  const run = async () => {
    // EVERY host on screen, not the first one: on a spread there are two, and
    // the second page's face was never even asked for while this read only the
    // first - which is why one page of a pair could draw the print and the
    // other the fallback. Each host is prepared on its own; the reveal is
    // decided for the screen, below.
    const hosts = [...document.querySelectorAll('.mushaf-glyph-host')].filter(liveMushaf);
    if (!hosts.length) return;
    const pending = hosts.filter(
      (h) => h.dataset.revealed !== '1' && h.dataset.ready !== '1' && !h.dataset.glyphFallback
    );
    if (!pending.length) {
      revealReadyGlyphPages();
      return;
    }
    await Promise.all(pending.map((h) => prepareGlyphHost(h)));
    revealReadyGlyphPages();
  };
  const prepareGlyphHost = async (host) => {
    if (host.dataset.pass === 'running') return;
    // One pass at a time per host element, tracked ON the element: a running
    // pass is not restarted by the next mutation, and the mark clears itself
    // when the pass ends, so a host that never got an answer is retried.
    if (host.dataset.pass === 'running') return;
    host.dataset.pass = 'running';
    const page = Number(host.dataset.glyphPage || 0);
    if (!page) {
      host.dataset.glyphFallback = 'host carries no page number';
      return;
    }
    const family = fontFamilyFor(page);
    // No unbounded wait anywhere on the reveal path: the fetch, the byte check
    // and FontFace.load() are bounded together, because a stalled face load is
    // the same reader-visible failure as a stalled fetch - the page sits hidden
    // with nothing recorded. Seen on pages 262 and 604, which carry a surah
    // heading and so load a second face.
    const arrived = await Promise.race([
      loadGlyphFace(page),
      new Promise((resolve) =>
        setTimeout(() => resolve({ ok: false, bytes: 0, reason: 'face load timed out' }), 6000)
      ),
    ]);
    host.dataset.fontBytes = String(arrived.bytes || 0);
    if (!arrived.ok) {
      // The text page underneath stays: the reader sees the page they had before.
      host.dataset.glyphFallback = arrived.reason;
      delete host.dataset.pass;
      return;
    }
    // (Main, 09:05) a load event is not a promise that the page has been re-laid,
    // so the fit waits for the document's own layout pass as well - but a bounded
    // wait: document.fonts.ready settles only when EVERY pending face in the
    // document settles, and one stalled request (a second CDN face, a slow
    // socket) then holds the page hidden forever. Seen in the spot walk: the
    // page font arrived at 200 and the page never revealed. The face we need is
    // already loaded by now; the cap only bounds the wait for the others.
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
    } catch {
      /* the face already loaded; nothing to wait for */
    }
    if (host.dataset.pass !== 'running') return;
    // (Main, 09:34) THE CAP DECIDES BETWEEN REVEAL AND FALLBACK, never "reveal
    // anyway": a page revealed on an unloaded face would be the fallback face
    // justified to the print's measure, which is the exact page the guard
    // exists to prevent - and it would read as a fit failure rather than a
    // font one. The face we registered knows its own status.
    const face = arrived.face;
    if (!face || face.status !== 'loaded') {
      host.dataset.glyphFallback = `face not loaded at cap (${face ? face.status : 'no face'})`;
      delete host.dataset.pass;
      return;
    }
    const root = host.querySelector('.mushaf-lines--glyph');
    if (!root) {
      host.dataset.glyphFallback = 'host carries no glyph lines';
      delete host.dataset.pass;
      return;
    }
    const pageEl = host.closest('.mushaf-page') || host.parentElement;
    const width = pageEl ? pageEl.getBoundingClientRect().width : 0;
    const metrics = width ? metricsFor(width) : { measure: MEASURE_PX, size: 20.6, pitch: 49.1 };
    root.style.setProperty('--mushaf-glyph-family', `"${family}"`);
    root.style.setProperty('--mushaf-glyph-measure', `${metrics.measure.toFixed(1)}px`);
    root.style.setProperty('--mushaf-glyph-size', `${metrics.size.toFixed(2)}px`);
    root.style.setProperty('--mushaf-glyph-pitch', `${metrics.pitch.toFixed(2)}px`);
    host.dataset.ready = '1';
    delete host.dataset.pass;
  };
  const kick = () => {
    if (typeof requestAnimationFrame === 'function')
      requestAnimationFrame(() => requestAnimationFrame(run));
    else run();
  };
  kick();
  // A bounded retry, because the reveal must not depend on any single event
  // arriving in the right order: while a hidden host exists with no reason
  // recorded and no pass running, look again. It stops the moment the page is
  // revealed, records a reason, or the window runs out.
  if (glyphRetryTimer === null && typeof setInterval === 'function') {
    let tries = 0;
    glyphRetryTimer = setInterval(() => {
      tries += 1;
      const host = [...document.querySelectorAll('.mushaf-glyph-host')].find(liveMushaf);
      const done =
        !host ||
        host.dataset.revealed === '1' ||
        !!host.dataset.glyphFallback ||
        host.dataset.pass === 'running' ||
        tries > 40;
      if (done) {
        clearInterval(glyphRetryTimer);
        glyphRetryTimer = null;
        return;
      }
      run();
    }, 250);
  }
}

/**
 * (2026-12-29, 5.17.377) THE BAND'S CARTOUCHE, or the name in plain type.
 *
 * The print sets the surah's name as a composed cartouche from the surah-name
 * face: one file, all 114 names, each composed from the chapter number alone
 * through liga. The band ships the name in plain type and reveals the composed
 * form only when that face is confirmed - the same rule as the page font, so a
 * reader never sees a number where a name should be.
 */
let surahFaceRegistered = null;
async function registerSurahNamesFace() {
  if (surahFaceRegistered) return surahFaceRegistered;
  surahFaceRegistered = (async () => {
    const arrived = await ensureSurahNamesFace();
    if (!arrived.ok) return arrived;
    try {
      // (2026-12-30) FOR A FACE THIS CODE BUILT, ASK THE OBJECT YOU BUILT.
      // document.fonts.check() answers TRUE for a family that is not in the set
      // at all, and both mushaf faces are constructed here rather than declared
      // in CSS - so check() says "ready" before the woff2 has even been
      // requested. Ask the FontFace: status === 'loaded'. The surah-names face
      // hid the plain surah name behind a serif number for exactly this reason;
      // see js/domain/surahNamesFace.js.
      const face = new window.FontFace('mushaf-surah-names', arrived.buffer);
      document.fonts.add(face);
      await face.load();
      return { ...arrived, face };
    } catch (err) {
      return { ok: false, bytes: arrived.bytes, reason: `face failed: ${err?.message || err}` };
    }
  })();
  return surahFaceRegistered;
}

/**
 * A fresh host appears whenever the page re-renders - a lazy document landing,
 * a page turn, leaving fullscreen - and the store subscription can run before
 * the DOM swap. So the pass is also driven by the DOM itself: any node added
 * anywhere schedules a look, rAF-debounced, and the pass decides whether there
 * is a host to reveal. That is what makes the reveal durable rather than
 * dependent on dispatch order.
 */
let glyphObserver = null;
function ensureGlyphObserver() {
  const MO = typeof window !== 'undefined' ? window.MutationObserver : undefined;
  if (glyphObserver || !MO || typeof document === 'undefined') return;
  let queued = false;
  glyphObserver = new MO(() => {
    if (queued) return;
    queued = true;
    const fire = () => {
      queued = false;
      scheduleGlyphPagePass();
      scheduleBandFacePass();
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fire);
    else fire();
  });
  glyphObserver.observe(document.body, { childList: true, subtree: true });
}

/**
 * (2026-12-29, Main's competitive watch) ONE FACE FOR A SPREAD, NEVER ONE OF EACH.
 *
 * Each page loads its own font, so on a two-page spread the two pages finished
 * at different moments and each revealed on its own: page 299 drew the print's
 * letterforms while its facing page 300 drew the text renderer, in the same
 * spread at the same moment - and the 2% type difference the watch measured was
 * the symptom, not a rounding error. A spread is the one view where the reader
 * has two pages side by side to compare, so it is the worst place to show two
 * books.
 *
 * The rule now: a page that is ready waits for the other pages on screen. All of
 * them ready, all of them reveal together; any of them failed, none of them
 * reveal and every page keeps the text renderer it had before. A page that is
 * still arriving says so, so a slow connection reads as arriving rather than as
 * broken.
 */
/**
 * The screen's metrics and the gap fit, applied to hosts that are already
 * revealed and have not been fitted yet. Idempotent through `data-fitted`, and
 * it never touches `hidden` - fitting a page must not be able to un-draw it.
 */
function fitRevealedHosts(hosts) {
  const unfitted = hosts.filter(
    (h) => h.dataset.revealed === '1' && h.dataset.fitted !== '1' && !h.hidden
  );
  if (!unfitted.length) return;
  const widths = unfitted
    .map((h) => {
      const pageEl = h.closest('.mushaf-page');
      return pageEl ? pageEl.getBoundingClientRect().width : 0;
    })
    .filter((w) => w > 0);
  const screenMetrics = widths.length ? metricsFor(Math.min(...widths)) : null;
  for (const host of unfitted) {
    const root = host.querySelector('.mushaf-lines--glyph');
    if (!root) continue;
    if (screenMetrics) {
      root.style.setProperty('--mushaf-glyph-measure', `${screenMetrics.measure.toFixed(1)}px`);
      root.style.setProperty('--mushaf-glyph-size', `${screenMetrics.size.toFixed(2)}px`);
      root.style.setProperty('--mushaf-glyph-pitch', `${screenMetrics.pitch.toFixed(2)}px`);
    }
    const report = fitGlyphLines(root, root.getBoundingClientRect().width);
    host.dataset.maxGap = String(+report.maxGap.toFixed(2));
    host.dataset.overBound = report.overBound.map((l) => l.line).join(',');
    host.dataset.centredLines = report.centred.join(',');
    host.dataset.fitted = '1';
  }
}

function revealReadyGlyphPages() {
  const hosts = [...document.querySelectorAll('.mushaf-glyph-host')].filter(liveMushaf);
  if (!hosts.length) return;
  // (2026-12-30, reviewer) A HOST THE RENDER DECLARED REVEALED STILL NEEDS THE
  // SCREEN'S MEASUREMENTS. The render can write the family (it is a pure
  // function of the page) and the attributes, but it cannot measure a sheet, so
  // the size, the measure, the pitch and the gap fit are still this pass's work.
  // Without this line a warm load - where the face is already in `document.fonts`
  // so the render claims revealed on the first paint - drew a page of numbered
  // circles: the face was loaded, the elements never carried its family, and
  // nothing corrected it, because a revealed host was not this function's
  // business any more. Apply the measurements once, and never un-reveal.
  fitRevealedHosts(hosts);
  const waiting = hosts.filter((h) => h.dataset.revealed !== '1');
  if (!waiting.length) return;
  // Not yet: some page on screen has neither a face nor a reason.
  if (waiting.some((h) => h.dataset.ready !== '1' && !h.dataset.glyphFallback)) {
    for (const h of waiting) {
      if (h.dataset.ready !== '1' && !h.dataset.glyphFallback) {
        const pageEl = h.closest('.mushaf-page');
        if (pageEl) pageEl.dataset.glyphPending = '1';
      }
    }
    return;
  }
  // One page of the pair failed: neither is revealed, and the reason stays on
  // the page that failed. A reader sees two text pages rather than two books.
  if (waiting.some((h) => h.dataset.glyphFallback)) return;
  // (2026-12-29) ONE METRICS DECISION FOR THE SCREEN, decided here because the
  // reveal is decided here and the two must agree.
  //
  // The type size was solved per page, from that page's own measured width
  // (metricsFor, domain/mushafGlyphRows.js): size = 20.6 * width * 0.605 / 344.
  // On a spread the two sheets are laid out independently and their widths
  // differ by a pixel or two, so the pair drew 27.698px against 27.987px - a 1%
  // difference a reader sees when the two pages are side by side, and the fault
  // that was read for a week as "two renderers". It was two widths. The
  // narrowest sheet on screen is the one that must fit, so its metrics are the
  // screen's, and every page in the spread takes that one size, measure and
  // pitch. Do not reintroduce the per-page solve as an optimisation: it is the
  // bug, and mushaf-spread-face.spec.js fails on it.
  const screenWidths = waiting
    .map((h) => {
      const pageEl = h.closest('.mushaf-page');
      return pageEl ? pageEl.getBoundingClientRect().width : 0;
    })
    .filter((w) => w > 0);
  const screenMetrics = screenWidths.length ? metricsFor(Math.min(...screenWidths)) : null;
  for (const host of waiting) {
    const root = host.querySelector('.mushaf-lines--glyph');
    if (!root) continue;
    const pageEl = host.closest('.mushaf-page');
    // Reveal first, then measure: a hidden element has no layout to measure.
    host.hidden = false;
    if (screenMetrics) {
      root.style.setProperty('--mushaf-glyph-measure', `${screenMetrics.measure.toFixed(1)}px`);
      root.style.setProperty('--mushaf-glyph-size', `${screenMetrics.size.toFixed(2)}px`);
      root.style.setProperty('--mushaf-glyph-pitch', `${screenMetrics.pitch.toFixed(2)}px`);
    }
    const textBlock = host.nextElementSibling;
    if (textBlock) textBlock.hidden = true;
    host.dataset.revealed = '1';
    if (pageEl) delete pageEl.dataset.glyphPending;
    const report = fitGlyphLines(root, root.getBoundingClientRect().width);
    host.dataset.maxGap = String(+report.maxGap.toFixed(2));
    host.dataset.overBound = report.overBound.map((l) => l.line).join(',');
    host.dataset.centredLines = report.centred.join(',');
    host.dataset.fitted = '1';
  }
}

function scheduleBandFacePass() {
  const cell = [...document.querySelectorAll('.mushaf-page__strip-surah[data-surah]')].find(
    liveMushaf
  );
  if (!cell || cell.dataset.cartouche) return;
  const run = async () => {
    const arrived = await registerSurahNamesFace();
    const cell0 = [...document.querySelectorAll('.mushaf-page__strip-surah[data-surah]')].find(
      liveMushaf
    );
    if (!arrived.ok) {
      if (cell0) cell0.dataset.cartoucheReason = arrived.reason || 'failed';
      return;
    }
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ]);
    } catch {
      /* already loaded */
    }
    const el = [...document.querySelectorAll('.mushaf-page__strip-surah[data-surah]')].find(
      liveMushaf
    );
    if (!el || el.dataset.cartouche) return;
    if (!arrived.face || arrived.face.status !== 'loaded') {
      el.dataset.cartoucheReason = `face not loaded at cap (${arrived.face ? arrived.face.status : 'no face'})`;
      return;
    }
    el.dataset.cartouche = '1';
  };
  if (typeof requestAnimationFrame === 'function')
    requestAnimationFrame(() => requestAnimationFrame(run));
  else run();
}

/** Store-subscription hook (called per dispatch from app/stateSub.js):
 *  the engine owns exactly one lifecycle — fullscreen mushaf with a
 *  loaded page. Anything else tears it down and clears its var. */
export function updateMushafAutoFitLifecycle(state) {
  // (v5.17.377) The print's page needs no fit, but it does need its font and its
  // gaps, and both are known only after the font has arrived. Cheap and
  // idempotent: it returns at once when the page on screen is not a glyph page.
  if (typeof document !== 'undefined' && state.activeView === VIEWS.MUSHAF) {
    ensureGlyphObserver();
    scheduleGlyphPagePass();
    scheduleBandFacePass();
  }
  const shouldRun = state.mushafFullscreen === true && state.activeView === VIEWS.MUSHAF;
  if (shouldRun) activateMushafAutoFit();
  else deactivateMushafAutoFit();
}

/**
 * (v5.9.0) manual-zoom takeover: a live pinch / ctrl+wheel / slider zoom
 * in fullscreen flips the fit engine out of auto-fill — from here the
 * person's own scale wins until they re-enable auto-fit in Mushaf
 * settings. Guarded (dispatches only on the transition) so gesture
 * streams don't spam the store.
 */
export function takeoverManualZoom() {
  const st = store.getState();
  if (st.mushafFullscreen === true && st.settings?.mushafPrefs?.autoFit !== false) {
    // (2026-12-28) THE FIT ON SCREEN IS THE MANUAL BASE, captured here because
    // this is the only moment it is known: one dispatch later the engine is in
    // manual mode and the sheet's fitted scale is no longer in the store or the
    // DOM. The manual scale is a multiple of this number, never a replacement
    // for it - replacing it was the control that shrank the type.
    let fitted = lastAutoFit;
    const wraps = typeof document === 'undefined' ? [] : pageWrapEls();
    for (const wrap of wraps) {
      const onScreen = Number(wrap.style.getPropertyValue('--mushaf-fit-scale'));
      if (onScreen > 0) {
        wrap.dataset.mushafManualBase = String(onScreen);
        fitted = onScreen;
      }
    }
    // (2026-12-28) AND THE CONTROL STARTS WHERE THE PAGE IS. The slider's own
    // 1.0 is not the fitted scale - on a 360x800 screen the sheet fits at 1.054 -
    // so a reader who touches the control at its rest position used to SHRINK
    // the type by 5.6% on their first nudge. Handing the fitted scale to the
    // slider makes the first step a step up from what is on screen, which is the
    // only reading of a size control that survives contact with a reader.
    const start = Math.round(Math.min(FIT_MAX, Math.max(FIT_MIN, fitted || 1)) * 20) / 20;
    store.dispatch(actions.updateMushafPrefs({ autoFit: false, fontScale: start }));
  }
}

/** Fit an inert drag preview in its already constrained final page box. */
export function fitMushafPreview(wrap) {
  const prefs = store.getState().settings.mushafPrefs;
  if (prefs.autoFit === false) {
    wrap.style.setProperty(
      '--mushaf-fit-scale',
      String(Math.min(FIT_MAX, Math.max(FIT_MIN, Number(prefs.fontScale) || 1)))
    );
    return;
  }
  // (2026-12-31) THE PREPARED FIT IS THE DESTINATION'S OWN SCALE, AND IT IS
  // COMMITTED UNDER THE SURFACE KEY. It used to commit with no key, which the
  // next render of the live wrap could not read: the incoming page painted at
  // whatever the wrap happened to inherit, which on a page turn was nothing -
  // 12.558px base type against the page's own 22.956px. The stage is sized to the
  // live book's box, so the key it measures under IS the surface key, and the
  // live wrap now renders the page it is about to show at that page's own scale.
  fitOneWrap(wrap, mushafFitKey(prefs, wrapBox(wrap)));
}
