/**
 * Is the surah-names face actually in, and ready to draw?
 *
 * (2026-12-30) THE OBVIOUS PROBE IS A LIE. `document.fonts.check('12px
 * "mushaf-surah-names"')` returns TRUE when the family is not in the
 * FontFaceSet at all - the reviewer proved it on the page with a family name
 * that does not exist. This face is not in the CSS: it is constructed in JS
 * (js/app/autoFit.js:1335, `new FontFace('mushaf-surah-names', buffer)`) after
 * the woff2 arrives. So before that fetch the family is absent, check() says
 * ready, the strip stamps `data-cartouche="1"`, the CSS hides
 * `.mushaf-sura-plain` - and the reader gets a zero-padded number in the serif
 * fallback where the surah's name belongs, at the top of every page, worst on a
 * slow connection.
 *
 * So the question is asked of the set: is there a face for this family, and has
 * it loaded. False before the face exists, true after, which is what the render
 * needs and what the reveal pass means by "arrived".
 */
export const SURAH_NAMES_FAMILY = 'mushaf-surah-names';

/**
 * @param {Iterable<{family: string, status: string}>} faces usually document.fonts
 * @returns {boolean}
 */
export function surahNamesFaceLoaded(faces) {
  for (const face of faces || []) {
    if (
      String(face.family).replace(/["']/g, '') === SURAH_NAMES_FAMILY &&
      face.status === 'loaded'
    ) {
      return true;
    }
  }
  return false;
}
