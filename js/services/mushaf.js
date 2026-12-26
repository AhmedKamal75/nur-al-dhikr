/**
 * mushaf.js
 * Pure helpers for the 604-page Madani Mushaf reader: page bounds/navigation
 * and the "global ayah number" (1-6236) that Quran audio CDNs key recitation
 * files by. No DOM, no state.js — data comes in as plain arguments, which
 * keeps this trivially unit-testable.
 */
import { MUSHAF_PAGE_COUNT, quranAudioUrl } from '../core/config.js';

/** Clamp a page number into the valid 1..604 range. Non-numeric input -> 1. */
export function clampPage(page) {
  const n = Number(page);
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(MUSHAF_PAGE_COUNT, Math.round(n)));
}

export function nextPage(page) {
  return clampPage(clampPage(page) + 1);
}

export function prevPage(page) {
  return clampPage(clampPage(page) - 1);
}

export function isFirstPage(page) {
  return clampPage(page) === 1;
}

export function isLastPage(page) {
  return clampPage(page) === MUSHAF_PAGE_COUNT;
}

/* ------------------------------------------------------------------ */
/* (v4.5) Double-page spread — two facing pages, the way a printed      */
/* mushaf reads on a desk or a wide screen.                             */
/* ------------------------------------------------------------------ */

/** Module flag: is the viewport wide enough for a spread to make sense?
 *  Kept here (not in a view) so views, handlers AND events share ONE
 *  truth. app/events.js owns setting it — once at boot from
 *  matchMedia('(min-width: 900px)'), and again on every breakpoint
 *  crossing (which also nudges a re-render). Pure default `false` means
 *  Node-side tests render the single-page layout unless they opt in. */
let wideLayout = false;
export function setMushafWideLayout(v) {
  wideLayout = v === true;
}

/** Is the two-page spread active for this render/navigation decision?
 *  Requires BOTH the persisted preference AND a wide enough viewport —
 *  a phone never shows half-pages, no matter what the pref says. */
export function mushafSpreadActive(prefs) {
  return prefs?.spread === true && wideLayout;
}

/**
 * The RIGHT-hand page of the spread containing `page`. A printed mushaf
 * opens from the right: odd pages are right pages, even pages face them
 * on the left (page 1 | 2 is the first spread). A jump to an even page
 * aligns down to the odd page whose spread contains it — page 200 is the
 * LEFT page of the 199|200 spread.
 */
export function spreadRightPage(page) {
  const p = clampPage(page);
  return p % 2 === 0 ? p - 1 : p;
}

/** The LEFT-hand page facing `rightPage`, or null on the (unreachable
 *  with 604 pages) truncated final spread. */
export function spreadLeftPage(rightPage, pageCount = MUSHAF_PAGE_COUNT) {
  const left = spreadRightPage(rightPage) + 1;
  return left <= pageCount ? left : null;
}

/** Next spread's right page (two pages forward), or null at the book's end. */
export function nextSpreadPage(rightPage, pageCount = MUSHAF_PAGE_COUNT) {
  const n = spreadRightPage(rightPage) + 2;
  return n <= pageCount ? n : null;
}

/** Previous spread's right page (two pages back), or null at the book's start. */
export function prevSpreadPage(rightPage) {
  const p = spreadRightPage(rightPage) - 2;
  return p >= 1 ? p : null;
}

/**
 * (v4.5) How far into its juz a page sits, in eighths — the hizb-quarter
 * rhythm of "juz 18, 3/8" that printed mushafs carry in their margins.
 * The exact quarter markers are ayah-based typesetting; this is the honest
 * page-position approximation (each juz spans a known run of pages), which
 * is what a page-level reader can always resolve with zero extra data.
 * Returns 1..8.
 */
export function juzEighth(juzFirstPage, page, juz, pageCount = MUSHAF_PAGE_COUNT) {
  const p = clampPage(page);
  if (!juzFirstPage || typeof juzFirstPage !== 'object') return 1;
  const start = Number(juzFirstPage[String(juz)]);
  if (!Number.isFinite(start)) return 1;
  const nextStart = Number(juzFirstPage[String(Number(juz) + 1)]);
  const end = (Number.isFinite(nextStart) ? nextStart : pageCount + 1) - 1;
  const span = Math.max(1, end - start + 1);
  const offset = Math.max(0, Math.min(span - 1, p - start));
  return Math.max(1, Math.min(8, Math.floor((offset / span) * 8) + 1));
}

/**
 * (v5.2.58) Hizb start pages (1..60) from the juz map: hizb H opens the
 * juz ceil(H/2), first or second half. The EXACT breaks are ayah-based
 * margin typesetting (no such data ships with the app, and it must never
 * be invented) — like juzEighth, this is the honest page-position
 * approximation, and the jump drawer labels it as such. Second halves
 * round down so Hizb 2 never overtakes Juz 2's start.
 */
export function hizbStartPage(juzFirstPage, hizb, pageCount = MUSHAF_PAGE_COUNT) {
  const h = Math.floor(Number(hizb));
  if (!Number.isFinite(h) || h < 1 || h > 60) return null;
  const juz = Math.ceil(h / 2);
  const start = Number(juzFirstPage?.[String(juz)]);
  if (!Number.isFinite(start)) return null;
  const nextStart = Number(juzFirstPage?.[String(juz + 1)]);
  const end = (Number.isFinite(nextStart) ? nextStart : pageCount + 1) - 1;
  const span = Math.max(1, end - start + 1);
  const half = h % 2 === 0 ? Math.floor(span / 2) : 0;
  return clampPage(start + half);
}

/**
 * (v5.2.75, UP-05) page ranges for all 30 juz from the juz→first-page
 * map (same honest page-position convention as juzEighth/hizbStartPage).
 * Hostile shapes degrade to [] — the strip simply doesn't render.
 */
export function juzPageRanges(juzFirstPage, pageCount = MUSHAF_PAGE_COUNT) {
  if (!juzFirstPage || typeof juzFirstPage !== 'object') return [];
  const out = [];
  for (let j = 1; j <= 30; j++) {
    const start = Number(juzFirstPage[String(j)]);
    if (!Number.isFinite(start) || start < 1) return [];
    const nextStart = Number(juzFirstPage[String(j + 1)]);
    const end = Number.isFinite(nextStart) ? nextStart - 1 : pageCount;
    if (!(end >= start)) return [];
    out.push({ juz: j, from: start, to: Math.min(end, pageCount) });
  }
  return out;
}

/**
 * (v5.2.75, UP-05) per-juz reading progress from mushafPagesRead:
 * [{ juz, read, total, done }]. Page keys are the stringified numbers the
 * khatma reducer writes; anything else is ignored, never counted.
 */
export function juzReadStates(juzFirstPage, pagesRead, pageCount = MUSHAF_PAGE_COUNT) {
  const ranges = juzPageRanges(juzFirstPage, pageCount);
  if (!ranges.length) return [];
  const read =
    pagesRead && typeof pagesRead === 'object' && !Array.isArray(pagesRead) ? pagesRead : {};
  return ranges.map(({ juz, from, to }) => {
    let n = 0;
    for (let p = from; p <= to; p++) {
      if (read[String(p)]) n += 1;
    }
    const total = to - from + 1;
    return { juz, read: n, total, done: n >= total };
  });
}

/**
 * The Qur'an's 6,236 ayahs are numbered 1..6236 continuously across all 114
 * surahs (surah 1 ayah 1 = 1, surah 2 ayah 1 = 8, and so on). Verse-by-verse
 * audio CDNs (e.g. cdn.islamic.network) key files by this number rather than
 * by (surah, ayah) pairs, so it has to be derived from cumulative ayah
 * counts. `surahs` is the quran-meta.json `surahs` array (each item needs a
 * numeric `ayahCount`).
 */
export function globalAyahNumber(surahs, surahNumber, ayahNumber) {
  const target = Number(surahNumber);
  const ayah = Number(ayahNumber);
  if (!Array.isArray(surahs) || !Number.isFinite(target) || !Number.isFinite(ayah)) return null;
  let offset = 0;
  for (const s of surahs) {
    if (Number(s.number) === target) return offset + ayah;
    offset += Number(s.ayahCount) || 0;
  }
  return null;
}

/** Build the recitation audio URL for a given (surah, ayah), or null if unresolvable. */
export function ayahAudioUrl(surahs, reciterId, surahNumber, ayahNumber) {
  const g = globalAyahNumber(surahs, surahNumber, ayahNumber);
  if (g == null) return null;
  return quranAudioUrl(reciterId, g);
}

/** First page a given surah appears on, from mushaf-meta.json's surahFirstPage map. */
export function surahStartPage(meta, surahNumber) {
  if (!meta || !meta.surahFirstPage) return 1;
  return clampPage(meta.surahFirstPage[String(surahNumber)] || 1);
}

/** First page a given juz (1-30) appears on, from mushaf-meta.json's juzFirstPage map. */
export function juzStartPage(meta, juzNumber) {
  if (!meta || !meta.juzFirstPage) return 1;
  return clampPage(meta.juzFirstPage[String(juzNumber)] || 1);
}

/**
 * The standard places of prostration (mawadi' as-sujud) as printed in the
 * Madani mushaf — the ۩ marks. 15 sites; the Hanafi count is 11 (three of
 * these are understood as ta'ammud-grade, not obligatory sajda), but the
 * MARK is printed at all 15 in the King Fahd Complex layout this app's
 * page boundaries follow, so all 15 are marked and the tap explains it.
 * Static table on purpose: this is fixed mushaf typesetting, not data that
 * could ever drift — and mushaf-meta carries no sajda field to derive it.
 */
export const SAJDA_AYAHS = Object.freeze(
  new Set([
    '7:206',
    '13:15',
    '16:50',
    '17:109',
    '19:58',
    '22:18',
    '22:77',
    '25:60',
    '27:26',
    '32:15',
    '38:24',
    '41:38',
    '53:62',
    '84:21',
    '96:19',
  ])
);

/** Does this ayah carry a printed sajda mark ۩ ? */
export function isSajdaAyah(surah, ayah) {
  return SAJDA_AYAHS.has(`${Number(surah)}:${Number(ayah)}`);
}

/**
 * Mushaf page carrying a specific ayah, from mushaf-meta.json's ayahPages
 * map ("surah:ayah" → page, all 6,236 entries, gate-checked at build time
 * by scripts/build-mushaf-ayah-pages.mjs). Used by the v3.10 follow-along
 * recitation to flip the Mushaf to the right page as each ayah is recited.
 * v3.12 NOTE: this export was declared as an app.js dependency in v3.10 but
 * the function itself never made it into this file — the app's entry module
 * failed to link from v3.10 onwards and nothing loaded. It is restored here
 * with the defensive shape every other helper in this file uses, and the
 * node import gate in tests/motion.test.js now imports app.js ITSELF so a
 * broken entry link can never ship again.
 *
 * @param {Record<string, number>|undefined} ayahPages
 * @param {number|string} surah
 * @param {number|string} ayah
 * @returns {number|null} page number, or null when unresolvable
 *
 * (v5.17.28) THE canonical ayah→page reader — services/surahPlayback.js
 * re-exports this instead of keeping its own copy. A corrupt map entry
 * (out-of-range page) refuses with null rather than clamping onto a wrong
 * page: callers render no chip / no flip on null, never a dead link.
 */
export function resolvePage(ayahPages, surah, ayah) {
  if (!ayahPages || typeof ayahPages !== 'object') return null;
  const s = Number(surah);
  const a = Number(ayah);
  if (!Number.isFinite(s) || !Number.isFinite(a) || s < 1 || a < 1) return null;
  const page = ayahPages[`${s}:${a}`];
  return Number.isInteger(page) && page >= 1 && page <= MUSHAF_PAGE_COUNT ? page : null;
}

/**
 * (2026-12-26) The page a stored bookmark resolves to NOW.
 *
 * From this change on a bookmark carries the ayah the reader was at — the
 * anchor — as well as the page number. The page is only how we showed them
 * where they were; the ayah is where they actually were. When the print's
 * division moved 56 ayahs off the page they used to sit on (16641b36), the
 * page number a reader saved before that change stopped meaning what it
 * meant, and following the ayah is the only honest answer: they land on the
 * page the ayah is printed on now.
 *
 * A bookmark that carries only a page number cannot be recovered — nobody
 * recorded which ayah they were at — so it is treated as what it is: a page
 * request, resolved exactly as it always was.
 */
export function bookmarkPage(state) {
  const bm = state?.mushafBookmark || {};
  const anchored = resolvePage(state?.mushaf?.meta?.ayahPages, bm.surah, bm.ayah);
  if (anchored != null) return anchored;
  return clampPage(bm.page ?? 1);
}

/** The ayah printed at the top of a page, or null when it cannot be known. */
export function pageFirstAyah(state, page) {
  const pages = state?.mushaf?.pages || {};
  const doc = pages[page] || pages[String(page)];
  const chapters = Array.isArray(doc?.chapters) ? doc.chapters : [];
  for (const ch of chapters) {
    const first = Array.isArray(ch?.verses) ? ch.verses[0] : null;
    if (Number.isInteger(ch?.number) && Number.isInteger(first?.number)) {
      return { surah: ch.number, ayah: first.number };
    }
  }
  const ayahPages = state?.mushaf?.meta?.ayahPages;
  if (!ayahPages || typeof ayahPages !== 'object') return null;
  let best = null;
  for (const key of Object.keys(ayahPages)) {
    if (ayahPages[key] !== page) continue;
    const [s, a] = key.split(':').map(Number);
    if (!Number.isInteger(s) || !Number.isInteger(a)) continue;
    if (!best || s < best.surah || (s === best.surah && a < best.ayah))
      best = { surah: s, ayah: a };
  }
  return best;
}

/**
 * What to store for a page: the anchor the reader already holds when it still
 * resolves onto that page (a re-stamp must not quietly move their ayah), and
 * otherwise the ayah printed at the top of the page. `alsoOnPage` carries the
 * facing page of a spread, so a wide screen does not throw away an anchor
 * that is still on the sheet in front of them.
 */
export function bookmarkFor(state, page, alsoOnPage = []) {
  const p = clampPage(page);
  const bm = state?.mushafBookmark || {};
  const anchored = resolvePage(state?.mushaf?.meta?.ayahPages, bm.surah, bm.ayah);
  if (anchored != null && (anchored === p || alsoOnPage.includes(anchored))) {
    return { page: p, surah: bm.surah, ayah: bm.ayah };
  }
  const a = pageFirstAyah(state, p);
  return { page: p, surah: a ? a.surah : null, ayah: a ? a.ayah : null };
}

/**
 * (v5.17.21) The ONE page a mushaf route resolves to.
 *
 * The route may name a page (`?page=42`), an ayah (`?s=2&ay=255`) or
 * neither, and EVERY layer has to agree: a reader that renders the
 * skeleton for page 42 forever while the loader fetches page 1 is not a
 * cosmetic disagreement, it is an app that cannot open a shared link at
 * all. It lives here, beside the clampPage/resolvePage it composes, for
 * the same reason those two are here: the app layer resolves the mushaf
 * route on every render (lazyData fetches the page it must show, the
 * follow-along reciter compares against it, a breakpoint crossing
 * re-bookmarks it) and those modules must not statically import a view —
 * that edge is exactly what keeps the 740-line book out of the boot
 * parse. The view side re-exports it, so the reader, the jump drawer
 * and the ⋯ sheet read the same function (see views/mushafJump.js).
 *
 * Precedence: an explicit `page` wins whenever the URL carries one — the
 * spread, page-turn, jump and follow-along-recitation paths pass a page
 * and nothing else, and search's mushaf chip passes both. Otherwise a
 * resolvable ayah decides, through resolvePage(), the single reader of
 * mushaf-meta.json's 6,236 ayahPages entries. Otherwise the last-read
 * bookmark, exactly as before.
 *
 * `surah`/`ayah` come back null unless the corpus could PLACE the pair, so
 * a hand-typed `?s=2&ay=9999` (or a bare `?s=2`) renders an ordinary page
 * and marks nothing — and because a marker can only ever match an ayah
 * that is actually rendered, an ayah that is not on the resolved page
 * cannot mark anything either.
 *
 * Takes the whole state (rather than three arguments) so every call site
 * is a one-liner over the snapshot it already holds; it reads four fields
 * and never writes, so it stays as unit-testable as its neighbours.
 */
export function mushafRoutePage(state) {
  const params = state?.activeParams || {};
  const surah = Number(params.s);
  const ayah = Number(params.ay);
  const askedPage =
    Number.isInteger(surah) && surah > 0 && Number.isInteger(ayah) && ayah > 0
      ? resolvePage(state.mushaf?.meta?.ayahPages, surah, ayah)
      : null;
  const asked = Number(params.page);
  return {
    page: clampPage(
      // No page in the route: the bookmark, resolved through its ayah anchor
      // when it carries one (see bookmarkPage), else its stored page.
      Number.isInteger(asked) && asked > 0 ? asked : (askedPage ?? bookmarkPage(state))
    ),
    surah: askedPage ? surah : null,
    ayah: askedPage ? ayah : null,
  };
}
