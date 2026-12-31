/**
 * core/config/quran.js — Qur'an corpus, Mushaf, tafsir, tajweed-pool,
 * hadith and reciter data URLs + translation-edition helpers.
 * (Split from core/config.js; re-exported by that facade so every existing
 * `.../config.js` import keeps working.)
 */

export const QURAN_META_URL = 'data/quran-meta.json';
export const QURAN_SURAH_URL = (n) => `data/quran/${encodeURIComponent(n)}.json`;

// v3.15: selectable Qur'an translations. The DEFAULT edition (en-sahih) is
// inline in data/quran/*.json exactly as it has always been; the four
// additional editions are slim per-surah overlays under
// data/translations/{id}/{surah}.json, lazily fetched (the service worker's
// stale-while-revalidate data rule covers nested paths) and merged onto the
// corpus doc by app.js before dispatch — so both readers, deep links and
// the search index all render/index the selected edition with zero
// per-view branching. Provenance: data/SOURCES.md + CREDITS.md.
export const TRANSLATION_EDITIONS = [
  {
    id: 'en-sahih',
    native: 'English',
    lang: 'English',
    author: 'Sahih International',
    dir: 'ltr',
    // en-sahih is inline in the corpus — no overlay files exist for it.
    inline: true,
  },
  {
    id: 'ur-jalandhry',
    native: 'اردو',
    lang: 'Urdu',
    author: 'Fateh Muhammad Jalandhry',
    dir: 'rtl',
  },
  {
    id: 'fr-hamidullah',
    native: 'Français',
    lang: 'French',
    author: 'Muhammad Hamidullah',
    dir: 'ltr',
  },
  {
    id: 'tr-diyanet',
    native: 'Türkçe',
    lang: 'Turkish',
    author: 'Diyanet İşleri Başkanlığı',
    dir: 'ltr',
  },
  {
    id: 'id-kemenag',
    native: 'Bahasa Indonesia',
    lang: 'Indonesian',
    author: 'Indonesian Islamic Affairs Ministry (Kemenag)',
    dir: 'ltr',
  },
];
export const DEFAULT_TRANSLATION_EDITION = 'en-sahih';
export const TRANSLATION_URL = (edKey, n) =>
  `data/translations/${encodeURIComponent(edKey)}/${encodeURIComponent(n)}.json`;

/**
 * Pure overlay: attach an edition's translation texts onto a corpus surah
 * doc WITHOUT mutating either input. Falls back to the doc's own text
 * (Sahih International) per-ayah whenever the overlay record is missing or
 * empty, so a partial/corrupt overlay file can never blank a verse.
 */
export function overlayTranslation(doc, tdoc) {
  if (!doc || !Array.isArray(doc.ayahs)) return doc;
  const rows = tdoc && Array.isArray(tdoc.ayahs) ? tdoc.ayahs : null;
  if (!rows || rows.length !== doc.ayahs.length) return doc;
  return {
    ...doc,
    ayahs: doc.ayahs.map((a, i) => {
      const t =
        rows[i] && typeof rows[i].translation === 'string' ? rows[i].translation.trim() : '';
      return t ? { ...a, translation: t } : { ...a };
    }),
  };
}

/** Allowlist guard for the persisted quranTranslation setting. */
export function asTranslationEdition(v, fallback = DEFAULT_TRANSLATION_EDITION) {
  return TRANSLATION_EDITIONS.some((e) => e.id === v) ? v : fallback;
}

export const MUSHAF_META_URL = 'data/mushaf-meta.json';
// (2026-12-26) the print's page-and-line grid: which words sit on which of the
// fifteen printed lines. Fetched with the page index, not per page.
export const MUSHAF_LINES_URL = 'data/mushaf/lines.json';
export const MUSHAF_PAGE_URL = (n) => `data/mushaf/${encodeURIComponent(n)}.json`;
// (2026-12-28, 5.17.377) the print's own per-page glyph face: the Madani mushaf's
// page fonts, published by the King Fahd Complex and served unpadded. The page's
// line widths come from this file, so a page without it is not drawn as a page.
export const MUSHAF_GLYPH_FONT_BASE = 'https://static.qurancdn.com/fonts/quran/hafs/v2/woff2';
export const MUSHAF_GLYPH_FONT_URL = (n) => `${MUSHAF_GLYPH_FONT_BASE}/p${Number(n)}.woff2`;

/**
 * (2026-12-30) THE BUCKET THE 604 PAGE FACES LIVE IN.
 *
 * Named here and duplicated in sw.js, because the worker cannot import this
 * module. tests/mushaf-font-cache.test.js asserts the two strings are equal, so
 * the duplication cannot drift silently. It is deliberately NOT versioned with
 * the release: the faces are CDN bytes that do not change when the app does, and
 * a reader who spent 80MB on them must not lose them to a version bump.
 */
// (2026-12-30, verdict fa18e628) THE NAME CARRIES THE CUT, so a change to the
// URL set retires the old bucket instead of orphaning it. The worker keeps the
// bucket it is told to keep; if the CDN path or the face cut moved and the name
// did not, 94MB of keys nobody can match would sit in a cache activate is told
// not to delete, and the reader would download a second 94MB. A bare marker in
// the name is not enough: the cut has to be the thing the URLs are built from,
// which is why it is a piece of MUSHAF_GLYPH_FONT_BASE below.
export const MUSHAF_FONT_CUT = 'hafs-v2';
export const MUSHAF_FONT_CACHE_PREFIX = 'nur-mushaf-fonts-';
export const MUSHAF_FONT_CACHE = `${MUSHAF_FONT_CACHE_PREFIX}${MUSHAF_FONT_CUT}`;

/** The host those faces come from, so the worker can recognise them. */
export const MUSHAF_FONT_HOST = (() => {
  try {
    return new URL(MUSHAF_GLYPH_FONT_BASE).hostname;
  } catch {
    return '';
  }
})();
// (2026-12-29, 5.17.377) the surah-name face: one file for all 114 names, each
// composed from the chapter number alone through the font's liga feature. The
// print's band sets the name as a composed cartouche, so the band needs this
// face; without it the band falls back to the name in plain type.
export const MUSHAF_SURAH_NAMES_FONT_URL =
  'https://static.qurancdn.com/fonts/quran/surah-names/v2/sura_names.woff2';
export const MUSHAF_PAGE_COUNT = 604;
export const RECITERS_URL = 'data/reciters.json';
export const DEFAULT_RECITER = 'ar.alafasy';
/** Offline-readable provider manifest for ayah-first audio fallback policy. */
export const AUDIO_PROVIDERS_URL = 'data/audio-providers.json';
export const quranAudioUrl = (reciterId, globalAyahNumber, bitrate = 128) =>
  `https://cdn.islamic.network/quran/audio/${bitrate}/${encodeURIComponent(reciterId)}/${globalAyahNumber}.mp3`;
/**
 * (v5.10.8) Per-voice bitrate ladders, derived from the CDN's own
 * by-ayah listing (full 6236-file census): voices that only ship 64kbps
 * (Sudais, Abdulbasit, Shuraym, Hani, Sowaid, Basfar) or only 128kbps
 * (Ayyoub, Jibreel, Minshawi) skip their missing rung instead of burning
 * a doomed 404 fetch on every ayah — noticeable on slow networks.
 * Unlisted voices keep the default [128, 64] pair.
 */
export const VERSE_BITRATES = Object.freeze({
  'ar.abdulbasitmurattal': [64],
  'ar.abdurrahmaansudais': [64],
  'ar.muhammadayyoub': [128],
  'ar.muhammadjibreel': [128],
  'ar.minshawi': [128],
  'ar.saoodshuraym': [64],
  'ar.hanirifai': [64],
  'ar.aymanswoaid': [64],
  'ar.abdullahbasfar': [64],
});
/**
 * Same CDN, per-surah files: the cross-engine fallback. When a moshaf
 * server is unreachable the full-surah player retries once through this
 * URL (default voice) instead of failing outright — same documented CDN
 * family as quranAudioUrl, best-effort with honest failure states.
 */
export const quranAudioSurahUrl = (reciterId, surahNumber, bitrate = 128) =>
  `https://cdn.islamic.network/quran/audio-surah/${bitrate}/${encodeURIComponent(reciterId)}/${Math.floor(Number(surahNumber))}.mp3`;

/**
 * Per-word grammar (root, i'rab case, sarf/verb pattern, POS) for all
 * 77,429 words of the Qur'an, plus an English word-by-word gloss and
 * transliteration — bundled on-device, one compact file per surah.
 * Derived from the Quranic Arabic Corpus morphology data and a
 * word-by-word translation dataset (see data/SOURCES.md for attribution).
 */
export const QURAN_WORDS_URL = (n) => `data/quran-words/${encodeURIComponent(n)}.json`;
/** Full token-level contextual study layer: concise Arabic context meaning + i'rab for all 77,429 corpus words. */
export const QURAN_WORD_STUDY_URL = (n) => `data/quran-word-study/${encodeURIComponent(n)}.json`;
/** Root -> occurrences index (for "where else does this root appear" lookups). */
export const QURAN_ROOTS_URL = 'data/quran-roots.json';
/** (v5.2.75, UP-01) lemma study notes for the word popup (app-authored).
 *  Not precached — fetched once on first word-study open and kept offline
 *  by the SW's stale-while-revalidate /data strategy, like every corpus
 *  tier above. */
export const QURAN_DICT_URL = 'data/quran-dict.json';
/** (v5.6.0) root core-meanings for the word popup (app-authored, one
 *  line per root, AR+EN). Same fetch-once tier as the lemma dict. */
export const ROOTS_MEANING_URL = 'data/quran-roots-meaning.json';
/** Root-family browser index (v3.22.0): UNCAPPED occurrence lists (~2.3 MB).
 *  Not precached — fetched once when the browser view is first opened and
 *  kept offline by the SW's stale-while-revalidate /data strategy. */
export const QURAN_ROOTS_FULL_URL = 'data/quran-roots-full.json';

/**
 * Tafsir + grammar (i'rab/sarf/gharib) sources. The catalog lists every
 * edition; `bundled: true` editions ship on-device in data/tafsir/<id>/ and
 * never touch the network. `bundled: false` editions are classical
 * multi-volume works too large to ship (Tabari/Qurtubi alone are 100MB+
 * across the whole Qur'an) — they're fetched once, on explicit request,
 * straight from the same public source the bundled set was built from, and
 * cached by the service worker for offline reading ever after. This
 * mirrors exactly how QURAN_RECITERS audio already works in this app.
 */
export const TAFSIR_EDITIONS_URL = 'data/tafsir-editions.json';
export const TAFSIR_TEXT_URL = (editionId, n) =>
  `data/tafsir/${encodeURIComponent(editionId)}/${encodeURIComponent(n)}.json`;
export const TAFSIR_REMOTE_URL = (slug, n) =>
  `https://raw.githubusercontent.com/spa5k/tafsir_api/main/tafsir/${encodeURIComponent(slug)}/${encodeURIComponent(n)}.json`;

/** Curated ayahs for the Tajweed practice/drill mode, grouped by rule —
 *  see build_tajweed_pool.mjs (not shipped; a one-time data-build script)
 *  for how the pool was mined from the classifier in tajweed.js. */
export const TAJWEED_PRACTICE_POOL_URL = 'data/tajweed-practice.json';

/** (v4.6.0) Id allowlists for the tajweed prefs sanitizer — kept in
 *  lockstep with domain/tajweed.js's TAJWEED_RULES / TAJWEED_FAMILIES.
 *  (Duplicated as frozen id arrays here so core/config.js stays free of
 *  a domain import — config is loaded before everything else.) */
export const TAJWEED_RULE_ID_SET = new Set([
  'idgham_mutajanisayn',
  'idgham_mutaqaribayn',
  'hamzat_wasl',
  'lam_shamsiyyah',
  'ghunnah',
  'ikhfa',
  'iqlab',
  'idgham_ghunnah',
  'idgham_no_ghunnah',
  'idgham_shafawi',
  'ikhfa_shafawi',
  'izhar_shafawi',
  'qalqalah',
  'tafkhim',
  'madd_2',
  'madd_iwad',
  'madd_badal',
  'madd_246',
  'madd_munfasil',
  'madd_silah',
  'madd_muttasil',
  'madd_6',
]);
export const TAJWEED_FAMILY_ID_SET = new Set([
  'assimilation',
  'silent',
  'nasal',
  'qalqalah',
  'heavy',
  'madd',
  'plain',
]);

/**
 * Ahadeeth library (v3.9): one compact JSON per book + an index, built by
 * scripts/build-hadith.mjs from public-domain collection texts (see
 * data/SOURCES.md). The small bundled books (Nawawi/Qudsi) are SW-precached;
 * the two big Sahihs are fetched on first open and cached offline forever
 * by the service worker's stale-while-revalidate data rule.
 */
export const HADITH_INDEX_URL = 'data/hadith/index.json';
export const HADITH_BOOK_URL = (id) => `data/hadith/${encodeURIComponent(id)}.json`;

/**
 * Verse-by-verse reciters available via the Al Quran Cloud CDN
 * (cdn.islamic.network — free, no API key, documented for direct client-side
 * use: https://alquran.cloud/cdn). Playback happens straight from the
 * person's browser to that CDN; nothing is proxied or bundled by this app,
 * and nothing plays without the person tapping play.
 *
 * (v5.2.61) 5 → 10: every id below was verified live against the CDN's own
 * edition list (type=versebyverse) plus a byte-serving HEAD per file —
 * 403s (saoodshuraym, abdullahbasfar, parhizgar) were probed and excluded,
 * which is exactly why the allowlist exists instead of free-form ids.
 */
export const QURAN_RECITERS = Object.freeze([
  { id: 'ar.alafasy', nameEn: 'Mishary Alafasy', nameAr: 'مشاري العفاسي' },
  { id: 'ar.husary', nameEn: 'Mahmoud Al-Husary', nameAr: 'محمود الحصري' },
  { id: 'ar.abdulbasitmurattal', nameEn: 'Abdul Basit (Murattal)', nameAr: 'عبد الباسط عبد الصمد' },
  { id: 'ar.abdurrahmaansudais', nameEn: 'Abdurrahman As-Sudais', nameAr: 'عبدالرحمن السديس' },
  { id: 'ar.mahermuaiqly', nameEn: 'Maher Al Muaiqly', nameAr: 'ماهر المعيقلي' },
  { id: 'ar.husarymujawwad', nameEn: 'Husary (Mujawwad)', nameAr: 'محمود خليل الحصري (المجود)' },
  { id: 'ar.muhammadayyoub', nameEn: 'Muhammad Ayyoub', nameAr: 'محمد أيوب' },
  { id: 'ar.muhammadjibreel', nameEn: 'Muhammad Jibreel', nameAr: 'محمد جبريل' },
  { id: 'ar.hudhaify', nameEn: 'Hudhaify', nameAr: 'علي بن عبدالرحمن الحذيفي' },
  { id: 'ar.ahmedajamy', nameEn: 'Ahmed Ajamy', nameAr: 'أحمد العجمي' },
  // (v5.10.8) six more CDN-verified voices (full 6236-file coverage at the
  // listed bitrates, EveryAyah mirrors HEAD-checked) — the "only 10"
  // restriction is gone; the picker groups them with the incumbents.
  { id: 'ar.minshawi', nameEn: 'Minshawi (Murattal)', nameAr: 'محمد صديق المنشاوي' },
  { id: 'ar.shaatree', nameEn: 'Abu Bakr Al-Shatri', nameAr: 'أبو بكر الشاطري' },
  { id: 'ar.saoodshuraym', nameEn: 'Saood Ash-Shuraym', nameAr: 'سعود الشريم' },
  { id: 'ar.hanirifai', nameEn: 'Hani Ar-Rifai', nameAr: 'هاني الرفاعي' },
  { id: 'ar.aymanswoaid', nameEn: 'Ayman Sowaid', nameAr: 'أيمن سويد' },
  { id: 'ar.abdullahbasfar', nameEn: 'Abdullah Basfar', nameAr: 'عبد الله بصفر' },
]);

/**
 * (2026-12-31, Main) THE FULL-SURAH CATALOG'S IDS FOR THE SAME VOICES THE VERSE CDN SERVES.
 *
 * The two catalogs share no id space: data/reciters.json is 312 entries keyed `qa-*` and `mp3-*`
 * from quranicaudio and mp3quran, and the verse catalog above is sixteen `ar.*` ids. A reader who
 * picked his reciter from the 312 was being told that the reciter has no verse-by-verse recording -
 * a claim about another library that we cannot know and that is false for every entry here. This
 * table is how a reader keeps his own voice: the verse session resolves through it and says nothing,
 * because nothing was substituted.
 *
 * THE BAR FOR AN ENTRY IS THE PERSON AND THE KIND. Name matching alone gives 54 of the 312 and is
 * not enough: it brings in Mujawwad, Muallam teaching versions, recitations with children, Taraweeh,
 * partial and "older" sets, translation-interleaved walks, and other rewaya (Warsh, Qaloon, Doori,
 * Sho'bah). Those are different recordings of the same man, so playing the murattal under them would
 * be the same fault in a quieter form. Every entry below is a plain Hafs murattal entry.
 *
 * EACH ENTRY CARRIES ITS OWN EVIDENCE, as fields rather than prose, so the next person can argue
 * with the entry instead of with a comment: the name in each catalog, the rewaya, and `kindBasis` -
 * either the rewaya the source states, or the fact that the entry is unlabelled in a catalog that
 * labels its variants (quranicaudio labels its Warsh, Qaloon, Doori, Mujawwad, Taraweeh, partial and
 * translation sets, so an unlabelled entry is that catalog's default).
 *
 * WHAT THE TABLE CLAIMS IS THE RECITER, NOT THE SESSION. Two catalogs can hold different sittings of
 * one man, and this table does not claim they are the same audio. The fault it repairs was a
 * different reciter. It grows by listening, not by widening the name match, and tests/verse-voice-
 * notice.test.js fails if an id here stops existing in either catalog.
 */
export const VERSE_VOICE_OF = Object.freeze({
  'qa-5': {
    verseId: 'ar.alafasy',
    fullName: 'Mishari Rashid al-`Afasy',
    verseName: 'Mishary Alafasy',
    rewaya: '',
    kindBasis: 'unlabelled in a catalog that labels its variants',
  },
  'mp3-123-123': {
    verseId: 'ar.alafasy',
    fullName: 'Mishary Alafasi',
    verseName: 'Mishary Alafasy',
    rewaya: "Hafs A'n Assem - Murattal",
    kindBasis: "stated: Hafs A'n Assem - Murattal",
  },
  'qa-7': {
    verseId: 'ar.abdurrahmaansudais',
    fullName: 'Abdur-Rahman as-Sudais',
    verseName: 'Abdurrahman As-Sudais',
    rewaya: '',
    kindBasis: 'unlabelled in a catalog that labels its variants',
  },
  'mp3-54-54': {
    verseId: 'ar.abdurrahmaansudais',
    fullName: 'Abdulrahman Alsudaes',
    verseName: 'Abdurrahman As-Sudais',
    rewaya: "Hafs A'n Assem - Murattal",
    kindBasis: "stated: Hafs A'n Assem - Murattal",
  },
  'qa-3': {
    verseId: 'ar.shaatree',
    fullName: 'Abu Bakr al-Shatri',
    verseName: 'Abu Bakr Al-Shatri',
    rewaya: '',
    kindBasis: 'unlabelled in a catalog that labels its variants',
  },
  'mp3-4-4': {
    verseId: 'ar.shaatree',
    fullName: 'Shaik Abu Bakr Al Shatri',
    verseName: 'Abu Bakr Al-Shatri',
    rewaya: "Hafs A'n Assem - Murattal",
    kindBasis: "stated: Hafs A'n Assem - Murattal",
  },
  'qa-19': {
    verseId: 'ar.ahmedajamy',
    fullName: 'Ahmed ibn Ali al-Ajmy',
    verseName: 'Ahmed Ajamy',
    rewaya: '',
    kindBasis: 'unlabelled in a catalog that labels its variants',
  },
  'mp3-5-5': {
    verseId: 'ar.ahmedajamy',
    fullName: 'Ahmad Al-Ajmy',
    verseName: 'Ahmed Ajamy',
    rewaya: "Hafs A'n Assem - Murattal",
    kindBasis: "stated: Hafs A'n Assem - Murattal",
  },
  'qa-8': {
    verseId: 'ar.hudhaify',
    fullName: 'Ali Abdur-Rahman al-Huthaify',
    verseName: 'Hudhaify',
    rewaya: '',
    kindBasis: 'unlabelled in a catalog that labels its variants',
  },
  'mp3-74-74': {
    verseId: 'ar.hudhaify',
    fullName: 'Ali Alhuthaifi',
    verseName: 'Hudhaify',
    rewaya: "Hafs A'n Assem - Murattal",
    kindBasis: "stated: Hafs A'n Assem - Murattal",
  },
  'qa-16': {
    verseId: 'ar.husary',
    fullName: 'Mahmoud Khaleel Al-Husary',
    verseName: 'Mahmoud Al-Husary',
    rewaya: '',
    kindBasis: 'unlabelled in a catalog that labels its variants',
  },
  'mp3-118-118': {
    verseId: 'ar.husary',
    fullName: 'Mahmoud Khalil Al-Hussary',
    verseName: 'Mahmoud Al-Husary',
    rewaya: "Hafs A'n Assem - Murattal",
    kindBasis: "stated: Hafs A'n Assem - Murattal",
  },
  'qa-6': {
    verseId: 'ar.minshawi',
    fullName: 'Muhammad Siddiq al-Minshawi',
    verseName: 'Minshawi (Murattal)',
    rewaya: '',
    kindBasis: 'unlabelled in a catalog that labels its variants',
  },
  'mp3-112-112': {
    verseId: 'ar.minshawi',
    fullName: 'Mohammed Siddiq Al-Minshawi',
    verseName: 'Minshawi (Murattal)',
    rewaya: "Hafs A'n Assem - Murattal",
    kindBasis: "stated: Hafs A'n Assem - Murattal",
  },
  'qa-22': {
    verseId: 'ar.muhammadayyoub',
    fullName: 'Muhammad Ayyoob',
    verseName: 'Muhammad Ayyoub',
    rewaya: '',
    kindBasis: 'unlabelled in a catalog that labels its variants',
  },
  'mp3-109-109': {
    verseId: 'ar.muhammadayyoub',
    fullName: 'Mohammed Ayyub',
    verseName: 'Muhammad Ayyoub',
    rewaya: "Hafs A'n Assem - Murattal",
    kindBasis: "stated: Hafs A'n Assem - Murattal",
  },
  'qa-12': {
    verseId: 'ar.muhammadjibreel',
    fullName: 'Muhammad Jibreel',
    verseName: 'Muhammad Jibreel',
    rewaya: '',
    kindBasis: 'unlabelled in a catalog that labels its variants',
  },
  'mp3-111-111': {
    verseId: 'ar.muhammadjibreel',
    fullName: 'Mohammed Jibreel',
    verseName: 'Muhammad Jibreel',
    rewaya: "Hafs A'n Assem - Murattal",
    kindBasis: "stated: Hafs A'n Assem - Murattal",
  },
  'qa-4': {
    verseId: 'ar.saoodshuraym',
    fullName: 'Sa`ud ash-Shuraym',
    verseName: 'Saood Ash-Shuraym',
    rewaya: '',
    kindBasis: 'unlabelled in a catalog that labels its variants',
  },
  'mp3-31-31': {
    verseId: 'ar.saoodshuraym',
    fullName: 'Saud Al-Shuraim',
    verseName: 'Saood Ash-Shuraym',
    rewaya: "Hafs A'n Assem - Murattal",
    kindBasis: "stated: Hafs A'n Assem - Murattal",
  },
  'mp3-102-102': {
    verseId: 'ar.mahermuaiqly',
    fullName: 'Maher Al Meaqli',
    verseName: 'Maher Al Muaiqly',
    rewaya: "Hafs A'n Assem - Murattal",
    kindBasis: "stated: Hafs A'n Assem - Murattal",
  },
  'mp3-89-89': {
    verseId: 'ar.hanirifai',
    fullName: 'Hani Arrifai',
    verseName: 'Hani Ar-Rifai',
    rewaya: "Hafs A'n Assem - Murattal",
    kindBasis: "stated: Hafs A'n Assem - Murattal",
  },
});

/** Verse-voice allowlist: the CDN namespace only serves these five ids —
 *  anything else 404s at play time, so settings coerce to it on load. */
export const QURAN_RECITER_IDS = Object.freeze(new Set(QURAN_RECITERS.map((r) => r.id)));

/** Display name for a verse voice (falls back to the raw id for unknown input). */
export function reciterDisplayName(id, lang = 'en') {
  const r = QURAN_RECITERS.find((v) => v.id === id);
  if (!r) return String(id || '');
  return lang === 'ar' ? r.nameAr : r.nameEn;
}
