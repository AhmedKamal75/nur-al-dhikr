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
const COLLECTION_AR = [
  ['sahih al-bukhari', 'صحيح البخاري'],
  ['sahih muslim', 'صحيح مسلم'],
  ['sunan abi dawud', 'سنن أبي داود'],
  ['sahih abi dawud', 'سنن أبي داود'],
  ["jami' at-tirmidhi", 'جامع الترمذي'],
  ['jami’ at-tirmidhi', 'جامع الترمذي'],
  ['sunan at-tirmidhi', 'سنن الترمذي'],
  ['sahih at-tirmidhi', 'سنن الترمذي'],
  ['sunan ibn majah', 'سنن ابن ماجه'],
  ['sahih ibn majah', 'سنن ابن ماجه'],
  ["sunan an-nasa'i", 'سنن النسائي'],
  ["sunan an-nasa'i (al-kubra)", 'سنن النسائي الكبرى'],
  ['sunan an-nasai (al-kubra)', 'سنن النسائي الكبرى'],
  ['muwatta malik', 'موطأ مالك'],
  // (v5.17.308) Classical works whose Arabic already exists in this repo as
  // reference.reference_ar.collection, copied from data/duas.json rather than
  // written here: al-Faraj :14339, Hilyat al-Awliya' :14742/:14785/:15405,
  // Siyar A'lam an-Nubala' :15705, I'lam al-Muwaqqi'in :15788,
  // Tarikh Dimashq :17325, Majma' az-Zawa'id :17825, Madarij as-Salikin :20415,
  // ad-Da' wa ad-Dawa' :20457. The backfill is documented at
  // data/SOURCES.md:229-236. Items that carry reference_ar already resolved
  // through it; these entries cover the same work named without it.
  ["hilyat al-awliya'", 'حلية الأولياء'],
  ["al-faraj ba'd ash-shiddah", 'الفرج بعد الشدة'],
  ["siyar a'lam an-nubala'", 'سير أعلام النبلاء'],
  ["i'lam al-muwaqqi'in", 'إعلام الموقعين'],
  ['tarikh dimashq', 'تاريخ دمشق'],
  ["majma' az-zawa'id", 'مجمع الزوائد'],
  ['madarij as-salikin', 'مدارج السالكين'],
  ["ad-da' wa ad-dawa'", 'الداء والدواء'],
  ['sunan mālik', 'موطأ مالك'],
  ['musnad ahmad', 'مسند أحمد'],
  ['musnad aḥmad', 'مسند أحمد'],
  ['musnad al-bazzar', 'مسند البزار'],
  ['musnad al-bazzār', 'مسند البزار'],
  ["musnad abu ya'la", 'مسند أبي يعلى'],
  ['mustadrak al-hakim', 'مستدرك الحاكم'],
  ["mu'jam al-awsat", 'المعجم الأوسط'],
  ["al-mu'jamul-awsat", 'المعجم الأوسط'],
  ["mu'jam al-kabir", 'المعجم الكبير'],
  ["al-mu'jamul-kabir", 'المعجم الكبير'],
  ['al-mu’jam al-kabir', 'المعجم الكبير'],
  ["mu'jam as-saghir", 'المعجم الصغير'],
  ['musannaf ibn abi shaybah', 'مصنف ابن أبي شيبة'],
  ['al-adab al-mufrad', 'الأدب المفرد'],
  ['sunan al-bayhaqi', 'سنن البيهقي'],
  ['sahih al-bayhaqi', 'سنن البيهقي'],
  ['sahih ibn hibban', 'صحيح ابن حبان'],
  ['sahih ibn khuzaymah', 'صحيح ابن خزيمة'],
  ['sahih al-jami', 'صحيح الجامع'],
  ['sahih at-tabarani', 'الطبراني'],
  ["'amal al-yawm", 'عمل اليوم والليلة'],
  ['‘amal al-yawm', 'عمل اليوم والليلة'],
  ['ibn al-sunni', 'عمل اليوم والليلة لابن السني'],
  ['ibn as-sunni', 'عمل اليوم والليلة لابن السني'],
  ['hisn al-muslim', 'حصن المسلم'],
  ['riyad as-salihin', 'رياض الصالحين'],
  ['bulugh al-maram', 'بلوغ المرام'],
  ['mishkat al-masabih', 'مشكاة المصابيح'],
  ['man yaduni', 'من يدعوني؟'],
  ['munajat al-muhsinin', 'مناجاة المحسنين'],
  ['fath al-bari', 'فتح الباري'],
  ['sahih', 'صحيح'],
];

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

// Prefix table folded once (diacritic/curly variants collapse onto the
// same key — harmless duplicates), longest-first so full-string entries
// like 'sunan an-nasa'i (al-kubra)' win over their bare prefix.
const COLLECTION_FOLDED = COLLECTION_AR.map(([prefix, ar]) => [
  foldCollectionSegment(prefix).trim(),
  ar,
]).sort((a, b) => b[0].length - a[0].length);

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
    return keep ? `القرآن الكريم ${keep}` : 'القرآن الكريم';
  }
  for (const [prefix, ar] of COLLECTION_FOLDED) {
    if (folded === prefix || folded.startsWith(`${prefix} `) || folded.startsWith(`${prefix},`)) {
      return ar + raw.slice(rawPrefixEnd(raw, prefix.length));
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
  // Multi-source strings ('Bukhari 444, Muslim 714') map segment by
  // segment; unmapped Latin segments are dropped rather than leaked.
  const seen = new Set();
  const mapped = [];
  for (const segment of raw.split(/[;؛]/).flatMap((s) => s.split(','))) {
    const m = mapSingleCollection(segment);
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

const NARRATOR_AR = Object.entries({
  'abu hurayrah': 'أبو هريرة',
  'abdullah ibn umar': 'عبد الله بن عمر',
  'ibn umar': 'ابن عمر',
  aisha: 'عائشة رضي الله عنها',
  'aisha bint abi bakr': 'عائشة رضي الله عنها',
  'ibn abbas': 'ابن عباس',
  'anas ibn malik': 'أنس بن مالك',
  'ali ibn abi talib': 'علي بن أبي طالب',
  'abu bakr as siddiq': 'أبو بكر الصديق',
  'abdullah ibn masud': 'عبد الله بن مسعود',
  'ibn masud': 'ابن مسعود',
  'umm salamah': 'أم سلمة',
  'umm salama': 'أم سلمة',
  'abu musa al ashari': 'أبو موسى الأشعري',
  'abu musa': 'أبو موسى الأشعري',
  'umar ibn al khattab': 'عمر بن الخطاب',
  'abu said al khudri': 'أبو سعيد الخدري',
  'sad ibn abi waqqas': 'سعد بن أبي وقاص',
  'abdullah ibn amr ibn al as': 'عبد الله بن عمرو بن العاص',
  'abu umamah': 'أبو أمامة',
  'abu masud al ansari': 'أبو مسعود الأنصاري',
  'jabir ibn abdullah': 'جابر بن عبد الله',
  'usamah ibn zayd': 'أسامة بن زيد',
  'hudhaifah bin al yaman': 'حذيفة بن اليمان',
  hudhayfah: 'حذيفة بن اليمان',
  'shaddad ibn aws': 'شداد بن أوس',
  'abu ad darda': 'أبو الدرداء',
  'abu bakrah': 'أبو بكرة',
  'muadh ibn jabal': 'معاذ بن جبل',
  'ubayy ibn kab': 'أبي بن كعب',
  thawban: 'ثوبان',
  'al bara ibn azib': 'البراء بن عازب',
}).map(([k, v]) => [narratorKey(k), v]);

/** Narrator in the active language ('' in AR when unmapped — no Latin leak).
 *  Real Arabic data (reference_ar.narrator) wins over the normalizer table. */
export function narratorFor(item, lang) {
  const arN = item?.reference?.reference_ar?.narrator;
  if (lang === 'ar' && typeof arN === 'string' && arN.trim()) return arN.trim();
  const raw = String(item?.reference?.narrator || '').trim();
  if (!raw) return '';
  if (lang !== 'ar') return raw;
  if (containsArabic(raw)) return raw;
  const hit = NARRATOR_AR.find(([k]) => k === narratorKey(raw));
  return hit ? hit[1] : '';
}

/**
 * (v5.17.341) The surah number a Qur'anic reference points at, from whichever
 * field carries it. Cards in the tree use three shapes: chapter = "20" with the
 * ayah in hadith; "Quran 17:80" inside the collection; and a whole-surah card
 * whose hadith is the surah number itself. Returns null rather than a guess.
 */
/**
 * A collection can contain several sources ("Bukhari 935, Quran 2:201").
 * Only a segment that names the Qur'an itself is allowed to provide a surah:
 * a hadith-book chapter and a hadith number are not Qur'an coordinates.
 *
 * Keep the accepted shapes narrow. "Quran & Sunnah" is a topical label, not a
 * source citation; "Quran", "Quran 2:201", and "Surah ar-Ra'd 13:13" are.
 */
function quranSourceSegment(collection) {
  return String(collection || '')
    .split(/[;,؛]/)
    .map((segment) => segment.trim())
    .find(
      (segment) =>
        /^(?:the\\s+)?(?:qur['’‘ʿʾ]?an|quran)(?:\\s+\\d{1,3}\\s*[:\\u066A]\\s*\\d{1,3}|$)/i.test(
          segment
        ) ||
        /^surahs?\\s+.+?\\s+\\d{1,3}\\s*[:\\u066A]\\s*\\d{1,3}/i.test(segment) ||
        /^القرآن(?: الكريم)?(?:\\s+\\d{1,3}\\s*[:\\u066A]\\s*\\d{1,3}|$)/.test(segment)
    );
}

/**
 * The surah number a Qur'anic reference points at, from whichever field carries
 * it. Numeric chapter and bare hadith fields are shared with ordinary hadith
 * citations, so they are only meaningful after the collection names the Qur'an.
 * Returns null rather than guessing when that source evidence is absent.
 */
export function surahNumberFor(ref) {
  const source = quranSourceSegment(ref.collection);
  if (!source) return null;

  const chapter = Number(String(ref.chapter ?? '').trim());
  if (Number.isInteger(chapter) && chapter >= 1 && chapter <= 114) return chapter;
  const inCollection = /(\\d{1,3})\\s*[:\\u066A]\\s*\\d{1,3}/.exec(source);
  if (inCollection) {
    const n = Number(inCollection[1]);
    if (n >= 1 && n <= 114) return n;
  }
  const inHadith = /^(\\d{1,3})\\s*[:\\u066A]\\s*\\d{1,3}(?:\\s*[-–]\\s*\\d{1,3})?$/.exec(
    String(ref.hadith || '').trim()
  );
  if (inHadith) {
    const n = Number(inHadith[1]);
    if (n >= 1 && n <= 114) return n;
  }
  const bare = String(ref.hadith || '').trim();
  if (/^\\d{1,3}$/.test(bare) && String(ref.book || '').trim()) {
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
    parts.push(lang === 'ar' ? toArabicDigits(hadith) : hadith);
  }
  const narrator = narratorFor(item, lang);
  if (narrator) parts.push(narratedByLabel ? `${narratedByLabel} ${narrator}` : narrator);
  if (lang !== 'ar' && ref.grading) parts.push(ref.grading);
  // A single punctuation mark is not a citation: dua-haj-005 carries
  // `"hadith": "—"`, which rendered "… · — · Athar (…)" on a shipped card.
  return parts.filter((part) => part && !/^[—–-]+$/.test(String(part).trim()));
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
