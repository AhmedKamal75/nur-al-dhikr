/**
 * mushafPageArticle.js — the page article: the frame, the strip that owns the header and the page
 * number, and the slot the rows go in. Extracted from mushafReader.js (2026-12-31) when the grid's
 * retry markup took that file to its cap. The rows stay with the reader, which owns the line grid
 * and the layer decision, and arrive here as a string.
 */
import { escapeHTML, toEasternArabicNumerals } from '../core/utils.js';
import { t } from '../core/i18n.js';
import { skeletonLines } from '../ui/skeleton.js';
import { loadErrorStateHTML } from '../ui/emptyState.js';

export function mushafPageArticle({
  pageNum,
  doc,
  dir,
  fsAnim,
  prefs,
  pageStyleVars,
  fontAttr,
  juzLabel,
  rowsHTML,
  gridFailed,
  lang,
}) {
  // (5.17.377) ONE STRIP AT THE TOP OWNS THE HEADER and the page number. The juz is
  // Arabic-Indic with an Arabic label - it read "Juz 17" in Latin on an Arabic page.
  // Number() does not read Arabic-Indic digits; it returned NaN, which printed as
  // "الجزء NaN", so the value is read with the digits mapped back.
  const juzDigits = (String(juzLabel ?? '').match(/[0-9٠-٩]+/) || [])[0];
  const juzValue = juzDigits
    ? Number(juzDigits.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))))
    : NaN;
  const stripJuz = Number.isFinite(juzValue) ? `الجزء ${toEasternArabicNumerals(juzValue)}` : '';
  // (2026-12-31) THE ROWS ARRIVE AS A STRING OR NOT AT ALL. The reader owns the line grid and the
  // text/glyph layer decision and hands the drawn rows in; what is left here is the page's own
  // furniture and the two states where there are no rows: a grid that FAILED draws the retry
  // control the other tiers already use (keyed to the grid's own tier), and a grid that is still
  // arriving draws the skeleton. A failed grid that drew "wait" forever is the fault this head
  // exists to remove.
  const rows =
    rowsHTML ??
    (gridFailed
      ? loadErrorStateHTML({ lang, tierKey: 'mushaf-lines', t })
      : skeletonLines(lang, [88, 96, 80, 92, 84, 72, 90, 66]));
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
        <div class="mushaf-page__text">${rows}</div>

      </article>`;
}
