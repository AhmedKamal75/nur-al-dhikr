/**
 * mushafFacsimile.js — the printed-page mode's own assets, loaded on demand.
 *
 * (2026-12-27) The facsimile is a mode, not the default page: the owner read the
 * reproduced plate and called it a copy of poor quality, and the brief is now
 * the print's DATA rather than its paper. Two consequences live in this file.
 *
 * 1. THE STYLESHEET IS NOT A ROUTE STYLESHEET. It used to be listed in
 *    routeCss.js for the mushaf route, so every reader downloaded a stylesheet
 *    whose every selector is scoped to a class no default page carries. It is
 *    added the first time a page actually needs it, and the browser keeps it, so
 *    a second composite page costs nothing.
 * 2. NOTHING OF THE PLATE IS PRECACHED either (see APP_SHELL in sw.js): the 39
 *    plate files are fetched at runtime. A mode can afford one fetch; every
 *    reader should not pay for a mode almost none of them will open.
 */

const FACSIMILE_CSS = 'assets/css/mushaf-composite.css';

/** Add the facsimile's stylesheet once, if a page is about to draw with it. */
export function ensureFacsimileStylesheet(doc = typeof document === 'undefined' ? null : document) {
  if (!doc) return null;
  const existing = doc.querySelector('link[data-facsimile-css]');
  if (existing) return existing;
  const link = doc.createElement('link');
  link.rel = 'stylesheet';
  link.href = FACSIMILE_CSS;
  link.setAttribute('data-facsimile-css', '');
  doc.head.appendChild(link);
  return link;
}
