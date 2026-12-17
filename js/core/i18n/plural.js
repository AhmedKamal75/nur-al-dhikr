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
export function countedPhrase(noun, n, lang = 'ar') {
  const count = Number(n);
  if (!Number.isFinite(count)) return String(n ?? '');
  const digits = lang === 'ar' ? toEasternArabicNumerals(count) : String(count);
  if (count === 0) {
    const zeroKey = `count.${noun}.zero`;
    const zero = t(zeroKey, lang, { n: digits });
    // A noun with a zero string uses it («لا نتائج»); a noun without one falls
    // back to the 11+ form, which is right when zero is a real value worth
    // printing and wrong where it is not — the sites that can reach zero are
    // listed in the release rather than decided here.
    if (zero !== zeroKey) return zero;
  }
  return t(`count.${noun}.${pluralBucket(count, lang)}`, lang, { n: digits });
}

/* One named helper per counted noun: the name says what agrees with the number,
   so a call site reads as the sentence it produces. */

export const dayCount = (n, lang) => countedPhrase('day', n, lang);
export const surahCount = (n, lang) => countedPhrase('surah', n, lang);
export const hadithCount = (n, lang) => countedPhrase('hadith', n, lang);
export const chapterCount = (n, lang) => countedPhrase('chapter', n, lang);
export const fileCount = (n, lang) => countedPhrase('file', n, lang);
export const resultCount = (n, lang) => countedPhrase('result', n, lang);
export const placeCount = (n, lang) => countedPhrase('place', n, lang);
export const timeCount = (n, lang) => countedPhrase('time', n, lang);
export const noteCount = (n, lang) => countedPhrase('note', n, lang);
export const wordCount = (n, lang) => countedPhrase('word', n, lang);
export const copyCount = (n, lang) => countedPhrase('copy', n, lang);
export const itemCount = (n, lang) => countedPhrase('item', n, lang);
export const ayahCount = (n, lang) => countedPhrase('ayah', n, lang);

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
export const accountCount = (n, lang) => countedPhrase('account', n, lang);
export const sectionCount = (n, lang) => countedPhrase('section', n, lang);
export const rootCount = (n, lang) => countedPhrase('root', n, lang);
export const pageCount = (n, lang) => countedPhrase('page', n, lang);
export const dhikrCount = (n, lang) => countedPhrase('dhikr', n, lang);
export const minuteCount = (n, lang) => countedPhrase('minute', n, lang);
export const questionCount = (n, lang) => countedPhrase('question', n, lang);
export const cycleCount = (n, lang) => countedPhrase('cycle', n, lang);
export const bannerCount = (n, lang) => countedPhrase('banner', n, lang);
// Fasting is counted in DAYS but named with its own adjective, so it is a row of
// its own rather than the day row: «٣ أيام مسجّلة» is not «٣ أيام».
export const fastingDayCount = (n, lang) => countedPhrase('fastingDay', n, lang);
export const fastingYearCount = (n, lang) => countedPhrase('fastingYear', n, lang);
