import { pickLocale } from '../core/utils.js';

/**
 * (v5.17.253, C42) One surah-name resolution for every surface that names a
 * surah: the Home reading card (C50), the Home listening row beneath it, and
 * the audio view's recently-listened rows. One helper rather than three
 * lookups, so two rows in the same panel cannot name the same surah two ways.
 *
 * The number is normalised on purpose: the meta list's `number` is not
 * guaranteed to be a number, and a strict comparison against a numeric record
 * fell through to "Surah N" even with the meta list loaded.
 *
 * Returns '' when the meta list has not loaded (or the surah is unknown), so
 * each caller keeps its own honest fallback while the list is in flight.
 */
export function surahNameFrom(surahs, number, lang) {
  const meta = surahs?.find((s) => Number(s.number) === Number(number));
  if (!meta) return '';
  return pickLocale({ en: meta.nameTransliteration || meta.nameEn, ar: meta.nameAr }, lang) || '';
}
