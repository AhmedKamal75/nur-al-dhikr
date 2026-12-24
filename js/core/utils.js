/**
 * utils.js
 * Small, pure, dependency-free helper functions.
 * Never imports state, storage, or the DOM directly (except where explicitly a DOM helper).
 */

/** Generate a reasonably unique id (not cryptographically secure, fine for local content). */
export function uid(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 9);
  const time = Date.now().toString(36);
  return `${prefix}-${time}-${rand}`;
}

/** Deep clone via structured clone with JSON fallback. */
export function clone(value) {
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(value);
    } catch {
      /* fallthrough */
    }
  }
  return JSON.parse(JSON.stringify(value));
}

/** Debounce a function by `wait` milliseconds. */
export function debounce(fn, wait = 150) {
  let t = null;
  /** (v4.3) cancel(): drop a pending trailing call without running it —
   *  store.flushPersist() uses it so a flushed save isn't immediately
   *  duplicated by the still-armed debounce timer. */
  function debounced(...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), wait);
  }
  debounced.cancel = () => {
    clearTimeout(t);
    t = null;
  };
  return debounced;
}

/** Throttle a function to run at most once per `wait` milliseconds. */
export function throttle(fn, wait = 100) {
  let last = 0;
  let timer = null;
  return function throttled(...args) {
    const now = Date.now();
    const remaining = wait - (now - last);
    if (remaining <= 0) {
      last = now;
      fn.apply(this, args);
    } else {
      clearTimeout(timer);
      timer = setTimeout(() => {
        last = Date.now();
        fn.apply(this, args);
      }, remaining);
    }
  };
}

/** Strip Arabic diacritics (tashkeel) and normalize alef/ya/ta-marbuta variants for search. */
export function normalizeArabic(str = '') {
  return String(str)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '') // diacritics + tatweel
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627') // alef variants -> ا
    .replace(/\u0629/g, '\u0647') // ta marbuta -> ha
    .replace(/\u0649/g, '\u064A') // alef maksura -> ya
    .replace(/\u0624/g, '\u0648') // waw hamza -> waw
    .replace(/\u0626/g, '\u064A') // ya hamza -> ya
    .trim();
}

/** Normalize any search string: lowercase, strip diacritics, collapse whitespace. */
export function normalizeSearch(str = '') {
  return normalizeArabic(String(str).toLowerCase())
    .replace(/[\u0021-\u002F\u003A-\u0040\u005B-\u0060\u007B-\u007E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Pre-normalizer for Qur'anic text before normalizeSearch(): aligns
 *  Uthmani orthography with what a person can actually TYPE.
 *    - The small-high aleph (U+0670, e.g. عَٰلَمِينَ) SUPPLEMENTS/SUPPLANTS
 *      a written alef in this source, so it is SUBSTITUTED with 'ا' — a
 *      user typing 'عالمين' must match, and deleting the mark instead made
 *      them silently miss (the v3.6 sanity run caught exactly this).
 *    - Everything else annotation-only is deleted: cluster-end ligatures &
 *      small-high marks (U+06D6..U+06ED incl. the small-high sukun this
 *      text uses instead of U+0652 in several common particles), the ayah
 *      sign (U+06DD), madda/hamza combining marks (U+0653..U+0655), the
 *      standalone hamza mark (U+0674), Arabic honorifics (U+0610..U+061A).
 *  Search-only: display text never passes through here. */
/**
 * Pre-normalizer for the LIBRARY's Arabic (adhkar, duas, hadith), which is the
 * other half of the same problem and must not be solved by the same function.
 *
 * C106c - why these two exist and why merging them looks like tidying and is
 * not. Both corpora carry annotation marks outside the plain diacritic block,
 * so both need them deleted. They differ on exactly one character: U+0670.
 *   - In the Qur'an's Uthmani text U+0670 SUPPLEMENTS a written alef, so it is
 *     SUBSTITUTED with 'ا' (عَٰلَمِينَ must match a typed عالمين).
 *   - In the library it STANDS IN FOR the alef: «هذا» appears 150 times,
 *     «إله» 103, «على» 387 with the mark where the alef would be. Substituting
 *     there produces «هاذا», «الاه», «عليا» and breaks searches for the words
 *     as they are written.
 * So: this one DELETES U+0670 (normalizeSearch's own diacritic block already
 * does) and keeps the rest of the deletion set. tests/library-search-fold.test.js
 * asserts both halves against real corpus rows, so unifying the two functions
 * fails there rather than in a reader's results.
 */
export function stripLibraryAnnotations(str = '') {
  return String(str).replace(/[\u0610-\u061A\u0653-\u0655\u0674\u06D6-\u06ED\u06DD]/g, '');
}

/** The library's search fold: strip its annotation marks, then normalize. */
export function normalizeLibrarySearch(str = '') {
  return normalizeSearch(stripLibraryAnnotations(String(str)));
}

export function stripQuranAnnotations(str = '') {
  return String(str)
    .replace(/\u0670/g, '\u0627')
    .replace(/[\u0610-\u061A\u0653-\u0655\u0674\u06D6-\u06ED]/g, '');
}

/** Get a localized field object { en, ar } safely, falling back across languages. */
export function pickLocale(field, lang = 'en') {
  if (field == null) return '';
  if (typeof field === 'string') return field;
  return field[lang] || field.en || field.ar || '';
}

/**
 * Strict locale pick: NO cross-language fallback. Returns the requested
 * side only (or '' when absent). Renderers that must never leak one
 * language into the other UI (virtues, translations under the strict
 * language-separation contract) use this; pickLocale stays for chrome
 * where a fallback is preferable to an empty label.
 */
export function pickStrict(field, lang = 'en') {
  if (field == null) return '';
  if (typeof field === 'string') return lang === 'en' ? field : '';
  const v = field[lang];
  return typeof v === 'string' ? v : '';
}

/**
 * (v4.5.2) The display name of a category — with a hard floor. The adhkar
 * library shipped nameless categories for months and the Library tiles +
 * the category header rendered EMPTY strings, which read as "someone
 * deleted the sections". pickLocale alone returns '' for a missing name;
 * this helper instead degrades to the prettified id ("post-prayer" ->
 * "Post Prayer") so a section tile can never render nameless again. The
 * data gate in tests/adhkar-gates.test.js pins the real names; this is
 * the belt to that suspenders.
 */
/**
 * (v5.17.313) Our own titles render their quantities in the reader's digits.
 *
 * "100 دعاء من الكتاب والسنة" is our copy and the 100 is a quantity — how many
 * duas the collection holds — so an Arabic reader should read «١٠٠ دعاء», the
 * same sentence in their numerals. This is a render-time transform, not a pass
 * over the data: a title that carries a KEY rather than a quantity (an edition
 * number, a volume in a citation) must not be converted, and the way to keep
 * that possible is to convert at the surface that knows it is showing a title.
 */
export function titleDigits(text, lang) {
  return lang === 'ar' ? toEasternArabicNumerals(text) : text;
}

export function categoryDisplayName(cat, lang = 'en') {
  const name = pickLocale(cat?.name, lang);
  if (name) return name;
  const id = String(cat?.id || '')
    .replace(/[-_]+/g, ' ')
    .trim();
  return id ? id.charAt(0).toUpperCase() + id.slice(1) : '';
}

/** Format a JS Date as YYYY-MM-DD (local time, stable for use as a stats key). */
const EASTERN_ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/**
 * Render a non-negative integer using Eastern Arabic-Indic numerals
 * (٠-٩) — the print convention for page/ayah/juz numbers in an Arabic
 * Mushaf, used regardless of the app's current UI language since it's
 * reproducing a fixed typographic feature of the physical book, not
 * translating UI chrome.
 */
export function toEasternArabicNumerals(n) {
  return String(n).replace(/[0-9]/g, (d) => EASTERN_ARABIC_DIGITS[Number(d)]);
}

export function dateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Add N days to a date, returning a new Date. */
export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

/** Clamp a number between min and max. */
export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

/**
 * (OPEN-ISSUES #19) Saturating ceilings for the tasbih lifetime counters.
 * `count` is bounded by its target, but `completedCycles` and
 * `totalRecitations` used to grow without bound — a mashed dial (or a
 * crafted backup/dispatch) could push them past 1e6 toward
 * Number.MAX_SAFE_INTEGER, where float precision, the `✓ N×` badge, and
 * localStorage health all degrade. Both saturate (Math.min) instead of
 * wrapping or resetting, so counting just stops growing — no UX change.
 * MAX_TOTAL_RECITATIONS matches the restore-time `asCount` ceiling in
 * core/state/restore.js so live state and restored state agree.
 */
export const MAX_COMPLETED_CYCLES = 999999;
export const MAX_TOTAL_RECITATIONS = 1e9;

/**
 * Human-readable byte size — the ONE formatter for the whole app (v4.1 dedup;
 * it previously shipped as two private copies with divergent semantics).
 *
 * (v5.17.299) The language is a REQUIRED argument. Until now this had no
 * language, so every call site rendered Latin digits and a Latin unit — even in
 * the Arabic interface, where "12.4 MB" becomes "MB 12.4" the moment a space
 * sits between digits and a left-to-right unit in a right-to-left paragraph.
 * The fix is not a wrapper and not a bidi control character: it is Arabic-Indic
 * digits and Arabic unit words, so the value is one right-to-left run and cannot
 * reorder, and it still reads correctly when copied, spoken or pasted.
 *
 * Conventions (creativity, v5.17.299):
 *  - Arabic-Indic digits ٠١٢٣٤٥٦٧٨٩, decimal separator U+066B «٫», so 12.4 is ١٢٫٤.
 *  - Unit words spelled out and invariant at every value — no dual, no plural,
 *    because these are foreign units that Arabic software treats as
 *    indeclinable. That removes the 3-10 problem instead of solving it thrice.
 *  - Zero takes a unit word too, so «بايت» joins the others.
 *  - «نحو» (about) is never added here: it belongs to estimates, and it lives in
 *    the sentence that makes the estimate, not in the number.
 *  - Mixed units are correct and are never normalised: «١٠٠ ميجابايت من أصل
 *    ٤٥٫٦ غيغابايت» is precise, while forcing one unit would round the small
 *    figure away or print a long decimal.
 *
 * Options:
 *  - kbPrec: fractional digits for the KB tier (0 for download sizes, 1 for the
 *    storage-estimate line). MB and GB are always 1.
 *  - nullish: return null for non-finite input (the data-health panel's
 *    "unknown" contract) instead of a zero size.
 */
const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const SIZE_UNITS = {
  en: { b: 'B', kb: 'KB', mb: 'MB', gb: 'GB' },
  ar: { b: 'بايت', kb: 'كيلوبايت', mb: 'ميجابايت', gb: 'غيغابايت' },
};

/** Latin digits and a dot to Arabic-Indic digits and the Arabic decimal mark. */
export function toArabicDigits(text) {
  return String(text)
    .replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)])
    .replace(/\./g, '\u066B');
}

export function formatBytes(n, lang, { kbPrec = 0, nullish = false } = {}) {
  if (lang !== 'en' && lang !== 'ar') {
    throw new TypeError(`formatBytes needs a language (en or ar), got ${String(lang)}`);
  }
  const units = SIZE_UNITS[lang];
  const num = (text) => (lang === 'ar' ? toArabicDigits(text) : text);
  const v = typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
  if (v == null) return nullish ? null : `${num('0')} ${units.b}`;
  if (v < 1024) return `${num(String(Math.round(v)))} ${units.b}`;
  // (v5.17.299) One decimal, dropped when it is a zero. «نحو ١٧٨٫٠ ميجابايت»
  // states an approximation to a tenth of a megabyte, which is a precision the
  // app does not have; «نحو ١٧٨ ميجابايت» is the same estimate without the
  // claim. A value that really has a decimal keeps it.
  // Trailing zeros go, and the decimal point with them; a value that really
  // carries a digit keeps it. Only a number that HAS a decimal point is
  // trimmed, so an integer like 100 is never touched.
  const dec = (text) => (text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text);
  if (v < 1024 * 1024) return `${num(dec((v / 1024).toFixed(kbPrec)))} ${units.kb}`;
  if (v < 1024 * 1024 * 1024) return `${num(dec((v / (1024 * 1024)).toFixed(1)))} ${units.mb}`;
  // (v5.17.301) The GB tier keeps two decimals, and the trailing-zero rule still
  // strips: 1064.1 MB is «١٫٠٦ غيغابايت» rather than «١ غيغابايت», because a
  // quota that rounds up to a whole gigabyte reads as full while the reader
  // still has room. 45.6 MB stays 45.6 — the MB tier is untouched.
  return `${num(dec((v / (1024 * 1024 * 1024)).toFixed(2)))} ${units.gb}`;
}

/**
 * The scroll behavior JS animations should use: 'smooth' unless the person
 * asked for reduced motion — via the OS setting OR the in-app toggle.
 * CSS prefers-reduced-motion rules cannot reach scrollIntoView() options,
 * so the five JS scroll sites call this instead of hardcoding 'smooth'.
 */
export function scrollBehavior() {
  if (typeof document !== 'undefined' && document.documentElement) {
    if (document.documentElement.getAttribute('data-reduce-motion') === 'true') return 'auto';
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'auto';
    } catch {
      /* matchMedia unavailable — fall through to smooth */
    }
  }
  return 'smooth';
}

/** Escape a string for safe HTML text-node insertion. */
export function escapeHTML(str = '') {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Prototype-pollution guard for restored/imported maps (S3). Any plain
 * object built with `out[k] = …` from hostile keys is a pollution sink:
 * `out["__proto__"] = value` mutates Object.prototype instead of storing
 * a key. Every sanitizer that copies map keys from a backup/import must
 * route keys through this (regex allowlists like SAFE_ID_RE do NOT stop
 * `__proto__` — it matches them).
 */
export function isSafeKey(k) {
  return typeof k === 'string' && k !== '__proto__' && k !== 'constructor' && k !== 'prototype';
}

/**
 * Shallow defensive copy of a hostile map: own enumerable string keys
 * minus prototype-pollution keys. For passthrough slices that need no
 * per-value typing (quranWords, tasbih, ramadanLog, …) — replaces a bare
 * `asObject()` return so an own `__proto__` data property from
 * JSON.parse can never ride into live state.
 */
export function cleanObject(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (isSafeKey(k)) out[k] = v;
  }
  return out;
}

/** Create a DOM element with attributes and children in one call. */
export function h(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    // NOTE (2026-09 audit S1): no `html` branch on purpose. h() never sets
    // innerHTML, so untrusted strings cannot become markup through this helper.
    // Do not re-add an html passthrough without a sanitizer + contract test.
    else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'dataset') {
      Object.entries(value).forEach(([k, v]) => {
        el.dataset[k] = v;
      });
    } else {
      el.setAttribute(key, value);
    }
  }
  const kids = Array.isArray(children) ? children : [children];
  for (const child of kids) {
    if (child == null || child === false) continue;
    el.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return el;
}

/** Result wrapper used by services per the architecture spec: { success, value, error }. */
export function ok(value) {
  return { success: true, value, error: null };
}
export function fail(error) {
  return { success: false, value: null, error: String((error && error.message) || error) };
}

/** Wrap a function so it never throws, returning a Result instead. */
export async function safe(fn) {
  try {
    return ok(await fn());
  } catch (err) {
    return fail(err);
  }
}

/** Basic Web Storage availability check (private-browsing / disabled storage). */
export function storageAvailable(kind = 'localStorage') {
  try {
    const s = window[kind];
    const x = '__storage_test__';
    s.setItem(x, x);
    s.removeItem(x);
    return true;
  } catch {
    return false;
  }
}

/** Trigger a haptic pulse if supported and enabled. */
export function vibrate(pattern = 10) {
  if (navigator.vibrate) {
    try {
      navigator.vibrate(pattern);
    } catch {
      /* ignore */
    }
  }
}

/**
 * (v5.17.329, C105) The folding the search uses, with a map back to raw offsets.
 *
 * `normalizeArabic()` deletes diacritics and maps letters (ta marbuta to ha,
 * alef maqsura to ya, alef variants to alef), so a search matches through the
 * folded string while the text on screen is the raw one. Anything that has to
 * point at the match - an excerpt, a highlight - needs to walk from a folded
 * index back to a raw index, and that is what this returns: the folded string
 * and, for every folded character, the raw index it came from.
 *
 * It lives here rather than in the palette because the palette and the mark
 * must not fold differently: the palette solved this first, for its own
 * excerpts, and `highlightMatch` kept matching the raw text literally, so a
 * search that found a row by folding could not mark what it found.
 */
const FOLD_DELETE = /[\u064B-\u0652\u0640\u0610-\u061A\u0653-\u0655\u0674\u06D6-\u06ED\u06DD]/;
const FOLD_MAP = {
  '\u0670': '\u0627',
  '\u0622': '\u0627',
  '\u0623': '\u0627',
  '\u0625': '\u0627',
  '\u0671': '\u0627',
  '\u0629': '\u0647',
  '\u0649': '\u064A',
  '\u0624': '\u0648',
  '\u0626': '\u064A',
};

export function foldWithOffsets(source) {
  const text = String(source ?? '');
  let folded = '';
  const offsets = [];
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (FOLD_DELETE.test(ch)) continue;
    for (const out of (FOLD_MAP[ch] || ch).toLowerCase()) {
      folded += out;
      offsets.push(i);
    }
  }
  return { folded, offsets };
}

/**
 * (v5.17.238, C44; moved here in v5.17.329, C105) One-line excerpt centred on
 * the first matching term, folded the way the search folds.
 *
 * A row that truncates from the head can show a result with no match in it: the
 * row says there is one and the text beside it has nothing marked, because the
 * match is past the cut. This spends the same budget around the match instead of
 * at the start, and it lives beside `foldWithOffsets` because the excerpt and the
 * mark must fold identically or one of them points nowhere.
 */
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
 * Wrap every occurrence of the search terms in <mark>, case-insensitively.
 *
 * (v5.17.329, C105) Both sides are folded with `foldWithOffsets` before the
 * match, and the mark is drawn on the raw span the folded index maps back to.
 * The old version ran a case-insensitive regex over the raw text, so a search
 * that matched by folding could not mark what it found: «بقره» never marked
 * «البقرة», and a vocalized row matched an unvocalized query and showed no mark
 * at all. One folding rule for finding and another for marking was the defect.
 * Latin text still matches case-insensitively, because folding lowercases.
 *
 * Text and match are escaped separately, so generated <mark> markup can never be
 * matched by a later term. Shared by every search-result template.
 */
export function highlightMatch(text, terms) {
  const source = String(text ?? '');
  const needles = [];
  for (const raw of terms || []) {
    const folded = foldWithOffsets(String(raw ?? '').trim()).folded;
    if (folded && !needles.includes(folded)) needles.push(folded);
  }
  if (!needles.length) return escapeHTML(source);
  const { folded, offsets } = foldWithOffsets(source);
  const spans = [];
  for (const needle of needles) {
    let from = 0;
    for (;;) {
      const at = folded.indexOf(needle, from);
      if (at === -1) break;
      spans.push([offsets[at], offsets[at + needle.length - 1] + 1]);
      from = at + needle.length;
    }
  }
  if (!spans.length) return escapeHTML(source);
  spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged = [];
  for (const span of spans) {
    const last = merged[merged.length - 1];
    if (last && span[0] <= last[1]) last[1] = Math.max(last[1], span[1]);
    else merged.push(span);
  }
  let out = '';
  let cursor = 0;
  for (const [start, end] of merged) {
    out += escapeHTML(source.slice(cursor, start));
    out += `<mark>${escapeHTML(source.slice(start, end))}</mark>`;
    cursor = end;
  }
  return out + escapeHTML(source.slice(cursor));
}

/**
 * Counted-noun phrase for aayah counts.
 *
 * Arabic grammar does not have English's "1 vs many" split: the plural covers
 * 3–10, and 11 and above take the SINGULAR ACCUSATIVE (١١ آيةً, not ١١
 * آيات) because the number above ten is read as a unit. English needs 1
 * singular, 0 and everything else plural.
 *
 * Extracted from mushafReader.js, which had this rule inline and privately.
 * The search screen was still using a bare "{n} ayahs" template, so searching
 * for a single word rendered "From the Qur'an 1 ayahs".
 */
