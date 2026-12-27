/**
 * views/hadith.js
 * The Ahadeeth screens — one module, two faces:
 *   • no params.id  → the book grid (the library's front door)
 *   • params.id set → the book reader: chapter filter, in-book search,
 *     pagination, deep-linkable hadith highlight (#/hadith/bukhari?n=7544).
 *
 * Rendering follows the app-wide string model; every text that comes from a
 * book document is DATA and goes through escapeHTML() before it can possibly
 * touch innerHTML (the build pipeline refuses markup payloads as a second
 * gate, but the render-side escape is the authoritative defense).
 */

import { t, isRTL } from '../core/i18n.js';
import {
  hadithCount,
  hadithUnitCount,
  chapterCount,
  digits,
  itemCount,
  hiddenBannerCount,
} from '../core/i18n/plural.js';
import { icon } from '../core/icons.js';
import { buildHash } from '../core/router.js';
import { pickLocale, escapeHTML, normalizeSearch, formatBytes } from '../core/utils.js';
import { revealFailedNoticeHTML } from '../ui/readerNotice.js';
import { VIEWS } from '../core/config.js';
import { hadithCardHTML, sectionLabel } from './hadithCard.js';
import { HADITH_PAGE_SIZE, filterHadiths, clampPage, pageCount } from '../services/hadith.js';
import { hadithIndexStats, searchHadith } from '../domain/hadithSearch.js';
import { contentPrefsOf } from '../services/contentPrefs.js';
import { skeletonHadithCard } from '../ui/skeleton.js';
import { viewMenuButton } from '../ui/viewSheet.js';
import { hadithBookOfflineStatus, hadithBookRowKey } from '../domain/offline.js';

/* ------------------------------------------------------------------ */
/* Shared pieces                                                       */
/* ------------------------------------------------------------------ */

/**
 * (v5.17.298, C83) what this book costs to download, or '' when the reader
 * must not be told. The number comes from the index, measured from the file by
 * scripts/build-hadith-sizes.mjs, and formatted with formatBytes so the app
 * keeps one size convention. Nothing is estimated from the hadith count.
 *
 * Empty in three cases, all deliberate: a bundled book (75 KB and 87 KB are
 * noise), a book already on the device (the reader has paid it), and an index
 * that carries no size (say nothing rather than invent one).
 *
 * The bundled guard and the offline predicate overlap today, because
 * hadithBookOfflineStatus already treats a bundled book as on the device. Both
 * stay: the offline one is the rule, and the bundled one says the intent out
 * loud for whoever changes that status next.
 */
function bookSizeText(book, state, lang) {
  if (!book || book.bundled) return '';
  if (bookOfflineReady(book, state)) return '';
  const n = Number(book.size);
  return Number.isFinite(n) && n > 0 ? formatBytes(n, lang) : '';
}

/**
 * One label at both sites: the size is the number the tap spends, and the
 * record count is in the tile's meta line and in the book page's details
 * disclosure. If an index ever carries no size (the unit suite forbids it),
 * the label degrades to the bare phrase rather than a dangling separator.
 */
function downloadLabel(state, lang, book) {
  const size = bookSizeText(book, state, lang);
  const label = t('hadith.downloadBook', lang, { size });
  return size ? label : label.replace(/\s*·\s*$/, '');
}

/**
 * (C59) is this book on the device? The stored row records a FINISHED job, so
 * it can say "offline" about a file the cache no longer holds; when the view
 * has read the caches, that answer decides and the row is only the fallback
 * for a check that could not run.
 */
function bookOfflineReady(book, state) {
  return (
    hadithBookOfflineStatus(book, {
      offline: state?.settings?.offline,
      probe: state?.hadithOfflineBooks,
    }) === 'ready'
  );
}

function offlineBadge(book, lang, state = null) {
  // (v5.17.221, C38) a book downloaded on its own shows the same badge, for
  // that book only; the group row also counts when the whole group finished.
  // (C59) and the cache decides first, so an evicted book cannot keep the badge.
  if (book.bundled || (state && bookOfflineReady(book, state))) {
    return `<span class="hadith-tile__badge">${icon('download', { size: 12 })} ${t('hadith.offlineReady', lang)}</span>`;
  }
  return `<span class="hadith-tile__badge hadith-tile__badge--ondemand">${t('hadith.onDemand', lang)}</span>`;
}

/**
 * (v5.17.251, C45) the way back out: one book's download removed on the same
 * two surfaces that offer it. Shown only when that book is downloaded, and
 * disabled while a batch owns the cache. It opens a confirmation that names
 * the book and the room, because the button alone cannot say what stays.
 */
function bookRemoveHTML(state, lang, book) {
  const running = state.offlineJobs?.running === true;
  const name = pickLocale(book.name || { en: book.id }, lang);
  // No data-hadith-offline here on purpose: that attribute means "a download
  // control is present for this book", and a finished book has none.
  return `<button type="button" class="btn btn--ghost btn--sm" data-action="offline-remove-book" data-book-id="${escapeHTML(book.id)}" ${running ? 'disabled' : ''} aria-label="${escapeHTML(t('offline.removeBookAria', lang, { book: name }))}" title="${escapeHTML(t('offline.removeBook', lang))}">${icon('trash', { size: 14 })} ${escapeHTML(t('offline.removeBook', lang))}</button>`;
}

/**
 * (v5.17.221, C38) the one-book offline control: a download button that states
 * what the tap costs — the book's measured file size, from the index, never a
 * size invented from the record count — or the running job's progress and Stop,
 * same shape as the Offline screen. (v5.17.251, C45) a book that is already
 * offline offers its removal here instead of nothing.
 */
function bookDownloadHTML(state, lang, book) {
  if (!book || book.bundled) return '';
  if (bookOfflineReady(book, state)) {
    return `<div class="hadith-offline">${bookRemoveHTML(state, lang, book)}</div>`;
  }
  const key = hadithBookRowKey(book.id);
  const jobs = state.offlineJobs || {};
  const running = jobs.running === true;
  if (running && jobs.group === key) {
    const pct = jobs.total > 0 ? Math.min(100, Math.round((jobs.done / jobs.total) * 100)) : 0;
    return `
    <div class="hadith-offline" data-hadith-offline="${escapeHTML(book.id)}">
      <div class="progress-bar" role="progressbar" aria-label="${escapeHTML(t('offline.downloading', lang))}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
        <div class="progress-bar__fill" style="--p:${(pct / 100).toFixed(3)}"></div>
      </div>
      <button type="button" class="btn btn--secondary btn--sm" data-action="offline-stop">${icon('stop', { size: 14 })} ${escapeHTML(t('offline.stop', lang))}</button>
    </div>`;
  }
  return `
    <div class="hadith-offline" data-hadith-offline="${escapeHTML(book.id)}">
      <button type="button" class="btn btn--secondary btn--sm" data-action="offline-download-book" data-book-id="${escapeHTML(book.id)}" ${running ? 'disabled' : ''}>${icon('download', { size: 14 })} ${escapeHTML(downloadLabel(state, lang, book))}</button>
    </div>`;
}

/** The book page line: the offline badge when offline, else the control. */
/**
 * (v5.17.298, C83) a book that is loading says which book and what it costs,
 * instead of a bare shimmer. A bundled book has no size and keeps the shimmer.
 */
function bookLoadingHTML(state, lang, book, bookName) {
  const size = bookSizeText(book, state, lang);
  if (!size) return skeletonHadithCard(lang);
  return `<p class="empty-hint">${t('hadith.loadingBook', lang, { book: bookName, size })}</p>`;
}

function offlineBookLine(state, lang, book) {
  if (book.bundled) return '';
  const done = bookOfflineReady(book, state);
  return done
    ? `<div class="hadith-offline hadith-offline--done">${offlineBadge(book, lang, state)}${bookRemoveHTML(state, lang, book)}</div>`
    : bookDownloadHTML(state, lang, book);
}

/* ------------------------------------------------------------------ */
/* Cross-book search (v5.2.57)                                           */
/* ------------------------------------------------------------------ */

/** Results per grid page (cards are heavy — 10, not the reader's 20). */
const HADITH_GRID_PAGE_SIZE = 10;

function gridSearchBox(lang, q) {
  return `
    <div class="search-bar">
      <span class="search-bar__icon" aria-hidden="true">${icon('search', { size: 18 })}</span>
      <input type="search" class="search-bar__input" id="hadith-grid-search-input"
        placeholder="${t('hadith.searchAll', lang)}" aria-label="${t('hadith.searchAll', lang)}" value="${escapeHTML(q || '')}"
        data-bind="hadith-grid-search" autocomplete="off" />
    </div>`;
}

/** Ranked cross-book results for the grid query (pure over loaded docs). */
function renderGridSearch(state, lang, q) {
  const books = state.hadith.index?.books || [];
  const docs = state.hadith.docs || {};
  const stats = hadithIndexStats();
  const terms = q.split(/\s+/);
  const all = searchHadith(q, { limit: Infinity });
  const pages = Math.max(1, Math.ceil(all.length / HADITH_GRID_PAGE_SIZE));
  const rawPage = Math.floor(Number(state.activeParams?.page));
  const page = !Number.isFinite(rawPage) || rawPage < 1 ? 1 : Math.min(pages, rawPage);
  const from = all.length ? (page - 1) * HADITH_GRID_PAGE_SIZE + 1 : 0;
  const to = Math.min(page * HADITH_GRID_PAGE_SIZE, all.length);

  const cards = all
    .slice((page - 1) * HADITH_GRID_PAGE_SIZE, page * HADITH_GRID_PAGE_SIZE)
    .map((hit) => {
      const doc = docs[hit.bookId];
      const h = doc?.hadiths?.find((x) => x && Number(x.n) === Number(hit.n));
      if (!h) return '';
      const meta = books.find((b) => b.id === hit.bookId);
      const sectionName = sectionLabel(doc.sections?.find((s) => s.id === h.b)?.name, lang);
      // (v5.17.370) THE FORTIES' TRANSLATION LABEL IS DELIBERATELY NOT RENDERED
      // HERE. These are search hits, one card per result from possibly several
      // collections, and the label is a statement about a collection or about
      // one hadith read on its own. Per card it would repeat on every row and a
      // reader would stop seeing it; one plural line above a mixed list would be
      // slightly untrue. The gap is chosen: the card carries it on the daily
      // surface, the collection header carries it on the book page, and a reader
      // who taps a result lands where it is shown.
      return `
      <div class="hadith-hit">
        <p class="hadith-hit__meta">
          <a href="${buildHash(VIEWS.HADITH, { id: hit.bookId, n: String(hit.n) })}" data-action="navigate" data-view="${VIEWS.HADITH}" data-id="${escapeHTML(hit.bookId)}" data-n="${escapeHTML(String(hit.n))}">${escapeHTML(pickLocale(meta?.name ?? doc?.name ?? { en: hit.bookId }, lang))} · #${escapeHTML(String(hit.n))}</a>
        </p>
        ${hadithCardHTML(h, {
          lang,
          sectionName,
          showTranslation: state.settings.showTranslation,
          showArabic: state.settings.showHadithArabic !== false,
          bookId: hit.bookId,
          highlight: terms,
        })}
      </div>`;
    })
    .join('');

  // Honest scope: only the loaded index is searched. Missing books still
  // require explicit consent; result totals do not imply the full catalog.
  const scope = books.length
    ? `<p class="panel__subtext">${t('hadith.searchScope', lang, { a: stats.books.length, b: books.length })}</p>`
    : '';
  // (v5.2.75, BUG-09) large downloads are user-initiated: indexing the
  // missing books waits for an explicit tap, and the grid says so.
  const missingCount = books.filter((b) => !docs[b.id]).length;
  const confirm =
    missingCount > 0 && !state.hadith.indexAllConfirmed
      ? `<div class="hadith-index-confirm">
        <p class="panel__subtext">${t('hadith.indexAllHint', lang)}</p>
        <button type="button" class="btn btn--secondary btn--sm" data-action="hadith-index-all">${icon('download', { size: 14 })} ${t('hadith.indexAll', lang, { b: books.length })}</button>
      </div>`
      : '';
  const pager =
    pages <= 1
      ? `<p class="hadith-pager__status">${t('hadith.pageStatus', lang, { from: digits(from, lang), to: digits(to, lang), total: digits(all.length, lang), p: digits(page, lang), pages: digits(pages, lang) })}</p>`
      : `
    <div class="hadith-pager" dir="ltr">
      <button type="button" class="btn btn--secondary btn--sm" data-action="hadith-grid-prev" data-page="${Math.max(1, page - 1)}" ${page <= 1 ? 'disabled' : ''}>${icon(isRTL(lang) ? 'chevronRight' : 'chevronLeft', { size: 14 })} ${t('common.prev', lang)}</button>
      <span class="hadith-pager__status">${t('hadith.pageStatus', lang, { from: digits(from, lang), to: digits(to, lang), total: digits(all.length, lang), p: digits(page, lang), pages: digits(pages, lang) })}</span>
      <button type="button" class="btn btn--secondary btn--sm" data-action="hadith-grid-next" data-page="${Math.min(pages, page + 1)}" ${page >= pages ? 'disabled' : ''}>${t('common.next', lang)} ${icon(isRTL(lang) ? 'chevronLeft' : 'chevronRight', { size: 14 })}</button>
    </div>`;

  return `
    ${scope}
    ${confirm}
    ${
      all.length
        ? `<div class="card-list hadith-list">${cards}</div>${pager}`
        : `<p class="empty-hint">${t('hadith.noResults', lang)}</p>`
    }`;
}

/* ------------------------------------------------------------------ */
/* Book grid                                                           */
/* ------------------------------------------------------------------ */

function renderBookGrid(state, lang) {
  const index = state.hadith.index;

  if (!index) {
    const failed = state.hadith.indexFailed;
    return `
    <section class="view view--hadith">
      <header class="view-header">
        <h1 class="view__title">${t('hadith.title', lang)}</h1>
      </header>
      <div class="panel hadith-loading">
        ${
          failed
            ? `<p class="empty-hint">${t('hadith.loadFailed', lang)}</p>
        <button type="button" class="btn btn--secondary btn--sm" data-action="hadith-retry-index">${t('common.retry', lang)}</button>`
            : skeletonHadithCard(lang)
        }
      </div>
    </section>`;
  }

  const total = index.books.reduce((a, b) => a + b.count, 0);

  // (v5.0.0) The hadith tab gets the azkar treatment: manage mode reveals
  // per-book rows — reorder, hide, TRUE delete (restorable) — driven by the
  // same contentPrefs lens pattern the Library uses.
  const prefs = contentPrefsOf(state).hadithPrefs || {};
  const manage = !!state.ui?.contentManage;
  const deletedBooks = prefs.deletedBooks || {};
  const hiddenBooks = prefs.hiddenBooks || {};
  const bookOrder =
    Array.isArray(prefs.orderBooks) && prefs.orderBooks.length
      ? prefs.orderBooks
      : index.books.map((b) => b.id);
  const rank = new Map(bookOrder.map((id, i) => [id, i]));
  const visibleBooks = index.books
    .filter((b) => manage || (!deletedBooks[b.id] && !hiddenBooks[b.id]))
    .sort((a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9));
  const recoverableBooks = index.books.filter(
    (b) => deletedBooks[b.id] || (hiddenBooks[b.id] && manage)
  );

  const manageBar = manage
    ? `
    <div class="manage-bar">
      <span class="manage-bar__hint">${t('hadith.manageHint', lang)}</span>
      <span class="manage-bar__spacer"></span>
    </div>`
    : '';

  const unhideBar =
    manage && recoverableBooks.length
      ? `
    <div class="unhide-bar">
      <span class="unhide-bar__count">${hiddenBannerCount(recoverableBooks.length, lang)}</span>
      <div class="unhide-bar__chips">
        ${recoverableBooks
          .map(
            (b) => `
        <button type="button" class="unhide-bar__chip${deletedBooks[b.id] ? ' manage-action--restore' : ''}" data-action="${deletedBooks[b.id] ? 'hadith-restore-book' : 'hadith-unhide-book'}" data-book-id="${escapeHTML(b.id)}">
          ${icon(deletedBooks[b.id] ? 'refresh' : 'eye', { size: 13 })} ${escapeHTML(pickLocale(b.name, lang))}
        </button>`
          )
          .join('')}
      </div>
    </div>`
      : '';

  return `
  <section class="view view--hadith">
    <div class="view-header view-header--row">
      <h1 class="view__title">${t('hadith.title', lang)}</h1>
      ${viewMenuButton('hadith-grid', lang, { labelKey: 'viewMenu.hadith' })}
    </div>
    <p class="view__subtitle">${t('hadith.subtitle', lang, { n: hadithCount(total, lang) })}</p>

    ${manageBar}
    ${unhideBar}

    ${gridSearchBox(lang, state.activeParams?.q || '')}
    ${
      String(state.activeParams?.q || '').trim()
        ? renderGridSearch(state, lang, String(state.activeParams.q).trim())
        : `
    <div class="hadith-grid" data-roving role="group" aria-label="${t('hadith.title', lang)}">
      ${visibleBooks
        .map((book, i) => {
          const loaded = !!state.hadith.docs[book.id];
          const manageRow = manage
            ? `
          <div class="category-tile__manage">
            <button type="button" class="manage-seg__btn" data-action="hadith-book-move" data-book-id="${escapeHTML(book.id)}" data-dir="-1" ${i > 0 ? '' : 'disabled'} aria-label="${t('content.moveUp', lang)}" title="${t('content.moveUp', lang)}">${icon('chevronUp', { size: 14 })}</button>
            <button type="button" class="manage-seg__btn" data-action="hadith-book-move" data-book-id="${escapeHTML(book.id)}" data-dir="1" ${i < visibleBooks.length - 1 ? '' : 'disabled'} aria-label="${t('content.moveDown', lang)}" title="${t('content.moveDown', lang)}">${icon('chevronDown', { size: 14 })}</button>
            <button type="button" class="icon-btn icon-btn--sm" data-action="hadith-hide-book" data-book-id="${escapeHTML(book.id)}" aria-label="${t('content.hideSection', lang)}" title="${t('content.hideSection', lang)}">${icon('eyeOff', { size: 14 })}</button>
            <button type="button" class="icon-btn icon-btn--sm manage-action--danger" data-action="hadith-delete-book" data-book-id="${escapeHTML(book.id)}" aria-label="${t('editor.delete', lang)}" title="${t('editor.delete', lang)}">${icon('trash', { size: 14 })}</button>
          </div>`
            : '';
          return `
        <div class="category-tile-wrap">
        <a class="hadith-tile" data-roving-item href="${buildHash(VIEWS.HADITH, { id: book.id })}" data-action="navigate" data-view="${VIEWS.HADITH}" data-id="${escapeHTML(book.id)}">
          <div class="hadith-tile__head">
            <span class="hadith-tile__icon">${icon('mosque', { size: 20 })}</span>
            ${offlineBadge(book, lang, state)}
          </div>
          <span class="hadith-tile__name" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">${escapeHTML(pickLocale(book.name, lang))}</span>
          ${book.standing === 'sahih' ? `<span class="chip chip--grade chip--grade-sahih">${t('hadith.standingSahih', lang)}</span>` : ''}
          <span class="hadith-tile__author">${escapeHTML(pickLocale(book.author, lang))}</span>
          <span class="hadith-tile__blurb">${escapeHTML(pickLocale(book.blurb, lang))}</span>
          <span class="hadith-tile__count">${hadithCount(book.count, lang)} · ${chapterCount(
            book.sectionCount,
            lang
          )}${loaded ? ` · ${t('hadith.loaded', lang)}` : ''}${bookSizeText(book, state, lang) ? ` · ${bookSizeText(book, state, lang)}` : ''}</span>
        </a>
        ${bookDownloadHTML(state, lang, book)}
        ${manageRow}
        </div>`;
        })
        .join('')}
    </div>`
    }

    <p class="panel__subtext hadith-note">${t('hadith.sourceNote', lang)}</p>
  </section>`;
}

/* ------------------------------------------------------------------ */
/* Book reader                                                         */
/* ------------------------------------------------------------------ */

/**
 * (v5.10.1) collection grade guide: an honest one-screen explainer pinned
 * under the book header. The Two Sahihs carry the sahih-collection note;
 * every other book is labeled mixed by design (per-hadith grades need the
 * graded pipeline that has never shipped — tracked, never invented).
 * The four-grade vocabulary doubles as the legend for enriched grade
 * chips whenever graded files arrive.
 */
function gradeGuideRowsHTML(isSahihCollection, lang) {
  const grades = ['sahih', 'hasan', 'daif', 'mawdu'];
  return `
    <div class="disclosure__row">
      <dt class="disclosure__term">${t('hadith.grading', lang)}</dt>
      <dd class="disclosure__def">
        <p class="panel__subtext">${t(isSahihCollection ? 'hadith.standingNote' : 'hadith.mixedNote', lang)}</p>
        <div class="hadith-grade-guide__list">
          ${grades
            .map(
              (g) => `
            <div class="hadith-grade-guide__row">
              <span class="chip chip--grade chip--grade-${g}">${t(`hadith.grade.${g}Short`, lang)}</span>
              <span>${t(`hadith.grade.${g}`, lang)}</span>
            </div>`
            )
            .join('')}
        </div>
      </dd>
    </div>`;
}

function sectionChipRow(doc, active, lang, bookmarkCount = 0) {
  const activeSection = doc.sections.find((s) => String(s.id) === String(active));
  const activeLabel =
    active === 'bookmarked'
      ? `${t('hadith.bookmarked', lang)}${bookmarkCount ? ` · ${digits(bookmarkCount, lang)}` : ''}`
      : activeSection
        ? `${escapeHTML(sectionLabel(activeSection.name, lang))} · ${digits(activeSection.count, lang)}`
        : t('hadith.allChapters', lang);
  const buttons = [
    `<button type="button" class="hadith-contents__row${active === 'all' ? ' is-active' : ''}" data-action="hadith-section" data-id="all" aria-pressed="${active === 'all'}">
      <span>${t('hadith.allChapters', lang)}</span><span class="hadith-contents__count">${digits(doc.hadiths.length, lang)}</span>
    </button>`,
    `<button type="button" class="hadith-contents__row${active === 'bookmarked' ? ' is-active' : ''}" data-action="hadith-section" data-id="bookmarked" aria-pressed="${active === 'bookmarked'}">
      <span>${icon('bookmark', { size: 13 })} ${t('hadith.bookmarked', lang)}</span><span class="hadith-contents__count">${digits(bookmarkCount, lang)}</span>
    </button>`,
    ...doc.sections.map(
      (s) => `
      <button type="button" class="hadith-contents__row${active === s.id ? ' is-active' : ''}" data-action="hadith-section" data-id="${escapeHTML(s.id)}" aria-pressed="${active === s.id}">
        <span>${escapeHTML(sectionLabel(s.name, lang))}</span><span class="hadith-contents__count">${digits(s.count, lang)}</span>
      </button>`
    ),
  ];
  return `
    <details class="hadith-contents">
      <summary class="disclosure__summary">
        <span class="hadith-contents__label">${t('hadith.contents', lang)}</span>
        <span class="hadith-contents__current" dir="auto">${escapeHTML(activeLabel)}</span>
      </summary>
      <div class="hadith-contents__list" role="list">${buttons.join('')}</div>
    </details>`;
}

function pagerHTML(page, total, filteredCount, from, to, lang) {
  // (U7) chrome mirrors by UI language — the old hardcoded LTR pair pointed
  // backwards for Arabic readers. UX-4 does not apply: this pager walks hadith
  // results, which are the interface's sequence, not the mushaf's.
  const prevIcon = isRTL(lang) ? 'chevronRight' : 'chevronLeft';
  const nextIcon = isRTL(lang) ? 'chevronLeft' : 'chevronRight';
  return `
  <div class="hadith-pager" dir="ltr">
    <button type="button" class="btn btn--secondary btn--sm" data-action="hadith-page-prev" ${page <= 1 ? 'disabled' : ''}>${icon(prevIcon, { size: 14 })} ${t('common.prev', lang)}</button>
    <span class="hadith-pager__status">${t('hadith.pageStatus', lang, { from: digits(from, lang), to: digits(to, lang), total: digits(filteredCount, lang), p: digits(page, lang), pages: digits(total, lang) })}</span>
    <button type="button" class="btn btn--secondary btn--sm" data-action="hadith-page-next" ${page >= total ? 'disabled' : ''}>${t('common.next', lang)} ${icon(nextIcon, { size: 14 })}</button>
  </div>`;
}

function renderBookReader(state, lang) {
  const bookId = String(state.activeParams.id || '');
  const bookMeta = (state.hadith.index?.books || []).find((b) => b.id === bookId);
  const doc = state.hadith.docs[bookId];
  const failed = state.hadith.errors?.[bookId];

  const bookName = pickLocale(bookMeta?.name ?? doc?.name ?? { en: bookId }, lang);
  const bookAuthor = bookMeta?.author ?? doc?.author;
  const bookBlurb = bookMeta?.blurb ?? doc?.blurb;
  const bookDetails = `
    <details class="disclosure card__disclosure hadith-book-details">
      <summary class="disclosure__summary">${t('hadith.bookDetails', lang)}</summary>
      <dl class="disclosure__list">
        ${bookAuthor ? `<div class="disclosure__row"><dt class="disclosure__term">${t('hadith.author', lang)}</dt><dd class="disclosure__def">${escapeHTML(pickLocale(bookAuthor, lang))}</dd></div>` : ''}
        ${bookBlurb ? `<div class="disclosure__row"><dt class="disclosure__term">${t('hadith.aboutBook', lang)}</dt><dd class="disclosure__def">${escapeHTML(pickLocale(bookBlurb, lang))}</dd></div>` : ''}
        ${
          bookMeta
            ? `<div class="disclosure__row"><dt class="disclosure__term">${t('hadith.coverage', lang)}</dt><dd class="disclosure__def">${escapeHTML(
                `${hadithUnitCount(bookMeta.count, lang)} · ${chapterCount(bookMeta.sectionCount, lang)}`
              )}</dd></div>`
            : ''
        }
        <div class="disclosure__row"><dt class="disclosure__term">${t('hadith.sourceLabel', lang)}</dt><dd class="disclosure__def">${escapeHTML(t('hadith.sourceProvenance', lang))}</dd></div>
        ${bookMeta ? gradeGuideRowsHTML(bookMeta.standing === 'sahih', lang) : ''}
      </dl>
    </details>`;

  // (v5.17.370) The two forties carry an English translation whose source this
  // repository cannot name. The label is one quiet line at the top of the
  // collection, not a qualifier on each of the 82 cards: a reader meets it where
  // he learns what he is about to read, and it says something about our records
  // rather than about the text. The six collections carry no English at all, so
  // they carry no line.
  const UNSOURCED_TRANSLATION_BOOKS = new Set(['nawawi', 'qudsi']);
  const translationProvenance = UNSOURCED_TRANSLATION_BOOKS.has(bookId)
    ? `<p class="empty-hint hadith-provenance">${escapeHTML(t('hadith.translationProvenance', lang))}</p>`
    : '';

  const header = `
    <header class="view-header">
      <a class="back-link" href="${buildHash(VIEWS.HADITH)}" data-action="navigate" data-view="${VIEWS.HADITH}">${icon(isRTL(lang) ? 'chevronRight' : 'chevronLeft', { size: 18 })} ${t('hadith.title', lang)}</a>
      <div class="view-header--row">
        <h1 class="view__title" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">${escapeHTML(bookName)}</h1>
        ${bookMeta?.standing === 'sahih' ? `<span class="chip chip--grade chip--grade-sahih">${t('hadith.standingSahih', lang)}</span>` : ''}
        ${viewMenuButton('hadith-book', lang, { labelKey: 'viewMenu.hadithBook' })}
      </div>
      ${bookMeta ? offlineBookLine(state, lang, bookMeta) : ''}
    </header>`;

  if (!doc) {
    // Unknown book id (deep link typo / stale bookmark) is not a network
    // failure: when the catalog is loaded and has no such id, say so
    // instead of the "check your connection" retry copy.
    const catalog = state.hadith.index?.books || null;
    const unknownBook = Array.isArray(catalog) && !catalog.some((b) => b.id === bookId);
    if (unknownBook) {
      return `
      <section class="view view--hadith-book">
        ${header}
        <div class="panel hadith-loading">
          <p class="empty-hint">${t('hadith.unknownBook', lang)}</p>
          <a class="btn btn--secondary btn--sm" href="${buildHash(VIEWS.HADITH)}" data-action="navigate" data-view="${VIEWS.HADITH}">${t('hadith.backToLibrary', lang)}</a>
        </div>
      </section>`;
    }
    return `
    <section class="view view--hadith-book">
      ${header}
      <div class="panel hadith-loading">
        ${
          failed
            ? `<p class="empty-hint">${t('hadith.loadFailed', lang)}</p>
        <button type="button" class="btn btn--secondary btn--sm" data-action="hadith-retry" data-id="${escapeHTML(bookId)}">${t('common.retry', lang)}</button>`
            : bookLoadingHTML(state, lang, bookMeta, bookName)
        }
      </div>
    </section>`;
  }

  const view = state.hadith.bookView || { query: '', section: 'all', page: 1 };
  // Deep link ?n=<number>: app.js resolved its page + stamped consumedN via
  // HADITH_VIEW_SET. The highlight is "sticky for that link" — it stays
  // while the reader is on that book, and clears when the pager/chapters
  // move you (view state resets per book and on fresh navigations).
  const deepN = state.activeParams.n != null ? Number(state.activeParams.n) : null;
  const deepTarget =
    deepN != null && Number.isFinite(deepN) && String(view.consumedN ?? '') === String(deepN)
      ? deepN
      : null;
  // (v5.2.69) a followed ?n= link whose number exists in NO hadith of this
  // book (typo / renumbered edition) says so instead of landing silently
  // with nothing highlighted. Checked against the raw doc, not the
  // filtered list — a merely-hidden hadith still exists.
  const deepMissed =
    deepTarget != null && Array.isArray(doc.hadiths)
      ? !doc.hadiths.some((h) => Number(h.n) === deepTarget)
      : false;

  const filteredAll = filterHadiths(doc, {
    query: view.query,
    // (v5.2.0) the bookmarks pseudo-section is resolved here, in the view:
    // services/hadith.js only knows real chapter ids.
    section: view.section === 'bookmarked' ? 'all' : view.section,
  });
  // (v5.0.0) hidden individual hadiths never render (manage mode still
  // hides them — the unhide bar below is the recovery point, same as azkar).
  const prefs = contentPrefsOf(state).hadithPrefs || {};
  const manage = !!state.ui?.contentManage;
  const hiddenHadiths = prefs.hiddenHadiths || {};
  const hiddenInBook = Object.keys(hiddenHadiths).filter(
    (k) => hiddenHadiths[k] && k.startsWith(`${bookId}:`)
  );
  const bookmarks = new Set(
    (state.hadithBookmarks || []).filter((k) => k.startsWith(`${bookId}:`))
  );
  const bookmarkCount = bookmarks.size;
  const filteredBase = manage
    ? filteredAll
    : filteredAll.filter((h) => !hiddenHadiths[`${bookId}:${h.n}`]);
  const filtered =
    view.section === 'bookmarked'
      ? filteredBase.filter((h) => bookmarks.has(`${bookId}:${h.n}`))
      : filteredBase;
  const page = clampPage(view.page, filtered);
  const pages = pageCount(filtered);
  const from = filtered.length ? (page - 1) * HADITH_PAGE_SIZE + 1 : 0;
  const to = Math.min(page * HADITH_PAGE_SIZE, filtered.length);
  const sectionNames = new Map(doc.sections.map((s) => [s.id, sectionLabel(s.name, lang)]));

  const recoveryQuery = String(view.recoveryQuery || '');
  const recoveryTerms = normalizeSearch(recoveryQuery).split(' ').filter(Boolean);
  const recoveryDocs = new Map(doc.hadiths.map((h) => [String(h.n), h]));
  const recoveryRows = hiddenInBook.filter((k) => {
    const n = k.slice(bookId.length + 1);
    const h = recoveryDocs.get(n);
    const hay = normalizeSearch(`${n} ${h?.ar || ''} ${h?.en || ''}`);
    return recoveryTerms.every((term) => hay.includes(term));
  });
  const recoveryLimit = Math.max(40, Number(view.recoveryLimit) || 40);
  const recoveryShown = Math.min(recoveryRows.length, recoveryLimit);
  const unhideBar =
    manage && hiddenInBook.length
      ? `
    <div class="unhide-bar">
      <span class="unhide-bar__count">${t('content.hiddenCount', lang, { n: itemCount(hiddenInBook.length, lang) })}</span>
      <label class="field">${t('list.filterHidden', lang)}<input id="hadith-recovery-filter" type="search" class="input" data-bind="hadith-recovery-filter" value="${escapeHTML(recoveryQuery)}" aria-label="${t('list.filterHidden', lang)}" /></label>
      <span class="unhide-bar__count" data-recovery-count>${t('list.shown', lang, { n: digits(recoveryShown, lang), total: digits(recoveryRows.length, lang) })}</span>
      <div class="unhide-bar__chips">
        ${recoveryRows
          .slice(0, recoveryLimit)
          .map(
            (k) => `
        <button type="button" class="unhide-bar__chip" data-action="hadith-unhide-item" data-key="${escapeHTML(k)}">
          ${icon('eye', { size: 13 })} #${escapeHTML(k.split(':')[1])}
        </button>`
          )
          .join('')}
        ${!recoveryRows.length ? `<span class="empty-hint">${t('list.noMatches', lang)}</span>` : ''}
        ${recoveryRows.length > recoveryLimit ? `<button type="button" class="btn btn--secondary btn--sm" data-action="hadith-recovery-more">${t('list.more', lang)}</button>` : ''}
      </div>
    </div>`
      : '';

  const notes = state.hadithNotes || {};
  const memRecords = state.hadithMemRecords || {};
  const memKey = state.hadith.bookView?.memorizeKey || null;
  const memRevealed = state.hadith.bookView?.memorizeRevealed === true;
  const cards = filtered
    .slice((page - 1) * HADITH_PAGE_SIZE, page * HADITH_PAGE_SIZE)
    .map((h) => {
      const key = `${bookId}:${h.n}`;
      return hadithCardHTML(h, {
        lang,
        bookName,
        sectionName: sectionNames.get(h.b) || '',
        isTarget: deepTarget != null && Number(h.n) === deepTarget,
        showTranslation: state.settings.showTranslation,
        showArabic: state.settings.showHadithArabic !== false,
        manageable: manage,
        bookId,
        bookmarked: bookmarks.has(key),
        note: notes[key] || '',
        memorizing: memKey === key,
        memRevealed: memKey === key && memRevealed,
        memDue: memRecords[key]?.due || '',
        highlight: String(view.query || '').split(/\s+/),
      });
    })
    .join('');

  return `
  <section class="view view--hadith-book">
    ${revealFailedNoticeHTML(lang, 'hadith')}
    ${header}
    ${translationProvenance}
    ${bookDetails}
    ${deepMissed ? `<div class="panel"><p class="empty-hint" role="status">${t('hadith.unknownNumber', lang, { n: deepTarget })}</p></div>` : ''}

    <div class="hadith-controls">
      <input
        type="search"
        class="search-bar__input"
        data-bind="hadith-query"
        value="${escapeHTML(view.query)}"
        placeholder="${t('hadith.searchBook', lang)}"
        aria-label="${t('hadith.searchBook', lang)}"
      />
      <form class="hadith-jump" data-form="hadith-jump" dir="ltr">
        <input type="number" min="1" class="hadith-jump__input" placeholder="${t('hadith.jumpPlaceholder', lang)}" aria-label="${t('hadith.jump', lang)}" />
        <button type="submit" class="btn btn--secondary btn--sm">${t('hadith.jump', lang)}</button>
      </form>
    </div>

    ${sectionChipRow(doc, view.section, lang, bookmarkCount)}

    ${unhideBar}

    ${
      filtered.length
        ? `
    <div class="card-list hadith-list">
      ${cards}
    </div>
    ${pagerHTML(page, pages, filtered.length, from, to, lang)}`
        : `
    <p class="empty-hint">${t('hadith.noResults', lang)}</p>`
    }
  </section>`;
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export function renderHadith(state) {
  const lang = state.settings.language;
  return state.activeParams?.id ? renderBookReader(state, lang) : renderBookGrid(state, lang);
}
