/**
 * domain/mushafLineRanges.js — where a verse's words sit on the page.
 *
 * The page's line grid (data/mushaf/lines.json) names, for every printed line,
 * which words of which ayahs are on it: `[surah, ayah, fromUnit, toUnit]`. A
 * unit is a word of the verse AS THE PRINT COUNTS IT, which is not the same as
 * a whitespace token in our text:
 *
 *   - standalone waqf and pause marks are tokens but not words (the layout
 *     never counts them, and a range can never start or end on one).
 *
 * ONE UNIT IS ONE WORD TOKEN. The grid numbers every written word, 37:130's
 * «إِلْ يَاسِينَ» included, because that is what this module slices: it applies
 * the same rule, so unit 4 exists and resolves.
 *
 * (2026-12-27) THE PARENTHESIS THAT STOOD HERE WAS WRONG, and it is kept in the
 * record rather than deleted, because it sent a build round the loop. It said
 * that "counting that pair as one unit shortened the sequence by one and misread
 * 154 pages". The grid carries two numberings and that note collapsed them: the
 * layout's word IDS count printed words, and 37:130 is ONE word there, while this
 * module and the grid's ranges count written tokens, where it is two. Counting
 * the pair once in the id sequence is correct, and it is what the print's ids
 * do; the 154 pages were misread because the sequence was one LONGER than those
 * ids, which is what the 2026-12-26 fix introduced. The real fault before it was
 * narrower: one range ended at unit 3, so unit 4 never reached this module. The
 * build now keeps the two numberings apart, checks the sequence length against
 * the layout's last id, and tests/mushaf-line-division.test.js compares the file
 * on disk to a fresh build.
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

/**
 * The raw token bounds of every unit in a verse, in order.
 * Returns `[{ from, to }, ...]` where from/to are inclusive raw token indices.
 */
export function rawTokens(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function unitRawBounds(text) {
  const raw = rawTokens(text);
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    if (!isWordToken(raw[i])) continue;
    out.push({ from: i, to: i });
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
  // (2026-12-26) The grid names WORDS; the text also carries standalone marks
  // between them, and a slice that began and ended on its words alone left
  // every mark that fell at a line break rendered by neither side. 708 marks
  // across the 604 pages went missing that way, including the rub el-hizb that
  // opens a verse - the page simply did not carry them.
  //
  // A mark belongs to the segment that ends just before it, which is where it
  // sits in the text and where the print sets it; any marks before a verse's
  // first word belong to its first segment. Each token is then rendered
  // exactly once: no mark dropped, no mark doubled, order untouched.
  const raw = rawTokens(text);
  return {
    from: from === 1 ? 0 : units[from - 1].from,
    to: to === units.length ? raw.length - 1 : units[to].from - 1,
    // Which end of the verse this slice is: the FIRST segment carries the
    // deep-link target mark and the LAST carries the roundel, so a verse split
    // across lines is still one verse to a reader and one element to a query.
    first: from === 1,
    last: to === units.length,
  };
}

/**
 * (2026-12-27) THE GRID AND THE DOCUMENT MUST AGREE BEFORE ANYTHING IS DRAWN.
 *
 * A page is two fetches: the line grid (which words the print puts on each of
 * the fifteen lines) and the page document (the verses themselves). With valid
 * but PARTIAL data - the grid intact, one verse in the document - the reader
 * used to draw its frame, its folio, its swipe hint and fifteen rows with
 * nothing in them: no error, no skeleton, no retry, and a reader invited to
 * swipe on from a blank mushaf page. The grid said there were fifteen rows, the
 * document could fill one, and nothing compared the two.
 *
 * So the comparison lives here, beside the grid, rather than in the renderer:
 * the next renderer inherits it. A page it cannot fill is a page it did not
 * load, and the reader gets the same load-failure card with Retry that a failed
 * fetch already gives.
 *
 * Returns the numbers of the grid rows whose verses the document cannot supply.
 * An empty array means the page can be drawn.
 */
export function gridRowsTheDocumentCannotFill(grid, doc) {
  const bySurah = new Map(((doc && doc.chapters) || []).map((c) => [Number(c.number), c]));
  const missing = [];
  for (const row of grid || []) {
    if (!row || !Array.isArray(row.r)) continue; // a surah band or a basmala row names no verse
    for (const ref of row.r) {
      const [surahNum, ayahNum] = ref || [];
      const chapter = bySurah.get(Number(surahNum));
      const verse =
        chapter && chapter.verses
          ? chapter.verses.find((v) => Number(v.number) === Number(ayahNum))
          : null;
      if (!chapter || !verse) {
        missing.push(row.n);
        break;
      }
    }
  }
  return missing;
}

/**
 * (v5.17.368, reviewer) The same disagreement, the other way round: verses the
 * document carries that the grid has no row for. The guard above is
 * one-directional - a document with MORE than the page places drew fifteen
 * rows and silently dropped the extra verse, no error and nothing said. For the
 * shipped data that is the right outcome, because the grid IS the page; but a
 * document that over-fills is the same disagreement as one that under-fills,
 * and it was the one direction that could not be noticed.
 *
 * Returns the "surah:ayah" references the grid cannot place. Empty means the
 * document says nothing the page does not draw.
 */
export function versesTheGridCannotPlace(grid, doc) {
  const placed = new Set();
  for (const row of grid || []) {
    if (!row || !Array.isArray(row.r)) continue;
    for (const ref of row.r) {
      const [surahNum, ayahNum] = ref || [];
      placed.add(`${Number(surahNum)}:${Number(ayahNum)}`);
    }
  }
  const extra = [];
  for (const chapter of (doc && doc.chapters) || []) {
    for (const verse of chapter.verses || []) {
      const key = `${Number(chapter.number)}:${Number(verse.number)}`;
      if (!placed.has(key)) extra.push(key);
    }
  }
  return extra;
}
