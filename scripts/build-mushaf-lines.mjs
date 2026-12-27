#!/usr/bin/env node
/**
 * scripts/build-mushaf-lines.mjs — the page's line grid, as data.
 *
 * One grid, two readers: the web page renders its rows from it, and the
 * Android bundle draws from the same file (copied, because the bundle carries
 * a copy of every data/mushaf JSON).
 *
 * WHY THIS EXISTS (2026-12-26). android/app/src/main/assets/mushaf/lines.json
 * was the QUL V1 (1405H) line division, generated outside this tree. The page
 * files are now the V2 (1421H) print's pages, so after the pagination change
 * the grid no longer covered the ayahs that moved: tests/mushaf-lines.test.js
 * found 5:77 on page 120 sitting on no line at all. A bundle whose text is V2
 * and whose grid is V1 draws pages that disagree with themselves.
 *
 * The grid is now derived from data/mushaf/division.json, so there is one
 * division in the tree. Two things are worth naming:
 *
 *   - `c` is the print's own is_centered flag from the layout's pages table,
 *     carried through division.json. It is not a rule of ours: the Android
 *     renderer reads it as "this line is set centred" (MushafLines.kt).
 *   - the unit index is the verse's own word count, with the one tokenisation
 *     rule the division already uses: 37:130 «إِلْ يَاسِينَ» is one word in the
 *     print and two tokens in our text. `groups` records that verse's units as
 *     word ranges, exactly as the hand-made file did.
 *
 * THE TWO NUMBERINGS (2026-12-27). The layout's word ids count PRINTED words;
 * the grid's unit numbers count WRITTEN word tokens. 37:130 «إِلْ يَاسِينَ» is
 * one printed word written as two pieces, so the id sequence carries it once
 * while the grid numbers it as units 3 and 4 — the pair the renderer slices.
 * Two earlier builds each collapsed the two numberings into one and broke the
 * other half:
 *
 *   - one id per joined unit kept every boundary right, but emitted unit 3 as
 *     the verse's end, so the renderer (which numbers four tokens) left
 *     «يَاسِينَ» out;
 *   - one id per raw token restored unit 4 by lengthening the sequence by one,
 *     which put every id from page 451 onward one place out: 154 pages and
 *     2,069 lines drew the print's line breaks shifted by a word.
 *
 * The sequence now follows the print and the ranges follow the text, and the
 * sequence length is checked against the layout's last id, so the two cannot
 * drift apart again without the build failing.
 *
 *   node scripts/build-mushaf-lines.mjs           # write
 *   node scripts/build-mushaf-lines.mjs --check   # compare, write nothing
 */
import { readFileSync, writeFileSync, realpathSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const MUSHAF = join(ROOT, 'data', 'mushaf');
export const OUT = join(MUSHAF, 'lines.json');
// The Android bundle carries a copy of every data/mushaf JSON (the parity test
// requires it), so the grid is written twice from the same generation.
export const ANDROID_OUT = join(
  ROOT,
  'android',
  'app',
  'src',
  'main',
  'assets',
  'mushaf',
  'lines.json'
);

/** Tokens that are not words: standalone waqf and pause marks. */
function isWord(tok) {
  for (const ch of tok) {
    if (ch >= '\u0621' && ch <= '\u064a') return true;
  }
  return false;
}

/** Pairs our text splits that the print sets as one word. Layout only.
 *  The same set, and the same rule, as scripts/build-mushaf-division.mjs: the
 *  grid has to index the sequence the division's word ids point into. */
const JOINED = new Set(['إِلْ\u0000يَاسِينَ']);

/** The verse's units: words with the print's joins applied, plus, for every
 *  unit, the raw word range it covers (1-based, inclusive). */
function unitsOf(text) {
  const raw = text.split(/\s+/).filter(isWord);
  const units = [];
  const ranges = [];
  for (let i = 0; i < raw.length; i++) {
    if (i + 1 < raw.length && JOINED.has(raw[i] + '\u0000' + raw[i + 1])) {
      units.push(raw[i] + ' ' + raw[i + 1]);
      ranges.push([i + 1, i + 2]);
      i++;
    } else {
      units.push(raw[i]);
      ranges.push([i + 1, i + 1]);
    }
  }
  return { units, ranges, rawCount: raw.length };
}

/** The grid, built from the division and the page text. Pure: reads the tree,
 *  writes nothing, so a test can compare the committed file to a fresh build. */
export function buildGrid() {
  const division = JSON.parse(readFileSync(join(MUSHAF, 'division.json'), 'utf8'));

  // The sequence the division's word ids index: one item per PRINTED word, in
  // book order, then one per ayah marker. Each word item carries the raw word
  // range it covers, which is what a range in the grid has to name.
  const seq = [];
  const groups = {};
  for (let p = 1; p <= 604; p++) {
    const doc = JSON.parse(readFileSync(join(MUSHAF, `${p}.json`), 'utf8'));
    for (const ch of doc.chapters) {
      for (const v of ch.verses) {
        const { units, ranges, rawCount } = unitsOf(v.text);
        for (let i = 0; i < units.length; i++)
          seq.push({
            surah: ch.number,
            ayah: v.number,
            from: ranges[i][0],
            to: ranges[i][1],
            marker: false,
          });
        seq.push({ surah: ch.number, ayah: v.number, marker: true });
        if (units.length !== rawCount) groups[`${ch.number}:${v.number}`] = ranges;
      }
    }
  }

  // THE GUARD. One id per printed word is the whole contract: if the sequence
  // is a different length from the layout's last id, every line boundary after
  // the first disagreement is read against the wrong word, and nothing on
  // screen says so. Fail the build instead.
  let lastId = 0;
  for (const rows of Object.values(division.pages))
    for (const row of rows) if (row.last != null && row.last > lastId) lastId = row.last;
  if (seq.length !== lastId) {
    throw new Error(
      `the id sequence is ${seq.length} long but the layout's last word id is ${lastId}: ` +
        'one id per printed word, or every boundary after the first mismatch is wrong'
    );
  }

  const pages = {};
  for (let p = 1; p <= 604; p++) {
    const rows = division.pages[String(p)];
    if (!rows) throw new Error(`division has no page ${p}`);
    const out = [];
    for (const row of rows) {
      const c = row.centered ? 1 : 0;
      if (row.type === 'surah_name') {
        out.push({ n: row.line, c, t: 'surah', s: row.surah });
        continue;
      }
      if (row.type === 'basmallah') {
        out.push({ n: row.line, c, t: 'basmala' });
        continue;
      }
      // An ayah line: the words between first and last, grouped into ranges, in
      // order. The ayah marker that ends a verse is not a unit of the verse and
      // is dropped here; the renderer draws it from the text itself.
      const r = [];
      for (let id = row.first; id <= row.last; id++) {
        const item = seq[id - 1];
        if (!item)
          throw new Error(`page ${p} line ${row.line}: word id ${id} is past the sequence`);
        if (item.marker) continue;
        const last = r[r.length - 1];
        if (last && last[0] === item.surah && last[1] === item.ayah) last[3] = item.to;
        else r.push([item.surah, item.ayah, item.from, item.to]);
      }
      out.push({ n: row.line, c, t: 'ayah', r });
    }
    pages[String(p)] = out;
  }

  const grid = {
    source: 'KFGQPC V2 1421H print via QUL (CC BY 4.0), generated from data/mushaf/division.json',
    note: 'Line boundaries only, expressed as ranges into our own verse words. The text is ours and unchanged.',
    groups,
    pages,
  };
  const lines = Object.values(pages).reduce((n, rows) => n + rows.length, 0);
  return { grid, body: JSON.stringify(grid), lines, lastId, seqLength: seq.length };
}

const isMain = (() => {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (isMain) {
  const { grid, body, lines } = buildGrid();
  if (process.argv.includes('--check')) {
    const drift = [OUT, ANDROID_OUT].filter((f) => {
      let onDisk = null;
      try {
        onDisk = readFileSync(f, 'utf8');
      } catch {
        return true;
      }
      return onDisk !== body;
    });
    if (drift.length) {
      console.error(`the committed grid is not what this build produces: ${drift.join(', ')}`);
      process.exit(1);
    }
    console.log('check only: the committed grid is what this build produces');
  } else {
    writeFileSync(OUT, body);
    writeFileSync(ANDROID_OUT, body);
    console.log(
      `wrote data/mushaf/lines.json and the android copy: ${Object.keys(grid.pages).length} pages, ${lines} lines`
    );
  }
}
