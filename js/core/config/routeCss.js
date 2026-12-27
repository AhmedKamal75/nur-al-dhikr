/**
 * js/core/config/routeCss.js - (C302) the route-scoped stylesheet table.
 *
 * A route sheet is injected on first entry to a route that needs it, and never
 * removed, so a view that renders one of its classes from a route that does not
 * load it renders it unstyled. That defect has been found twice - the tajweed
 * course, and the reveal notice on the hadith book - and both times the only
 * record of which routes load which sheet was a table inside a DOM module,
 * where a test could not read it without dragging the app in.
 *
 * Pure on purpose: `views.js` is data, nothing here touches the DOM, so the
 * guard can import it and read the same list the renderer injects from.
 */
import { VIEWS } from './views.js';

export const ROUTE_CSS = Object.freeze({
  quran: Object.freeze({
    views: Object.freeze([VIEWS.MUSHAF, VIEWS.QURAN, VIEWS.ROOTS]),
    href: 'assets/css/quran.css',
  }),
  // (2026-12-27) the two composite pages' own styles, scoped under
  // .mushaf-page--composite. Same views as quran.css: it can only match a
  // mushaf page, and every one of its selectors is scoped, so it cannot leak.
  // (2026-12-27) The facsimile's stylesheet is NOT a route stylesheet any more.
  // The printed-page mode is off by default (mushafPrefs.facsimilePages), so a
  // default reader was downloading a stylesheet whose every selector is scoped
  // to a class no default page carries. It is loaded on demand by the reader
  // when the mode is on - see ensureFacsimileStylesheet in views/mushafReader.js.
  tajweedCourse: Object.freeze({
    views: Object.freeze([VIEWS.TAJWEED_COURSE]),
    href: 'assets/css/tajweed-course.css',
  }),
});

/**
 * The sheets `index.html` loads on every route. A class defined here can be
 * rendered from anywhere, which is why the guard only fails on a class that is
 * in a route sheet and in none of these.
 *
 * `index.html` cannot import, so this list is a second copy of its `<link>`
 * elements. The guard asserts the two agree in both directions, so a sheet
 * added in one place and not the other fails rather than silently widening
 * what counts as global.
 */
export const GLOBAL_SHEETS = Object.freeze([
  'variables.css',
  'base.css',
  'layout.css',
  'components.css',
  'cards.css',
  'animations.css',
  'accessibility.css',
  'deslopify.css',
  'desktop.css',
]);
