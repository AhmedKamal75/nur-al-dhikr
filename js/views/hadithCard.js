/**
 * views/hadithCard.js — shared hadith card builders.
 *
 * (v5.2.18) Extracted from views/hadith.js so Home can render its
 * "Hadith of the day" card without statically importing the whole
 * hadith browser into the boot parse. Core/ui imports only; both
 * views/home.js (boot) and views/hadith.js (on demand) render from
 * here with zero visual change.
 */

import { t, isRTL } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { buildHash } from '../core/router.js';
import { pickLocale, escapeHTML, highlightMatch } from '../core/utils.js';
import { VIEWS } from '../core/config.js';
import { hadithNarrator } from '../domain/hadithStudy.js';

/** (v5.17.304, extended v5.17.309) A chapter name is a plain string where no
 *  Arabic has been sourced, and {en, ar} everywhere else. One reader, so a
 *  site can never be half-localized and an object can never reach the DOM.
 *  Every surface that prints a chapter — contents list, search hits, the
 *  ayah-study tab, the card itself — resolves the name through here. */
export const sectionLabel = (name, lang) =>
  typeof name === 'string' ? name : pickLocale(name, lang);

/** One hadith card. `n` deep-link targeting highlights it via data attribute.
 *  (v4.6.0) cards carry the same action trio the azkar cards do: copy,
 *  share, listen — the "same treatment as azkar and quran" ask.
 *  (v5.0.0) manage mode adds the hide affordance (the same lens pattern
 *  azkar cards use), and the Arabic text follows showHadithArabic. */
export function hadithCardHTML(
  h,
  {
    lang,
    sectionName = '',
    sectionId = '',
    isTarget = false,
    showTranslation = true,
    showArabic = true,
    manageable = false,
    bookId = '',
    bookmarked = false,
    note = '',
    bookName = '',
    memorizing = false,
    memRevealed = false,
    memDue = '',
    highlight = [],
  }
) {
  const hl = Array.isArray(highlight) ? highlight : [];
  const num = String(h.n);
  const hasNote = typeof note === 'string' && note.trim() !== '';
  // (v5.10.1) study aids: the derived narrator line (high-confidence
  // patterns only — absent when ambiguous) and the enriched grade chip
  // (validator pass-through; shipped rows carry none, so this is idle
  // until graded files ship — never invented).
  const narrator = hadithNarrator(h, lang);
  const hasReference = Boolean(bookName || h.n);
  const gradeChip =
    typeof h.grade === 'string' && ['sahih', 'hasan', 'daif', 'mawdu'].includes(h.grade)
      ? `<span class="chip chip--grade chip--grade-${h.grade}" title="${t(`hadith.grade.${h.grade}`, lang)}">${t(`hadith.grade.${h.grade}Short`, lang)}</span>`
      : '';
  // Memorize mode: the Arabic hides behind a reveal tap (the translation
  // stays as the recall prompt); grading chips log the SRS review.
  const arabicBlock =
    memorizing && !memRevealed
      ? `<button type="button" class="hadith-card__cloze" data-action="hadith-mem-reveal" aria-label="${t('hifz.reveal', lang)}">${t('hifz.reveal', lang)}</button>`
      : showArabic && h.ar
        ? `<p class="hadith-card__arabic" dir="rtl" lang="ar">${highlightMatch(h.ar, hl)}</p>`
        : '';
  // (v5.17.309) The label is resolved to a string here, at the one place it is
  // consumed. `sectionName` arrives as a name that may be {en, ar}; the gates
  // below are truthiness tests, and an object is always truthy — a card with no
  // chapter would open a chapter row and print "[object Object]" into it.
  const section = sectionLabel(sectionName, lang);
  const memRow = memorizing
    ? `
    <div class="hadith-card__mem">
      ${memDue ? `<span class="hifz-due" dir="auto">${t('hifz.memorizedBadge', lang, { date: memDue })}</span>` : ''}
      <button type="button" class="chip" data-action="hadith-mem-review" data-book-id="${escapeHTML(bookId)}" data-n="${escapeHTML(num)}" data-grade="again" title="${t('hifz.struggled', lang)}">
        ${t('hifz.again', lang)}
      </button>
      <button type="button" class="chip" data-action="hadith-mem-review" data-book-id="${escapeHTML(bookId)}" data-n="${escapeHTML(num)}" data-grade="hard" title="${t('hifz.hard', lang)}">
        ${t('hifz.hard', lang)}
      </button>
      <button type="button" class="chip" data-action="hadith-mem-review" data-book-id="${escapeHTML(bookId)}" data-n="${escapeHTML(num)}" data-grade="good" title="${t('hifz.recalled', lang)}">
        ${t('hifz.good', lang)}
      </button>
      <button type="button" class="chip" data-action="hadith-mem-review" data-book-id="${escapeHTML(bookId)}" data-n="${escapeHTML(num)}" data-grade="easy" title="${t('hifz.recalled', lang)}">
        ${t('hifz.easy', lang)}
      </button>
    </div>`
    : '';
  return `
  <article class="hadith-card${isTarget ? ' hadith-card--target' : ''}" ${isTarget ? 'data-hadith-target' : ''} id="hadith-${escapeHTML(num)}" tabindex="-1">
    <div class="hadith-card__meta">
      <span class="hadith-card__number" dir="ltr">#${escapeHTML(num)}</span>
      ${section ? `<span class="hadith-card__section">${escapeHTML(section)}</span>` : ''}
      ${gradeChip}
      ${
        manageable
          ? `<button type="button" class="icon-btn icon-btn--sm hadith-card__hide" data-action="hadith-hide-item" data-book-id="${escapeHTML(bookId)}" data-n="${escapeHTML(num)}" aria-label="${t('content.hideItem', lang)}" title="${t('content.hideItem', lang)}">${icon('eyeOff', { size: 14 })}</button>`
          : ''
      }
    </div>
    ${arabicBlock}
    ${h.en && showTranslation && lang !== 'ar' ? `<p class="hadith-card__translation" dir="ltr">${highlightMatch(h.en, hl)}</p>` : ''}
    ${
      hasReference ||
      section ||
      narrator ||
      (typeof h.grade === 'string' && ['sahih', 'hasan', 'daif', 'mawdu'].includes(h.grade)) ||
      hasNote
        ? `
    <details class="disclosure card__disclosure hadith-card__details">
      <summary class="disclosure__summary">${t('hadith.details', lang)}</summary>
      <dl class="disclosure__list">
        ${bookName ? `<div class="disclosure__row"><dt class="disclosure__term">${t('hadith.collection', lang)}</dt><dd class="disclosure__def" dir="auto">${escapeHTML(bookName)}</dd></div>` : ''}
        ${hasReference ? `<div class="disclosure__row hadith-reference-row"><dt class="disclosure__term">${t('hadith.reference', lang)}</dt><dd class="disclosure__def" dir="auto">${escapeHTML(bookName ? `${bookName} · #${num}` : `#${num}`)}</dd></div>` : ''}
        ${section ? `<div class="disclosure__row"><dt class="disclosure__term">${t('hadith.chapter', lang)}</dt><dd class="disclosure__def" dir="auto"${sectionId ? ` data-section-id="${escapeHTML(sectionId)}"` : ''}>${escapeHTML(section)}</dd></div>` : ''}
        ${narrator ? `<div class="disclosure__row hadith-narrator-row"><dt class="disclosure__term">${t('hadith.narrator', lang)}</dt><dd class="disclosure__def" dir="auto">${escapeHTML(narrator)}</dd></div>` : ''}
        ${typeof h.grade === 'string' && ['sahih', 'hasan', 'daif', 'mawdu'].includes(h.grade) ? `<div class="disclosure__row"><dt class="disclosure__term">${t('hadith.gradeLabel', lang)}</dt><dd class="disclosure__def">${t(`hadith.grade.${h.grade}`, lang)}</dd></div>` : ''}
        ${hasNote ? `<div class="disclosure__row"><dt class="disclosure__term">${t('hadith.note', lang)}</dt><dd class="disclosure__def" dir="auto">${escapeHTML(note)}</dd></div>` : ''}
      </dl>
    </details>`
        : ''
    }
    ${memRow}
    <div class="hadith-card__actions">
      <button type="button" class="icon-btn icon-btn--sm${bookmarked ? ' icon-btn--active' : ''}" data-action="hadith-bookmark" data-book-id="${escapeHTML(bookId)}" data-n="${escapeHTML(num)}" aria-pressed="${bookmarked}" aria-label="${t(bookmarked ? 'hadith.unbookmark' : 'hadith.bookmark', lang)}" title="${t(bookmarked ? 'hadith.unbookmark' : 'hadith.bookmark', lang)}">${icon('bookmark', { size: 15 })}</button>
      ${bookId ? `<button type="button" class="icon-btn icon-btn--sm${memorizing ? ' icon-btn--active' : ''}" data-action="hadith-memorize" data-book-id="${escapeHTML(bookId)}" data-n="${escapeHTML(num)}" aria-pressed="${memorizing}" aria-label="${t(memorizing ? 'hadith.memorizeClose' : 'hadith.memorize', lang)}" title="${t(memorizing ? 'hadith.memorizeClose' : 'hadith.memorize', lang)}">${icon('target', { size: 15 })}</button>` : ''}
      <button type="button" class="icon-btn icon-btn--sm${hasNote ? ' icon-btn--active' : ''}" data-action="hadith-note-open" data-book-id="${escapeHTML(bookId)}" data-n="${escapeHTML(num)}" aria-pressed="${hasNote}" aria-label="${t(hasNote ? 'hadith.editNote' : 'hadith.addNote', lang)}" title="${t(hasNote ? 'hadith.editNote' : 'hadith.addNote', lang)}">${icon('edit', { size: 15 })}</button>
      <button type="button" class="icon-btn icon-btn--sm" data-action="hadith-copy" data-book-id="${escapeHTML(bookId)}" data-n="${escapeHTML(num)}" aria-label="${t('common.copy', lang)}" title="${t('common.copy', lang)}">${icon('copy', { size: 15 })}</button>
      <button type="button" class="icon-btn icon-btn--sm" data-action="hadith-share" data-book-id="${escapeHTML(bookId)}" data-n="${escapeHTML(num)}" aria-label="${t('hadith.cardShare', lang)}" title="${t('hadith.cardShare', lang)}">${icon('share', { size: 15 })}</button>
      <button type="button" class="icon-btn icon-btn--sm" data-action="hadith-speak" data-book-id="${escapeHTML(bookId)}" data-n="${escapeHTML(num)}" aria-label="${t('hadith.cardListen', lang)}" title="${t('hadith.cardListen', lang)}">${icon('volume', { size: 15 })}</button>
    </div>
  </article>`;
}

/** The Home "Hadith of the day" card. Silently absent until its (small,
 *  precached) book has loaded — it must never block first paint. */
export function dailyHadithCardHTML(state) {
  const lang = state.settings.language;
  const daily = state.hadith?.daily;
  if (!daily) return '';
  const doc = state.hadith.docs[daily.bookId];
  const h = doc?.hadiths?.find((x) => Number(x.n) === Number(daily.n));
  if (!h) return '';
  const index = state.hadith.index;
  const bookMeta = (index?.books || []).find((b) => b.id === daily.bookId);
  return `
  <section class="panel panel--hadith-daily">
    <div class="panel__header">
      <h2>${t('hadith.dailyTitle', lang)}</h2>
      <button type="button" class="icon-btn icon-btn--sm" data-action="hadith-daily-shuffle" aria-label="${escapeHTML(t('hadith.dailyShuffle', lang))}" title="${escapeHTML(t('hadith.dailyShuffle', lang))}">${icon('refresh', { size: 15 })}</button>
      <a class="icon-btn icon-btn--sm" href="${buildHash(VIEWS.HADITH, { id: daily.bookId, n: String(h.n) })}" data-action="navigate" data-view="${VIEWS.HADITH}" data-id="${escapeHTML(daily.bookId)}" data-n="${escapeHTML(String(h.n))}" aria-label="${t('hadith.openBook', lang)}">${icon(isRTL(lang) ? 'chevronLeft' : 'chevronRight', { size: 16 })}</a>
    </div>
    <p class="panel__subtext">${escapeHTML(pickLocale(bookMeta?.name ?? { en: daily.bookId }, lang))}</p>
    ${(() => {
      const key = `${daily.bookId}:${h.n}`;
      const memKey = state.hadith.bookView?.memorizeKey || null;
      return hadithCardHTML(h, {
        lang,
        bookName: bookMeta ? pickLocale(bookMeta.name, lang) : '',
        showTranslation: state.settings.showTranslation,
        bookId: daily.bookId,
        bookmarked: (state.hadithBookmarks || []).includes(key),
        note: (state.hadithNotes || {})[key] || '',
        memorizing: memKey === key,
        memRevealed: memKey === key && state.hadith.bookView?.memorizeRevealed === true,
        memDue: (state.hadithMemRecords || {})[key]?.due || '',
      });
    })()}
    ${
      // (v5.17.370) The daily card is one hadith shown on its own, drawn from
      // nawawi or qudsi (HADITH_DAILY_BOOKS), so there is no collection header
      // to carry the plural line and the reader sees English with no source
      // named. Under the card, not over it: the reader came for the text.
      ['nawawi', 'qudsi'].includes(daily.bookId)
        ? `<p class="empty-hint hadith-provenance">${escapeHTML(t('hadith.translationProvenanceOne', lang))}</p>`
        : ''
    }
  </section>`;
}
