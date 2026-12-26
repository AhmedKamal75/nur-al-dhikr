/**
 * domain/mushafText.js — a surface drawing on a page reads the page.
 *
 * WHY THIS EXISTS (2026-12-26). The Mushaf page draws data/mushaf. One tap
 * deeper, the ayah detail modal, the share card and the bismillah were drawing
 * data/quran, the verse corpus — a different orthography. On page 416 the page
 * prints the dotless final letter of 32:17 and the modal showed the dotted one,
 * every sukun in the line changed shape, and a share taken from the page
 * carried the reader's spelling in Amiri. Measured at cf82a26a: of 6,236 ayahs,
 * 42 are byte-identical across the two corpora and 6,194 differ.
 *
 * The rule is not "one corpus is right". It is that a surface which is drawing
 * a page must show the text on that page, whichever corpus the app eventually
 * stands on — so this reads the page document and nothing else.
 */

/**
 * The text of `surah:ayah` as the given page document carries it, or null when
 * that page does not carry it (an ayah can sit on another page).
 */
export function pageAyahText(pageDoc, surah, ayah) {
  const chapter = pageDoc?.chapters?.find((c) => String(c.number) === String(surah));
  const verse = chapter?.verses?.find((v) => String(v.number) === String(ayah));
  return typeof verse?.text === 'string' ? verse.text : null;
}

/**
 * The ayah text a page-drawing surface should show: the page's own bytes when
 * the page is known, and the verse corpus only when there is no page to read
 * (the classic reader, the word-study popover, any context with no page).
 */
export function ayahTextForSurface(pageDoc, surah, ayah, verseText) {
  return pageAyahText(pageDoc, surah, ayah) ?? verseText ?? '';
}
