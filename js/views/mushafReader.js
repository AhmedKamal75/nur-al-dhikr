/**
 * views/mushafReader.js
 * The 604-page Madani Mushaf, rendered the way a REAL printed mushaf
 * looks (v4.4 "paper mushaf" redesign, modeled on the calm green/gold
 * language of the popular Azkar/Freezikr family of apps):
 *
 *   - a double illuminated frame with corner flourishes around the page,
 *   - a surah-name cartouche and a juz medallion in the top margins,
 *   - in-flow surah header bands + gilded Bismillah where a surah starts,
 *   - Eastern Arabic-Indic ayah-end markers ۝ and the printed sajda mark ۩
 *     at the fifteen mawadi' as-sujud,
 *   - the page number in an ornamental medallion at the foot, and
 *   - a paper-texture vignette so the page reads as PAPER, not a panel.
 *
 * This is the app's DEFAULT Qur'an reading experience; the classic list
 * reader (views/quran.js) stays one tap away in both directions, and
 * every study feature (translation tray, tafsir, word study, tajweed,
 * bookmarks, khatma, recitation, hifz entry, search, reciters) is
 * reachable from HERE as well as from there.
 *
 * (v4.4) TRUE fullscreen: `mushafFullscreen` makes the book fill the
 * entire viewport — width AND height — with every piece of app chrome
 * hidden, an animated expand/collapse transition, auto-fading controls,
 * keyboard page-turns and a screen wake lock. The handler owns the side
 * effects; this module stays a pure string template.
 */
import { t, isRTL } from '../core/i18n.js';
import { glyphFontReady, glyphFaceInDocument, glyphRowsFor } from '../domain/mushafGlyphRows.js';
import { tracePage } from '../core/pageTrace.js';
import { traceDrawn } from '../core/methodTrace.js';
import { glyphHostHTML } from './mushafGlyphPage.js';

import { icon } from '../core/icons.js';
import { clamp, escapeHTML, pickLocale, toEasternArabicNumerals } from '../core/utils.js';
import { buildHash } from '../core/router.js';
import {
  isFirstPage,
  isLastPage,
  mushafSpreadActive,
  spreadRightPage,
  spreadLeftPage,
  nextSpreadPage,
  prevSpreadPage,
} from '../services/mushaf.js';
import {
  VIEWS,
  MUSHAF_PAGE_COUNT,
  MUSHAF_FONTS,
  MUSHAF_PAPERS,
  TRANSLATION_EDITIONS,
} from '../core/config.js';
import {
  fileConsole,
  firstAyahOnPage,
  buildFullscreenConsole,
  fsExitButtonHTML,
  fsFitButtonHTML,
  fsPlayButtonHTML,
  pageChapters,
} from './mushafPlayer.js';
// (v5.17.21, FIXED) The route's page resolution lives in the navigation part
// so the book and the jump drawer's "you are here" cannot drift apart — see
// mushafRoutePage() there.
import { mushafRoutePage } from './mushafJump.js';
import { mushafSurahBannerHTML } from './mushafSurahBanner.js';
import { createVerseMarkup } from './mushafAyahMarkup.js';
import * as tafsirPanel from './tafsirPanel.js';
// (v5.17.54, merged-plan item 7) the inline study tray lives in its own
// module — this file stays under its 800-line cap (see
// tests/mushaf-structure.test.js).
import { buildStudyTray, isStudyTrayOpen } from './studyTray.js';
import { buildTranslationTray } from './mushafTray.js';
import { sleepSnapshot } from '../services/surahPlayback.js';
// (Blueprint E step 2) extracted view parts live in their own modules;
// this file re-exports the builders so existing importers keep working.
// Session transients moved to state.mushafSession (v5.2.9) and are set
// via actions.setMushafSession — no module setters remain here.
export { buildMushafBookmarks } from './mushafBookmarks.js';
import { committedFitStyle, surfaceFitKey } from '../domain/mushafFit.js';
import { MUSHAF_BISMILLAH } from '../domain/mushafBismillah.js';
import {
  unitRangeToTokens,
  gridRowsTheDocumentCannotFill,
  versesTheGridCannotPlace,
} from '../domain/mushafLineRanges.js';
import { skeletonMushafPage, skeletonLines } from '../ui/skeleton.js';
import { loadErrorStateHTML } from '../ui/emptyState.js';

/** (v4.5.2) "Arabic for Arabic, English for English" in the mushaf CHROME:
 *  the banner, the medallions, the fullscreen counter and the jump
 *  drawer are UI chrome and follow the interface language — Western
 *  digits in English, Eastern in Arabic. The page ornaments that are
 *  part of the Arabic mushaf itself (ayah-end markers ﴿١﴾, the page
 *  number, the surah cartouche count) stay Eastern always, because they
 *  ARE the mushaf, whatever language its reader speaks. */
const numFor = (lang, n) => (lang === 'ar' ? toEasternArabicNumerals(n) : String(n));

/**
 * (v5.4.0, P0-2b — ported from the v5.3.0 audit) the printed horizontal
 * sajdah-line accent rides ONLY over سُجَّدًا in As-Sajdah 15 — the
 * fifteen mawadi' keep their ۩ mark; this one ayah also carries the
 * printed line-over-word convention. Module scope (not function scope)
 * so the chapter closure below can never read them before init.
 */

/** Distinct surah chapters + the multi-surah recitation picker live in
 *  the player part (mushafPlayer.js) — re-exported here so the modal
 *  handler and every test keep importing from the facade untouched. */
export { pageChapters, buildMushafPlayPick } from './mushafPlayer.js';

/**
 * (v5.2.16) One-shot animation tokens moved to ui/readingTokens.js — the
 * neutral module both layers may import. Setters stay re-exported here
 * so existing importers keep working untouched; renderMushaf() consumes
 * through the same consume-once readers the setters pair with.
 */
export { setFlipDirection, setFullscreenAnim } from '../ui/readingTokens.js';
import { consumeFlipDirection, consumeFullscreenAnim } from '../ui/readingTokens.js';
import { surahNamesFaceLoaded } from '../domain/surahNamesFace.js';

/**
 * (2026-12-30) THE STRIP RENDERS THE STATE IT IS IN.
 *
 * `scheduleBandFacePass` stamps `data-cartouche="1"` on the FIRST strip-surah in
 * the document once the surah-names face has loaded, and the CSS shows the
 * composed cartouche only under that attribute. A drag preview is rendered
 * after that pass has already run, so its strip never got the stamp and fell
 * back to plain text - a strip 20.8px tall against the settled page's 23.8px,
 * which pushed the whole drawn page 3px up during the drag and dropped it back
 * at the settle. Measured page 4 -> 5 at 390x844: preview strip 20.8 / text top
 * 42.8, settled strip 23.8 / text top 45.8; in Arabic the same 3px is 5px.
 *
 * The question is asked of the font SET, not with `document.fonts.check`: check
 * answers TRUE for a family that is not in the set at all, and this face is
 * constructed in JS after its woff2 arrives, so check said ready while the strip
 * hid the plain name behind a serif number. surahNamesFaceLoaded asks whether the
 * face is there and loaded, so a render before it lands gets the plain name.
 */
function surahNamesReady() {
  try {
    return typeof document !== 'undefined' && document.fonts
      ? surahNamesFaceLoaded(document.fonts)
      : false;
  } catch {
    return false;
  }
}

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
    state?.studyTray ?? null,
    state?.hifzSession ?? null,
    Array.isArray(state?.ayahBookmarks)
      ? state.ayahBookmarks.map((mark) => `${mark?.surah}:${mark?.ayah}`).join(',')
      : null,
  ]);
}

export function renderMushaf(state, { preview = false, trigger = 'untriggered' } = {}) {
  const lang = state.settings.language;
  const meta = state.mushaf.meta;
  // (v5.17.21, FIXED) `s`/`ay` resolve the PAGE, not merely the marker. The
  // deep link shipped reading them for a highlight and then still deriving the
  // page from the URL alone, so `#/mushaf?s=2&ay=255` opened Al-Fatihah 1
  // with nothing marked anywhere — a silent wrong answer about scripture
  // position, which in a mushaf is the worst kind of wrong. The map was
  // already loaded (mushaf-meta.json carries all 6,236 ayahPages entries);
  // mushafRoutePage() reads it, and the jump drawer resolves "you are here"
  // through the same call, so no two surfaces can disagree about where an
  // ayah is. `page` still wins when the URL carries one.
  const { page, surah: wantSurah, ayah: wantAyah } = mushafRoutePage(state);
  const pageDoc = state.mushaf.pages[String(page)];
  const prefs = state.settings.mushafPrefs;
  const font = MUSHAF_FONTS.find((f) => f.id === prefs.font) || MUSHAF_FONTS[0];
  const paper = MUSHAF_PAPERS.find((p) => p.id === prefs.paper) || MUSHAF_PAPERS[0];
  const fullscreen = state.mushafFullscreen === true;
  // Defense-in-depth (review v3.3 B1): prefs arrive sanitized from the
  // store, but never interpolate a raw settings value into a style
  // attribute — coerce to a clamped number so even a future code path
  // that skips sanitization cannot break out of the attribute.
  // (v5.2.87, P0-3) clamp widened 0.8–1.6 → 0.6–2.2: the store already
  // sanitizes to this range and the fullscreen auto-fit engine settles
  // anywhere inside it — the old clamp silently pinned fit results.
  // (v5.17.22) Elder Mode reaches the mushaf. A mushaf owning its own
  // typography is correct — it has its own size control, and the fullscreen
  // auto-fit needs a scale it can drive. But owning it silently meant the
  // app's accessibility promise lapsed on the one screen that matters most:
  // a hostile review measured mushaf chrome at 9.4px and IDENTICAL under
  // Elder Mode and 200%. So Elder Mode now raises the mushaf's own scale by
  // the same step the rest of the app uses, instead of being ignored.
  const elderStep = state.settings?.elderMode === true ? 1.18 : 1;
  const mushafScale = clamp((Number(prefs.fontScale) || 1) * elderStep, 0.6, 2.2);
  const mushafLineScale = clamp(Number(prefs.lineSpacing) || 1, 0.85, 1.3);
  // Bookmark lookup set — built once per render, O(1) per ayah.
  const bookmarkedKeys = new Set(state.ayahBookmarks.map((b) => b.key));
  // (v5.17.186, C17) memorize ON the page: word-level hide in place.
  const hifzSess = state.hifzSession;
  const hifzWordMode = !!hifzSess?.mode && hifzSess?.level === 'word';
  const dir = preview ? null : consumeFlipDirection(); // single-use: consumed by this render
  const fsAnim = preview ? null : consumeFullscreenAnim();

  /* ---------------------------------------------------------------- */
  /* (v4.5) Double-page spread: on a wide viewport the book opens like  */
  /* a printed mushaf on a desk — page N on the right, N+1 facing it    */
  /* on the left. `page` (from the URL) may be either page of the pair; */
  /* the spread always renders from its right-hand (odd) page.          */
  /* ---------------------------------------------------------------- */
  const spread = mushafSpreadActive(prefs);
  const rightPage = spread ? spreadRightPage(page) : page;
  const leftPage = spread ? spreadLeftPage(rightPage) : null;
  const rightDoc = spread ? state.mushaf.pages[String(rightPage)] : pageDoc;
  const leftDoc = leftPage != null ? state.mushaf.pages[String(leftPage)] : null;

  if (!meta || !rightDoc) {
    // v4.1: a failed fetch renders an error + Retry — the skeleton used to
    // shimmer forever with no way forward.
    const failedTier = !meta ? 'mushaf-meta' : 'mushaf-page';
    if (state.loadErrors?.[failedTier]) {
      return `
    <section class="view view--mushaf">
      <h1 class="sr-only">${escapeHTML(t('mushaf.title', lang))}</h1>
      <div class="mushaf-loading">${loadErrorStateHTML({ lang, tierKey: failedTier, t })}</div>
    </section>`;
    }
    return `
    <section class="view view--mushaf">
      <div class="mushaf-loading">${skeletonMushafPage(lang)}</div>
    </section>`;
  }

  const headerChapter = rightDoc.chapters[0];
  const headerName = pickLocale({ en: headerChapter.titleEn, ar: headerChapter.titleAr }, lang);
  const juzLabel = juzLabelFor(meta, rightPage, rightDoc.juz, lang);

  const verseHTML = createVerseMarkup({
    state,
    prefs,
    lang,
    bookmarkedKeys,
    hifzWordMode,
    hifzSess,
    wantSurah,
    wantAyah,
  });

  /**
   * (2026-12-26) The page as the print sets it: one row per printed line, the
   * words the print puts on that line and no others. data/mushaf/lines.json is
   * the division imported in 3a885c77 and validated word by word in
   * mushaf-lines.test.js; this is the reader that finally draws from it, so a
   * page holds fifteen rows instead of reflowing into however many fit.
   *
   * A verse can end on one line and continue on the next, so a verse becomes
   * several .mushaf-ayah spans here - same data attributes, same handlers, one
   * roundel, on the segment that finishes the ayah.
   */
  /**
   * (v5.17.377) THE PRINT'S PAGE, WHEN ITS GLYPHS ARE HERE.
   *
   * The page's own fonts draw one glyph per word, so nothing is fitted: the
   * renderer's only arithmetic is the gap between words, run once after the
   * font has loaded. Both pages are rendered and the glyph one is HIDDEN until
   * the face is confirmed - so a font that never arrives leaves exactly the page
   * the reader has today, rather than a fallback face justified to the print's
   * measure, which would be worse than either.
   */
  /**
   * (2026-12-29) THE TWO ROWS THE PAGE FONT CANNOT DRAW.
   *
   * The print's page is fifteen rows and two of them are not verse: the surah
   * band and the basmala. The per-page fonts carry neither (their first glyph is
   * the page's first verse word, and no non-ayah row has glyph data anywhere in
   * the corpus), so the glyph renderer draws those two slots from here - the
   * text renderer's own band and its own basmala - rather than leaving them
   * empty and their height. See the comment on glyphRowHTML for why this is a
   * compromise and not the fidelity answer.
   */
  const glyphFurniture = (doc, glyphRows) => {
    const bySurah = new Map((doc?.chapters ?? []).map((c) => [Number(c.number), c]));
    const out = {};
    for (const row of glyphRows) {
      if (row.t === 'surah') {
        const chapter = bySurah.get(Number(row.s));
        out[row.n] = chapter
          ? mushafSurahBannerHTML(state, chapter, lang, {
              showBanner: true,
              withBismillah: false,
            })
          : '';
      } else if (row.t === 'basmala') {
        out[row.n] = `<span class="mushaf-line__basmala">${escapeHTML(MUSHAF_BISMILLAH)}</span>`;
      }
    }
    return out;
  };

  const linesOf = (doc, rov, grid, pageNumber) => {
    const textHTML = textLinesHTML(doc, rov, grid);
    const glyphRows = glyphRowsFor(state, pageNumber);
    // A ROUTE THAT MARKS AN AYAH DRAWS THE TEXT PAGE. The marker
    // (`mushaf-ayah--target`) exists only in the text layer, and the deep link's
    // keep-in-view scrolls to it; hiding that layer leaves the marked element
    // with no box at all - measured on #/mushaf?s=2&ay=255, 38px tall and on
    // screen before the reveal, zero height at the top of the page after it. So
    // this one route keeps the text page until the glyph layer carries the
    // marker itself; every other route gets the print page, revealed.
    const marked = Number.isInteger(wantAyah) && wantAyah > 0;
    // The route's last stage, with the layer the reader actually got.
    // (verdict on f97f7388) THE DRAWN LINE REPORTS THE LAYER THAT WAS DRAWN,
    // not the one that was intended. It used to fire before the face test was
    // made, so on a page with glyph rows and no loaded face the route said
    // layer=glyph while the page trace beside it said layer=text face=absent -
    // two lines in one record disagreeing about what the reader got.
    const ready =
      Boolean(glyphRows) &&
      !marked &&
      glyphFontReady(pageNumber) &&
      glyphFaceInDocument(pageNumber);
    traceDrawn(pageNumber, ready ? 'glyph' : 'text');
    if (!glyphRows || marked) {
      tracePage('draw', pageNumber, {
        face: 'absent',
        layer: 'text',
        why: marked ? 'marked' : 'no-glyphs',
        trigger,
      });
      return textHTML;
    }
    // (2026-12-30) A PAGE IS DRAWN AS THE PRINT ONLY WHEN ITS FACE IS IN THE
    // DOCUMENT. Bytes fetched is not a face the browser can draw: until the face
    // is loaded, every glyph span paints in the fallback - the font's own
    // inventory - and that is the page Ahmed photographed, on 5.17.393 and on
    // 5.17.394 alike. So the test is the face, not the fetch, and a page that
    // fails it is drawn as TEXT: readable Arabic, the same layer an offline
    // reader without the fonts already gets. When the face lands the page is
    // re-rendered as the print, and that direction is one way.
    tracePage('draw', pageNumber, {
      face: ready ? 'loaded' : 'absent',
      layer: ready ? 'glyph' : 'text',
      trigger,
    });
    return glyphHostHTML(pageNumber, glyphRows, glyphFurniture(doc, glyphRows), ready, textHTML);
  };

  const textLinesHTML = (doc, rov, grid) => {
    // (2026-12-27) A page it cannot fill is a page it did not load: grid against
    // document, before a row is drawn, and the same Retry card a failed fetch
    // gets. In linesOf so every renderer inherits it.
    if (gridRowsTheDocumentCannotFill(grid, doc).length)
      return loadErrorStateHTML({ lang, tierKey: 'mushaf-page', t });
    // (v5.17.368, reviewer) and the other direction: a document carrying verses
    // this page has no row for is the same disagreement, and it used to draw
    // silently and drop them.
    if (versesTheGridCannotPlace(grid, doc).length)
      return loadErrorStateHTML({ lang, tierKey: 'mushaf-page', t });
    const bySurah = new Map(doc.chapters.map((c) => [Number(c.number), c]));
    let basmalaSurah = null;
    const rows = [];
    for (const row of grid) {
      if (row.t === 'surah') {
        basmalaSurah = row.s;
        const chapter = bySurah.get(Number(row.s));
        const banner = chapter
          ? mushafSurahBannerHTML(state, chapter, lang, {
              showBanner: true,
              withBismillah: false,
            })
          : '';
        rows.push(
          `<div class="mushaf-line mushaf-line--banner" data-line="${row.n}">${banner}</div>`
        );
        continue;
      }
      if (row.t === 'basmala') {
        // The basmala row belongs to the surah whose band precedes it, and the
        // grid does not repeat that number on the row itself. Carrying it here
        // is what lets a reader of the DOM - or a test - ask whose basmala this
        // is, which the old band element answered by nesting.
        rows.push(
          `<div class="mushaf-line mushaf-line--basmala" data-line="${row.n}"${basmalaSurah ? ` data-surah="${basmalaSurah}"` : ''}><span class="mushaf-line__basmala">${escapeHTML(MUSHAF_BISMILLAH)}</span></div>`
        );
        continue;
      }
      const parts = [];
      for (const [surahNum, ayahNum, fromUnit, toUnit] of row.r || []) {
        const chapter = bySurah.get(Number(surahNum));
        const verse = chapter?.verses?.find((v) => Number(v.number) === Number(ayahNum));
        if (!chapter || !verse) continue;
        const bounds = unitRangeToTokens(verse.text, fromUnit, toUnit);
        if (!bounds) continue;
        parts.push(
          verseHTML(chapter, verse, rov, {
            tokenRange: [bounds.from, bounds.to],
            showMarker: bounds.last,
            markTarget: bounds.first,
          })
        );
      }
      rows.push(
        `<div class="mushaf-line${row.c ? ' mushaf-line--centered' : ''}" data-line="${row.n}">${parts.join(' ')}</div>`
      );
    }
    return `<div class="mushaf-lines">${rows.join('')}</div>`;
  };

  /* ---------------------------------------------------------------- */
  /* The windowed (normal) shell: a calm app bar + the book + nav.     */
  /* Fullscreen swaps ALL of it for the book alone + fading controls.  */
  /* ---------------------------------------------------------------- */
  // A page (or spread) can hold several surahs — the topbar play button
  // recites the single surah directly, or opens the surah picker when the
  // visible pages hold more than one.
  const pageSurahs = pageChapters(leftDoc ? [rightDoc, leftDoc] : [rightDoc]);
  const recitingOnPage =
    state.surahPlayback?.active &&
    pageSurahs.some((c) => Number(c.number) === Number(state.surahPlayback.surah));
  const topbarPlay =
    pageSurahs.length > 1
      ? `<button type="button" class="icon-btn ${recitingOnPage ? 'icon-btn--playing' : ''}" data-action="mushaf-play-pick" aria-label="${t('mushaf.playSurahOnPage', lang)}" title="${t('mushaf.playSurahOnPage', lang)}">
        ${icon(recitingOnPage ? 'stop' : 'play', { size: 18 })}
      </button>`
      : `<button type="button" class="icon-btn ${recitingOnPage ? 'icon-btn--playing' : ''}" data-action="surah-play" data-surah="${headerChapter.number}" aria-label="${state.surahPlayback?.active ? t('audio.reciteStop', lang) : t('audio.reciteSurah', lang)}" title="${state.surahPlayback?.active ? t('audio.reciteStop', lang) : t('audio.reciteSurah', lang)}">
        ${icon(recitingOnPage ? 'stop' : 'play', { size: 18 })}
      </button>`;
  const topbar = `
    <header class="mushaf-topbar">
      <a class="icon-btn" href="${buildHash(VIEWS.HOME)}" data-action="navigate" data-view="${VIEWS.HOME}" aria-label="${t('nav.home', lang)}">
        ${icon(isRTL(lang) ? 'chevronRight' : 'chevronLeft', { size: 20 })}
      </a>
      <span class="mushaf-topbar__title" aria-label="${escapeHTML(headerName)}${juzLabel ? ` \u00B7 ${juzLabel}` : ''}">
        ${escapeHTML(headerName)}${juzLabel ? ` \u00B7 ${juzLabel}` : ''}
      </span>
      <button type="button" class="icon-btn" data-action="mushaf-open-jump" aria-label="${t('mushaf.jumpTo', lang)}" title="${t('mushaf.jumpTo', lang)}">
        ${icon('grid', { size: 18 })}
      </button>
      <button type="button" class="icon-btn" data-action="mushaf-open-page-find" aria-label="${t('mushaf.findOnPage', lang)}" title="${t('mushaf.findOnPage', lang)}">
        ${icon('search', { size: 18 })}
      </button>
      ${topbarPlay}
      <button type="button" class="icon-btn" data-action="mushaf-toggle-fullscreen" aria-label="${t('mushaf.fullscreenEnter', lang)}" title="${t('mushaf.fullscreenEnter', lang)}">
        ${icon('expand', { size: 18 })}
      </button>
      <button type="button" class="icon-btn" data-action="mushaf-more" aria-label="${t('mushaf.more', lang)}" title="${t('mushaf.more', lang)}" aria-haspopup="dialog">
        ${icon('more', { size: 18 })}
      </button>
    </header>`;

  /* The page(s) — one template per article, shared by both modes so the
     fullscreen transition animates THE SAME nodes (the CSS transition on
     .mushaf-page morphs them; a re-render into a different tree would make
     the animation a hard jump). In a spread the right page renders FIRST
     inside the RTL book container, so it lands on the physical right; a
     still-loading facing page holds its place as a pending paper sheet. */
  const pageStyleVars = `--mushaf-font-family:${font.family};--mushaf-font-scale:${mushafScale};--mushaf-line-scale:${mushafLineScale};`;
  // (v5.4.0, P0-3) the auto-fit engine reads this hook; CSS may target the
  // active typeface per page wrap (orthography per typeface, P0-2a).
  const fontAttr = ` data-mushaf-font="${font.id}"`;
  // (2026-12-29) THE PAGE SAYS WHICH PAGE IT IS. On 29 December a recording
  // showed the folio reading 543 over the page drawn as 542, and nothing in the
  // DOM could settle it: the article carried its font and the glyph host carried
  // its page, but the article itself did not name its page, so a stale article
  // and a correct toolbar looked identical to an inspector. The toolbar and the
  // article are built from the same number in one render, so the number cannot
  // disagree - the node can - and now the node can be asked.
  const pageArticle = (pageNum, doc) => {
    const juzLabel = juzLabelFor(meta, pageNum, doc?.juz, lang);
    // (5.17.377) ONE STRIP AT THE TOP OWNS THE HEADER and the page number. The juz is
    // Arabic-Indic with an Arabic label - it read "Juz 17" in Latin on an Arabic page.
    // Number() does not read Arabic-Indic digits; it returned NaN, which printed as
    // "الجزء NaN", so the value is read with the digits mapped back.
    const juzDigits = (String(juzLabel ?? '').match(/[0-9٠-٩]+/) || [])[0];
    const juzValue = juzDigits
      ? Number(juzDigits.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))))
      : NaN;
    const stripJuz = Number.isFinite(juzValue) ? `الجزء ${toEasternArabicNumerals(juzValue)}` : '';
    const surah = doc?.chapters?.[0];
    // THE NAME SHOWS ON EVERY PAGE, including a surah's first. The condition used to
    // drop it there because the print's own header band carries it; measured on page 1
    // at 576x1280 that band's name is 9.4px in gold, so the page it deferred to had no
    // readable surah name at all.
    const stripSurah = surah ? escapeHTML(surah.titleAr ?? '') : '';
    // THE CELL CARRIES THE NAME, THE AYAH COUNT AND THE SURAH'S NUMBER. This is Ahmed's
    // list composed into one line - name, how many ayat, the juz, the page - and not the
    // print's arrangement: the print's page band carries the name and the juz's name in
    // words, the page number at the foot and the juz number in the left margin, and no
    // digits in the band at all. The count comes from the page document.
    // THE COUNT CARRIES ITS WORD: four bare numbers in a 25px band name nothing - page 1
    // read «الجزء ١ | ١ | الفاتحة (٧) ١», three «١»s in a row.
    // THE CARTOUCHE IS RETIRED. The surah-names face is still fetched by
    // js/app/autoFit.js for the drag preview; the head that removes scheduleBandFacePass
    // removes the load with it.
    // (v5.17.347) THE PRINT'S ROWS OR NOTHING. The page document and the line
    // grid are two fetches, and the document usually lands first. Until the grid
    // is here there is no page to draw: the old continuous-flow renderer used to
    // stand in for it, which produced the right words in the right order on the
    // WRONG LINES, with unnumbered roundels and two thirds of the page blank -
    // Ahmed's screenshot of page 534, and a reader cannot tell that page from a
    // real one. A skeleton says "wait"; a plausible page says nothing and lies.
    // The fallback is deleted, not guarded: it was a second renderer for the
    // Qur'an and nothing else used it.
    const pageGrid = state.mushaf?.lines?.pages?.[String(pageNum)];
    return `
      <article class="mushaf-page ${dir ? `mushaf-page--flip-${dir}` : ''} ${fsAnim ? `mushaf-page--fs-${fsAnim}` : ''} ${prefs.pageFlipAnimation ? '' : 'mushaf-page--no-anim'} ${doc ? '' : 'mushaf-page--pending'}" data-page="${Number(pageNum)}" dir="rtl" lang="ar" style="${pageStyleVars}"${fontAttr}>
        <div class="mushaf-page__frame" aria-hidden="true">
          <span class="mushaf-page__lattice" aria-hidden="true"></span>
          <span class="mushaf-page__band mushaf-page__band--t"></span>
          <span class="mushaf-page__band mushaf-page__band--b"></span>
          <span class="mushaf-page__band mushaf-page__band--l"></span>
          <span class="mushaf-page__band mushaf-page__band--r"></span>
          <span class="mushaf-page__rosette mushaf-page__rosette--tl"></span>
          <span class="mushaf-page__rosette mushaf-page__rosette--tr"></span>
          <span class="mushaf-page__rosette mushaf-page__rosette--bl"></span>
          <span class="mushaf-page__rosette mushaf-page__rosette--br"></span>
          <span class="mushaf-page__corner mushaf-page__corner--tl"></span>
          <span class="mushaf-page__corner mushaf-page__corner--tr"></span>
          <span class="mushaf-page__corner mushaf-page__corner--bl"></span>
          <span class="mushaf-page__corner mushaf-page__corner--br"></span>
        </div>
        <header class="mushaf-page__strip" aria-hidden="true">
          ${
            stripSurah
              ? `<span class="mushaf-page__strip-surah" data-surah="${escapeHTML(
                  String(surah.number ?? '')
                )}"><span class="mushaf-sura-name">${stripSurah}</span><span class="mushaf-sura-count">آياتها ${toEasternArabicNumerals(
                  surah.verseCount ?? 0
                )}</span><span class="mushaf-sura-number">${toEasternArabicNumerals(surah.number ?? 0)}</span></span>`
              : '<span></span>'
          }
          <span class="mushaf-page__strip-page mushaf-page__number">${toEasternArabicNumerals(pageNum)}</span>
          ${stripJuz ? `<span class="mushaf-page__strip-juz">${stripJuz}</span>` : '<span></span>'}
        </header>
        <div class="mushaf-page__text">${
          doc && pageGrid
            ? linesOf(doc, { n: 0 }, pageGrid, pageNum)
            : skeletonLines(lang, [88, 96, 80, 92, 84, 72, 90, 66])
        }</div>

      </article>`;
  };

  // (v5.17.368, reviewer) A page that failed still carried the swipe hint
  // underneath it - "Drag right for the next page, left for the previous" - so
  // a reader was invited to move on from a page that drew nothing. The hint is
  // part of the furniture-around-nothing fault, one layer out. It goes when a
  // drawn page cannot be drawn.
  const pageCannotDraw = (num, docForPage) => {
    const g = state.mushaf?.lines?.pages?.[String(num)];
    if (!docForPage || !g) return false;
    return (
      gridRowsTheDocumentCannotFill(g, docForPage).length > 0 ||
      versesTheGridCannotPlace(g, docForPage).length > 0
    );
  };
  const anyPageFailed =
    pageCannotDraw(rightPage, rightDoc) || (leftPage != null && pageCannotDraw(leftPage, leftDoc));

  const bookHTML = `
    <div data-mushaf-page="${rightPage}" class="mushaf-book ${spread ? 'mushaf-book--spread' : ''}">
      ${pageArticle(rightPage, rightDoc)}
      ${leftPage != null ? pageArticle(leftPage, leftDoc) : ''}
    </div>`;

  // (v4.5) Spread navigation bounds: a spread turns TWO pages at once, so
  // the buttons disable on the pair granularity, not the single page.
  const canPrev = spread ? prevSpreadPage(rightPage) != null : !isFirstPage(page);
  const canNext = spread ? nextSpreadPage(rightPage) != null : !isLastPage(page);

  // (v4.4) translation tray — the Mushaf-side home of the classic
  // reader's inline translations: this page's ayahs, Arabic ref + the
  // translation, under the paper (never ON it). Windowed mode only;
  // fullscreen keeps the page pure, exactly like the printed book.
  const study = state.studyTray;
  const studySurah = study ? Math.floor(Number(study.surah)) : null;
  const studyAyah = study ? Math.floor(Number(study.ayah)) : null;
  const studyDocs = leftDoc ? [rightDoc, leftDoc] : [rightDoc];
  const studyVerse =
    studySurah && studyAyah
      ? studyDocs
          .flatMap((doc) => doc?.chapters || [])
          .find((chapter) => Number(chapter.number) === studySurah)
          ?.verses?.find((verse) => Number(verse.number) === studyAyah)
      : null;
  // The study rail belongs to the READING surface, not to the optional
  // translation tray. This keeps an ayah tap contextual on the actual
  // Mushaf while leaving the paper itself visually untouched.
  const studyRail =
    !fullscreen && isStudyTrayOpen(state, studySurah, studyAyah)
      ? `<section class="mushaf-study-rail" aria-label="${escapeHTML(t('study.trayTitle', lang))}" aria-live="polite">
          ${buildStudyTray(state, studySurah, studyAyah, studyVerse?.text || null)}
        </section>`
      : '';
  // The translation tray remains a separate, page-wide reading aid. It never
  // becomes the hidden home of the active ayah's study state.
  const tray =
    !fullscreen && prefs.translationPanel
      ? `<div class="mushaf-tray">${buildTranslationTray(state, studyDocs, lang)}</div>`
      : '';

  if (fullscreen) {
    return `
  <section class="view view--mushaf view--mushaf-fullscreen" data-mushaf-fs>
    <h1 class="sr-only">${t('mushaf.title', lang)}</h1>
    <div class="mushaf-page-wrap" data-mushaf-paper="${paper.id}" style="--mushaf-paper-bg:${paper.bg};--mushaf-paper-ink:${paper.ink};--mushaf-paper-border:${paper.border};${committedFitStyle(surfaceFitKey(prefs))}">
      ${bookHTML}
    </div>
    ${buildFullscreenControls(state, rightPage, leftPage, headerChapter, pageSurahs, canPrev, canNext, lang)}
    <div class="mushaf-fs-taps" aria-hidden="true">
      <button type="button" class="mushaf-fs-tap mushaf-fs-tap--prev" data-action="mushaf-prev" tabindex="-1">${icon('chevronRight', { size: 22 })}</button>
      <button type="button" class="mushaf-fs-tap mushaf-fs-tap--next" data-action="mushaf-next" tabindex="-1">${icon('chevronLeft', { size: 22 })}</button>
    </div>
  </section>`;
  }

  // (v5.17.186, C17) memorize chrome while a session covers a page surah.
  const hifzChapter = pageSurahs.find((c) => Number(c.number) === Number(hifzSess?.surah));
  const hifzBar = tafsirPanel.buildMushafHifzBar(state, hifzChapter);

  return `
  <section class="view view--mushaf">
    <h1 class="sr-only">${t('mushaf.title', lang)}</h1>
    ${topbar}
    ${hifzBar}
    <div class="mushaf-page-wrap" data-mushaf-paper="${paper.id}" style="--mushaf-paper-bg:${paper.bg};--mushaf-paper-ink:${paper.ink};--mushaf-paper-border:${paper.border};">
      ${bookHTML}
    </div>
    ${studyRail}
    ${tray}
    <nav class="mushaf-nav">
      <button type="button" class="icon-btn mushaf-nav__btn" data-action="mushaf-prev" ${canPrev ? '' : 'disabled'} aria-label="${isRTL(lang) ? t('mushaf.prevPage', lang) : `${t('mushaf.prevPage', lang)}. ${t('mushaf.bookOrderNote', lang)}`}" title="${t('mushaf.prevPage', lang)}">
        ${icon('chevronRight', { size: 22 })}
      </button>
      ${anyPageFailed ? '' : `<p class="mushaf-nav__hint">${t('mushaf.swipeHint', lang)}</p>`}
      <button type="button" class="icon-btn mushaf-nav__btn" data-action="mushaf-next" ${canNext ? '' : 'disabled'} aria-label="${isRTL(lang) ? t('mushaf.nextPage', lang) : `${t('mushaf.nextPage', lang)}. ${t('mushaf.bookOrderNote', lang)}`}" title="${t('mushaf.nextPage', lang)}">
        ${icon('chevronLeft', { size: 22 })}
      </button>
    </nav>
  </section>`;
}

/**
 * (v4.5) "Juz 18 · 3/8" — the juz label with its eighth-of-juz position,
 * the hizb-quarter rhythm the printed mushaf carries in its margins.
 * Per page, because a spread's two pages can sit in different juz.
 */
export function juzLabelFor(meta, page, juz, lang) {
  const j = Number(juz);
  // (v5.17.314) A pending page has no juz; this used to print "undefined".
  // Absence is not a value: return empty, render nothing (null/'' coerce to 0).
  if (juz == null || juz === '' || !Number.isFinite(j) || j < 1) return '';
  // (2026-12-26) THE HEAD CARRIES WHAT THE PRINT CARRIES: the juz, and nothing
  // derived. The eighth (juzEighth(), the juz's page span divided into eight)
  // used to print here as "Juz 6 - 8/8 approx.": a number we computed, in a
  // head that is otherwise a facsimile, marked approximate so it would not
  // borrow the authority of printed data. The mark was honest and the number
  // still did not belong - a printed mushaf's head carries the surah label, the
  // juz label and the folio. The eighth stays where a reader asks that
  // question, in the hizb drawer, and comes off the page.
  return `${t('mushaf.juz', lang)} ${numFor(lang, j)}`;
}

/** Flip-anim classes vs the fullscreen transition: the --no-anim pref
 *  (mushafPrefs.pageFlipAnimation) is scoped in CSS to the FLIP keyframes
 *  only, so turning page flips off never silences the fullscreen bloom. */

/**
 * (v4.4) The fullscreen control bar: auto-fading (body.mushaf-fs-idle
 * drives opacity from app/events.js), translucent over the book, and
 * carrying everything a fullscreen session needs — page turns, the page
 * counter, recitation play/stop with its live ayah counter, and exit.
 *
 * Full parity with the windowed recitation console: while a session runs,
 * a second glass row carries the SAME chips as the player bar (ayah
 * prev/next, per-ayah repeat, follow, listen/continuous, echo, sleep,
 * voice picker, A/B compare, stop) so nothing is lost by going fullscreen.
 */
/**
 * (v5.2.23) Fullscreen session visibility, pure and unit-tested: the
 * session console + position counter ride the WHOLE recitation session,
 * not just the pages showing the recited surah (turning the page must
 * never strand audio without controls — the player bar is CSS-hidden in
 * fullscreen). recitingThis only decides the main play button's
 * stop-this vs play-this reading.
 */
export function fsRecitationState(sp, visibleSurahNumbers) {
  const sessionActive = sp?.active === true;
  return {
    sessionActive,
    recitingThis:
      sessionActive && (visibleSurahNumbers || []).some((n) => Number(n) === Number(sp.surah)),
  };
}

function buildFullscreenControls(
  state,
  rightPage,
  leftPage,
  headerChapter,
  visibleSurahs,
  canPrev,
  canNext,
  lang
) {
  const sp = state.surahPlayback;
  // (v5.2.23) the SESSION outlives the visible page: turning away from the
  // recited surah must never strand audio without controls (the player bar
  // is CSS-hidden in fullscreen and the console used to vanish with the
  // surah). sessionActive drives the console + counter; recitingThis only
  // decides whether the main play button reads stop-this or play-this.
  const { sessionActive, recitingThis } = fsRecitationState(
    sp,
    visibleSurahs.map((c) => c.number)
  );
  const qPos =
    recitingThis &&
    Array.isArray(sp.queue) &&
    sp.queue.length > 1 &&
    Number.isFinite(Number(sp.qIndex))
      ? ` · ${Number(sp.qIndex) + 1}/${sp.queue.length}`
      : '';
  // (v5.12.0) start-from-this-page (the button keeps stop while reciting).
  let pageFrom = null;
  if (!recitingThis && visibleSurahs.length === 1) {
    const docs = [leftPage, rightPage]
      .map((pg) => state.mushaf.pages?.[String(pg)])
      .filter(Boolean);
    const first = firstAyahOnPage(docs, headerChapter.number);
    if (Number.isFinite(first) && first > 1) pageFrom = first;
  }
  const playBtn = fsPlayButtonHTML({
    recitingThis,
    multiSurah: visibleSurahs.length > 1,
    surahNumber: headerChapter.number,
    pageFrom,
    lang,
  });
  // (v4.5) the page counter reads the SPREAD: "٣–٤ / ٦٠٤" in two-page
  // mode, the plain page number in single-page mode.
  const pageLabel = leftPage
    ? `${numFor(lang, rightPage)}\u2013${numFor(lang, leftPage)}`
    : numFor(lang, rightPage);
  // (v5.12.0 hostile review) book-order chevrons in LTR UI get the rule
  // in the accessible name (RTL needs no explanation); titles stay short.
  const orderName = (label) =>
    isRTL(lang) ? label : `${label}. ${t('mushaf.bookOrderNote', lang)}`;
  return `
    ${fsExitButtonHTML(lang)}
    <!-- (v5.17.384) THE HANDLE: the chrome's own route back, always visible, never
         part of a tap on the page. It sits in the furniture rather than over the
         text, so a reader can reach the toolbar without aiming at a word, and
         the words keep the whole tap for themselves. -->
    <button type="button" class="mushaf-fs-handle" data-action="mushaf-reveal-chrome" aria-label="${t('mushaf.showToolbar', lang)}" title="${t('mushaf.showToolbar', lang)}"><span aria-hidden="true"></span></button>
    <div class="mushaf-fs-controls" data-fs-controls>
      <!-- THE TIMING LOG IS REACHABLE WHERE HE ACTUALLY READS. The
           mushaf opens fullscreen and the windowed topbar's row is not in this
           surface at all, so the log was behind leaving fullscreen - a control
           he had to hunt for is not built. Same action as the display sheet's
           row, so there is one panel and one stream. -->
      <button type="button" class="icon-btn" data-action="debug-open" aria-label="${t('debug.title', lang)}" title="${t('debug.title', lang)}">
        ${icon('stats', { size: 18 })}
      </button>
      <button type="button" class="icon-btn" data-action="mushaf-open-settings" aria-label="${t('mushaf.settingsTitle', lang)}" title="${t('mushaf.settingsTitle', lang)}">
        ${icon('settings', { size: 18 })}
      </button>${state.settings?.mushafPrefs?.autoFit === false ? fsFitButtonHTML(lang) : ''}
      <!-- (v5.17.21) The jump drawer, in the mode you actually read in.
           Without it, fullscreen could turn pages by one and nothing else:
           reaching surah 36 meant exiting fullscreen, jumping, and
           re-entering — losing the auto-fit, re-running its bisection and
           re-arming the wake lock. Same action as the windowed topbar, so
           no new handler and no allowlist entry. -->
      <button type="button" class="icon-btn" data-action="mushaf-open-jump" aria-label="${t('mushaf.jumpTo', lang)}" title="${t('mushaf.jumpTo', lang)}">
        ${icon('grid', { size: 18 })}
      </button>
      <button type="button" class="icon-btn" data-action="mushaf-open-page-find" aria-label="${t('mushaf.findOnPage', lang)}" title="${t('mushaf.findOnPage', lang)}">
        ${icon('search', { size: 18 })}
      </button>
      <button type="button" class="icon-btn" data-action="mushaf-prev" ${canPrev ? '' : 'disabled'} aria-label="${orderName(t('mushaf.prevPage', lang))}" title="${t('mushaf.prevPage', lang)}">
        ${icon('chevronRight', { size: 20 })}
      </button>
      <span class="mushaf-fs-controls__page" dir="ltr">${pageLabel} / ${numFor(lang, MUSHAF_PAGE_COUNT)}</span>
      <button type="button" class="icon-btn" data-action="mushaf-next" ${canNext ? '' : 'disabled'} aria-label="${orderName(t('mushaf.nextPage', lang))}" title="${t('mushaf.nextPage', lang)}">
        ${icon('chevronLeft', { size: 20 })}
      </button>
      ${playBtn}
      ${sessionActive ? `<span class="mushaf-fs-controls__ayah" dir="ltr">${recitingThis ? `${escapeHTML(String(sp.ayah))} / ${escapeHTML(String(sp.total))}` : `${escapeHTML(String(sp.surah))}:${escapeHTML(String(sp.ayah))} / ${escapeHTML(String(sp.total))}`}${escapeHTML(qPos)}</span>` : ''}
    </div>
    ${sessionActive ? buildFullscreenConsole(state, lang) : fileConsole(state, lang)}`;
}

/**
 * Khatma progress panel (TRACK): reading progress + plan schedule +
 * completion history. Moved verbatim out of the Jump drawer so navigation
 * stays pure navigation; opened from the ⋯ sheet via `mushaf-open-track`.
 * Pure template — same status helpers, same actions, new home.
 */
// (v5.17.368) The action sheet lives in its own module: this file is at its
// 800-line cap and the sheet is the part that grows. Re-exported so every
// importer keeps importing from the facade unchanged.
export { buildMushafSheet } from './mushafSheet.js';

// (v5.17.21) The jump drawer now lives in its own module because this file
// crossed its 800-line cap. Re-exported so every existing importer — the
// handler, the tests — keeps importing from the facade unchanged.
// The renderer reaches the key through the function it already resolved, so no second import and no
// second copy of "what the page reads" that could drift from this one.
renderMushaf.renderKey = mushafRenderKey;

// (v5.17.21, FIXED) mushafRoutePage rides the facade too: the app layer
// resolves the mushaf route's page through this module (handlers/quran.js
// awaits the mushaf chunk for it), and a static import of the view from the
// app layer is exactly the boot-parse edge this lazy loader exists to avoid.
export { buildMushafJump, mushafRoutePage } from './mushafJump.js';

export { buildMushafTrack, buildKhatmaPlanForm } from './khatma.js';
export { buildMushafAyahDetail } from './ayahStudy.js';
