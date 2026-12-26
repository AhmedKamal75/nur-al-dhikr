/**
 * domain/mushafLineRanges.js — where a verse's words sit on the page.
 *
 * The page's line grid (data/mushaf/lines.json) names, for every printed line,
 * which words of which ayahs are on it: `[surah, ayah, fromUnit, toUnit]`. A
 * unit is a word of the verse AS THE PRINT COUNTS IT, which is not the same as
 * a whitespace token in our text:
 *
 *   - standalone waqf and pause marks are tokens but not words (the layout
 *     never counts them, and a range can never start or end on one);
 *   - 37:130 «إِلْ يَاسِينَ» is one word in the print and two tokens in our
 *     text, so the two tokens are one unit.
 *
 * The renderer slices text by RAW TOKEN (it has to: the tokens are what it
 * emits spans for), so this module is the one place that converts a unit range
 * into raw token bounds. Getting it wrong shifts a whole line by one word, so
 * it is pure, tested, and shared rather than open-coded in the view.
 */

/** Tokens that are not words: standalone waqf and pause marks. Mirrors
 *  scripts/build-mushaf-division.mjs — the same rule that built the grid. */
function isWordToken(tok) {
  for (const ch of tok) {
    if (ch >= '\u0621' && ch <= '\u064a') return true;
  }
  return false;
}

/** Pairs our text splits that the print sets as one word. Layout only. */
const JOINED = new Set(['إِلْ\u0000يَاسِينَ']);

/**
 * The raw token bounds of every unit in a verse, in order.
 * Returns `[{ from, to }, ...]` where from/to are inclusive raw token indices.
 */
export function unitRawBounds(text) {
  const raw = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    if (!isWordToken(raw[i])) continue;
    if (i + 1 < raw.length && JOINED.has(raw[i] + '\u0000' + raw[i + 1])) {
      out.push({ from: i, to: i + 1 });
      i++;
    } else {
      out.push({ from: i, to: i });
    }
  }
  return out;
}

/** How many units a verse has (the print's word count). */
export function unitCount(text) {
  return unitRawBounds(text).length;
}

/**
 * The raw token range a grid range covers: units are 1-based and inclusive.
 * Returns null when the range names units the verse does not have, so a bad
 * grid renders nothing rather than the wrong words.
 */
export function unitRangeToTokens(text, fromUnit, toUnit) {
  const units = unitRawBounds(text);
  const from = Number(fromUnit);
  const to = Number(toUnit);
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 1 ||
    to > units.length ||
    from > to
  ) {
    return null;
  }
  return {
    from: units[from - 1].from,
    to: units[to - 1].to,
    // Which end of the verse this slice is: the FIRST segment carries the
    // deep-link target mark and the LAST carries the roundel, so a verse split
    // across lines is still one verse to a reader and one element to a query.
    first: from === 1,
    last: to === units.length,
  };
}
