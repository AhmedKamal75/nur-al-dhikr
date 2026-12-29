/**
 * views/hifz.js — the memorisation door's landing.
 *
 * (2026-12-29) Decided 27 December 10:06 (docs/PRACTICE-IA-NEXT-PLAN.md) and
 * not started until now: the navigation slot called "Practise" opened the
 * tasbih counter, so a reader looking for memorisation practice landed on a
 * rosary. The practice itself was never missing - the reader toolbar, the ayah
 * study panel and the Home review card all open it - but every one of those is
 * a surface a reader meets AFTER starting, and the Home card renders nothing at
 * all for a reader who has not.
 *
 * So this view is the door, and it answers the two states a reader can be in:
 *
 *   - nothing started: the reason, named, and the step that follows it. The
 *     pattern is the Prayer screen's "No location set - prayer times cannot be
 *     computed here" with the city picker in the same breath.
 *   - something started: what is due, oldest first, each row opening the surah
 *     in the practice. That is the whole landing; it is a door, not a
 *     dashboard.
 *
 * It owns no state and duplicates no engine: the records, the ladder and the
 * suggestions all come from domain/hifz.js, and every row navigates to the
 * practice route that already exists (#/quran?id=<surah>&mem=1) - the same
 * route the Home review chip uses, so the two doors cannot drift.
 *
 * Lazy: the renderer is at its static-view cap, so this is a
 * LAZY_VIEW_LOADERS entry like every other new view.
 */
import { t } from '../core/i18n.js';
import { escapeHTML } from '../core/utils.js';
import { buildHash } from '../core/router.js';
import { VIEWS } from '../core/config.js';
import { emptyStateHTML } from '../ui/emptyState.js';
import { countMemorized, dueSurahs, suggestFromKhatma } from '../domain/hifz.js';
import { surahNameFrom } from '../domain/surahName.js';

/** The practice route for a surah. One shape, used by every row and by Home. */
export function hifzPracticeHash(surah) {
  return buildHash(VIEWS.QURAN, { id: Math.floor(Number(surah)), mem: '1' });
}

/** One row: the surah, and the date its review came due. */
function surahRowHTML(state, lang, surah, dueISO) {
  const name =
    surahNameFrom(state.quran?.meta?.surahs, surah, lang) || `${t('quran.surah', lang)} ${surah}`;
  const when = dueISO ? t('hifz.memorizedBadge', lang, { date: dueISO }) : '';
  return `
    <a class="hifz-row" href="${hifzPracticeHash(surah)}" data-action="navigate" data-view="${VIEWS.QURAN}"${when ? ` title="${escapeHTML(when)}"` : ''}>
      <span class="hifz-row__name" dir="auto">${escapeHTML(name)}</span>
    </a>`;
}

export function renderHifz(state) {
  const lang = state.settings.language;
  const records = state.hifzRecords ?? {};
  const memorized = countMemorized(records);
  const due = dueSurahs(records);
  const surahMetas = state.quran?.meta?.surahs ?? null;
  const suggestions =
    state.mushaf?.meta?.ayahPages && surahMetas
      ? suggestFromKhatma(
          records,
          state.mushafPagesRead,
          state.mushaf.meta.ayahPages,
          surahMetas,
          3
        )
      : [];

  const header = `<header class="view__head"><h1 class="view__title">${escapeHTML(t('home.reviewHifz', lang))}</h1></header>`;
  const choose = `<a class="btn btn--primary" href="${buildHash(VIEWS.MUSHAF)}" data-action="navigate" data-view="${VIEWS.MUSHAF}">${escapeHTML(t('hifz.chooseSurah', lang))}</a>`;

  // Nothing started and nothing suggested: name the reason, offer the step.
  if (!memorized && !suggestions.length) {
    const body = emptyStateHTML({
      // NOT 'target': the You door wears it, and the medallion would draw the
      // glyph of the place the reader is not. Caught on the Arabic still.
      iconName: 'repeat',
      title: t('hifz.startEmpty', lang),
      actionHTML: choose,
      className: 'empty-state--hifz',
    });
    return `<section class="view view--hifz">${header}${body}</section>`;
  }

  const dueBlock = due.length
    ? `<h2 class="view__subhead">${escapeHTML(t('hifz.cardTitle', lang))}</h2>
       <div class="hifz-list">${due.map((d) => surahRowHTML(state, lang, d.surah, d.due)).join('')}</div>`
    : '';

  // A surah the reader has fully read and not started: the practice's own
  // suggestion, which is the only place it is offered outside Home.
  const suggestBlock = suggestions.length
    ? `<h2 class="view__subhead">${escapeHTML(t('hifz.suggestHint', lang))}</h2>
       <div class="hifz-list">${suggestions.map((s) => surahRowHTML(state, lang, s.surah)).join('')}</div>`
    : '';

  // With records but nothing due, the door still offers the next surah rather
  // than a page that says "nothing to do" and stops.
  const foot = dueBlock ? '' : `<div class="hifz-foot">${choose}</div>`;

  return `<section class="view view--hifz">${header}${dueBlock}${suggestBlock}${foot}</section>`;
}
