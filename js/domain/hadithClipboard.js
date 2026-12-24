/**
 * domain/hadithClipboard.js - (C107) what Copy and Share produce for a hadith.
 *
 * The rule was already written down for verses in domain/ayahClipboard.js: the
 * copy produces what the card shows, and the render and the copy ask the same
 * predicate so they cannot drift. The hadith card was outside it - it renders
 * the English only when `showTranslation && lang !== 'ar'`
 * (views/hadithCard.js:108), while both the copy and the share built
 * `ar / en / - book No.n` unconditionally. An Arabic reader tapped Copy on an
 * Arabic-only card and the clipboard carried an English paragraph they had
 * never seen, which they then pasted to someone.
 *
 * Two more things this fixes in the same place rather than at two call sites:
 *   - the reference separator is `#`, because that is what the card writes and
 *     what numeral-rule.test.js names as the reference form. The numero sign
 *     appeared in exactly these two clipboard lines and nowhere else.
 *   - the share path called its own copy of these three lines, so the two had
 *     already drifted once. It calls this now.
 */

/**
 * @param {object} args
 * @param {string} args.arabic        the matn, always copied
 * @param {string} [args.english]     the translation, copied only when shown
 * @param {string} args.bookName      the book's name in the reader's language
 * @param {string|number} args.n      the hadith's number in the book
 * @param {string} args.lang          the UI language
 * @param {boolean} args.showTranslation  the same flag the card renders from
 */
export function hadithClipboardText({
  arabic,
  english,
  bookName,
  n,
  lang,
  showTranslation = true,
}) {
  const text = String(arabic ?? '');
  const gloss = showTranslation && lang !== 'ar' && typeof english === 'string' ? english : '';
  const reference = `\u2014 ${bookName} #${n}`;
  return gloss ? `${text}\n\n${gloss}\n\n${reference}` : `${text}\n\n${reference}`;
}
