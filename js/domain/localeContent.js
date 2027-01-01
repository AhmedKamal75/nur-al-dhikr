/**
 * domain/localeContent.js
 * Strict language-separation helpers for devotional content rendering.
 *
 * Contract (Content & i18n audit):
 *   AR (`ar`): Arabic matn only. Transliteration and translation are NEVER
 *     rendered. Virtue/source/grade labels come from the Arabic side only —
 *     no English fallback. Latin-only metadata (unmapped collection strings,
 *     transliterated narrator names, English notes) is suppressed rather
 *     than leaked.
 *   EN (`en`): Arabic matn on top, then transliteration, then the English
 *     translation. Virtue/source read from the English side only.
 *
 * Pure functions only — no state, DOM, or network. Unit-tested in
 * tests/content-i18n-audit.test.js.
 */

import { pickLocale, pickStrict, toArabicDigits } from '../core/utils.js';
import { surahNameAr } from './surahMeta.js';
import { digits } from '../core/i18n/plural.js';
import { t } from '../core/i18n.js';

const ARABIC_SCRIPT_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** Strict locale pick re-exported for renderer convenience. */
export { pickStrict };

export function containsArabic(s) {
  return ARABIC_SCRIPT_RE.test(String(s || ''));
}

export function hasPendingScholarlyReview(item) {
  return typeof item?.review === 'string' && item.review.trim() !== '';
}

/**
 * Transliteration is an English-locale pronunciation aid: visible only in
 * EN when the field toggle allows it. The AR UI must never show it.
 */
export function showTransliterationFor(lang, allowed = true) {
  return lang !== 'ar' && allowed !== false;
}

/** Same rule for the translation block (translation.en only — see below). */
export function showTranslationFor(lang, allowed = true) {
  return lang !== 'ar' && allowed !== false;
}

/** EN UI reads translation.en exclusively (never the Arabic gloss). */
export function translationFor(item, lang) {
  if (lang === 'ar') return '';
  const t = item?.translation;
  if (t == null) return '';
  if (typeof t === 'string') return t;
  return typeof t.en === 'string' ? t.en : '';
}

/**
 * Content title in the active language with a locale-safe fallback: an
 * empty header is worse than a foreign one, but AR never falls back to
 * the Latin transliteration line (it falls back to the Arabic matn).
 * Returns '' when nothing is available — callers append their own last
 * resort (item.id, untitled label).
 */
export function contentTitleFor(item, lang) {
  return (
    pickStrict(item?.title, lang) ||
    (lang === 'ar' ? item?.arabic : item?.transliteration || item?.arabic) ||
    ''
  );
}

/**
 * (v5.17.308) A library section's name in the reader's language, with a repair
 * for records migrated before this release.
 *
 * Libraries imported by the old migration persisted `{ en: 'Section 1', ar: '' }`
 * — the Arabic side was simply never generated — so `pickLocale` fell back to the
 * English side and an Arabic reader saw "Section 3" in the contents list. Rather
 * than re-migrate or rewrite stored data, the
 * one reader that renders a section name falls back to the generated name when
 * the picked side is empty: old records read Arabic today, new ones never need
 * the fallback, and no stored value is touched.
 */
export function sectionNameFor(section, lang) {
  const picked = pickStrict(section?.name, lang);
  if (picked && picked.trim()) return picked;
  const order = Number(section?.order) || 1;
  const n = digits(order, lang);
  return t('library.sectionN', lang, { n });
}

/** Virtue in the active language only — missing side renders nothing. */
export function virtueFor(item, lang) {
  return pickStrict(item?.virtues, lang);
}

/**
 * Known source-collection prefixes → Arabic. Matching is prefix-based and
 * case-insensitive so 'Sahih Muslim 591' keeps its number: 'صحيح مسلم 591'.
 * An ongoing data migration (reference_{ar,en} pairs) will replace this table;
 * until then it is the single choke point for source localization.
 */
let COLLECTION_FOLDED = [];

/**
 * THE MAP IS THE TABLE. `data/reference-localisation.json` is read by the web
 * app and by the native app, and this file keeps no copy of the words it
 * carries: a second table here is a third table that drifts, which is the thing
 * the map exists to prevent. The file is loaded at boot (net.js) and handed in
 * through setReferenceLocalisation.
 *
 * Until it arrives, an unmapped Latin name renders as '' rather than as itself:
 * the strict language rule does not wait for a network request.
 */
export function setReferenceLocalisation(map) {
  LOCALISATION = map && typeof map === 'object' ? map : null;
  COLLECTION_FOLDED = Object.entries(LOCALISATION?.collections || {})
    .map(([prefix, ar]) => [foldCollectionSegment(prefix).trim(), ar])
    // longest-first so full-string entries like "sunan an-nasa'i (al-kubra)"
    // win over their bare prefix
    .sort((a, b) => b[0].length - a[0].length);
}

let LOCALISATION = null;

/**
 * Fold a collection segment for matching: lowercase + NFKD (Ṣaḥīḥ →
 * Sahih, Aḥmad → Ahmad) + curly/arabic quote unification (’‘ʿʾ` → ').
 * Whitespace survives so prefix-boundary checks keep working.
 */
function foldCollectionSegment(segment) {
  return String(segment || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘ʿʾ`]/g, "'");
}

function foldCollectionChar(ch) {
  if (/\s/.test(ch)) return ch;
  return ch
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘ʿʾ`]/g, "'");
}

/**
 * Map a folded prefix length back to a raw-string offset: folding only
 * ever deletes combining marks, so walk the raw text accumulating folded
 * lengths. The remainder is sliced from RAW (never folded) — folding
 * would strip Arabic maddas in mixed tails.
 */
function rawPrefixEnd(raw, foldedPrefixLen) {
  let f = 0;
  let i = 0;
  const s = String(raw || '');
  for (; i < s.length && f < foldedPrefixLen; i++) f += foldCollectionChar(s[i]).length;
  return i;
}

function mapSingleCollection(segment) {
  const raw = String(segment || '').trim();
  if (!raw) return '';
  if (containsArabic(raw)) return raw;
  // Match on the folded form so 'Ṣaḥīḥ Muslim', "Jami’ at-Tirmidhi" and
  // 'Qur’an' (curly) share their plain keys; slice remainders from RAW
  // via rawPrefixEnd so mixed Arabic tails survive byte-identical.
  const folded = foldCollectionSegment(raw).trim();
  // 'Quran ...' / "Qur'an ..." / 'Surah ...' keep the verse reference only:
  // a transliterated surah name ('al-Baqarah') would otherwise leak Latin.
  // The article form ("The Qur'an", as stored on glm-gt-025/027) maps too.
  const quranMatch = folded.match(/^(?:the\s+)?(qur'an|quran|surah)\b\s*(.*)$/s);
  if (quranMatch) {
    const rest = raw.slice(rawPrefixEnd(raw, quranMatch[0].length - quranMatch[2].length));
    const refNums = (rest.match(/\d+\s*:\s*\d+(?:\s*[-–]\s*\d+)?/g) || []).join('، ');
    const arabicBits = containsArabic(rest) ? rest.trim() : '';
    const keep = [arabicBits, refNums].filter(Boolean).join(' ');
    // THE ONE NAME THE MAP DOES NOT CARRY FOR THIS SLOT. The map's `collections`
    // has no Qur'an entry; it names the Qur'an only as a grade word ("قرآن"),
    // which is the right word in a citation's head and the wrong one where a
    // source is named. So this literal stays until the map gains a collection
    // entry for the Qur'an, and it is recorded in android/docs/CITATIONS.md as
    // the last name living in this file rather than in the map.
    return keep ? `القرآن الكريم ${keep}` : 'القرآن الكريم';
  }
  for (const [prefix, ar] of COLLECTION_FOLDED) {
    if (folded === prefix || folded.startsWith(`${prefix} `) || folded.startsWith(`${prefix},`)) {
      // (2027-01-01) THE REMAINDER IS KEPT ONLY WHEN IT IS NOT LATIN. It carries
      // the number ('Sahih al-Bukhari 1145') and that belongs in the line; it can
      // also carry a transliteration of the same work ('‘Amal al-Yawm wa
      // al-Laylah' matched as far as 'amal al-yawm', leaving 'wa al-Laylah'), and
      // appending that put Latin back inside an Arabic citation - which is the
      // fault this whole file exists to stop. Arabic remainder, digits and
      // punctuation stay; a remainder with Latin letters is dropped.
      const rest = raw.slice(rawPrefixEnd(raw, prefix.length));
      return /[A-Za-z]/.test(rest) ? ar : ar + rest;
    }
  }
  return '';
}

/**
 * (v5.17.308) Values that are not sources, and must not be shown as one in
 * either language.
 *
 * Four are generic titles that name no unique work and six are editorial notes
 * ("Scholarly recommendation", "Fiqh consensus", "Multiple Collections"…).
 * data/SOURCES.md:237-242 records that they were deliberately left without
 * Arabic; the consequence was an asymmetry — English printed an editorial note
 * in a source slot, which is a false claim, and Arabic printed nothing. A
 * provenance line has to name something a reader can check, so both sides drop
 * them. If anyone wants the notes back they are content for a field of their
 * own, not for this one.
 */
const NOT_A_SOURCE = new Set([
  "ad-du'at",
  "ad-du'at al-kabir",
  'kitab adh-dhikr',
  'kitab al-iman',
  'scholarly recommendation',
  'scholarly practice',
  'scholarly practice from sahabah',
  'fiqh consensus',
  'multiple collections',
]);

/** True for the values above, compared on the folded form the table uses. */
function isNotASource(raw) {
  const folded = foldCollectionSegment(String(raw || '').trim())
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  if (NOT_A_SOURCE.has(folded)) return true;
  return folded.startsWith("method from zaad al-ma'aad");
}

function mapCollectionPrefix(collection) {
  const raw = String(collection || '').trim();
  if (!raw) return '';
  if (containsArabic(raw)) return raw;
  // Multi-source strings map segment by segment; unmapped Latin segments are
  // dropped rather than leaked. (2027-01-01) THE SEPARATORS ARE THE ONES THE DATA
  // ACTUALLY USES, measured over the catalogs: ';' and ',' as before, then '/'
  // ('Sahih al-Bukhari 1145 / Sahih Muslim 769'), '&' ('Sahih al-Bukhari &
  // Muslim'), a parenthetical naming the author ('al-Mu'jam al-Kabir
  // (Tabarani)') and ' of ' ('Al-Mu'jamul-Kabir of At-Tabarani'). Nothing else:
  // a general parser for citation grammar is how a citation gets mangled, and
  // the test catches the twenty-first shape.
  const seen = new Set();
  const mapped = [];
  const segments = raw
    .split(/[;؛,\/&]|\s+—\s+|\s+of\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const segment of segments) {
    // The whole segment first: the map carries names WITH their parenthetical
    // ('sunan an-nasa'i (al-kubra)' -> سنن النسائي الكبرى), so stripping it up
    // front lost الكبرى. Only when the whole segment does not map is the
    // parenthetical dropped and the bare name tried.
    let m = mapSingleCollection(segment);
    if (!m) m = mapSingleCollection(segment.replace(/\([^)]*\)/g, ' ').trim());
    if (m && !seen.has(m)) {
      seen.add(m);
      mapped.push(m);
    }
  }
  return mapped.join('، ');
}

/** Source collection in the active language. AR returns '' when the
 *  string cannot be localized (caller then omits it instead of leaking).
 *  Real Arabic source data (reference_ar.collection) wins over the mapper. */
export function collectionFor(item, lang) {
  const raw = String(item?.reference?.collection || '').trim();
  if (!raw) return '';
  // (v5.17.308) A value that is not a source is not rendered as one in either
  // language — the English half used to present an editorial note as a source.
  if (isNotASource(raw)) return '';
  const arColl = item?.reference?.reference_ar?.collection;
  if (lang === 'ar' && typeof arColl === 'string' && arColl.trim()) return arColl.trim();
  if (lang === 'ar') return mapCollectionPrefix(raw);
  return raw;
}

/** Normalize a transliterated narrator name so spelling variants share a key. */
function narratorKey(name) {
  return String(name || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ā|â/g, 'a')
    .replace(/ī|î/g, 'i')
    .replace(/ū|û/g, 'u')
    .replace(/ʿ|ʾ|‘|’|`/g, '')
    .replace(/\bbin\b/g, 'ibn')
    .replace(/[^a-z ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/* The narrator table moved to the shared map for the same reason the collection
 * table did. A name the map does not carry is still omitted in Arabic: Latin
 * letters inside an Arabic line are what this file exists to prevent. */

/** Narrator in the active language ('' in AR when unmapped — no Latin leak).
 *  Real Arabic data (reference_ar.narrator) wins over the normalizer table. */
export function narratorFor(item, lang) {
  const arN = item?.reference?.reference_ar?.narrator;
  if (lang === 'ar' && typeof arN === 'string' && arN.trim()) return arN.trim();
  const raw = String(item?.reference?.narrator || '').trim();
  if (!raw) return '';
  if (lang !== 'ar') return raw;
  if (containsArabic(raw)) return raw;
  return LOCALISATION?.narrators?.[narratorKey(raw)] || '';
}

/**
 * (2027-01-01) A corpus name in the `hadith` slot, which is a data fault.
 *
 * 99 cards in data/asma.json carry {"collection":"Quran & Sunnah",
 * "hadith":"Tirmidhi 3507"}: the corpus sits inside the field meant for a
 * number, so the Arabic line printed «القرآن الكريم · Tirmidhi ٣٥٠٧» — a Latin
 * name inside an Arabic citation, which is the fault this file exists to stop.
 * There is no generator in the tree for that file, so the data cannot be fixed
 * at a pipeline; this is a BRIDGE, not the repair, and it says so here and in
 * the commit that added it.
 *
 * The pattern is anchored to a closed list of the corpora this app ships and a
 * number: never "any word before a number", because a hadith field that
 * legitimately begins with a word would be mangled by that. When the data is
 * repaired the bridge can go and nothing else changes.
 */
const CORPUS_IN_HADITH_SLOT = new Map([
  // Only what the slot actually carries: Tirmidhi, 99 times, all in asma.json.
  // The other seven books were listed here first and none of them occurs in this
  // field - a closed list that names cases which never happen is a guess, not a
  // guard. Ahmad and Malik were the worst of them: both are narrator names too, so
  // "Ahmad 5" would have rendered as «مسند أحمد ٥». A new corpus name in this slot
  // fails the test as a Latin word, which is the guard; this map only says how to
  // render the one that is there.
  ['tirmidhi', 'سنن الترمذي'],
]);

/** 'Tirmidhi 3507' -> 'سنن الترمذي 3507', or null when the shape does not match. */
function corpusInHadithSlot(hadith) {
  const m = /^([A-Za-z][A-Za-z'\u2019 ]*?)\s+(\d{1,5})$/.exec(String(hadith || '').trim());
  if (!m) return null;
  const ar = CORPUS_IN_HADITH_SLOT.get(m[1].toLowerCase().replace(/\s+/g, ' ').trim());
  return ar ? `${ar} ${m[2]}` : null;
}

/**
 * (v5.17.341) The surah number a Qur'anic reference points at, from whichever
 * field carries it. Cards in the tree use three shapes: chapter = "20" with the
 * ayah in hadith; "Quran 17:80" inside the collection; and a whole-surah card
 * whose hadith is the surah number itself. Returns null rather than a guess.
 */
function surahNumberFor(ref) {
  const chapter = Number(String(ref.chapter ?? '').trim());
  if (Number.isInteger(chapter) && chapter >= 1 && chapter <= 114) return chapter;
  const inCollection = /(\d{1,3})\s*[:\u066A]\s*\d{1,3}/.exec(String(ref.collection || ''));
  if (inCollection) {
    const n = Number(inCollection[1]);
    if (n >= 1 && n <= 114) return n;
  }
  const inHadith = /^(\d{1,3})\s*[:\u066A]\s*\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?$/.exec(
    String(ref.hadith || '').trim()
  );
  if (inHadith) {
    const n = Number(inHadith[1]);
    if (n >= 1 && n <= 114) return n;
  }
  const bare = String(ref.hadith || '').trim();
  if (/^\d{1,3}$/.test(bare) && String(ref.book || '').trim()) {
    const n = Number(bare);
    if (n >= 1 && n <= 114) return n;
  }
  return null;
}

/**
 * Reference line parts in the active language. Book/chapter titles ship in
 * English only, so they render in EN and are omitted in AR; the hadith
 * number is language-neutral and always kept.
 */
export function referencePartsFor(item, lang, narratedByLabel = '') {
  const ref = item?.reference || {};
  const parts = [];
  const collection = collectionFor(item, lang);
  // (26 Dec 2026) A card with no source at all says what it is, in the slot the
  // citation would occupy. The sentence is its own field, never the collection,
  // so a card without a source can still be grouped by one and a reader never
  // reads a sentence where a book's name belongs.
  if (!collection && !String(ref.hadith || '').trim()) {
    const note =
      lang === 'ar'
        ? String(ref.reference_ar?.citation_note || '').trim() ||
          (containsArabic(ref.citation_note) ? String(ref.citation_note).trim() : '')
        : String(ref.citation_note || '').trim();
    return note ? [note] : [];
  }
  // (v5.18) A reference line needs a collection or a hadith number. A grading, a
  // narrator or a book name on its own is not a reference, and rendering one made
  // a card with an empty collection print a bare "Hasan" where its citation goes.
  if (!collection && !ref.hadith) return [];
  if (collection) parts.push(collection);
  if (lang !== 'ar') {
    if (ref.book) parts.push(ref.book);
    if (ref.chapter) parts.push(ref.chapter);
  } else {
    // (v5.17.341) The surah belongs in the Arabic line too. book/chapter ship
    // in English and were dropped in Arabic, so on a Qur'anic card — where
    // those two fields ARE the surah — an Arabic reader got «القرآن الكريم · 23»:
    // a bare ayah number they cannot locate. The name comes from the shipped
    // meta, not from a transliteration, and the ayah keeps Arabic-Indic digits.
    const surah = surahNumberFor(ref);
    const nameAr = surah ? surahNameAr(surah) : '';
    if (nameAr) parts.push(nameAr);
  }
  if (ref.hadith) {
    const hadith = String(ref.hadith).trim();
    const bridged = lang === 'ar' ? corpusInHadithSlot(hadith) : null;
    parts.push(lang === 'ar' ? toArabicDigits(bridged ?? hadith) : hadith);
  }
  const narrator = narratorFor(item, lang);
  if (narrator) parts.push(narratedByLabel ? `${narratedByLabel} ${narrator}` : narrator);
  if (lang !== 'ar' && ref.grading) parts.push(ref.grading);
  // A single punctuation mark is not a citation: dua-haj-005 carries
  // `"hadith": "—"`, which rendered "… · — · Athar (…)" on a shipped card.
  return parts.filter((part) => part && !/^[—–-]+$/.test(String(part).trim()));
}

/**
 * (2027-01-01) The source a tasbih card prints under its phrase: the collection
 * and the hadith, in the interface's language, and no grading in Arabic.
 *
 * The tasbih view built this line itself — [ref.collection, ref.hadith].join(' ')
 * — so it was the one renderer that bypassed this file: an Arabic screen showed
 * «صحيح مسلم 2734» with the corpus in English and the number in Latin, and the
 * grade beside it in English too. Grading is English-only everywhere else in a
 * reference line for the same reason the book and chapter are: the field ships
 * in English and inventing an Arabic grade would be a claim we cannot source.
 */
export function referenceSourceFor(item, lang) {
  const ref = item?.reference || {};
  const collection = collectionFor(item, lang);
  const rawHadith = String(ref.hadith || '').trim();
  const bridged = lang === 'ar' ? corpusInHadithSlot(rawHadith) : null;
  const hadith = rawHadith
    ? lang === 'ar'
      ? toArabicDigits(bridged ?? rawHadith)
      : rawHadith
    : '';
  const grade = lang === 'ar' ? '' : String(item?.grade || ref.grading || '').trim();
  return { source: [collection, hadith].filter(Boolean).join(' '), grade };
}

/**
 * Joined reference line in the active language (the four-line composition
 * previously written out per renderer — card, focus, shareCard).
 */
export function referenceLineFor(item, lang, narratedByLabel = '') {
  return referencePartsFor(item, lang, narratedByLabel).join(' · ');
}

/**
 * Free-text metadata (reference.notes, item.notes) ships in English only.
 * In AR it renders only when it actually contains Arabic script.
 * Real Arabic data (reference_ar.notes) wins in AR.
 */
export function noteFor(note, lang, item = null) {
  const arNote = item?.reference?.reference_ar?.notes;
  if (lang === 'ar' && typeof arNote === 'string' && arNote.trim()) return arNote.trim();
  const s = String(note || '').trim();
  if (!s) return '';
  if (lang === 'ar' && !containsArabic(s)) return '';
  return s;
}
