/**
 * views/palette.js — command palette ("search all things", Spotlight-style).
 *
 * One overlay to reach everything: navigation destinations, surahs by
 * name/number, Quran ayahs, adhkar/duas, reciters, hadith books, and a few
 * global actions — grouped, keyboard-navigable (↑↓ + Enter + Esc), with
 * <mark> highlights on literal matches. Pure string builders over injected
 * data (no store reads here); the app layer (app/palette.js) wires the
 * overlay, shortcut, and live updates.
 */
import {
  escapeHTML,
  normalizeSearch,
  highlightMatch,
  toEasternArabicNumerals,
} from '../core/utils.js';
import { buildHash } from '../core/router.js';
import { VIEWS } from '../core/config.js';
import { icon } from '../core/icons.js';
import { t } from '../core/i18n.js';
import { search as searchLibrary, searchSurahs } from '../domain/search.js';
import { searchQuran } from '../domain/quranSearch.js';
import { searchReciters } from '../services/audioCatalog.js';
import { SETTINGS_SECTIONS, settingsSlugForSection } from './settings.js';
import { contentTitleFor } from '../domain/localeContent.js';
import { hasPendingScholarlyReview } from '../domain/contentLens.js';
import { digits } from '../core/i18n/plural.js';

/** Navigation destinations searchable from the palette.
 * (IA-7) resolved through the sections in js/core/config/nav.js: HOME is
 * the Today landing and LIBRARY is the Azkar section entry, so the palette
 * offers both — Home for today, Azkar for the browser. SEARCH keeps its
 * destination row: the search view is doorless-by-design and the palette
 * IS its door. */
const NAV_TARGETS = [
  { view: VIEWS.HOME, icon: 'home', label: 'nav.home' },
  { view: VIEWS.LIBRARY, icon: 'book', label: 'nav.azkar' },
  { view: VIEWS.QURAN, icon: 'quran', label: 'nav.quran' },
  { view: VIEWS.HADITH, icon: 'mosque', label: 'nav.hadith' },
  { view: VIEWS.SEARCH, icon: 'search', label: 'nav.search' },
  { view: VIEWS.AUDIO, icon: 'volume', label: 'nav.audio' },
  { view: VIEWS.TASBIH, icon: 'tasbih', label: 'nav.tasbih' },
  { view: VIEWS.PRAYER, icon: 'prayer-rug', label: 'nav.prayer' },
  { view: VIEWS.QIBLA, icon: 'compass', label: 'nav.qibla' },
  { view: VIEWS.CALENDAR, icon: 'calendar', label: 'nav.calendar' },
  { view: VIEWS.FAVORITES, icon: 'heart', label: 'nav.favorites' },
  { view: VIEWS.SETTINGS, icon: 'settings', label: 'nav.settings' },
  // (v5.14.0, V9) orphan views: every leaf reachable only by deep-link
  // joins the palette via its existing title.* label — no new i18n keys,
  // no chrome change; the palette is the all-access launcher by design.
  { view: VIEWS.MOOD, icon: 'hands', label: 'title.mood' },
  { view: VIEWS.FOCUS, icon: 'eye', label: 'title.focus' },
  // (v5.17.23) The tajweed course was three taps deep: mushaf, then the
  // action sheet, then Settings, then Study aids. It is a flagship surface
  // and the palette is the all-access launcher.
  { view: VIEWS.TAJWEED_COURSE, icon: 'sparkle', label: 'tajweedCourse.title' },
  { view: VIEWS.QUIZ, icon: 'star', label: 'title.quiz' },
  { view: VIEWS.ROOTS, icon: 'list', label: 'title.roots' },
  { view: VIEWS.MUTASHABIHAT, icon: 'copy', label: 'title.mutashabihat' },
  { view: VIEWS.JOURNAL, icon: 'book', label: 'title.journal' },
  { view: VIEWS.MY_NOTES, icon: 'edit', label: 'title.my-notes' },
  { view: VIEWS.CERTIFICATE, icon: 'shield', label: 'title.certificate' },
  { view: VIEWS.AMBIENT, icon: 'rayah', label: 'title.ambient' },
  { view: VIEWS.EDITOR, icon: 'edit', label: 'title.editor' },
];

/** Global actions offered from the palette. */
const PALETTE_ACTIONS = [
  { action: 'quick-theme-toggle', icon: 'star', label: 'a11y.themeToggle' },
  { action: 'quiz-start', icon: 'star', label: 'quiz.start' },
];

/**
 * (v5.17.238, C44) One-line excerpt centred on the first matching term.
 *
 * The journal group used to show `text.slice(0, 100)`, so a match past the
 * first line and a half landed in a row that displayed no mark at all: the
 * palette said there was a result and then showed text with nothing matching
 * in it. The excerpt keeps the same ~100-character budget, so the row does not
 * grow, but spends it around the match instead of at the start.
 *
 * Finding the match needs the same folding the palette searched with, and that
 * is why there is a character map here rather than a plain `indexOf`:
 * `normalizeArabic()` folds diacritics away AND maps letters (ة→ه, ى→ي, أ→ا),
 * so an Arabic note almost never contains the normalized term literally. The
 * map walks the note once, records which raw index each folded character came
 * from, and maps the match back to real offsets.
 *
 * Falls back to the head of the note when no term is found even after folding.
 */
const EXCERPT_DELETE = /[\u064B-\u0652\u0670\u0640]/;
const EXCERPT_FOLD = {
  '\u0622': '\u0627',
  '\u0623': '\u0627',
  '\u0625': '\u0627',
  '\u0671': '\u0627',
  '\u0629': '\u0647',
  '\u0649': '\u064A',
  '\u0624': '\u0648',
  '\u0626': '\u064A',
};

/** Fold a note the way the palette searches it, keeping raw offsets. */
function foldWithOffsets(source) {
  let folded = '';
  const offsets = [];
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (EXCERPT_DELETE.test(ch)) continue;
    for (const out of (EXCERPT_FOLD[ch] || ch).toLowerCase()) {
      folded += out;
      offsets.push(i);
    }
  }
  return { folded, offsets };
}

export function excerptAround(text, terms, budget = 100) {
  const source = String(text ?? '');
  if (source.length <= budget) return source;
  const head = `${source.slice(0, budget)}…`;
  // Fold the terms too, not only the note: the palette passes terms that
  // normalizeSearch() already folded, and folding them again is a no-op, but a
  // caller that passes the words as typed gets the same answer either way.
  const needles = (terms || [])
    .map((term) => foldWithOffsets(String(term ?? '').trim()).folded)
    .filter((term, i, all) => term && all.indexOf(term) === i);
  if (!needles.length) return head;
  const { folded, offsets } = foldWithOffsets(source);
  let at = -1;
  let length = 0;
  for (const needle of needles) {
    const found = folded.indexOf(needle);
    if (found === -1) continue;
    if (at === -1 || found < at) {
      at = found;
      length = needle.length;
    }
  }
  if (at === -1) return head;
  const matchStart = offsets[at];
  const matchEnd = offsets[at + length - 1] + 1;
  // Already visible in the head of the note: keep the familiar shape.
  if (matchEnd <= budget) return head;
  let start = Math.max(0, matchStart - 30);
  let end = Math.min(source.length, start + budget);
  if (end < matchEnd) end = Math.min(source.length, matchEnd);
  if (start > 0) {
    const space = source.indexOf(' ', start);
    if (space !== -1 && space < matchStart) start = space + 1;
  }
  if (end < source.length) {
    const space = source.lastIndexOf(' ', end);
    if (space > matchEnd) end = space;
  }
  const prefix = start > 0 ? '…' : '';
  const suffix = end < source.length ? '…' : '';
  return `${prefix}${source.slice(start, end).trim()}${suffix}`;
}

/**
 * (v5.17.245, C47) Parse a typed Quran reference out of the palette query.
 *
 * The palette is the app's universal jump box, and it could not take the one
 * thing a reader most often types: `2:255` matched nothing, because
 * normalizeSearch() turns the colon into a space, and neither the surah
 * matcher nor the ayah index can use "2" and "255" together.
 *
 * Accepted forms (Arabic-Indic digits included): `2:255`, `2.255`, `2 255`,
 * `surah 2 ayah 255`. The whole query must be the reference - `2 255 tafsir`
 * is a search, not a jump - so this never fires on a longer query.
 *
 * Validation uses the surah meta the palette already carries
 * (`state.quran.meta.surahs`, with `ayahCount`). Two deliberate rules:
 *   - an impossible reference (surah outside 1..114, ayah above that surah's
 *     count) returns null, so the row is not offered and today's absence line
 *     is untouched;
 *   - when the meta is not loaded the row is STILL offered. Three reasons, all
 *     of them load-bearing: without the meta we cannot know the ayah bound, so
 *     there is nothing to check the number against; refusing would break the
 *     feature for the first seconds of every session, which is exactly when a
 *     deep link is most likely to be followed; and the Quran view already has
 *     an honest answer for a reference it cannot serve, so a wrong number ends
 *     in that view's not-found state rather than in a silent refusal here.
 *     The row also claims no more than it knows: it names the reference, never
 *     "verse found".
 *
 * Returns `{ surah, ayah, name }` (name empty when the meta is absent), or
 * null. The copy built from it names the reference only - never Quran text.
 */
const ARABIC_INDIC = /[\u0660-\u0669\u06F0-\u06F9]/g;
const REFERENCE_PAIRS = [/^(\d{1,3})\s*[:.\u066A\u060C]\s*(\d{1,3})$/, /^(\d{1,3})\s+(\d{1,3})$/];
const REFERENCE_WORDS = /^surah\s+(\d{1,3})\s*(?:[:.]|,)?\s*(?:ayah|aya|verse)\s+(\d{1,3})$/i;

function westernDigits(text) {
  return String(text ?? '').replace(ARABIC_INDIC, (d) => {
    const code = d.codePointAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

export function parseReference(query, metaSurahs, lang = 'en') {
  const raw = westernDigits(String(query ?? '')).trim();
  if (!raw) return null;
  let match = REFERENCE_WORDS.exec(raw);
  if (!match) {
    for (const form of REFERENCE_PAIRS) {
      match = form.exec(raw);
      if (match) break;
    }
  }
  if (!match) return null;
  const surah = Number(match[1]);
  const ayah = Number(match[2]);
  if (!Number.isInteger(surah) || !Number.isInteger(ayah)) return null;
  if (surah < 1 || surah > 114) return null;
  if (ayah < 1) return null;
  const meta = (metaSurahs || []).find((entry) => Number(entry?.number) === surah);
  const count = Number(meta?.ayahCount);
  if (Number.isFinite(count) && count > 0 && ayah > count) return null;
  // The name follows the UI language, the same way the palette's existing ayah
  // rows do (app/palette.js picks nameAr for Arabic and the transliteration
  // otherwise): an Arabic reader should not see "Al-Baqarah" beside البقرة in
  // the reader header two taps later.
  const name = meta
    ? lang === 'ar'
      ? String(meta.nameAr || meta.nameTransliteration || meta.nameEn || '')
      : String(meta.nameTransliteration || meta.nameEn || meta.nameAr || '')
    : '';
  return { surah, ayah, name };
}

/**
 * Build grouped palette results. All data arrives injected (deps) so this
 * stays pure and unit-testable:
 *   { query, lang, libraryHits?, surahs?, ayahIndex?: {hits, surahs, meta} | null,
 *     reciters?, customs?, books?, history?, settingsReciter? }
 */
/**
 * (C70) A private-writing palette row lands on the filtered Journal, but the
 * query must not ride in the link: an address copied out of the reader's bar
 * would then carry the reader's search words. The row carries a key instead,
 * and the query itself waits here in memory, one use only — takeJournalHandoff
 * deletes it as it reads, so a later visit cannot replay it.
 */
const pending = new Map();

export function setJournalHandoff(key, query) {
  const k = String(key || '');
  if (!k) return;
  pending.set(k, String(query || ''));
}

/** Reads the query for `key` and forgets it. Returns null when there is none. */
export function takeJournalHandoff(key) {
  const k = String(key || '');
  if (!pending.has(k)) return null;
  const query = pending.get(k);
  pending.delete(k);
  return query;
}

/** Test seam: drop everything without reading it. */
export function _resetJournalHandoffForTests() {
  pending.clear();
}

export function buildPaletteGroups(deps) {
  const { query = '', lang = 'en' } = deps;
  const q = normalizeSearch(query);
  const terms = q.split(' ').filter(Boolean);
  const groups = [];
  const totals = {};
  const windowRows = (key, all, initial) => {
    totals[key] = all.length;
    const requested = Number(deps.groupLimits?.[key]);
    const limit = Number.isFinite(requested) ? Math.max(initial, requested) : initial;
    return all.slice(0, limit);
  };

  const matchSettings = (titleKey, hintKey) => {
    if (!q) return true;
    return matchText(
      `${t(titleKey, 'en')} ${hintKey ? t(hintKey, 'en') : ''}`,
      `${t(titleKey, 'ar')} ${hintKey ? t(hintKey, 'ar') : ''}`
    );
  };

  const matchText = (en, ar) => {
    if (!q) return true;
    const hay = normalizeSearch(`${en || ''} ${ar || ''}`);
    // Compact form too: "quran" must match the "Qur'an" label, whose
    // apostrophe normalizes to a space ("qur an").
    const flat = hay.replace(/ /g, '');
    return terms.every((term) => hay.includes(term) || flat.includes(term.replace(/ /g, '')));
  };

  // Go to — destinations (unfiltered on empty query).
  const navRows = NAV_TARGETS.filter((n) => matchText(t(n.label, 'en'), t(n.label, 'ar'))).map(
    (n) => ({
      kind: 'link',
      icon: n.icon,
      primary: t(n.label, lang),
      secondary: '',
      href: buildHash(n.view),
      action: 'navigate',
      data: { view: n.view },
    })
  );
  if (navRows.length)
    groups.push({ key: 'navigate', title: t('palette.navigate', lang), rows: navRows });

  if (!q) {
    // Empty query: recent searches double as suggestions.
    const history = windowRows('history', deps.history || [], 5).map((h) => ({
      kind: 'button',
      icon: 'search',
      primary: h,
      secondary: '',
      action: 'run-search',
      data: { query: h },
    }));
    if (history.length)
      groups.push({
        key: 'history',
        title: t('search.recent', lang),
        rows: history,
        total: totals.history,
        shown: history.length,
      });
    groups.push({
      key: 'action',
      title: t('palette.action', lang),
      rows: PALETTE_ACTIONS.map((a) => ({
        kind: 'button',
        icon: a.icon,
        primary: t(a.label, lang),
        secondary: '',
        action: a.action,
        data: {},
      })),
    });
    return { groups, terms };
  }

  // (v5.17.245, C47) A typed reference is one row at the TOP, and it is
  // additive: every group below still builds exactly as it did, so a two-term
  // search is never hijacked by the space form. The copy names the reference
  // and the destination; it carries no Quran text.
  const reference = parseReference(query, deps.surahs || [], lang);
  if (reference) {
    // Digits stay WESTERN in both languages, which is what this screen already
    // does: the palette's own ayah hits render `${s}:${a}`, and C46's Arabic
    // loading line (v5.17.243) passes the bare number into
    // `جارٍ تحميل {name}، الآية {n}`. Two features in the same corner of the
    // app must not disagree about how a verse number looks, so this follows
    // them rather than introducing Arabic-Indic numerals here.
    groups.unshift({
      key: 'reference',
      title: t('palette.reference', lang),
      rows: [
        {
          kind: 'link',
          icon: 'quran',
          primary: t('palette.referenceGo', lang, {
            surah: String(reference.surah),
            ayah: String(reference.ayah),
          }),
          secondary: reference.name,
          href: buildHash(VIEWS.QURAN, {
            id: String(reference.surah),
            ay: String(reference.ayah),
          }),
          action: 'navigate',
          data: {
            view: VIEWS.QURAN,
            id: String(reference.surah),
            ay: String(reference.ayah),
          },
        },
      ],
    });
  }

  // Surahs — names in every script + number (the surah-list upgrade).
  const surahHits = windowRows('surah', searchSurahs(deps.surahs || [], query), 4);
  if (surahHits.length) {
    groups.push({
      key: 'surah',
      title: t('palette.surah', lang),
      rows: surahHits.map((s) => ({
        kind: 'link',
        icon: 'quran',
        primary: `${s.number} · ${lang === 'ar' ? s.nameAr : s.nameTransliteration || s.nameEn}`,
        // (v5.2.68) the Arabic secondary aids script-crossing search in
        // English UI; in Arabic UI it is omitted (never Latin there).
        secondary: lang === 'ar' ? '' : s.nameAr,
        href: buildHash(VIEWS.QURAN, { id: s.number }),
        action: 'navigate',
        data: { view: VIEWS.QURAN, id: String(s.number) },
      })),
    });
  }

  // Quran ayahs (only when the full-text index is ready).
  if (deps.ayahIndex?.hits?.length) {
    groups.push({
      key: 'ayah',
      title: t('palette.ayah', lang),
      rows: windowRows('ayah', deps.ayahIndex.hits, 5).map((h) => ({
        kind: 'link',
        icon: 'book',
        primary: h.text.length > 120 ? `${h.text.slice(0, 120)}…` : h.text,
        secondary: h.ref,
        href: buildHash(VIEWS.QURAN, { id: h.s, ay: String(h.a) }),
        action: 'navigate',
        data: { view: VIEWS.QURAN, id: String(h.s), ay: String(h.a) },
      })),
    });
  }

  // Tafsir (bundled edition only — remote editions never bulk-fetch).
  if (deps.tafsirIndex?.hits?.length) {
    groups.push({
      key: 'tafsir',
      title: t('palette.tafsir', lang),
      rows: windowRows('tafsir', deps.tafsirIndex.hits, 5).map((h) => ({
        kind: 'link',
        icon: 'book-open',
        primary: h.text.length > 120 ? `${h.text.slice(0, 120)}…` : h.text,
        secondary: `${deps.tafsirIndex.editionName || ''} · ${h.s}:${h.a}`.trim(),
        href: buildHash(VIEWS.QURAN, { id: h.s, ay: String(h.a) }),
        action: 'navigate',
        data: { view: VIEWS.QURAN, id: String(h.s), ay: String(h.a) },
      })),
    });
  }

  // Adhkar & duas (precomputed library hits from the app layer).
  const libHits = windowRows('library', deps.libraryHits || [], 6);
  if (libHits.length) {
    groups.push({
      key: 'library',
      title: t('palette.library', lang),
      rows: libHits.map((h) => {
        const title = contentTitleFor(h.item, lang) || String(h.item?.arabic || '').slice(0, 60);
        return {
          kind: 'button',
          icon: 'book',
          primary: title,
          secondary: `${h.category ? String(h.category.name?.[lang] || h.category.name?.en || '') : ''}${hasPendingScholarlyReview(h.item) ? `${h.category ? ' · ' : ''}${t('content.reviewPending', lang)}` : ''}`,
          action: 'open-focus',
          data: { categoryId: h.item?.category_id || '', itemId: h.itemId },
        };
      }),
    });
  }

  // Reciters (catalog + customs, when loaded).
  const recHits = windowRows('reciter', deps.reciters || [], 4);
  if (recHits.length) {
    groups.push({
      key: 'reciter',
      title: t('palette.reciter', lang),
      rows: recHits.map((r) => ({
        kind: 'button',
        icon: 'volume',
        primary: lang === 'ar' && r.nameAr ? r.nameAr : r.nameEn,
        secondary: r.rewaya || '',
        action: 'audio-pick-moshaf',
        data: { id: r.id },
      })),
    });
  }

  // Hadith books.
  const bookHits = windowRows(
    'book',
    (deps.books || []).filter((b) => matchText(b.name?.en, b.name?.ar)),
    3
  );
  if (bookHits.length) {
    groups.push({
      key: 'book',
      title: t('palette.book', lang),
      rows: bookHits.map((b) => ({
        kind: 'link',
        icon: 'mosque',
        primary: lang === 'ar' ? b.name?.ar || b.name?.en : b.name?.en || b.name?.ar,
        secondary: '',
        href: buildHash(VIEWS.HADITH, { id: b.id }),
        action: 'navigate',
        data: { view: VIEWS.HADITH, id: b.id },
      })),
    });
  }

  // Journal entries (device-local duas + reflections) — rows land on
  // the filtered journal view, so the match is one tap from full context.
  const journalHits = windowRows(
    'journal',
    (deps.journal || []).filter((j) => matchText(j.text, '')),
    4
  );
  if (journalHits.length) {
    groups.push({
      key: 'journal',
      title: t('palette.journal', lang),
      rows: journalHits.map((j, i) => {
        const primary = excerptAround(j.text, terms, 100);
        // (v5.17.218, C34) own notes jump to their ayah / hadith.
        if (j.kind === 'ayah')
          return {
            kind: 'link',
            icon: 'edit',
            primary,
            secondary: j.sub || '',
            dirAuto: true,
            href: buildHash(VIEWS.QURAN, { id: j.s, ay: String(j.a) }),
            action: 'navigate',
            data: { view: VIEWS.QURAN, id: String(j.s), ay: String(j.a) },
          };
        if (j.kind === 'hadith')
          return {
            kind: 'link',
            icon: 'edit',
            primary,
            secondary: j.sub || '',
            dirAuto: true,
            href: buildHash(VIEWS.HADITH, { id: j.bookId, n: String(j.n) }),
            action: 'navigate',
            data: { view: VIEWS.HADITH, id: String(j.bookId), n: String(j.n) },
          };
        // (C70) the link carries no query text; the row carries a key and the
        // query waits in memory for exactly one activation.
        const handoffKey = `journal-${i}`;
        setJournalHandoff(handoffKey, String(j.query || '').slice(0, 60));
        return {
          kind: 'link',
          icon: 'book',
          primary,
          secondary: j.sub || '',
          href: buildHash(VIEWS.JOURNAL, {}),
          action: 'palette-journal-open',
          data: { view: VIEWS.JOURNAL, journalKey: handoffKey },
        };
      }),
    });
  }

  // Settings sections — rows deep-link to `#/settings/<slug>` so the
  // view opens on the matching accordion (the view's own filter narrows
  // further when a query is present). Injected lists use titleKey/hintKey;
  // the view's own SETTINGS_SECTIONS uses title/hint — both read here.
  const settingsHits = windowRows(
    'settings',
    (deps.settingsSections || SETTINGS_SECTIONS).filter((sec) =>
      matchSettings(sec.title ?? sec.titleKey, sec.hint ?? sec.hintKey)
    ),
    3
  );
  if (settingsHits.length) {
    groups.push({
      key: 'settings',
      title: t('palette.settings', lang),
      rows: settingsHits.map((sec) => {
        const titleKey = sec.title ?? sec.titleKey;
        const hintKey = sec.hint ?? sec.hintKey;
        const slug = settingsSlugForSection(sec.id);
        return {
          kind: 'link',
          icon: 'settings',
          primary: t(titleKey, lang),
          secondary: hintKey ? t(hintKey, lang) : '',
          href: slug ? buildHash(VIEWS.SETTINGS, { id: slug }) : buildHash(VIEWS.SETTINGS),
          action: 'navigate',
          data: slug ? { view: VIEWS.SETTINGS, id: slug } : { view: VIEWS.SETTINGS },
        };
      }),
    });
  }

  // Actions (filtered like everything else).
  const actRows = PALETTE_ACTIONS.filter((a) => matchText(t(a.label, 'en'), t(a.label, 'ar'))).map(
    (a) => ({
      kind: 'button',
      icon: a.icon,
      primary: t(a.label, lang),
      secondary: '',
      action: a.action,
      data: {},
    })
  );
  if (actRows.length)
    groups.push({ key: 'action', title: t('palette.action', lang), rows: actRows });

  for (const group of groups) {
    group.total = totals[group.key] ?? group.rows.length;
    group.shown = group.rows.length;
  }
  return { groups, terms };
}

/** Render one selectable row (flat index assigned by the renderer). */
function paletteRowHTML(row, terms, idx, active) {
  const primary = highlightMatch(row.primary, terms);
  const secondary = row.secondary
    ? `<span class="palette__sub">${highlightMatch(row.secondary, terms)}</span>`
    : '';
  const cls = `palette__item${active === idx ? ' palette__item--active' : ''}`;
  const dataAttrs = Object.entries(row.data || {})
    .map(([k, v]) => `data-${k}="${escapeHTML(String(v ?? ''))}"`)
    .join(' ');
  const inner = `${icon(row.icon || 'search', { size: 16 })}<span class="palette__text"><span class="palette__main"${row.dirAuto ? ' dir="auto"' : ''}>${primary}</span>${secondary}</span>`;
  if (row.kind === 'link') {
    return `<a class="${cls}" href="${escapeHTML(row.href)}" data-action="${escapeHTML(row.action)}" ${dataAttrs} data-idx="${idx}">${inner}</a>`;
  }
  return `<button type="button" class="${cls}" ${row.action ? `data-action="${escapeHTML(row.action)}"` : ''} ${dataAttrs} data-idx="${idx}">${inner}</button>`;
}

/** Render groups with a running flat index; activeIdx highlights one row. */
export function paletteGroupsHTML(groups, terms, lang, activeIdx = 0) {
  let idx = 0;
  return groups
    .map(
      (g) => `
    <p class="palette__group">${escapeHTML(g.title)}</p>
    ${g.rows
      .map((r) => {
        const html = paletteRowHTML(r, terms, idx, activeIdx);
        idx += 1;
        return html;
      })
      .join('')}
    ${g.total > g.rows.length ? paletteRowHTML({ kind: 'button', icon: 'plus', primary: t('palette.seeAll', lang, { n: digits(g.total, lang) }), secondary: t('palette.shown', lang, { n: digits(g.rows.length, lang), total: digits(g.total, lang) }), data: { 'palette-group': g.key, shown: g.rows.length, total: g.total } }, [], idx++, activeIdx) : ''}`
    )
    .join('');
}

/**
 * (v5.17.222, C39) the ONE status line for a settled search: the overall
 * count (summed from the groups' own totals, no second search), or, when
 * nothing matched, what was actually searched. '' for a blank query.
 * `scope` says which indexes were ready, so the line never claims a source
 * that was not searched.
 */
export function paletteCountPhrase(n, lang) {
  if (lang === 'ar') {
    if (n === 1) return t('palette.countOne', lang);
    if (n === 2) return t('palette.countTwo', lang);
    const num = toEasternArabicNumerals(n);
    return n >= 3 && n <= 10
      ? t('palette.countFew', lang, { n: num })
      : t('palette.countMany', lang, { n: num });
  }
  return n === 1 ? t('palette.countOne', lang) : t('palette.countMany', lang, { n });
}

export function paletteStatusText(groups, query, lang, scope = {}) {
  if (!String(query || '').trim()) return '';
  const total = groups.reduce((n, g) => n + (g.total ?? g.rows.length), 0);
  if (total > 0) return paletteCountPhrase(total, lang);
  const names = [];
  if (scope.quran) names.push(t('palette.scopeQuran', lang));
  if (scope.tafsir) names.push(t('palette.scopeTafsir', lang));
  names.push(t('palette.scopeAzkar', lang), t('palette.scopeHadith', lang));
  names.push(t('palette.scopeNotes', lang));
  const last = names.pop();
  const list = names.length
    ? names.join(t('palette.listJoin', lang)) + t('palette.listLast', lang) + last
    : last;
  return `${t('palette.noResults', lang)} ${t('palette.searched', lang, { scope: list })}`;
}

/** Count selectable rows (for keyboard wrap-around). */
export function paletteRowCount(groups) {
  return groups.reduce((n, g) => n + g.rows.length + (g.total > g.rows.length ? 1 : 0), 0);
}

/** The overlay shell: input + live results + hint footer. */
export function paletteShellHTML(lang) {
  return `
  <div class="palette">
    <h2 id="palette-title" class="sr-only">${escapeHTML(t('nav.search', lang))}</h2>
    <input type="search" class="palette__input" id="palette-input"
      placeholder="${escapeHTML(t('search.placeholder', lang))}" aria-label="${escapeHTML(t('search.placeholder', lang))}"
      autocomplete="off" role="combobox" aria-expanded="true" aria-controls="palette-results" aria-activedescendant="" />
    <p class="palette__status" id="palette-status" role="status" aria-live="polite" aria-atomic="true"></p>
    <div class="palette__results" id="palette-results" role="listbox" aria-label="${escapeHTML(t('nav.search', lang))}"></div>
    <p class="palette__hint">${escapeHTML(t('palette.hint', lang))}</p>
  </div>`;
}

// Re-exported for the app layer so providers stay in one module.
export { searchLibrary, searchSurahs, searchQuran, searchReciters };
