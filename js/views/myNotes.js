/**
 * views/myNotes.js — (v5.17.192, C23) the "My notes" list: every private
 * per-ayah note the reader has written from the study rail, in corpus
 * order, each linking back to its ayah in the classic reader.
 *
 * Notes are LOCAL ONLY (the C23 contract): never uploaded, never shared,
 * no fiqh claims — just the reader's own reflections next to the ayah
 * they belong to. The list renders from state.ayahNotes alone; surah
 * names come from already-loaded meta when present and degrade to the
 * bare "surah:ayah" ref when not (offline honesty, no fetch gate).
 */
import { t } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { escapeHTML, pickLocale } from '../core/utils.js';
import { buildHash } from '../core/router.js';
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
  const books = state?.hadith?.index?.books || [];
  const hadiths = hadithNoteRows(state).map((r) => {
    const book = books.find((b) => b.id === r.bookId);
    const name = book ? pickLocale(book.name || { en: r.bookId }, lang) : r.bookId;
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

export function renderMyNotes(state) {
  const lang = state?.settings?.language || 'en';
  const rows = myNotesRows(state);
  return `
  <section class="view view--my-notes">
    <h1 class="view__title">${escapeHTML(t('notes.title', lang))}</h1>
    <p class="view__subtitle">${escapeHTML(t('notes.subtitle', lang))}</p>
    ${
      rows.length
        ? `<p class="view__meta" role="status">${escapeHTML(t(rows.length === 1 ? 'notes.countOne' : 'notes.count', lang, { n: rows.length }))}</p>
    <ul class="my-notes__list">
      ${rows.map((row) => noteRow(state, lang, row)).join('')}
    </ul>`
        : emptyStateHTML({
            iconName: 'edit',
            title: t('notes.emptyTitle', lang),
            hint: t('notes.emptyHint', lang),
          })
    }
  </section>`;
}
