/**
 * tests/helpers/dead-per-face.mjs - (2026-12-28) the per-face line-height rules
 * that cannot match anything, recorded rather than fixed or deleted.
 *
 * `data-mushaf-font` is written on the <article class="mushaf-page">, so a rule
 * that qualifies `.mushaf-page-wrap` with it has never applied to a page. Four
 * rules are in that state and each of them changes the rhythm of a face the
 * 604-page walk does not measure, so fixing one is a typography decision for the
 * release named against it - not a tidy-up in the release that is already the
 * biggest change of the week. Two tests read this list: the CSS guard refuses a
 * new unreachable selector, and the P0-2a rhythm test refuses to call a face
 * covered when its only rule is one of these.
 */
export const DEAD_PER_FACE = [
  {
    selector: ".mushaf-page-wrap[data-mushaf-font='amiriQuran'] .mushaf-page__text",
    why: 'the attribute is on the article, not the wrap, so this has never applied; every face runs at the base 2.2',
    decidedIn: '5.17.376',
  },
  {
    selector: ".mushaf-page-wrap[data-mushaf-font='amiri'] .mushaf-page__text",
    why: 'the same, for Amiri: a 2.25 rhythm that no page has ever used',
    decidedIn: '5.17.376',
  },
  {
    selector: ".mushaf-page-wrap[data-mushaf-font='scheherazade'] .mushaf-page__text",
    why: 'the same, for Scheherazade New: a 2.05 rhythm that no page has ever used',
    decidedIn: '5.17.376',
  },
  {
    selector: ".mushaf-page-wrap[data-mushaf-font='system'] .mushaf-page__text",
    why: "dead twice over: the attribute is on the article, and 'system' is no longer a font id at all",
    decidedIn: '5.17.376',
  },
];
