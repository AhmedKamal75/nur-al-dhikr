/**
 * search.js
 * Builds a lightweight in-memory search index from the loaded library
 * (state.library.itemIndex) and answers queries in well under 50ms even
 * for several thousand items, since everything is precomputed.
 */

import { normalizeSearch, normalizeLibrarySearch, pickLocale } from '../core/utils.js';
import { foldTranslit } from './rootAwareSearch.js';

let index = []; // [{ itemId, haystack, weightHints }]
let itemLookup = new Map();

/**
 * Build (or rebuild) the search index from the full item index.
 * Call once after boot and again whenever custom content changes.
 */
export function buildIndex(itemIndex) {
  index = [];
  itemLookup = new Map();
  for (const [itemId, entry] of Object.entries(itemIndex)) {
    const { item, category, document } = entry;
    const fields = [
      pickLocale(item.title, 'en'),
      pickLocale(item.title, 'ar'),
      item.arabic,
      item.transliteration,
      pickLocale(item.translation, 'en'),
      pickLocale(item.translation, 'ar'),
      pickLocale(item.virtues, 'en'),
      pickLocale(item.virtues, 'ar'),
      item.reference?.collection,
      item.reference?.book,
      item.reference?.chapter,
      item.reference?.narrator,
      item.reference?.grading,
      item.reference?.hadith,
      item.notes,
      item.tags?.length ? (Array.isArray(item.tags) ? item.tags.join(' ') : String(item.tags)) : '',
      pickLocale(category?.name, 'en'),
      pickLocale(category?.name, 'ar'),
      pickLocale(document?.metadata?.name, 'en'),
      pickLocale(document?.metadata?.name, 'ar'),
    ]
      .filter(Boolean)
      .join(' \u2022 ');

    const rec = {
      itemId,
      haystack: normalizeLibrarySearch(fields),
      titleHaystack: normalizeLibrarySearch(
        pickLocale(item.title, 'en') +
          ' ' +
          pickLocale(item.title, 'ar') +
          ' ' +
          item.arabic +
          ' ' +
          item.transliteration
      ),
      // (v5.17.60, merged-plan item 13) cross-script bridging: the
      // transliteration field folded with the same Latin fold as queries,
      // so a plain "sabr" reaches a "ṣabr" the exact fold cannot see.
      translitHay: foldTranslit(
        `${item.transliteration || ''} ${pickLocale(item.title, 'en') || ''}`
      ),
    };
    index.push(rec);
    itemLookup.set(itemId, entry);
  }
  return index.length;
}

/**
 * Search the index. Returns an array of { itemId, item, category, document, score }
 * ranked by relevance (title/exact matches first).
 *
 * (v5.17.60, merged-plan item 13) two recall aids that never reorder exact
 * hits: a Latin term also matches the folded transliteration haystack
 * (cross-script bridging, scored below a body hit), and `extraTerms`
 * (root-family Arabic forms from expandQueryWithRoots) append OR-matched
 * expansion hits with viaRoot:true AFTER every exact hit.
 * `savedIds` (Set of itemIds) narrows the pass to the caller's saved
 * subset (favorites + collection items) — the Saved scope of the global
 * search view. Ranking, normalization and root-expansion are identical to
 * an unscoped pass; an empty set honestly answers [].
 */
export function search(query, { limit = 50, extraTerms = null, savedIds = null } = {}) {
  const resultLimit = limit == null ? Infinity : Number(limit);
  const savedOnly = savedIds instanceof Set;
  if (savedOnly && savedIds.size === 0) return [];
  const safeLimit = Number.isFinite(resultLimit) ? Math.max(0, resultLimit) : Infinity;
  const q = normalizeLibrarySearch(query);
  if (!q) return [];
  const terms = q.split(' ').filter(Boolean);
  if (!terms.length) return [];

  const results = [];
  const exactIds = new Set();
  for (const rec of index) {
    if (savedOnly && !savedIds.has(rec.itemId)) continue;
    let score = 0;
    let allMatch = true;
    for (const term of terms) {
      const inTitle = rec.titleHaystack.includes(term);
      const inBody = rec.haystack.includes(term);
      // Bridging: a Latin term reaches the transliteration's folded form.
      const fl = foldTranslit(term);
      const inTranslit =
        !inTitle && !inBody && fl && fl.length >= 2 && rec.translitHay
          ? rec.translitHay.split(' ').some((w) => w === fl || (fl.length >= 4 && w.startsWith(fl)))
          : false;
      if (!inTitle && !inBody && !inTranslit) {
        allMatch = false;
        break;
      }
      if (inTitle) score += 5;
      else if (inBody) score += 1;
      else score += 0.5;
      if (rec.titleHaystack.startsWith(term)) score += 3;
    }
    if (allMatch) {
      exactIds.add(rec.itemId);
      results.push({ itemId: rec.itemId, score });
    }
  }

  results.sort((a, b) => b.score - a.score);
  const extras = Array.isArray(extraTerms) ? extraTerms.filter(Boolean) : [];
  if (extras.length) {
    const expanded = [];
    for (const rec of index) {
      if (exactIds.has(rec.itemId)) continue;
      if (savedOnly && !savedIds.has(rec.itemId)) continue;
      let hits = 0;
      for (const form of extras) {
        if (rec.haystack.includes(form) || rec.titleHaystack.includes(form)) hits += 1;
      }
      if (hits) expanded.push({ itemId: rec.itemId, score: 0.25 * hits, viaRoot: true });
    }
    expanded.sort((a, b) => b.score - a.score);
    for (const r of expanded) results.push(r);
  }
  return results.slice(0, safeLimit).map((r) => ({
    ...itemLookup.get(r.itemId),
    itemId: r.itemId,
    score: r.score,
    ...(r.viaRoot ? { viaRoot: true } : {}),
  }));
}

/**
 * Filter Quran surah metadata by number or name in any script. One shared
 * implementation for the reader's surah list and the command palette —
 * diacritic/alef/ta-marbuta insensitive via normalizeSearch (the old
 * inline filter was raw includes() and missed vocalized input).
 * Number match wins over name match; empty query returns all.
 */
export function searchSurahs(surahs, query) {
  const list = Array.isArray(surahs) ? surahs : [];
  const q = normalizeLibrarySearch(query);
  if (!q) return list;
  const terms = q.split(' ').filter(Boolean);
  if (!terms.length) return list;
  const scored = [];
  for (const s of list) {
    const hay = normalizeLibrarySearch(
      `${s.number} ${s.nameEn || ''} ${s.nameTransliteration || ''} ${s.nameAr || ''}`
    );
    let score = 0;
    let allMatch = true;
    for (const term of terms) {
      if (!hay.includes(term)) {
        allMatch = false;
        break;
      }
      score += String(s.number) === term ? 10 : hay.startsWith(term) ? 3 : 1;
    }
    if (allMatch) scored.push({ s, score });
  }
  scored.sort((a, b) => b.score - a.score || a.s.number - b.s.number);
  return scored.map((r) => r.s);
}

/**
 * Filter library entries ({item} objects, e.g. favorites or a collection)
 * by free text over titles, Arabic, transliteration and translations.
 * Used by small list views that sit outside the global index path.
 */
export function filterEntries(entries, query) {
  const q = normalizeLibrarySearch(query);
  if (!q) return Array.isArray(entries) ? entries : [];
  const terms = q.split(' ').filter(Boolean);
  if (!terms.length) return Array.isArray(entries) ? entries : [];
  return (Array.isArray(entries) ? entries : []).filter((entry) => {
    const item = entry?.item || {};
    const hay = normalizeLibrarySearch(
      [
        item.title?.en,
        item.title?.ar,
        item.arabic,
        item.transliteration,
        item.translation?.en,
        item.translation?.ar,
      ]
        .filter(Boolean)
        .join(' ')
    );
    return terms.every((term) => hay.includes(term));
  });
}
