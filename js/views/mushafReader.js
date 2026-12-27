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
  fsPlayButtonHTML,
  pageChapters,
} from './mushafPlayer.js';
// (v5.17.21, FIXED) The route's page resolution lives in the navigation part
// so the book and the jump drawer's "you are here" cannot drift apart — see
// mushafRoutePage() there.
import { mushafRoutePage } from './mushafJump.js';
import { MUSHAF_COMPOSITE_PAGES } from '../data/mushafComposite.js';
import { ensureFacsimileStylesheet } from '../domain/mushafFacsimile.js';
import { mushafSurahBannerHTML } from './mushafSurahBanner.js';
import { createVerseMarkup } from './mushafAyahMarkup.js';
import * as tafsirPanel from './tafsirPanel.js';
// (v5.17.54, merged-plan item 7) the inline study tray lives in its own
// module — this file stays under its 800-line cap (see
// tests/mushaf-structure.test.js).
import { buildStudyTray, isStudyTrayOpen } from './studyTray.js';
import { sleepSnapshot } from '../services/surahPlayback.js';
// (Blueprint E step 2) extracted view parts live in their own modules;
// this file re-exports the builders so existing importers keep working.
// Session transients moved to state.mushafSession (v5.2.9) and are set
// via actions.setMushafSession — no module setters remain here.
export { buildMushafBookmarks } from './mushafBookmarks.js';
import { resolveCompareTexts } from '../domain/translationCompare.js';
import { committedFitStyle, surfaceFitKey } from '../domain/mushafFit.js';
import { MUSHAF_BISMILLAH } from '../domain/mushafBismillah.js';
import { unitRangeToTokens, gridRowsTheDocumentCannotFill } from '../domain/mushafLineRanges.js';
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

export function renderMushaf(state, { preview = false } = {}) {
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
  const linesOf = (doc, rov, grid) => {
    // (2026-12-27) A page it cannot fill is a page it did not load: grid against
    // document, before a row is drawn, and the same Retry card a failed fetch
    // gets. In linesOf so every renderer inherits it.
    if (gridRowsTheDocumentCannotFill(grid, doc).length)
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
  const pageArticle = (pageNum, doc) => {
    // (2026-12-27) TWO PAGES ARE THE PRINTED PAGE ITSELF. Pages 538 and 537
    // ship as the Complex's own composite: its page font, its frame, its
    // strips and medallions, and a selectable text layer whose spans already
    // carry this app's tap contract (built by scripts/build-mushaf-composite.mjs
    // from the page agent's bundle). Nothing here draws them, and the auto-fit
    // never touches them: it measures .mushaf-line rows and a composite has
    // none, so it returns 0 and leaves the page alone.
    //
    // THE TAP DEPENDS ON TWO SOURCES AGREEING. Each span's verse comes from the
    // page's own data-v; the line grid is the cross-check, and
    // tests/composite-page-word-counts.test.js asserts they agree span for span
    // and that the resolved keys are exactly the corpus's words for the page.
    // The grid was wrong on 154 pages until 5.17.356, so the check is not
    // ceremony - it is the thing that keeps the two in step.
    // (2026-12-27) THE FACSIMILE IS A MODE, NOT THE PAGE: the brief is the
    // print's DATA, not its paper, so the plate sits behind
    // mushafPrefs.facsimilePages, off by default and kept rather than deleted.
    const composite = prefs.facsimilePages ? MUSHAF_COMPOSITE_PAGES[String(pageNum)] : null;
    if (composite) ensureFacsimileStylesheet();
    if (composite) {
      return `
      <article class="mushaf-page mushaf-page--composite ${dir ? `mushaf-page--flip-${dir}` : ''} ${fsAnim ? `mushaf-page--fs-${fsAnim}` : ''} ${prefs.pageFlipAnimation ? '' : 'mushaf-page--no-anim'}" data-composite-page="${pageNum}" dir="rtl" lang="ar">
        ${composite}
      </article>`;
    }
    const juzLabel = juzLabelFor(meta, pageNum, doc?.juz, lang);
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
      <article class="mushaf-page ${dir ? `mushaf-page--flip-${dir}` : ''} ${fsAnim ? `mushaf-page--fs-${fsAnim}` : ''} ${prefs.pageFlipAnimation ? '' : 'mushaf-page--no-anim'} ${doc ? '' : 'mushaf-page--pending'}" dir="rtl" lang="ar" style="${pageStyleVars}"${fontAttr}>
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
        <header class="mushaf-page__head" aria-hidden="true">
          ${juzLabel ? `<span class="mushaf-page__juz-medallion">${icon('rosette', { size: 11, className: 'mushaf-page__juz-rosette' })}${juzLabel}</span>` : ''}
          <span class="mushaf-page__surah-cartouche">${escapeHTML(doc?.chapters?.[0]?.titleAr ?? '')}</span>
        </header>
        <div class="mushaf-page__text">${
          doc && pageGrid
            ? linesOf(doc, { n: 0 }, pageGrid)
            : skeletonLines(lang, [88, 96, 80, 92, 84, 72, 90, 66])
        }</div>
        <footer class="mushaf-page__footer">
          <span class="mushaf-page__number">${toEasternArabicNumerals(pageNum)}</span>
        </footer>
      </article>`;
  };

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
      <p class="mushaf-nav__hint">${t('mushaf.swipeHint', lang)}</p>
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
    <button type="button" class="icon-btn mushaf-fs-exit" data-action="mushaf-toggle-fullscreen" aria-label="${t('mushaf.fullscreenExit', lang)}" title="${t('mushaf.fullscreenExit', lang)}">
      ${icon('compress', { size: 18 })}
    </button>
    <div class="mushaf-fs-controls" data-fs-controls>
      <button type="button" class="icon-btn" data-action="mushaf-open-settings" aria-label="${t('mushaf.settingsTitle', lang)}" title="${t('mushaf.settingsTitle', lang)}">
        ${icon('settings', { size: 18 })}
      </button>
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
 * (v4.4) The translation tray: every ayah on this page, numbered like the
 * printed mushaf (Eastern Arabic-Indic), Arabic excerpt + translation.
 * Reads state.quran.surahs (loaded lazily by ensureMushafData when the
 * tray is on); while a surah doc is still arriving it degrades to a
 * skeleton row rather than pretending to be empty.
 */
function buildTranslationTray(state, docs, lang) {
  const rows = [];
  let pending = 0;
  // (v4.5) every page of the spread contributes its ayahs, in book order.
  for (const pageDoc of docs) {
    for (const chapter of pageDoc.chapters) {
      const surahDoc = state.quran.surahs[String(chapter.number)];
      for (const v of chapter.verses) {
        const translation = surahDoc?.ayahs?.find(
          (a) => String(a.number) === String(v.number)
        )?.translation;
        if (translation == null) {
          pending += 1;
          continue;
        }
        // (v5.2.74, UP-08) the compare second edition rides each tray row
        // once its overlay has landed — same resolver as the reader.
        // (v5.2.78, UP-06) up to two compare lines (B then C).
        const cmps = resolveCompareTexts(state, TRANSLATION_EDITIONS, chapter.number, v.number);
        const cmpHTML = cmps
          .map(
            (cmp) =>
              `<p class="mushaf-tray__text mushaf-tray__text--compare" dir="${cmp.edition.dir === 'rtl' ? 'rtl' : 'auto'}" lang="${cmp.lang}"><span class="ayah-card__compare-label">${escapeHTML(cmp.edition.native)}</span> ${escapeHTML(cmp.text)}</p>`
          )
          .join('');
        rows.push(`
      <div class="mushaf-tray__row">
        <span class="mushaf-tray__ref" dir="ltr">${escapeHTML(String(chapter.number))}:${escapeHTML(String(v.number))}</span>
        <p class="mushaf-tray__text" dir="auto">${escapeHTML(translation)}</p>
        ${cmpHTML}
        <button type="button" class="icon-btn icon-btn--sm" data-action="mushaf-ayah-tap" data-surah="${chapter.number}" data-ayah="${v.number}" aria-label="${t('wordStudy.openTafsir', lang)}" title="${t('wordStudy.openTafsir', lang)}">
          ${icon('book', { size: 15 })}
        </button>
        ${(() => {
          // (v5.17.54, merged-plan item 7) the inline tray toggle: the same
          // study panel under this row. The book button above keeps the
          // modal path exactly as it was.
          const trayOpen = isStudyTrayOpen(state, chapter.number, v.number);
          return `<button type="button" class="icon-btn icon-btn--sm${trayOpen ? ' icon-btn--active' : ''}" data-action="study-tray-toggle" data-surah="${chapter.number}" data-ayah="${v.number}" aria-expanded="${trayOpen}" aria-label="${t('study.trayTitle', lang)}" title="${t('study.trayTitle', lang)}">
          ${icon(trayOpen ? 'chevronUp' : 'chevronDown', { size: 15 })}
        </button>`;
        })()}
      </div>
      ${isStudyTrayOpen(state, chapter.number, v.number) ? `<div class="mushaf-tray__study">${buildStudyTray(state, chapter.number, v.number, v.text)}</div>` : ''}`);
      }
    }
  }
  if (pending) {
    rows.push(`
      <div class="mushaf-tray__row mushaf-tray__row--loading">
        ${skeletonLines(lang, [70, 90])}
      </div>`);
  }
  return `
    <h2 class="mushaf-tray__title">${icon('book', { size: 15 })} ${t('mushaf.translation', lang)}</h2>
    ${rows.join('')}`;
}

/**
 * Khatma progress panel (TRACK): reading progress + plan schedule +
 * completion history. Moved verbatim out of the Jump drawer so navigation
 * stays pure navigation; opened from the ⋯ sheet via `mushaf-open-track`.
 * Pure template — same status helpers, same actions, new home.
 */
/**
 * (v4.4) The Mushaf action sheet — the "everything this book does"
 * drawer behind the ⋯ button. Feature parity was the redesign's hard
 * requirement: every study tool available in the classic reader is one
 * tap from the mushaf, organized as labeled rows instead of a seventh
 * and eighth topbar button. Rows that open other views navigate there
 * (and Back returns — normal router behavior); rows that toggle flip
 * the persisted pref right here.
 */
export function buildMushafSheet(state) {
  const lang = state.settings.language;
  const prefs = state.settings.mushafPrefs;
  // (v5.17.21, FIXED) Same route resolution as the page above: on a
  // `?s=&ay=` arrival the URL names no page, and "Memorise this surah" used
  // to offer Al-Fatihah while the book was open at 2:255.
  const { page } = mushafRoutePage(state);
  const pageDoc = state.mushaf.pages[String(page)];
  const surah = pageDoc?.chapters?.[0]?.number || null;
  const follow = state.settings.audio?.ayahFollow ?? true;

  const row = (action, labelKey, iconName, extra = '') => `
    <button type="button" class="mushaf-sheet__row" data-action="${action}">
      ${icon(iconName, { size: 17 })}<span class="mushaf-sheet__label">${t(labelKey, lang)}</span>${extra}
    </button>`;
  // Link rows: real routes (router + Back button + deep links all work);
  // the delegated 'navigate' handler consumes data-view/data-* attrs.
  const linkRow = (labelKey, iconName, view, params = {}) => {
    const attrs = Object.entries(params)
      .map(([k, v]) => `data-${k}="${escapeHTML(String(v))}"`)
      .join(' ');
    return `
    <a class="mushaf-sheet__row" href="${buildHash(view, params)}" data-action="navigate" data-view="${view}" ${attrs}>
      ${icon(iconName, { size: 17 })}<span class="mushaf-sheet__label">${t(labelKey, lang)}</span>
    </a>`;
  };
  const toggleRow = (key, labelKey, iconName) => `
    <label class="mushaf-sheet__row mushaf-sheet__row--toggle">
      ${icon(iconName, { size: 17 })}<span class="mushaf-sheet__label">${t(labelKey, lang)}</span>
      <span class="switch">
        <input type="checkbox" data-action="toggle-mushaf-pref" data-key="${key}" ${prefs[key] ? 'checked' : ''} />
        <span class="switch__track"></span>
      </span>
    </label>`;

  return `
  <div class="mushaf-sheet">
    <h2 id="modal-title-mushaf-sheet">${t('mushaf.more', lang)}</h2>
    <div class="mushaf-sheet__group">
      <h3 class="mushaf-jump__heading">${t('mushaf.sectionGo', lang)}</h3>
      ${row('mushaf-open-jump', 'mushaf.jumpTo', 'grid')}
      ${row('mushaf-open-page-find', 'mushaf.findOnPage', 'search')}
       ${row('mushaf-open-bookmarks', 'mushaf.bookmarks', 'bookmark')}
       ${row('word-bookmarks-open', 'wordStudy.savedWords', 'bookmark')}
       ${linkRow('quran.searchShortcut', 'search', VIEWS.SEARCH)}
      ${linkRow('quran.viewInReader', 'list', VIEWS.QURAN, surah ? { id: surah } : {})}
    </div>
    <div class="mushaf-sheet__group">
      <h3 class="mushaf-jump__heading">${t('mushaf.sectionDisplay', lang)}</h3>
      ${row('mushaf-open-settings', 'mushaf.settingsTitle', 'settings')}
      ${row('tajweed-open-settings', 'mushaf.tajweedSettings', 'sparkle')}
      ${toggleRow('spread', 'mushaf.spread', 'book')}
      ${toggleRow('translationPanel', 'mushaf.translation', 'book')}
      ${toggleRow('tajweedColoring', 'mushaf.tajweed', 'sparkle')}
      ${toggleRow('wordByWordStudy', 'mushaf.wordStudy', 'quran')}
    </div>
    <div class="mushaf-sheet__group">
      <h3 class="mushaf-jump__heading">${t('mushaf.sectionStudy', lang)}</h3>
      ${tafsirPanel.buildMushafHifzRow(state, surah)}
      ${
        surah ? linkRow('mushaf.memorizeSurah', 'target', VIEWS.QURAN, { id: surah, mem: '1' }) : ''
      }
      ${row('practice-open', 'mushaf.tajweedPractice', 'sparkle')}
      ${linkRow('mushaf.mutashabihat', 'quran', VIEWS.MUTASHABIHAT, {})}
      ${linkRow('nav.roots', 'book', VIEWS.ROOTS, {})}
    </div>
    <div class="mushaf-sheet__group">
      <h3 class="mushaf-jump__heading">${t('mushaf.sectionListen', lang)}</h3>
      ${
        follow
          ? row('recite-follow-toggle', 'audio.follow', 'eye')
          : row('recite-follow-toggle', 'audio.follow', 'eyeOff')
      }
      ${(() => {
        // (v5.12.0) speed + sleep live here too — the same chips as the
        // verse console, re-homed where listening happens (existing
        // actions, so no new handlers or allowlist entries).
        const speedRate = state.settings.audio?.verseRate ?? 1;
        const nap = sleepSnapshot();
        const napExtra = nap.enabled
          ? `<span class="mushaf-sheet__value" dir="ltr">${escapeHTML(nap.label)}</span>`
          : '';
        return (
          row(
            'recite-speed-cycle',
            'audio.speed',
            'gauge',
            `<span class="mushaf-sheet__value" dir="ltr">×${escapeHTML(String(speedRate))}</span>`
          ) + row('recite-sleep-cycle', 'audio.sleepTimer', 'bed', napExtra)
        );
      })()}
      ${linkRow('mushaf.reciters', 'volume', VIEWS.AUDIO)}
    </div>
    <div class="mushaf-sheet__group">
      <h3 class="mushaf-jump__heading">${t('mushaf.sectionTrack', lang)}</h3>
      ${row('mushaf-open-track', 'mushaf.khatma', 'target')}
    </div>
  </div>`;
}

// (v5.17.21) The jump drawer now lives in its own module because this file
// crossed its 800-line cap. Re-exported so every existing importer — the
// handler, the tests — keeps importing from the facade unchanged.
// (v5.17.21, FIXED) mushafRoutePage rides the facade too: the app layer
// resolves the mushaf route's page through this module (handlers/quran.js
// awaits the mushaf chunk for it), and a static import of the view from the
// app layer is exactly the boot-parse edge this lazy loader exists to avoid.
export { buildMushafJump, mushafRoutePage } from './mushafJump.js';

export { buildMushafTrack, buildKhatmaPlanForm } from './khatma.js';
export { buildMushafAyahDetail } from './ayahStudy.js';
