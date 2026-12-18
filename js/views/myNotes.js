/**
 * views/myNotes.js — (v5.17.192, C23) the "My notes" list: every private
 * per-ayah note the reader has written from the study rail, in corpus
 * order, each linking back to its ayah in the classic reader. (v5.17.237,
 * C43) it also lists hadith notes, read through the same hadithNoteRows()
 * the palette and the writing export use, so the page cannot drift from
 * them.
 *
 * Notes are LOCAL ONLY (the C23 contract): never uploaded, never shared,
 * no fiqh claims — just the reader's own reflections next to the ayah
 * they belong to. The list renders from state.ayahNotes alone; surah
 * names come from already-loaded meta when present and degrade to the
 * bare "surah:ayah" ref when not (offline honesty, no fetch gate).
 */
import { t } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { escapeHTML, pickLocale, normalizeSearch } from '../core/utils.js';
import { buildHash } from '../core/router.js';
import { noteCount } from '../core/i18n/plural.js';
import { VIEWS } from '../core/config.js';
import { emptyStateHTML } from '../ui/emptyState.js';

/** Sorted [key, surah, ayah, text] rows; malformed keys never render. */
export function myNotesRows(state) {
  const notes = state?.ayahNotes || {};
  const rows = [];
  for (const k of Object.keys(notes)) {
    const m = /^(\d{1,3}):(\d{1,3})$/.exec(k);
    if (!m) continue;
    const s = Number(m[1]);
    const a = Number(m[2]);
    if (!(s >= 1 && s <= 114 && a >= 1 && a <= 286)) continue;
    const text = typeof notes[k] === 'string' ? notes[k] : '';
    if (!text.trim()) continue;
    rows.push([`${s}:${a}`, s, a, text]);
  }
  rows.sort((x, y) => x[1] - y[1] || x[2] - y[2]);
  return rows;
}

/**
 * (v5.17.218, C34) Sorted { bookId, n, key, text } hadith-note rows. Same
 * key shape the restore sanitizer and the writing export accept; a
 * malformed key or blank text never renders.
 */
export function hadithNoteRows(state) {
  const notes = state?.hadithNotes || {};
  const rows = [];
  for (const k of Object.keys(notes)) {
    const m = /^([A-Za-z0-9_-]{1,40}):(\d{1,6})$/.exec(k);
    if (!m) continue;
    const text = typeof notes[k] === 'string' ? notes[k] : '';
    if (!text.trim()) continue;
    rows.push({ bookId: m[1], n: Number(m[2]), key: k, text });
  }
  rows.sort((a, b) => (a.bookId < b.bookId ? -1 : a.bookId > b.bookId ? 1 : a.n - b.n));
  return rows;
}

/**
 * (v5.17.218, C34) palette entries for the reader's own notes: ayah notes
 * first, then hadith notes, each { text, sub, kind, ..., query }. `sub` is
 * "Surah · s:a" or "Book · #n" (bare key when the name is not loaded).
 */
export function ownNoteEntries(state, lang, query) {
  const ayahs = myNotesRows(state).map(([key, s, a, text]) => ({
    text,
    sub: `${surahName(state, s)} · ${key}`.replace(/^ · /, ''),
    kind: 'ayah',
    s,
    a,
    query,
  }));
  const hadiths = hadithNoteRows(state).map((r) => {
    const name = hadithBookName(state, r.bookId, lang);
    return {
      text: r.text,
      sub: `${name} · #${r.n}`,
      kind: 'hadith',
      bookId: r.bookId,
      n: r.n,
      query,
    };
  });
  return [...ayahs, ...hadiths];
}

/** Book name for a hadith note ref; the bare book id when the index is absent. */
export function hadithBookName(state, bookId, lang) {
  const books = state?.hadith?.index?.books || [];
  const book = books.find((b) => b.id === bookId);
  return book ? pickLocale(book.name || { en: bookId }, lang) : bookId;
}

export function surahName(state, n) {
  const meta = state?.quran?.meta?.surahs?.find((s) => s.number === Number(n));
  const lang = state?.settings?.language || 'en';
  return meta
    ? pickLocale({ en: meta.nameTransliteration || meta.nameEn, ar: meta.nameAr }, lang)
    : '';
}

function noteRow(state, lang, [key, surah, ayah, text]) {
  const name = surahName(state, surah);
  const href = buildHash(VIEWS.QURAN, { id: surah, ay: String(ayah) });
  return `
  <li class="my-notes__row" data-note-key="${escapeHTML(key)}">
    <div class="my-notes__ref">
      <a class="my-notes__open" href="${href}" data-action="navigate" data-view="${VIEWS.QURAN}" data-id="${surah}" data-ay="${ayah}">
        ${name ? `<span class="my-notes__surah">${escapeHTML(name)}</span>` : ''}
        <span class="my-notes__key" dir="ltr">${escapeHTML(key)}</span>
      </a>
      <button type="button" class="icon-btn icon-btn--sm" data-action="ayah-note-open" data-surah="${surah}" data-ayah="${ayah}" aria-label="${escapeHTML(t('notes.edit', lang))}" title="${escapeHTML(t('notes.edit', lang))}">
        ${icon('edit', { size: 15 })}
      </button>
    </div>
    <p class="my-notes__text" dir="auto">${escapeHTML(text)}</p>
  </li>`;
}

function hadithNoteRow(state, lang, row) {
  const name = hadithBookName(state, row.bookId, lang);
  const href = buildHash(VIEWS.HADITH, { id: row.bookId, n: String(row.n) });
  return `
  <li class="my-notes__row" data-note-key="${escapeHTML(row.key)}" data-note-kind="hadith">
    <div class="my-notes__ref">
      <a class="my-notes__open" href="${href}" data-action="navigate" data-view="${VIEWS.HADITH}" data-id="${escapeHTML(row.bookId)}" data-n="${row.n}">
        <span class="my-notes__surah">${escapeHTML(name)}</span>
        <span class="my-notes__key" dir="ltr">#${row.n}</span>
      </a>
      <button type="button" class="icon-btn icon-btn--sm" data-action="hadith-note-open" data-book-id="${escapeHTML(row.bookId)}" data-n="${row.n}" aria-label="${escapeHTML(t('notes.edit', lang))}" title="${escapeHTML(t('notes.edit', lang))}">
        ${icon('edit', { size: 15 })}
      </button>
    </div>
    <p class="my-notes__text" dir="auto">${escapeHTML(row.text)}</p>
  </li>`;
}

/**
 * (C61) The app's one matcher, reused: `normalizeSearch` folds diacritics and
 * alef/ya/ta-marbuta variants, and the compact form lets a spaced query match
 * a word whose apostrophe normalized to a space - the same trick the palette
 * uses for "quran" against "Qur'an". Matching a note means its text OR its
 * reference line (surah name and key, or book name and number), so typing
 * "baqarah" finds the note and so does typing "2:255".
 */
export function noteMatches(haystack, query) {
  const terms = normalizeSearch(query).split(' ').filter(Boolean);
  if (!terms.length) return true;
  const hay = normalizeSearch(haystack);
  const flat = hay.replace(/ /g, '');
  return terms.every((term) => hay.includes(term) || flat.includes(term.replace(/ /g, '')));
}

/** The reference line a note is matched on, without the markup. */
function ayahNoteRef(state, _lang, [key, s]) {
  const name = surahName(state, s);
  return `${name} · ${key}`.replace(/^ · /, '');
}

function hadithNoteRef(state, lang, row) {
  return `${hadithBookName(state, row.bookId, lang)} · #${row.n}`;
}

function searchBarHTML(lang, query) {
  return `
    <div class="search-bar${query ? ' search-bar--clearable' : ''}">
      <span class="search-bar__icon" aria-hidden="true">${icon('search', { size: 18 })}</span>
      <input type="search" class="search-bar__input" id="notes-search-input"
        placeholder="${escapeHTML(t('notes.searchPh', lang))}" aria-label="${escapeHTML(t('notes.searchPh', lang))}" value="${escapeHTML(query)}"
        data-bind="notes-search" autocomplete="off" />
      ${
        query
          ? `<button type="button" class="search-bar__clear" data-action="notes-search-clear" aria-label="${escapeHTML(t('notes.clearSearch', lang))}" title="${escapeHTML(t('notes.clearSearch', lang))}">${icon('close', { size: 16 })}</button>`
          : ''
      }
    </div>`;
}

export function renderMyNotes(state, { storageFault = null } = {}) {
  const lang = state?.settings?.language || 'en';
  // (v5.17.239, B127) the disk holds notes written by a newer version of the
  // app. This page is exactly where a reader would look for them, so it says
  // what happened instead of showing the empty state — "No notes yet" would be
  // a lie about notes that exist and cannot be read. No add affordance either:
  // nothing typed here could be saved.
  const readOnly = storageFault?.cause === 'future';
  const allAyahRows = readOnly ? [] : myNotesRows(state);
  const allHadithRows = readOnly ? [] : hadithNoteRows(state);
  const total = allAyahRows.length + allHadithRows.length;
  // (C61) the filter is transient view state, and it never becomes a URL param.
  const query = readOnly ? '' : String(state?.ui?.notesQuery || '');
  const filtering = query.trim().length > 0;
  const rows = filtering
    ? allAyahRows.filter((row) => noteMatches(`${row[3]} ${ayahNoteRef(state, lang, row)}`, query))
    : allAyahRows;
  const hadithRows = filtering
    ? allHadithRows.filter((row) =>
        noteMatches(`${row.text} ${hadithNoteRef(state, lang, row)}`, query)
      )
    : allHadithRows;
  const shown = rows.length + hadithRows.length;
  return `
  <section class="view view--my-notes">
    <h1 class="view__title">${escapeHTML(t(readOnly ? 'notes.futureTitle' : 'notes.title', lang))}</h1>
    <p class="view__subtitle">${escapeHTML(t(readOnly ? 'notes.futureHint' : 'notes.subtitle', lang))}</p>
    ${
      readOnly
        ? ''
        : total
          ? `${searchBarHTML(lang, query)}
    ${
      filtering
        ? `<p class="view__meta" role="status">${escapeHTML(t('notes.count', lang, { n: noteCount(shown, lang) }))}</p>`
        : `<p class="view__meta" role="status">${escapeHTML(t('notes.count', lang, { n: noteCount(total, lang) }))}</p>`
    }
    ${
      filtering && shown === 0
        ? emptyStateHTML({
            iconName: 'search',
            title: t('notes.noMatchTitle', lang),
            hint: t('notes.noMatchHint', lang),
          }) +
          `<div class="my-notes__clear"><button type="button" class="btn btn--secondary btn--sm" data-action="notes-search-clear">${escapeHTML(t('notes.clearSearch', lang))}</button></div>`
        : `<ul class="my-notes__list">
      ${rows.map((row) => noteRow(state, lang, row)).join('')}${hadithRows.map((row) => hadithNoteRow(state, lang, row)).join('')}
    </ul>`
    }`
          : emptyStateHTML({
              iconName: 'edit',
              title: t('notes.emptyTitle', lang),
              hint: t('notes.emptyHint', lang),
            })
    }
  </section>`;
}
