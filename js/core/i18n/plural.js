/**
 * core/i18n/plural.js — (v5.17.301) one place where a counted noun is turned
 * into a phrase, digits and agreement together.
 *
 * The rule the app follows: a quantity in Arabic prose is Arabic-Indic, a key
 * stays Latin. A key is something a reader copies out to match elsewhere — an
 * ayah reference like 2:255, a page number in the jump input, a book id, a URL,
 * the search box. Everything else is a quantity and reads Arabic-Indic in the
 * Arabic interface.
 *
 * The forms live in the locale files (count.<noun>.one|two|few|many), because
 * Arabic has four cases and English has two, and the grammar belongs in the
 * data rather than in a chain of ifs at each call site. This module only picks
 * the bucket and converts the digits, so a caller cannot take the number
 * without the noun that has to agree with it.
 *
 * Two traps this exists to stop:
 *   - The dual. A helper with only 3-10 and 11+ renders «٢ يومًا» where Arabic
 *     wants «يومان», and two days is one of the most visible small numbers
 *     there is.
 *   - Zero. «٠ نتيجة» is not idiomatic; where the sentence allows it, zero
 *     reads «لا نتائج». A noun that has a count.<noun>.zero string uses it;
 *     a noun that does not falls back to the 11+ form, which is right when
 *     zero is a real value worth printing (pages read today) and wrong where
 *     it is not — so the sites that can reach zero are listed in the release.
 *
 * Digit conversion is explicit (toEasternArabicNumerals). It never goes through
 * toLocaleString('ar'), whose digit system depends on the browser's ICU data:
 * a small-ICU build renders 123 where a full-ICU build renders ١٢٣.
 */
import { t } from '../i18n.js';
import { toEasternArabicNumerals } from '../utils.js';

/**
 * A quantity that has no noun to agree with: the digits alone, in the
 * interface's numerals. One definition, so a bare number in Arabic prose
 * cannot keep Latin digits while the sentence beside it is Arabic-Indic.
 */
export const digits = (n, lang) => (lang === 'ar' ? toEasternArabicNumerals(n) : String(n ?? ''));

/**
 * (2027-01-01) A count a reader scans is grouped: 7580 reads 7,580 in English
 * and ٧٬٥٨٠ in Arabic. The collections list is where this shows — «٧٥٨٠ حديثًا»
 * on the Bukhari tile made the reader count five digits to learn that the book
 * is thousands of hadiths. The Arabic separator is U+066C, the same one the
 * attribution rows already print, and never a Latin comma. Below a thousand
 * nothing changes; the digits stay whatever the interface's numerals are.
 */
export function groupCount(n, lang = 'en') {
  const count = Number(n);
  if (!Number.isFinite(count)) return String(n ?? '');
  const sign = count < 0 ? '-' : '';
  const [intPart, decPart] = String(Math.abs(count)).split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const latin = decPart === undefined ? grouped : `${grouped}.${decPart}`;
  if (lang !== 'ar') return sign + latin;
  return sign + toEasternArabicNumerals(latin.replace(/,/g, '\u066C'));
}

/** Arabic: 1, 2, 3-10, 11+. English: 1 and everything else. */
export function pluralBucket(count, lang) {
  if (lang !== 'ar') return count === 1 ? 'one' : 'many';
  if (count === 1) return 'one';
  if (count === 2) return 'two';
  return count >= 3 && count <= 10 ? 'few' : 'many';
}

/**
 * The one function every counted phrase goes through.
 * Returns '' for a missing noun so a caller renders nothing rather than a
 * stray number, which is the failure mode a fallback would hide.
 */
export function countedPhrase(noun, n, lang = 'ar', { grammaticalCase = 'nom' } = {}) {
  const count = Number(n);
  if (!Number.isFinite(count)) return String(n ?? '');
  const digits = groupCount(count, lang);
  if (count === 0) {
    const zeroKey = `count.${noun}.zero`;
    const zero = t(zeroKey, lang, { n: digits });
    if (zero !== zeroKey) return zero;
  }
  // Only 1 and 2 are case-sensitive in Arabic. 3-10 is the genitive plural
  // whatever precedes it and 11+ the accusative singular, so those two buckets
  // have one form each and the case argument is ignored for them.
  const bucket = pluralBucket(count, lang);
  let key;
  if (count === 1) key = `count.${noun}.one.${lang === 'ar' ? grammaticalCase : 'nom'}`;
  else if (count === 2)
    key =
      lang === 'ar'
        ? `count.${noun}.two.${grammaticalCase === 'nom' ? 'nom' : 'obl'}`
        : `count.${noun}.two.nom`;
  else key = `count.${noun}.${bucket}`;
  return t(key, lang, { n: digits });
}

/* One named helper per counted noun: the name says what agrees with the number,
   so a call site reads as the sentence it produces. */

export const dayCount = (n, lang, opts) => countedPhrase('day', n, lang, opts);
export const surahCount = (n, lang, opts) => countedPhrase('surah', n, lang, opts);
export const hadithCount = (n, lang, opts) => countedPhrase('hadith', n, lang, opts);
export const chapterCount = (n, lang, opts) => countedPhrase('chapter', n, lang, opts);
export const fileCount = (n, lang, opts) => countedPhrase('file', n, lang, opts);
export const resultCount = (n, lang, opts) => countedPhrase('result', n, lang, opts);
export const placeCount = (n, lang, opts) => countedPhrase('place', n, lang, opts);
export const timeCount = (n, lang, opts) => countedPhrase('time', n, lang, opts);
export const noteCount = (n, lang, opts) => countedPhrase('note', n, lang, opts);
export const wordCount = (n, lang, opts) => countedPhrase('word', n, lang, opts);
export const copyCount = (n, lang, opts) => countedPhrase('copy', n, lang, opts);
export const itemCount = (n, lang, opts) => countedPhrase('item', n, lang, opts);
export const ayahCount = (n, lang, opts) => countedPhrase('ayah', n, lang, opts);
// Three nouns the app counts in a sentence whose English wording differs from
// the plain noun (a verse, a passage, a hadith in a book's own line). Same
// mechanism, own rows: the Arabic maps onto آية, موضع and حديث.
export const verseCount = (n, lang, opts) => countedPhrase('verse', n, lang, opts);
export const passageCount = (n, lang, opts) => countedPhrase('passage', n, lang, opts);
export const hadithUnitCount = (n, lang, opts) => countedPhrase('hadithUnit', n, lang, opts);
export const prayerCount = (n, lang, opts) => countedPhrase('prayer', n, lang, opts);
export const sampleCount = (n, lang, opts) => countedPhrase('sample', n, lang, opts);
export const matchedCount = (n, lang, opts) => countedPhrase('matched', n, lang, opts);

/**
 * (v5.17.301) The name the mushaf banner and the search meta already use. Kept
 * here rather than in utils.js because it is one of the counted nouns, and a
 * second copy of its grammar is what let «١ آية» and «٢ آية» survive.
 */
export function ayahCountPhrase(n, lang) {
  const count = Number(n);
  if (!Number.isFinite(count)) return String(n ?? '');
  return countedPhrase('ayah', count, lang);
}
export const accountCount = (n, lang, opts) => countedPhrase('account', n, lang, opts);
export const sectionCount = (n, lang, opts) => countedPhrase('section', n, lang, opts);
export const rootCount = (n, lang, opts) => countedPhrase('root', n, lang, opts);
export const pageCount = (n, lang, opts) => countedPhrase('page', n, lang, opts);
export const dhikrCount = (n, lang, opts) => countedPhrase('dhikr', n, lang, opts);
export const minuteCount = (n, lang, opts) => countedPhrase('minute', n, lang, opts);
export const questionCount = (n, lang, opts) => countedPhrase('question', n, lang, opts);
export const cycleCount = (n, lang, opts) => countedPhrase('cycle', n, lang, opts);
export const bannerCount = (n, lang, opts) => countedPhrase('banner', n, lang, opts);
// Fasting is counted in DAYS but named with its own adjective, so it is a row of
// its own rather than the day row: «٣ أيام مسجّلة» is not «٣ أيام».
export const hiddenSectionCount = (n, lang, opts) => countedPhrase('sectionHidden', n, lang, opts);
export const hiddenBannerCount = (n, lang, opts) => countedPhrase('bannerHidden', n, lang, opts);
export const savedAccountCount = (n, lang, opts) => countedPhrase('accountSaved', n, lang, opts);
export const moreAyahCount = (n, lang, opts) => countedPhrase('ayahOther', n, lang, opts);
export const previousAyahCount = (n, lang, opts) => countedPhrase('ayahPrevious', n, lang, opts);
export const moreCopyCount = (n, lang, opts) => countedPhrase('copyOther', n, lang, opts);
export const fastingDayCount = (n, lang, opts) => countedPhrase('fastingDay', n, lang, opts);
export const fastingYearCount = (n, lang, opts) => countedPhrase('fastingYear', n, lang, opts);
