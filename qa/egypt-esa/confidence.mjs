#!/usr/bin/env node
/**
 * qa/egypt-esa/confidence.mjs - the confidence block, generated from compare.json.
 *
 * The block a reader sees quotes four numbers and three limits. Typed numbers
 * drift from the record the first time the record changes, and nothing
 * reddens; typed limits drift from the measurement the same way. Both are
 * derived here, and tests/egypt-esa-evidence.test.js checks that what the
 * block says is what the record holds.
 *
 * The Arabic carries Arabic-Indic numerals, because the Arabic screen renders
 * them: the generator emits the digits the reader will see, so the record and
 * the sentence agree everywhere, including in a test.
 *
 *   node qa/egypt-esa/confidence.mjs        # prints {en, ar, limits, summary}
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { summarizeComparison } from './compare-esa.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** The Authority's own spelling of each city, so the Arabic line reads like the table. */
export const CITY_NAMES = {
  cairo: { en: 'Cairo', ar: 'القاهرة' },
  alex: { en: 'Alexandria', ar: 'الإسكندرية' },
  aswan: { en: 'Aswan', ar: 'أسوان' },
  matruh: { en: 'Matruh', ar: 'مطروح' },
};

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ARABIC_COUNT = {
  2: 'اثنان',
  3: 'ثلاثة',
  4: 'أربعة',
  5: 'خمسة',
  6: 'ستة',
  7: 'سبعة',
  8: 'ثمانية',
  9: 'تسعة',
  10: 'عشرة',
};

/** The Arabic screen renders Arabic-Indic numerals, so the generated Arabic must too. */
export const toArabicDigits = (v) => String(v).replace(/[0-9]/g, (d) => ARABIC_DIGITS[+d]);
/** "الأربعة" for counts a reader meets here, the numeral otherwise. */
const arCount = (n) => (n >= 3 && n <= 10 ? `ال${ARABIC_COUNT[n]}` : String(n));

const list = (items, and) =>
  items.length <= 1
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`;
const listAr = (items) =>
  items.length <= 1
    ? items.join('')
    : `${items.slice(0, -1).join('، ')} و${items[items.length - 1]}`;

/**
 * @param {ReturnType<typeof summarizeComparison>} s
 * @returns {{en: string, ar: string, limits: {en: string[], ar: string[]}}}
 */
export function lines(s) {
  const maxMinutes = Math.max(...Object.values(s.perPrayer).map((p) => p.max_abs));
  const archivedYears = [...new Set(s.archivedDays.map((d) => d.slice(0, 4)))].sort();
  const n = s.cityDays.toLocaleString('en-US');
  const cmp = s.comparisons.toLocaleString('en-US');
  const citiesEn = list(
    s.cities.map((c) => CITY_NAMES[c].en),
    'and'
  );
  const citiesAr = listAr(s.cities.map((c) => CITY_NAMES[c].ar));

  const en =
    `Compared ${n} city-days at ${s.cities.length} cities (${citiesEn}) against the Egyptian Authority's own table: ` +
    `${s.months.length} months of it plus ${s.archivedDays.length} archived days from ${list(archivedYears, 'and')}, ` +
    `${cmp} times, never more than ${maxMinutes} minutes apart, across both daylight-saving changes.`;

  const ar = toArabicDigits(
    `قارنّا ${s.cityDays} يومًا في ${s.cities.length} مدن (${citiesAr}) بجدول الهيئة المصرية العامة للمساحة نفسه: ` +
      `أشهره ${arCount(s.months.length)} في ${listAr(s.yearsServed)}، والأيام ${arCount(s.archivedDays.length)} المحفوظة ` +
      `من ${listAr(archivedYears)}، و${s.comparisons} وقتًا، والفرق لا يزيد على ` +
      `${maxMinutes === 2 ? 'دقيقتين' : `${maxMinutes} دقائق`}، عبر تغييري التوقيت الصيفي.`
  );

  // The block says what the claim does not cover, in the block itself: a reader
  // should not have to open the repository to find the edges of a measurement.
  const limits = {
    en: [
      `The Authority's monthly page serves ${list(s.yearsServed, 'and')} only; the archived days are copies of its daily page from ${list(archivedYears, 'and')}.`,
      "The comparison is given each day's correct clock offset; it measures the prayer arithmetic, not how the app works the offset out for itself.",
      "Egypt's calendar is announced after sighting, not computed, so no app can reproduce it.",
    ],
    ar: [
      toArabicDigits(
        `صفحة الهيئة الشهرية تخدم ${listAr(s.yearsServed)} فقط؛ والأيام المحفوظة نسخ من صفحتها اليومية من ${listAr(archivedYears)}.`
      ),
      'المقارنة تأخذ فرق التوقيت الصحيح لكل يوم كما هو، فهي تقيس حساب المواقيت لا كيف يحدّده التطبيق بنفسه.',
      'تقويم مصر يُعلن بعد الرؤية ولا يُحسب، فلا يستطيع أي تطبيق أن يحسبه.',
    ],
  };

  return { en, ar, limits };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const rows = JSON.parse(readFileSync(path.join(HERE, 'compare.json'), 'utf8'));
  const summary = summarizeComparison(rows);
  console.log(JSON.stringify({ ...lines(summary), summary }, null, 1));
}
