/**
 * audioCatalog.js
 * The full-reciter catalog: 312 mushafs from mp3quran.net + quranicaudio.com
 * (both CORS-open, both serving per-surah files 001.mp3…114.mp3), loaded
 * lazily from data/reciters.json, plus user-added custom reciters (persisted
 * in settings) so *any* server following the same URL pattern can be added —
 * the generic answer to "I can't find my favorite reciter".
 *
 * Pure data + pure functions only; no DOM, no audio, no network beyond the
 * one lazy JSON fetch.
 */

import { RECITERS_URL } from '../core/config.js';
import { normalizeSearch } from '../core/utils.js';
import { fetchWithTimeout, FETCH_TIMEOUT_MS } from '../core/fetch.js';
import { actions, store } from '../core/state.js';

let catalogCache = null; // { kind, reciters: [...] }
let catalogPromise = null; // in-flight (or resolved) load; never null-while-loading

export function pad3(n) {
  return String(n).padStart(3, '0');
}

/** Per-surah audio URL for a catalog entry's server. */
export function surahUrl(server, surahNumber) {
  const base = String(server || '')
    .trim()
    .replace(/\/+$/, '');
  return `${base}/${pad3(surahNumber)}.mp3`.replace(/([^:])\/\//g, '$1/');
}

/** Moshaf id for a custom (user-added) server. Deterministic + stable. */
export function customMoshafId(server) {
  const base = String(server || '')
    .trim()
    .replace(/\/+$/, '')
    .toLowerCase();
  let h = 0;
  for (let i = 0; i < base.length; i += 1) {
    h = (h * 31 + base.charCodeAt(i)) | 0;
  }
  return `custom-${(h >>> 0).toString(36)}`;
}

/**
 * Riwaya (transmission) labels ship in Latin transliteration in the catalog.
 * This table renders the 20 distinct catalog values in Arabic; unmapped
 * input returns '' so the AR UI omits rather than leaks Latin (same
 * contract as domain/localeContent).
 */
const REWAYA_AR = new Map([
  ["Hafs A'n Assem - Murattal", 'حفص عن عاصم - مرتل'],
  ["Qalon A'n Nafi' - Murattal", 'قالون عن نافع - مرتل'],
  ["Warsh A'n Nafi' - Murattal", 'ورش عن نافع - مرتل'],
  ['Almusshaf Al Mojawwad - Almusshaf Al Mojawwad', 'المصحف المجود'],
  ["Aldori A'n Abi Amr - Murattal", 'الدوري عن أبي عمرو - مرتل'],
  ["Hafs A'n Assem - Featured Recitation", 'حفص عن عاصم - تلاوة مميزة'],
  ["AlDorai A'n Al-Kisa'ai - Murattal", 'الدوري عن الكسائي - مرتل'],
  ["Albizi A'n Ibn Katheer - Murattal", 'البزي عن ابن كثير - مرتل'],
  ["Sho'bah A'n Asim - Murattal", 'شعبة عن عاصم - مرتل'],
  ["Assosi A'n Abi Amr - Murattal", 'السوسي عن أبي عمرو - مرتل'],
  ["Khalaf A'n Hamzah - Murattal", 'خلف عن حمزة - مرتل'],
  ["Warsh A'n Nafi' Men Tariq Alazraq - Murattal", 'ورش عن نافع من طريق الأزرق - مرتل'],
  ["Qunbol A'n Ibn Katheer - Murattal", 'قنبل عن ابن كثير - مرتل'],
  [
    "Warsh A'n Nafi' Men  Tariq Abi Baker Alasbahani - Murattal",
    'ورش عن نافع من طريق أبي بكر الأصبهاني - مرتل',
  ],
  ["Albizi and Qunbol A'n Ibn Katheer - Murattal", 'البزي وقنبل عن ابن كثير - مرتل'],
  ["Almusshaf Al Mo'lim - Almusshaf Al Mo'lim", 'المصحف المعلم'],
  ["Ibn Thakwan A'n Ibn Amer - Murattal", 'ابن ذكوان عن ابن عامر - مرتل'],
  ["Qalon A'n Nafi' Men Tariq Abi Nasheet - Murattal", 'قالون عن نافع من طريق أبي نشيط - مرتل'],
  ["Rowis and Rawh A'n Yakoob Al Hadrami  - Murattal", 'رويس وروح عن يعقوب الحضرمي - مرتل'],
]);

/** Arabic riwaya label, or '' when unmapped/empty (caller omits it in AR). */
export function rewayaAr(rewaya) {
  const s = String(rewaya || '').trim();
  if (!s) return '';
  return REWAYA_AR.get(s) || '';
}

/**
 * Fetch the bundled catalog once; afterwards served from cache. Never
 * throws — on failure returns an empty list so the UI can still show
 * custom reciters and retry.
 */
export async function loadCatalog() {
  if (!catalogPromise) {
    // (B2) cache the PROMISE, not the intention: concurrent callers share
    // the live fetch instead of the second getting null ("catalog empty").
    catalogPromise = (async () => {
      // Fast path: already resolved successfully.
      if (catalogCache) return catalogCache;
      try {
        // (F-004) through the shared timeout layer (keeps force-cache:
        // the catalog is immutable release data, not SWR content).
        const res = await fetchWithTimeout(RECITERS_URL, {
          cache: 'force-cache',
          timeoutMs: FETCH_TIMEOUT_MS,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const doc = await res.json();
        catalogCache = Array.isArray(doc?.reciters) ? doc : { ...doc, reciters: [] };
        return catalogCache;
      } catch (err) {
        console.error('[audioCatalog] failed to load reciters.json', err);
        catalogPromise = null; // failed: next caller retries cleanly
        // v4.1: surface the failure so the Audio view can swap its permanent
        // skeleton for an error + Retry.
        store.dispatch(actions.setLoadError('reciters-catalog', true));
        return null;
      }
    })();
  }
  return catalogPromise;
}

/** Test-only: reset the catalog cache/promise between cases. */
export function resetCatalogForTests() {
  catalogCache = null;
  catalogPromise = null;
}

/** Strip Arabic diacritics + unify alef/ya so Arabic search matches. */
function normAr(s) {
  // Single shared normalizer (ta-marbuta, hamza carriers, tatweel,
  // punctuation and case all fold) — the old local regexes missed ة→ه
  // and ؤ/ئ, diverging from every other search in the app.
  return normalizeSearch(s);
}

/**
 * Search catalog + customs by name (EN/AR, diacritic-insensitive) or rewaya.
 * Empty query returns everything, alphabetical.
 */
export function searchReciters(query, customs = []) {
  const all = [
    ...(catalogCache?.reciters || []),
    ...customs.map((c) => ({ ...c, source: 'custom', rewaya: c.rewaya || '' })),
  ];
  const q = normAr(query);
  const hits = !q
    ? all
    : all.filter(
        (r) =>
          normAr(r.nameEn).includes(q) ||
          normAr(r.nameAr).includes(q) ||
          normAr(r.rewaya).includes(q) ||
          normAr(r.translation).includes(q) ||
          normAr(r.translationAr).includes(q)
      );
  return hits.sort((a, b) => (a.nameEn || '').localeCompare(b.nameEn || ''));
}

/**
 * Translation-track label for mashup rows (recitation + translated
 * narration): localized, '' for pure recitations. Lets the UI badge
 * these rows honestly instead of burying the translator in the name.
 */
export function translationLabel(reciter, lang = 'en') {
  const t = lang === 'ar' ? reciter?.translationAr : reciter?.translation;
  return typeof t === 'string' ? t.trim() : '';
}

/** Find one moshaf entry by id across catalog + customs. */
export function findMoshaf(id, customs = []) {
  const all = [...(catalogCache?.reciters || []), ...customs];
  return all.find((r) => r.id === id) || null;
}

/**
 * Validate a user-supplied custom server:
 *  - must be https (or http localhost/LAN for tests) and end with '/'
 *  - must contain no spaces
 * The caller may then HEAD {server}001.mp3 to confirm it really serves audio.
 * (v5.13.0, V3) http:// WAN servers allowed a MITM swap of Qur'an audio +
 * cleartext IP leak — require https outside localhost/LAN.
 */
export function validateCustomServer(raw) {
  const s = String(raw || '').trim();
  if (!/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(s)) return { ok: false, reason: 'invalid-url' };
  const isHttp = /^http:\/\//i.test(s);
  if (
    isHttp &&
    !/^(http:\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.))/i.test(s)
  ) {
    return { ok: false, reason: 'http-blocked' };
  }
  const base = s.endsWith('/') ? s : `${s}/`;
  return { ok: true, server: base };
}

/** Window the matching catalog without losing the selected identity. */
export function reciterCatalogPage(hits, selected, limit = 60) {
  const safe = Math.max(60, Math.floor(Number(limit) || 60));
  const unique = [...new Map(hits.map((entry) => [entry.id, entry])).values()];
  const rows = unique.slice(0, safe);
  const pinned = selected && !rows.some((entry) => entry.id === selected.id) ? selected : null;
  // The page size travels back with the page: the "show next N" button says N,
  // and a number typed into a string is a number that disagrees with the code.
  return { rows, pinned, shown: rows.length, total: unique.length, pageSize: safe };
}
