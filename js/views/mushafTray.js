/**
 * The translation tray: every ayah on this page, numbered like the printed
 * mushaf (Eastern Arabic-Indic), Arabic excerpt + translation. Reads
 * state.quran.surahs (loaded lazily by ensureMushafData when the tray is on);
 * while a surah doc is still arriving it degrades to a skeleton row rather than
 * pretending to be empty.
 *
 * (2026-12-30) Moved out of mushafReader.js, which crossed its 800-line cap -
 * the same move the jump drawer and the action sheet already made, and for the
 * same reason: the reader renders the page, the chrome that hangs off it grows.
 */
import { TRANSLATION_EDITIONS } from '../core/config.js';
import { t } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { escapeHTML } from '../core/utils.js';
import { resolveCompareTexts } from '../domain/translationCompare.js';
import { skeletonLines } from '../ui/skeleton.js';
import { buildStudyTray, isStudyTrayOpen } from './studyTray.js';

export function buildTranslationTray(state, docs, lang) {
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
