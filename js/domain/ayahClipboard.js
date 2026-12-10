/**
 * domain/ayahClipboard.js
 * What "Copy" produces for a verse, and the one place that decides whether a
 * surface is showing a translation.
 *
 * (v5.17.257, C56) Two Copy buttons disagreed with their own screens, in
 * opposite directions: the reader's ayah card copied the translation even with
 * the toggle off, and the mushaf ayah detail copied only the Arabic even while
 * the detail was showing the translation. One button disagreeing with its
 * screen could be a design choice; two disagreeing in opposite directions
 * cannot be, because no rule makes both right. The rule is written down here
 * once: the copy produces what the screen shows.
 *
 * The flag that decides it is the SAME function the render calls, so the copy
 * and the screen cannot drift: if a surface's render rule changes, its copy
 * changes with it. The value itself is the persisted `settings.showTranslation`
 * (sanitized to a boolean in core/config/sanitize.js), read from the live
 * state at click time — never a copy of it captured at render time.
 */

/**
 * The reader's rule (views/quran.js): the global toggle, except that hifz
 * practice at ayah level always reveals the translation as the recall prompt.
 */
export function readerShowsTranslation(state, surahNumber) {
  const session = state?.hifzSession;
  const hifzActive = !!session?.mode && Number(session?.surah) === Number(surahNumber);
  if (hifzActive && session?.level === 'ayah') return true;
  return state?.settings?.showTranslation === true;
}

/** The mushaf ayah detail's rule (views/ayahStudy.js): the global toggle. */
export function detailShowsTranslation(state) {
  return state?.settings?.showTranslation === true;
}

/**
 * Arabic, then the translation when the surface is showing one, then the
 * reference line. The Arabic and the reference always survive, including when
 * there is no translation at all, so a copied verse can still be found.
 */
export function ayahClipboardText({ arabic, translation, reference, showTranslation }) {
  const text = String(arabic ?? '');
  const gloss = showTranslation && typeof translation === 'string' ? translation : '';
  return gloss ? `${text}\n\n${gloss}\n\n${reference}` : `${text}\n\n${reference}`;
}
