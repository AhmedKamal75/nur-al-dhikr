/**
 * hadith.js
 * The Ahadeeth library engine: book registry, lazy-loading orchestration
 * primitives, chapter/pagination/filter helpers, and the deterministic
 * daily-hadith picker. Deliberately DOM-free so it is directly unit-testable
 * (tests/hadith.test.js) — views/hadith.js owns all rendering.
 *
 * DATA: data/hadith/index.json + one file per book (Sahih al-Bukhari, Sahih
 * Muslim, the Forty of an-Nawawi, Forty Hadith Qudsi), built by
 * scripts/build-hadith.mjs from public-domain collection texts. Every text
 * field is DATA, never markup — views must escapeHTML() anything they render
 * from a book document, exactly like the adhkar libraries treat content.
 *
 * OFFLINE STRATEGY (mirrors the tafsir on-demand precedent): the small
 * bundled books (nawawi, qudsi) + the index are SW-precached, so the daily
 * hadith works with zero network ever. The two big Sahihs load on first
 * open and the service worker caches them forever after — offline from the
 * first visit onwards, without inflating the install by ~24MB.
 */

import { normalizeSearch } from '../core/utils.js';

/** Small precached books eligible for the daily hadith card. */
export const HADITH_DAILY_BOOKS = ['nawawi', 'qudsi'];

/**
 * (v5.2.62) Collection-level authenticity standing — and ONLY that. Sahih
 * al-Bukhari and Sahih Muslim are the Two Sahihs by scholarly consensus;
 * every other shipped book mixes grades by design, and per-hadith grades,
 * isnads and takhrij need a graded-data pipeline rebuild (scripts are
 * gone, no graded source ships with the app). That gap is tracked, not
 * filled: nothing here invents a grade, and the UI labels this badge as
 * the collection's standing, never a hadith's.
 * (v5.2.75, UP-07) the validator now PASSES THROUGH pipeline-enriched
 * grade/narrator fields (strict vocabulary, unknown dropped) — so when
 * graded files ship, they flow without another code change. Until then
 * every shipped row still carries texts only, and the badge above stays
 * the only grade in the UI.
 */
export const HADITH_SAHIH_COLLECTIONS = Object.freeze(['bukhari', 'muslim']);

/** 'sahih' for the Two Sahihs, null for everything else (honest absence). */
export function bookStanding(bookId) {
  return HADITH_SAHIH_COLLECTIONS.includes(String(bookId || '')) ? 'sahih' : null;
}

/**
 * (v5.2.75, UP-07) per-hadith grade vocabulary. The ONLY grades the
 * validator passes through from enriched book files — anything else is
 * dropped (validator) or fails the build (pipeline), never silently
 * kept and never invented. Normalized lowercase; sunnah.com-style
 * "Sahih"/"Hasan"/"Daif"/"Mawdu'" spellings fold in, variants don't.
 */
export const HADITH_GRADES = Object.freeze(['sahih', 'hasan', 'daif', 'mawdu']);

/** Normalize a raw grade to the canonical vocabulary, or null. */
export function normalizeHadithGrade(raw) {
  if (typeof raw !== 'string') return null;
  const g = raw.trim().toLowerCase();
  return HADITH_GRADES.includes(g) ? g : null;
}

/** Normalize a narrator (rawi) name, or null when absent/hostile. */
export function normalizeNarrator(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw.trim().replace(/\s+/g, ' ');
  if (!name || name.length > 200) return null;
  return name;
}

/** Hadith cards per page in the book reader. */
export const HADITH_PAGE_SIZE = 20;

/* ------------------------------------------------------------------ */
/* Validation — fetched JSON is untrusted input                        */
/* ------------------------------------------------------------------ */

/**
 * Shape-check a fetched index.json. Returns a normalized {books:[...]} or
 * null — a poisoned/hand-edited file must degrade to "library unavailable",
 * never crash the render loop. Books without an id/name/count are dropped.
 */
export function validateHadithIndex(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!Array.isArray(raw.books)) return null;
  const books = raw.books
    .filter(
      (b) =>
        b &&
        typeof b === 'object' &&
        typeof b.id === 'string' &&
        /^[a-z0-9-]{1,40}$/.test(b.id) && // id doubles as a URL path segment
        b.name &&
        typeof b.name === 'object' &&
        typeof (b.count ?? b.hadithCount) === 'number' &&
        Number.isFinite(b.count ?? b.hadithCount)
    )
    .map((b) => ({
      id: b.id,
      name: { en: String(b.name?.en ?? b.id), ar: String(b.name?.ar ?? b.name?.en ?? b.id) },
      author: { en: String(b.author?.en ?? ''), ar: String(b.author?.ar ?? '') },
      blurb: { en: String(b.blurb?.en ?? ''), ar: String(b.blurb?.ar ?? '') },
      count: b.count ?? b.hadithCount,
      sectionCount: Number.isFinite(b.sectionCount) ? b.sectionCount : 0,
      bundled: b.bundled === true,
      order: Number.isFinite(b.order) ? b.order : 99,
      file: typeof b.file === 'string' && b.file.startsWith('data/hadith/') ? b.file : null,
      // (v5.17.298, C83) the shipped byte length, measured by
      // scripts/build-hadith-sizes.mjs. Carried through because this mapper
      // drops every field it does not name, so a size left out here would be
      // silently discarded and the tile would show nothing at all. Only a
      // finite, non-negative number survives; anything else becomes null and
      // the reader is told no size rather than a wrong one.
      size: Number.isFinite(b.size) && b.size >= 0 ? b.size : null,
      standing: bookStanding(b.id),
    }))
    .sort((a, b) => a.order - b.order);
  return books.length ? { books } : null;
}

/**
 * Shape-check a fetched book document. Returns a normalized doc or null.
 * `hadiths` rows are kept as compact {n,b,ar,en} plus, when an enriched
 * pipeline file carries them, validated `grade`/`narrator` fields
 * (v5.2.75, UP-07 — unknown grades never ride through); rows missing
 * BOTH texts or a finite number are dropped; the array order is preserved
 * (the books ship in canonical order and pagination relies on that
 * stability).
 */
export function validateHadithDoc(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (typeof raw.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(raw.id)) return null;
  if (!Array.isArray(raw.hadiths) || !raw.hadiths.length) return null;
  const hadiths = [];
  for (const h of raw.hadiths) {
    if (!h || typeof h !== 'object') continue;
    const n = Number(h.n);
    if (!Number.isFinite(n)) continue;
    const ar = typeof h.ar === 'string' ? h.ar : '';
    const en = typeof h.en === 'string' ? h.en : '';
    if (!ar && !en) continue;
    const row = { n, b: String(h.b ?? ''), ar, en };
    const grade = normalizeHadithGrade(h.grade);
    if (grade) row.grade = grade;
    const narrator = normalizeNarrator(h.narrator);
    if (narrator) row.narrator = narrator;
    hadiths.push(row);
  }
  if (!hadiths.length) return null;
  const sections = Array.isArray(raw.sections)
    ? raw.sections
        .filter((s) => s && typeof s === 'object' && typeof s.id === 'string')
        .map((s) => ({
          id: s.id,
          // (v5.17.304) A section name is a plain string in the six books whose
          // sections are real chapters, and {en, ar} in the two Forty Hadith
          // books, whose single section is the book itself. Stringifying the
          // object turned it into "[object Object]" on screen; the name keeps
          // whichever shape the data carries, and the view picks the language.
          name:
            s.name && typeof s.name === 'object' && !Array.isArray(s.name)
              ? { en: String(s.name.en ?? ''), ar: String(s.name.ar ?? s.name.en ?? '') }
              : String(s.name ?? ''),
          count: Number(s.count) || 0,
        }))
    : [];
  return {
    id: raw.id,
    name: {
      en: String(raw.name?.en ?? raw.id),
      ar: String(raw.name?.ar ?? raw.name?.en ?? raw.id),
    },
    author: { en: String(raw.author?.en ?? ''), ar: String(raw.author?.ar ?? '') },
    blurb: { en: String(raw.blurb?.en ?? ''), ar: String(raw.blurb?.ar ?? '') },
    sections,
    hadiths,
  };
}

/* ------------------------------------------------------------------ */
/* Book-reading helpers                                                */
/* ------------------------------------------------------------------ */

/**
 * Filter a book's hadiths by chapter id ('all' = everything) and a free-text
 * query. Matching folds diacritics/alef-forms on both sides via
 * normalizeSearch — the shipped Arabic is FULLY vocalized, so a person
 * typing a bare form without the vocalization must still hit. Returns the filtered hadith array IN DOCUMENT ORDER —
 * callers slice pages out of it.
 *
 * (v4.2) PERFORMANCE: normalizeSearch runs 4–6 regex passes per string, and
 * this filter used to run it over EVERY hadith's ar+en on EVERY render —
 * measured ~250ms per pass over Bukhari's 7,580 rows on desktop (≈1s of
 * main-thread freeze on mid-range Android), on every debounced keystroke
 * AND on every unrelated dispatch while a queried book was open. Haystacks
 * are now pre-normalized ONCE per loaded book (WeakMap keyed on the doc —
 * restore/wipe swaps the doc object, so the cache can never go stale) and
 * matching is a plain .includes() scan. Built lazily on the first query,
 * so section-only browsing never pays the normalization cost.
 */
const normalizedHaystacks = new WeakMap();
// (v4.3) test probe: counts cache BUILDS so the memo test can prove the
// second query is served from the cache (identical results alone cannot).
let haystackBuilds = 0;

export function _haystackBuildsForTests() {
  return haystackBuilds;
}

function haystacksFor(doc) {
  let cache = normalizedHaystacks.get(doc);
  if (!cache) {
    haystackBuilds += 1;
    cache = doc.hadiths.map((h) => ({
      n: String(h.n),
      ar: normalizeSearch(h.ar || ''),
      en: normalizeSearch(h.en || ''),
    }));
    normalizedHaystacks.set(doc, cache);
  }
  return cache;
}

export function filterHadiths(doc, { query = '', section = 'all' } = {}) {
  if (!doc || !Array.isArray(doc.hadiths)) return [];
  const q = typeof query === 'string' ? normalizeSearch(query) : '';
  const sec = typeof section === 'string' ? section : 'all';
  if (!q && sec === 'all') return doc.hadiths;
  if (!q) return doc.hadiths.filter((h) => h.b === sec);
  const hay = haystacksFor(doc);
  const out = [];
  for (let i = 0; i < doc.hadiths.length; i++) {
    if (sec !== 'all' && doc.hadiths[i].b !== sec) continue;
    if (hay[i].ar.includes(q) || hay[i].en.includes(q) || hay[i].n.includes(q))
      out.push(doc.hadiths[i]);
  }
  return out;
}

/** 1-based page count for a filtered list. */
export function pageCount(filtered) {
  return Math.max(1, Math.ceil((filtered?.length ?? 0) / HADITH_PAGE_SIZE));
}

/** Clamp any hostile/edge page input into [1, pageCount]. */
export function clampPage(page, filtered) {
  const n = Math.floor(Number(page));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(pageCount(filtered), n);
}

/**
 * Which 1-based page must be visible so that hadith number `n` is on screen?
 * Returns null when the book doesn't contain that number (bad deep link).
 * Linear scan is fine: books are ordered, and even Bukhari's 7,580 rows are
 * nothing to a modern device — but we stop at the first hit anyway.
 */
export function pageForNumber(doc, n, section = 'all', query = '') {
  if (!doc || !Number.isFinite(Number(n))) return null;
  const target = Number(n);
  const idx = doc.hadiths.findIndex((h) => h.n === target);
  if (idx === -1) return null;
  // Page over the CURRENTLY FILTERED list: locate that hadith's position in
  // it. If a filter hides it, fall back to its position in the full list —
  // clearing filters is the user's next obvious step; crashing isn't.
  const filtered = filterHadiths(doc, { query, section });
  const inFiltered = filtered.findIndex((h) => h.n === target);
  const pos = inFiltered !== -1 ? inFiltered : idx;
  return Math.floor(pos / HADITH_PAGE_SIZE) + 1;
}

/* ------------------------------------------------------------------ */
/* Daily hadith — deterministic per day, offline-safe                 */
/* ------------------------------------------------------------------ */

/**
 * 'YYYY-MM-DD' -> a stable integer seed. Same shape as utils.dateKey so it
 * composes with the app's existing "same all day, changes at midnight"
 * pattern (verse of the day, streaks) without importing app-only modules.
 */
export function daySeed(dateKey) {
  const parts = String(dateKey ?? '').split('-');
  const y = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  const d = parseInt(parts[2], 10) || 0;
  return y * 372 + m * 31 + d;
}

/**
 * Mulberry32 — the small seeded PRNG this app uses wherever "random but
 * reproducible" is needed. Yes, we've heard of PRNGs (v5.2.26): the daily
 * hadith used to walk `seed % length` with a seed that grows by exactly 1
 * per day, so consecutive days marched lockstep through the list and the
 * card felt frozen. Drawing through mulberry32 spreads picks across the
 * pool while staying fully deterministic per day — same (date, data) →
 * same hadith, still offline, still unit-testable, no Math.random in the
 * daily path. Interactive shuffles pass their own entropy explicitly.
 */
export function mulberry32(seed) {
  let a = Math.floor(Number(seed)) || 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/**
 * Pick today's daily hadith source: a deterministic (book, hadith) pair over
 * the bundled small books only — so the Home card never forces a multi-MB
 * Sahih download just to greet you. Requires the book doc to be loaded;
 * returns null otherwise (callers ensure the load first). Drawn through
 * mulberry32 (not `seed % length`) so consecutive days scatter across the
 * pool instead of marching lockstep — same day still picks identically.
 */
export function pickDailyHadith(books, docs, dateKey) {
  const usableOf = (pool) =>
    (pool || []).filter((b) => {
      const doc = docs?.[b.id];
      return doc && Array.isArray(doc.hadiths) && doc.hadiths.length;
    });
  let pool = (books || []).filter((b) => HADITH_DAILY_BOOKS.includes(b.id));
  let usable = usableOf(pool);
  // (v5.4.0 — ported from the v5.3.0 audit) partial bundles ship no
  // canonical daily book (both are honest lazy tiers there) — the card
  // then draws from whichever bundled book IS loaded instead of
  // vanishing.
  if (!usable.length) {
    pool = (books || []).filter((b) => b.bundled === true);
    usable = usableOf(pool);
  }
  if (!usable.length) return null;
  const rnd = mulberry32(daySeed(dateKey));
  const book = usable[Math.floor(rnd() * usable.length)];
  const doc = docs[book.id];
  return { bookId: book.id, hadith: doc.hadiths[Math.floor(rnd() * doc.hadiths.length)] };
}

/**
 * Interactive shuffle for the Home card's refresh button: a uniform pick
 * over every LOADED book doc (bundled now, downloaded Sahihs once opened
 * — never forcing a fetch), excluding the currently shown one so a tap
 * always changes the card. `rand` is injectable for tests; callers pass
 * Math.random. Returns null when nothing is loaded.
 */
export function pickRandomHadith(docs, excludeKey = null, rand = Math.random) {
  const entries = [];
  for (const [bookId, doc] of Object.entries(docs || {})) {
    if (!doc || !Array.isArray(doc.hadiths)) continue;
    for (const h of doc.hadiths) {
      if (h == null || h.n == null) continue;
      const key = `${bookId}:${h.n}`;
      if (key !== excludeKey) entries.push({ bookId, hadith: h });
    }
  }
  if (!entries.length) return null;
  return entries[Math.floor(rand() * entries.length)];
}
