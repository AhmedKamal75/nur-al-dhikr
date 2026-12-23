/**
 * domain/hadithRef.js — how a hadith names itself to a reader.
 *
 * (v5.17.325, C120) A verse is "2:255" and everyone knows what that means. A
 * hadith is not "4757" on its own; it is "Bukhari 4757". The give-up notice names
 * the same thing the card's own header shows, so the reader can look for it -
 * which means one place decides the form, and both the card and the notice ask
 * it.
 */
import { pickLocale } from '../core/utils.js';

/** The collection's display name for this book id, or the id itself. */
export function hadithBookName(state, bookId, lang) {
  const id = String(bookId ?? '');
  const meta = (state?.hadith?.index?.books || []).find((b) => b.id === id);
  const doc = state?.hadith?.docs?.[id];
  return pickLocale(meta?.name ?? doc?.name ?? { en: id }, lang);
}

/**
 * The parts, not a joined string: English puts the name alone before the number
 * ("Bukhari 4757"), Arabic needs «حديث {book} {n}» - a proper إضافة, because a
 * definite noun followed by a definite name with nothing joining them is a broken
 * construct. Each language joins them its own way, so the helper hands over the
 * parts and the string decides.
 */
export function hadithRefParts(state, bookId, n, lang) {
  return { book: hadithBookName(state, bookId, lang), n: String(n ?? '') };
}

/** "Bukhari 4757" — the joined form, for places that show one label. */
export function hadithRefLabel(state, bookId, n, lang) {
  const { book, n: num } = hadithRefParts(state, bookId, n, lang);
  return `${book} ${num}`;
}
