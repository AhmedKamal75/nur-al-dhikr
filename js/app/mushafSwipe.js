import { store, actions } from '../core/state.js';
import { VIEWS } from '../core/config.js';
import { clamp } from '../core/utils.js';
import { perfInstall, perfMark, perfSpan } from '../core/perf.js';
import { prefetchFacesAround } from '../core/fontPrefetch.js';
import { traceRoute } from '../core/methodTrace.js';
import {
  MUSHAF_SWIPE_MIN_PX,
  findTouch,
  isSwipeGuardTarget,
  mushafSwipeTurn,
} from '../domain/gestures.js';
import { fontUrlFor, glyphFontReady } from '../domain/mushafGlyphRows.js';
import { surahNamesFaceLoaded } from '../domain/surahNamesFace.js';
import {
  mushafRoutePage,
  mushafSpreadActive,
  nextSpreadPage,
  prevSpreadPage,
} from '../services/mushaf.js';
import { ensureGlyphFontFace, ensureMushafNavigationPages } from './lazyData.js';
import { navigateMushafPage } from './handlers/quran.js';
import { takeoverManualZoom, fitMushafPreview } from './autoFit.js';

/**
 * (2026-12-30) THE FINGER WAS WAITING FOR WORK THE PAGE COULD HAVE DONE FIRST.
 *
 * The reader's recording was 68s with 47 still stretches over 300ms, longest
 * 4277ms, and the frame-by-frame read named one of them: this module built the
 * incoming surface inside the touchmove handler. Measured on the harness at
 * 390x844, the first move after touchstart took 832-1194ms, and the split says
 * where it went - `mushafSwipe.fit` (fitMushafPreview on the incoming page) was
 * 570-927ms of it, the render and parse about 40-100ms, the commit 250-300ms.
 * The fit is a bisection that lays the page out on every step; nothing about it
 * needs the reader's finger to be down.
 *
 * So the surfaces are built while the reader is idle - after a turn settles, and
 * whenever the reader lands on a page - and the first move only has to move them.
 * The prepared stage lives in the document, hidden and inert, because that is the
 * only way its layout is already done; it carries `mushaf-drag-prepared` so
 * nothing mistakes it for the live book, and it becomes the drag stage in place
 * when the finger actually goes down. Every preparation is invalidated by the
 * same state the render reads (page, spread, prefs, fullscreen, theme), and a
 * geometry that has moved since the clone was taken throws it away and builds
 * fresh, so the old path is still there and still correct.
 *
 * The neighbour's face is warmed at the same time (ensureGlyphFontFace): it is
 * the one part that is network, `font-display:block` means an unarrived face
 * draws nothing, and the render's own choice of print page or text page is read
 * from the same answer. The three fields the log owes are written on the spans
 * below: the face's state at render, the fetch's byte count, and whether the
 * build was the first move or a direction change.
 */

/**
 * What no longer matches between a prepared record and the live page.
 *
 * (2026-12-30, verdict on b03bd9d6) The first shape of this guard DROPPED the
 * whole preparation on any mismatch, and the reviewer measured what the drop
 * cost: rebuilt inside the drag, the incoming page came back with unsolved glyph
 * geometry - 15 glyph lines in a 470.86px block against a settled 777.89px page,
 * held for the length of the drag. So the reasons are separated here: 'face' and
 * 'cart' are the surah-names strip, three pixels, and the page that is already
 * prepared is kept and the strip is patched. Everything else means the prepared
 * surfaces are the wrong surfaces and the old path runs.
 *
 * Pure on purpose: `tests/mushaf-stage-scope.test.js` drives it with records it
 * builds itself, so the guard is held by its behaviour and not by its shape.
 *
 * @returns {string} '' when everything matches, else the first reason:
 *   'none' | 'page' | 'spread' | 'key' | 'fit' | 'vars' | 'box' | 'face' | 'cart'
 */
export function preparationMismatch(prepared, live) {
  if (!prepared || !live) return 'none';
  if (prepared.page !== live.page) return 'page';
  if (prepared.spread !== live.spread) return 'spread';
  if (prepared.key !== live.key) return 'key';
  if (prepared.fitScale !== live.fitScale) return 'fit';
  if (prepared.varsKey !== live.varsKey) return 'vars';
  const a = prepared.box;
  const b = live.box;
  if (a && b) {
    if (
      Math.abs(b.left - a.left) > 1 ||
      Math.abs(b.top - a.top) > 1 ||
      Math.abs(b.width - a.width) > 1 ||
      Math.abs(b.height - a.height) > 1
    )
      return 'box';
  }
  if (prepared.faceLoaded !== live.faceLoaded) return 'face';
  if (prepared.cartouche !== live.cartouche) return 'cart';
  return '';
}

/**
 * What to DO about it - the caller's mapping, in one place the test can drive.
 *
 * The predicate alone was not enough: the reviewer kept the preparation for every
 * reason, dropped it for every reason, and made the strip patch a no-op, and the
 * suite stayed 8/8 green each time. The decision lives here so a test can ask what
 * the caller will do with each reason, and `adoptPrepared` switches on exactly
 * this.
 *
 * @returns {{reason: string, action: 'adopt'|'patch'|'drop'}}
 */
export function preparedAdoption(prepared, live) {
  const reason = preparationMismatch(prepared, live);
  const action =
    reason === '' ? 'adopt' : reason === 'face' || reason === 'cart' ? 'patch' : 'drop';
  return { reason, action };
}

/**
 * What the patched strip should carry, asked of the right source per reason.
 *
 * (2026-12-30, reviewer's note on the gesture head) The patch used to read the
 * LIVE strip for every reason, and for the 'face' reason that is the one thing
 * that has not caught up: sura_names can load before scheduleBandFacePass stamps
 * the live strip (it waits document.fonts.ready with a 1500ms cap), so the reason
 * is 'face', the action is 'patch', the live strip is still plain - and the patch
 * deleted the attribute it existed to set. Measured then: cartouche null for the
 * whole drag, settled cartouche 1. The face reason asks the face; only 'cart',
 * which is a change the live strip is the source of, reads the strip.
 *
 * @returns {string|null} '1' when the strip should carry the cartouche
 */
export function preparedCartouche(reason, faceReady, liveCartouche) {
  const loaded = reason === 'face' ? faceReady : liveCartouche;
  return loaded ? '1' : null;
}

/**
 * Write that answer onto the strips themselves.
 *
 * Separate from the query so a test can hand it strips and read what the reader's
 * strip ends up carrying: the reviewer's second note was that the old test proved
 * the attribute was written in the source, not that it landed on the strip, and a
 * patch made a no-op still passed.
 */
export function applyPreparedCartouche(strips, value) {
  for (const strip of strips || []) {
    if (value) strip.dataset.cartouche = value;
    else delete strip.dataset.cartouche;
  }
  return strips;
}

/**
 * The whole patch: decide from the right source, find the strips, write them.
 *
 * Exported so a test drives the body the reader gets - with prepared records and
 * strip stubs - instead of asserting that a call exists in the source. The
 * reviewer's note was exact: a patch made a no-op stayed green because the test
 * read the call, not the strip.
 */
export function patchPreparedStripsFor(prepared, reason, sources) {
  const value = preparedCartouche(reason, sources?.faceReady, sources?.liveCartouche);
  const strips = [];
  for (const node of prepared?.incoming?.values() || []) {
    const strip = node.querySelector('.mushaf-page__strip-surah[data-surah]');
    if (strip) strips.push(strip);
  }
  return applyPreparedCartouche(strips, value);
}

/** Owns only the temporary paper surfaces, never scripture or reader state. */
export function initMushafSwipe() {
  // The instrument the reader's phone and the harness both read.
  perfInstall();
  let gesture = null;
  let settling = false;
  let active = null;
  let pinch = null;
  let suppressClickUntil = 0;
  let renderBook = null;
  // The surfaces the next gesture will need, and the idle work that builds them.
  let prepared = null;
  let prepareCancel = null;
  let prepareTries = 0;
  // The build is async (the module import, then the neighbour's page data), so
  // the `prepared` guard alone lets a second call in before the first has a
  // record to show for itself. That is how two stages ended up in the document.
  let preparing = false;
  let lastKey = null;
  const motion = () =>
    store.getState().settings.mushafPrefs.pageFlipAnimation !== false &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const current = (g) =>
    store.getState().activeView === VIEWS.MUSHAF &&
    mushafRoutePage(store.getState()).page === g.page;
  const destination = (g, sign) => {
    if (g.spread) return sign > 0 ? nextSpreadPage(g.page) : prevSpreadPage(g.page);
    const n = g.page + sign;
    return n < 1 || n > 604 ? null : n;
  };
  /**
   * The surah-names face, asked of the font set (see js/domain/surahNamesFace.js:
   * `document.fonts.check` answers true for a family that is not in the set).
   * It is the one face-dependent change that is NOT a custom property: when it
   * lands, `scheduleBandFacePass` stamps `data-cartouche="1"` on the live strip
   * only, the strip grows 20.8px to 23.8px, and a preview rendered a moment
   * earlier keeps the plain name. The box, the fit scale and every custom
   * property are unchanged, so nothing else in this guard can see it.
   */
  const surahNamesReady = () => {
    try {
      return typeof document !== 'undefined' && document.fonts
        ? surahNamesFaceLoaded(document.fonts)
        : false;
    } catch {
      return false;
    }
  };
  /** The live page's cartouche state, as the strip carries it. */
  const liveCartouche = () =>
    Boolean(
      [...document.querySelectorAll('.mushaf-page__strip-surah[data-surah]')].find(
        (el) => !el.closest('.mushaf-drag-prepared')
      )?.dataset.cartouche
    );
  /** Every inherited custom property the stage copies, as one comparable string. */
  const inheritedVars = (cs) => {
    let out = '';
    for (const name of cs)
      if (name.startsWith('--')) out += `${name}:${cs.getPropertyValue(name)};`;
    return out;
  };
  /** The reader's own book: never the clone a prepared stage is holding. */
  const liveBook = () => {
    for (const book of document.querySelectorAll('.mushaf-book'))
      if (!book.closest('.mushaf-drag-prepared')) return book;
    return null;
  };
  /** Everything the surfaces are built from, as one string to invalidate on. */
  const routeKey = (state) => {
    const prefs = state.settings.mushafPrefs || {};
    return [
      state.activeView,
      mushafRoutePage(state).page,
      mushafSpreadActive(prefs) ? 'spread' : 'single',
      JSON.stringify(prefs),
      state.mushafFullscreen ? 'full' : 'window',
      state.settings.theme || '',
      state.settings.darkMode ? 'dark' : 'light',
    ].join('|');
  };
  function cleanup(g) {
    if (g?.stage) {
      for (const el of [g.outgoing, g.incoming])
        for (const animation of el.getAnimations()) animation.cancel();
      g.stage.remove();
    }
    if (active === g) active = null;
    document.body.classList.remove('is-mushaf-dragging');
    settling = false;
  }
  function cancelPrepare() {
    if (!prepareCancel) return;
    prepareCancel();
    prepareCancel = null;
  }
  function dropPrepared() {
    cancelPrepare();
    prepared?.stage?.remove();
    prepared = null;
    // At most one prepared stage may exist. A record that lost the race for
    // `prepared` (see `preparing`) would otherwise sit in the document forever.
    for (const stray of document.querySelectorAll('.mushaf-drag-prepared')) stray.remove();
  }
  /**
   * Build the stage for a gesture that is happening now (`hidden: false`), or the
   * one for the gesture that has not started yet (`hidden: true`).
   */
  function stageInto(g, hidden) {
    const state = store.getState();
    const book = liveBook();
    if (!book) return false;
    const endStage = perfSpan('mushafSwipe.stage', { prepared: hidden });
    const box = book.getBoundingClientRect();
    const navTop =
      document.querySelector('#bottomnav')?.getBoundingClientRect().top || window.innerHeight;
    const bottom = Math.min(window.innerHeight, navTop > box.top ? navTop : window.innerHeight);
    const stage = document.createElement('div');
    stage.className = `${
      hidden ? 'mushaf-drag-prepared' : 'mushaf-drag-stage'
    } mushaf-page-wrap view--mushaf${state.mushafFullscreen ? ' view--mushaf-fullscreen' : ''}`;
    const originalWrap = book.closest('.mushaf-page-wrap');
    const inherited = getComputedStyle(originalWrap);
    for (const attr of originalWrap.attributes)
      if (attr.name.startsWith('data-')) stage.setAttribute(attr.name, attr.value);
    stage.setAttribute('aria-hidden', 'true');
    stage.inert = true;
    // The same box the drag stage's own CSS gives it, plus the hidden state that
    // keeps a prepared stage out of sight and out of hit testing.
    stage.style.cssText = `position:fixed;z-index:var(--z-player);overflow:hidden;pointer-events:none;direction:rtl;left:${box.left}px;top:${Math.max(0, box.top)}px;width:${box.width}px;height:${Math.min(box.bottom, bottom) - Math.max(0, box.top)}px${hidden ? ';visibility:hidden' : ''}`;
    const outgoing = book.cloneNode(true);
    outgoing.classList.add('mushaf-drag-outgoing');
    outgoing.style.cssText = `position:absolute;top:${Math.min(0, box.top)}px;width:${box.width}px`;
    if (state.mushafFullscreen) {
      outgoing.style.height = `${box.height}px`;
      outgoing.style.setProperty(
        '--mushaf-fit-scale',
        getComputedStyle(originalWrap).getPropertyValue('--mushaf-fit-scale')
      );
    }
    stage.append(outgoing);
    const liveTexts = book.querySelectorAll('.mushaf-page__text');

    for (const name of inherited)
      if (name.startsWith('--')) stage.style.setProperty(name, inherited.getPropertyValue(name));
    // THE STAGE IS APPENDED TO BODY, AND TWO QUERIES DEPEND ON THAT. The settle
    // loop in this file reads '#main .mushaf-book' and js/app/mushafDwell.js
    // reads '#main .view--mushaf .mushaf-page[data-page]'. If the stage ever
    // moves inside #main, the settle loop reads the destination page off the
    // clone's data-mushaf-page and exits believing the route rendered before it
    // has, and dwell credits a page the reader never turned to. Both filter the
    // stage as well now, and tests/mushaf-stage-scope.test.js holds that.
    document.body.append(stage);
    outgoing.querySelectorAll('.mushaf-page__text').forEach((el, i) => {
      el.scrollTop = liveTexts[i].scrollTop;
    });
    g.stage = stage;
    g.outgoing = outgoing;
    g.width = box.width;
    g.height = box.height;
    g.bookTop = Math.min(0, box.top);
    g.box = { left: box.left, top: box.top, width: box.width, height: box.height };
    // WHAT THE PAGE WAS DRAWN AT, so adoption can tell a preparation that is
    // still true from one that was true before the face arrived.
    g.fitScale = inherited.getPropertyValue('--mushaf-fit-scale');
    g.varsKey = inheritedVars(inherited);
    g.faceLoaded = surahNamesReady();
    g.cartouche = liveCartouche();
    if (!hidden) document.body.classList.add('is-mushaf-dragging');
    endStage({ built: true });
    return true;
  }
  /**
   * The incoming page, built and fitted. `log` is false for the idle build: the
   * fields it would write belong to the gesture, not to the preparation.
   */
  function incomingInto(g, dest, state, log) {
    const started = performance.now();
    const holder = document.createElement('div');
    const endRender = perfSpan('mushafSwipe.render', { page: dest });
    holder.innerHTML = renderBook(
      { ...state, activeParams: { page: String(dest) } },
      { preview: true, trigger: 'swipe' }
    );
    endRender({ built: true });
    const incoming = holder.querySelector('.mushaf-book');
    if (!incoming) return null;
    incoming.classList.add('mushaf-drag-incoming');
    incoming.dataset.page = String(dest);
    incoming.style.cssText = `position:absolute;top:${g.bookTop}px;width:${g.width}px`;
    if (state.mushafFullscreen) incoming.style.height = `${g.height}px`;
    g.stage.append(incoming);
    const endFit = perfSpan('mushafSwipe.fit', {
      page: dest,
      fullscreen: Boolean(state.mushafFullscreen),
    });
    // (2026-12-31) THE INCOMING PAGE IS FITTED HERE IN BOTH MODES, BUT THE
    // WINDOWED READER STILL ENDS UP WITH NO SCALE, and this comment says what
    // the code does rather than what it was meant to do. The call below is
    // unconditional now; it used to run only in fullscreen, where the page
    // carried the fitted pitch and an empty --mushaf-fit-scale at 140ms and
    // still at 2.6s while a settled copy of the same page carried 1.828.
    // MEASURED ON THIS HEAD, windowed: the incoming page carries '' in 58 of 58
    // frames and settles at ''. So the windowed fit is not solved here and the
    // sentence that used to stand in this place - "fitted whatever the mode" -
    // was describing a path that does not work. That is the windowed-fit
    // release's work, not
    // this head's.
    fitMushafPreview(incoming);
    endFit({ built: true });
    // THE THREE FIELDS (Main, 30 Dec). Was the page's face in the font set when
    // this render read it - that answer is what chose print page or text page -
    // how long the fetch took if it was not, and how many bytes it was.
    const face = glyphFontReady(dest) ? 'loaded' : 'absent';
    const bytes = faceBytes(dest);
    if (face === 'absent' && log) {
      void ensureGlyphFontFace(dest)
        .then((arrived) =>
          perfMark('mushafSwipe.faceArrived', performance.now() - started, {
            page: dest,
            bytes: arrived.bytes,
            ok: arrived.ok,
            reason: arrived.reason,
          })
        )
        .catch(() => {});
    }
    return { node: incoming, face, bytes };
  }
  /** The bytes the browser actually took for a page's face, if it has them. */
  function faceBytes(page) {
    try {
      const url = fontUrlFor(page);
      for (const entry of performance.getEntriesByType('resource'))
        if (entry.name === url) return entry.encodedBodySize || entry.transferSize || 0;
      return 0;
    } catch {
      return 0;
    }
  }
  /**
   * Take the idle stage for a gesture that just started, if it is still the right
   * one: same page, same state, and the book has not moved under it. A prepared
   * surface that no longer matches is thrown away and built the old way.
   */
  /** Bring the prepared pages' surah strip up to the live page's state. */
  function patchPreparedStrips(reason) {
    patchPreparedStripsFor(prepared, reason, {
      faceReady: surahNamesReady(),
      liveCartouche: liveCartouche(),
    });
  }
  function adoptPrepared(g, sign) {
    const p = prepared;
    if (!p?.stage) return false;
    const book = liveBook();
    if (!book) return false;
    // THE FIT SCALE IS A CUSTOM PROPERTY AND IT MOVES WITHOUT THE BOX MOVING.
    // refreshMushafFit rewrites --mushaf-fit-scale when the page's face lands,
    // and the incoming page prepared a moment earlier is then drawn at the old
    // scale. The box check cannot see that - the box is the thing it thinks can
    // move - so the scale is compared by name, and the whole inherited set with
    // it. The harness measured the drift at 9px on one paper and 18px on another.
    const wrapEl = book.closest('.mushaf-page-wrap');
    if (!wrapEl) {
      dropPrepared();
      return false;
    }
    const liveStyle = getComputedStyle(wrapEl);
    const box = book.getBoundingClientRect();
    const { reason, action } = preparedAdoption(p, {
      page: g.page,
      spread: g.spread,
      key: routeKey(store.getState()),
      fitScale: liveStyle.getPropertyValue('--mushaf-fit-scale'),
      varsKey: inheritedVars(liveStyle),
      box: { left: box.left, top: box.top, width: box.width, height: box.height },
      faceLoaded: surahNamesReady(),
      cartouche: liveCartouche(),
    });
    // THE SURAH-NAMES STRIP IS THREE PIXELS. A prepared page rendered before the
    // face landed keeps the plain name; dropping the whole preparation for that
    // rebuilt the incoming inside the drag and lost the glyph solve - the
    // reviewer measured 470.86px against a settled 777.89px. So the page that is
    // already prepared is kept and the strip is brought up to date. The decision
    // itself is `preparedAdoption`, which the tests drive reason by reason.
    if (action === 'patch') patchPreparedStrips(reason);
    else if (action === 'drop') {
      dropPrepared();
      return false;
    }
    prepared = null;
    cancelPrepare();
    g.stage = p.stage;
    g.width = p.width;
    g.height = p.height;
    g.bookTop = p.bookTop;
    g.box = p.box;
    // THE OUTGOING PAPER IS CLONED NOW, NOT ADOPTED. It is the page the reader
    // is looking at, and it is cheap: the clone measured under 1ms and its
    // layout is what the old path already paid. A clone taken while the page sat
    // still can be a line height out of date - the harness caught exactly that,
    // 9px on one paper and 18px on another - and the page under the finger must
    // be the page as it is now. The expensive half (the incoming page and its
    // fit) is what the preparation is for.
    const outgoing = book.cloneNode(true);
    outgoing.classList.add('mushaf-drag-outgoing');
    outgoing.style.cssText = `position:absolute;top:${Math.min(0, g.bookTop)}px;width:${g.width}px`;
    if (store.getState().mushafFullscreen) {
      outgoing.style.height = `${g.height}px`;
      outgoing.style.setProperty(
        '--mushaf-fit-scale',
        getComputedStyle(wrapEl).getPropertyValue('--mushaf-fit-scale')
      );
    }
    p.outgoing?.remove();
    p.stage.prepend(outgoing);
    g.outgoing = outgoing;
    g.stage.className = `mushaf-drag-stage mushaf-page-wrap view--mushaf${
      store.getState().mushafFullscreen ? ' view--mushaf-fullscreen' : ''
    }`;
    g.stage.style.visibility = '';
    // The reader may have scrolled the text layer since the clone was taken.
    const liveTexts = book.querySelectorAll('.mushaf-page__text');
    g.outgoing.querySelectorAll('.mushaf-page__text').forEach((el, i) => {
      el.scrollTop = liveTexts[i]?.scrollTop || 0;
    });
    for (const node of p.incoming.values()) if (node !== p.incoming.get(sign)) node.remove();
    const chosen = p.incoming.get(sign);
    if (chosen) {
      g.incoming = chosen;
      g.sign = sign;
    }
    document.body.classList.add('is-mushaf-dragging');
    // The reason goes into the log: it is what tells a slow turn apart from a
    // stale preparation when the reader's own record is read back.
    perfMark('mushafSwipe.adoptPrepared', 0, {
      page: g.page,
      signs: p.incoming.size,
      adopted: Boolean(chosen),
      reason: reason || 'match',
      action,
    });
    return true;
  }
  function surfaces(g, sign) {
    const dest = destination(g, sign);
    const state = store.getState();
    if (!renderBook || !state.mushaf.pages[String(dest)] || !motion()) return false;
    if (!g.stage && !adoptPrepared(g, sign) && !stageInto(g, false)) return false;
    if (g.sign !== sign) {
      const endIncoming = perfSpan('mushafSwipe.incoming');
      g.incoming?.remove();
      const built = incomingInto(g, dest, state, true);
      if (!built) {
        endIncoming({ built: false, page: dest });
        return false;
      }
      g.incoming = built.node;
      g.sign = sign;
      endIncoming({
        built: true,
        page: dest,
        face: built.face,
        bytes: built.bytes,
        move: g.firstPaintAt ? 'direction' : 'first',
      });
    }
    return true;
  }
  function paint(g, dx) {
    const sign = dx >= 0 ? 1 : -1;
    if (destination(g, sign) == null) {
      if (g.stage) {
        cleanup(g);
        g.stage = null;
        g.sign = null;
      }
      return;
    }
    const hadStage = Boolean(g.stage);
    const hadSign = g.sign;
    const hadIncoming = Boolean(g.incoming);
    const endSurfaces = perfSpan('mushafSwipe.surfaces');
    const ready = surfaces(g, sign);
    endSurfaces({
      built: !hadStage ? 'stage' : !hadIncoming || g.sign !== sign ? 'incoming' : 'none',
      page: destination(g, sign),
      // Which move needed the work: the gesture's first, or a change of direction.
      move: !hadStage ? 'first' : hadSign !== sign ? 'direction' : 'repeat',
      face: glyphFontReady(destination(g, sign)) ? 'loaded' : 'absent',
    });
    if (!ready) return;
    if (!g.firstPaintAt) {
      g.firstPaintAt = performance.now();
      perfMark('mushafSwipe.firstMove', g.firstPaintAt - g.startedAt, { page: g.page });
    }
    g.offset = clamp(dx, -g.width, g.width);
    g.outgoing.style.transform = `translateX(${g.offset}px)`;
    g.incoming.style.transform = `translateX(${g.offset - sign * g.width}px)`;
    // (2026-12-31, Main) A TRANSFORM IS NOT A PAINT. The reader's question is whether the next page is
    // ON SCREEN under his finger, and a style write that is still queued behind a blocked main thread
    // has shown him nothing. The first frame after the first transform is the honest answer, so it is
    // stamped once per gesture, from the finger landing.
    if (!g.visibleAt) {
      g.visibleAt = 0;
      requestAnimationFrame(() => {
        if (g.visibleAt || gesture !== g) return;
        g.visibleAt = performance.now();
        perfMark('mushafSwipe.visible', g.visibleAt - g.startedAt, { page: g.page });
      });
    }
  }
  /**
   * Build the next gesture's surfaces while nothing is happening.
   *
   * Runs only on the mushaf view, only once the reader has drawn this page, and
   * never while a gesture or a settle is in flight. Each neighbour's data is
   * awaited, so the blocking fit of one page is its own task and the other page
   * comes after it.
   */
  async function prepareNow() {
    const state = store.getState();
    if (preparing || prepared || gesture || settling || active || !motion()) return;
    preparing = true;
    try {
      await buildPrepared(state);
    } finally {
      preparing = false;
    }
  }
  async function buildPrepared(state) {
    if (prepared || gesture || settling || active || !motion()) return;
    if (state.activeView !== VIEWS.MUSHAF) return;
    const page = mushafRoutePage(state).page;
    // (2026-12-30, Main) THE FACES FOR THE PAGES HE IS HEADING TOWARDS, fetched while he is
    // reading this one. Measured before this: the first read of every page paid its face
    // inside the turn (835-1109ms, the slowest line in his own record) and the page drew as
    // text and then re-drew as print when the face landed - the flicker he filmed. It lives
    // here rather than in the reader because this is where the mushaf knows which page the
    // reader is on and where he is going, and because the reader is a page-render module
    // with a line ceiling of its own.
    prefetchFacesAround(page, Number(page) === lastSwipePage ? lastDirection : 0);
    const book = liveBook();
    if (!book || book.dataset.mushafPage !== String(page)) {
      // The reader has not drawn this page yet. A cold open can take seconds to
      // reach the book, so this waits for it rather than giving up: 30 tries at
      // 400ms covers a slow first paint, and every store change re-arms it too.
      if (prepareTries < 30) {
        prepareTries += 1;
        prepareCancel = (
          (id) => () =>
            clearTimeout(id)
        )(
          setTimeout(() => {
            prepareCancel = null;
            void prepareNow().catch(() => {});
          }, 400)
        );
      }
      return;
    }
    if (!renderBook) {
      try {
        renderBook = (await import('../views/mushafReader.js')).renderMushaf;
      } catch {
        return;
      }
    }
    const spread = mushafSpreadActive(state.settings.mushafPrefs);
    const signs = [-1, 1]
      .map((sign) => ({ sign, dest: destination({ page, spread }, sign) }))
      .filter((s) => s.dest != null);
    if (!signs.length) return;
    prepareTries = 0;
    const key = routeKey(state);
    const record = {
      key,
      page,
      spread,
      stage: null,
      outgoing: null,
      incoming: new Map(),
      width: 0,
      height: 0,
      bookTop: 0,
      box: null,
    };
    prepared = record;
    if (!stageInto(record, true)) {
      dropPrepared();
      return;
    }
    for (const { sign, dest } of signs) {
      // THE NEIGHBOUR STAYS A TEXT PAGE ON PURPOSE. (Verdict on 6d9a2079) Awaiting
      // the destination's face turned the neighbour into a PRINT page built in a
      // hidden stage - and a print page built there gets no reveal and no pitch
      // solve, so it sat at 470.86px with fifteen lines crammed into the top of
      // the page against a settled 777.89px, on every drag. The face is warmed
      // fire-and-forget instead: a text page is revealed and solved when the drag
      // adopts it, which is what the harness measured at 780.94px mid-drag.
      void ensureGlyphFontFace(dest).catch(() => {});
      try {
        await ensureMushafNavigationPages(dest);
      } catch {
        continue;
      }
      if (prepared !== record || gesture || settling) return;
      const now = store.getState();
      if (!now.mushaf.pages[String(dest)] || routeKey(now) !== key) {
        if (prepared === record) dropPrepared();
        return;
      }
      const built = incomingInto(record, dest, now, false);
      if (built) record.incoming.set(sign, built.node);
    }
  }
  // (2026-12-31, verdict NO on cf1064da) THE DIRECTION THE READER IS ACTUALLY GOING. This was
  // hardcoded forward at the call that runs most, so a reader travelling backwards paid for
  // four pages he was moving away from: measured after a backward turn, a back plan for
  // 536-533 was followed 325ms later by a forward plan for 538-541, and the fetches followed
  // the forward one.
  let lastDirection = 1;
  // The page the last SWIPE landed on. A different page here means he jumped, and a jump has no
  // direction - the plan says unknown rather than inheriting the last gesture.
  let lastSwipePage = null;

  function schedulePrepare() {
    if (prepareCancel || prepared) return;
    const run = () => {
      prepareCancel = null;
      void prepareNow().catch(() => {});
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 1500 });
      prepareCancel = () => window.cancelIdleCallback?.(id);
    } else {
      const id = setTimeout(run, 300);
      prepareCancel = () => clearTimeout(id);
    }
  }
  async function finish(g, turn) {
    const releasedAt = performance.now();
    // (2026-12-31, Main) THE GESTURE'S OWN LENGTH, so "the page was painted before the finger lifted"
    // is a comparison of two recorded numbers rather than a claim.
    perfMark('mushafSwipe.released', releasedAt - g.startedAt, { page: g.page });
    active = g;
    settling = true;
    if (g.stage) {
      const to = turn ? g.sign * g.width : 0;
      const duration = motion() ? Math.max(100, Math.min(240, Math.abs(to - g.offset) * 0.65)) : 0;
      const animations = [
        g.outgoing.animate(
          [{ transform: `translateX(${g.offset}px)` }, { transform: `translateX(${to}px)` }],
          { duration, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' }
        ),
        g.incoming.animate(
          [
            { transform: `translateX(${g.offset - g.sign * g.width}px)` },
            { transform: `translateX(${to - g.sign * g.width}px)` },
          ],
          { duration, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' }
        ),
      ];
      await Promise.all(animations.map((a) => a.finished.catch(() => {})));
    }
    // THE SETTLE ANIMATION IS ITS OWN NUMBER. It used to be inside
    // `mushafSwipe.commit`, which the panel labels "Until the page appears": on a
    // real turn the commit read 187ms of which the destination render was 4ms,
    // so 183ms of a number named for the page's arrival was the slide, and under
    // reduced motion the same turn reads about 4ms. The incoming page is already
    // drawn and sliding through those milliseconds; the row that names the page's
    // arrival has to end at the commit, and the slide gets a row of its own.
    perfMark('mushafSwipe.settle', performance.now() - releasedAt, {
      stage: g.stage ? 1 : 0,
      motion: motion() ? 1 : 0,
    });
    if (turn && !g.aborted && current(g)) {
      g.committing = true;
      const commitStart = performance.now();
      // The route's first stage: the gesture became a page turn.
      traceRoute('gesture', destination(g, turn === 'next' ? 1 : -1), { turn });
      await navigateMushafPage(turn, { animate: !g.stage });
      perfMark('mushafSwipe.commit', performance.now() - commitStart, { turn });
    }
    // Keep the incoming paper until the routed reader has rendered that page.
    if (turn && g.stage && !g.aborted) {
      const dest = destination(g, turn === 'next' ? 1 : -1);
      const started = performance.now();
      while (
        store.getState().activeView === VIEWS.MUSHAF &&
        [...document.querySelectorAll('#main .mushaf-book')].find(
          (el) => !el.closest('.mushaf-drag-prepared')
        )?.dataset.mushafPage !== String(dest) &&
        performance.now() - started < 1000
      ) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
    }
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    cleanup(g);
    // The turn is over: the next one can be built now, while nothing is happening.
    schedulePrepare();
    // (2026-12-30, Main) AND THE FACES FOR THE PAGES HE IS HEADING TOWARDS ARE FETCHED NOW,
    // not when he turns to them. The line for it is written before the work starts, so the
    // record shows the prefetch beginning before the gesture that needs it.
    lastDirection = turn === 'prev' ? -1 : 1;
    lastSwipePage = destination(g, lastDirection);
    prefetchFacesAround(destination(g, lastDirection), lastDirection);
  }
  const abort = () => {
    const g = gesture;
    gesture = null;
    pinch = null;
    if (g) void finish(g, null);
    if (active && !active.committing && !current(active)) {
      active.aborted = true;
      cleanup(active);
    }
  };
  document.addEventListener(
    'click',
    (e) => {
      if (performance.now() < suppressClickUntil && e.target.closest?.('.mushaf-book')) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );
  document.addEventListener(
    'touchstart',
    (e) => {
      if (store.getState().activeView !== VIEWS.MUSHAF || settling) return;
      if (
        e.touches.length !== 1 ||
        !e.target.closest?.('.mushaf-book') ||
        isSwipeGuardTarget(e.target)
      ) {
        abort();
        return;
      }
      const touch = e.touches[0];
      const state = store.getState();
      gesture = {
        id: touch.identifier,
        x: touch.clientX,
        y: touch.clientY,
        page: mushafRoutePage(state).page,
        spread: mushafSpreadActive(state.settings.mushafPrefs),
        lastX: touch.clientX,
        lastTime: performance.now(),
        startedAt: performance.now(),
        velocity: 0,
        offset: 0,
      };
      if (!renderBook)
        void import('../views/mushafReader.js').then((m) => {
          renderBook = m.renderMushaf;
        });
      for (const sign of [-1, 1]) {
        const dest = destination(gesture, sign);
        if (dest != null) {
          void ensureMushafNavigationPages(dest).catch(() => {});
          void ensureGlyphFontFace(dest).catch(() => {});
        }
      }
    },
    { passive: true }
  );
  document.addEventListener(
    'touchmove',
    (e) => {
      if (store.getState().activeView !== VIEWS.MUSHAF) {
        abort();
        return;
      }
      if (e.touches.length === 2) {
        const savedPinch = pinch;
        abort();
        pinch = savedPinch;
        const [a, b] = e.touches;
        const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        const scale = Number(store.getState().settings.mushafPrefs.fontScale) || 1;
        if (!pinch) pinch = { distance, scale };
        else {
          const next = clamp((pinch.scale * distance) / pinch.distance, 0.6, 2.2);
          if (Math.abs(next - scale) >= 0.04) {
            store.dispatch(actions.updateMushafPrefs({ fontScale: Math.round(next * 100) / 100 }));
            takeoverManualZoom();
          }
        }
        e.preventDefault();
        return;
      }
      const g = gesture;
      if (!g || !current(g)) return;
      const touch = findTouch(e.touches, g.id);
      if (!touch) return;
      const dx = touch.clientX - g.x,
        dy = touch.clientY - g.y;
      if (!g.dragging) {
        if (Math.abs(dy) > 12 && Math.abs(dy) >= Math.abs(dx)) {
          abort();
          return;
        }
        if (Math.abs(dx) < 12 || Math.abs(dx) <= Math.abs(dy)) return;
        g.dragging = true;
        // (2026-12-31, Main) THE GESTURE IS RECOGNISED HERE, and the time from the finger landing to
        // this point is what decides whether a fast flick can be shown anything: the reader's complaint
        // is that the next page does not follow him, and following starts at recognition, not at the
        // commit. Measured from g.startedAt so it is comparable with mushafSwipe.firstMove.
        perfMark('mushafSwipe.recognised', performance.now() - g.startedAt, {
          page: g.page,
          dx: Math.round(dx),
        });
      }
      if (!g.turned && Math.abs(dx) >= MUSHAF_SWIPE_MIN_PX) {
        g.turned = true;
        perfMark('mushafSwipe.threshold', performance.now() - g.startedAt, {
          page: g.page,
          dx: Math.round(dx),
        });
      }
      e.preventDefault();
      const now = performance.now();
      g.velocity = (touch.clientX - g.lastX) / Math.max(1, now - g.lastTime);
      g.lastX = touch.clientX;
      g.lastTime = now;
      const paintStart = performance.now();
      paint(g, dx);
      perfMark('mushafSwipe.paint', performance.now() - paintStart, { dx: Math.round(dx) });
    },
    { passive: false }
  );
  document.addEventListener(
    'touchend',
    (e) => {
      if (!e.touches.length) pinch = null;
      const g = gesture;
      if (!g) return;
      const touch = findTouch(e.changedTouches, g.id);
      if (!touch) return;
      gesture = null;
      const dx = touch.clientX - g.x,
        dy = touch.clientY - g.y;
      let turn = mushafSwipeTurn(dx, dy);
      if (
        !turn &&
        Math.abs(dx) >= 28 &&
        Math.abs(dx) > Math.abs(dy) &&
        Math.sign(g.velocity) === Math.sign(dx) &&
        Math.abs(g.velocity) > 0.55 &&
        performance.now() - g.lastTime < 100
      )
        turn = dx > 0 ? 'next' : 'prev';
      if (!g.dragging || !current(g) || destination(g, dx > 0 ? 1 : -1) == null) turn = null;
      if (g.dragging) suppressClickUntil = performance.now() + 400;
      if (motion() && !g.stage) turn = null;
      if (g.stage && Math.sign(dx) !== g.sign) {
        cleanup(g);
        g.stage = null;
        turn = null;
      }
      void finish(g, turn);
    },
    { passive: true }
  );
  document.addEventListener('touchcancel', abort, { passive: true });
  window.addEventListener('pagehide', () => {
    if (active) {
      active.aborted = true;
      cleanup(active);
    }
    abort();
    dropPrepared();
  });
  // A rotation or a resize moves the book under a prepared stage.
  window.addEventListener('resize', dropPrepared);
  store.subscribe(() => {
    if ((gesture && !current(gesture)) || (active && !active.committing && !current(active)))
      abort();
    const state = store.getState();
    const key = state.activeView === VIEWS.MUSHAF ? routeKey(state) : null;
    if (key !== lastKey) {
      lastKey = key;
      prepareTries = 0;
      dropPrepared();
    }
    if (key) schedulePrepare();
  });
  lastKey = store.getState().activeView === VIEWS.MUSHAF ? routeKey(store.getState()) : null;
  if (lastKey) schedulePrepare();
}
