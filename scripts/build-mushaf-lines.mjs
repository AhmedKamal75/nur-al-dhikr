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
 *   node scripts/build-android-mushaf-grid.mjs           # write
 *   node scripts/build-android-mushaf-grid.mjs --check   # report, write nothing
 */
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const MUSHAF = join(ROOT, 'data', 'mushaf');
const OUT = join(ROOT, 'data', 'mushaf', 'lines.json');
// The Android bundle carries a copy of every data/mushaf JSON (the parity test
// requires it), so the grid is written twice from the same generation.
const ANDROID_OUT = join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'mushaf', 'lines.json');
const CHECK = process.argv.includes('--check');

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

/** The verse's units: words with the print's joins applied, plus, for a verse
 *  that was joined, the raw word range each unit covers. */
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

const division = JSON.parse(readFileSync(join(MUSHAF, 'division.json'), 'utf8'));

// The sequence the division's word ids index: every word, then the ayah marker.
const seq = [];
const groups = {};
for (let p = 1; p <= 604; p++) {
  const doc = JSON.parse(readFileSync(join(MUSHAF, `${p}.json`), 'utf8'));
  for (const ch of doc.chapters) {
    for (const v of ch.verses) {
      const { units, ranges, rawCount } = unitsOf(v.text);
      // (2026-12-26) ONE ID PER WORD, NOT PER JOINED UNIT. The print's layout
      // numbers every word, and 37:130 «إِلْ يَاسِينَ» is two words there even
      // though our text sets it as one unit: pushing one id per joined unit
      // shortened the sequence by one from that verse on, so every line on
      // every page from 451 to 604 was read against an id one place out. 450
      // pages agreed with the print before this fix and 154 did not. The join
      // still reaches the renderer through `groups`, which is where it belongs.
      for (let i = 0; i < rawCount; i++)
        seq.push({ surah: ch.number, ayah: v.number, unit: i + 1 });
      seq.push({ surah: ch.number, ayah: v.number, unit: 0 }); // the ayah marker
      if (units.length !== rawCount) groups[`${ch.number}:${v.number}`] = ranges;
    }
  }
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
      if (!item) throw new Error(`page ${p} line ${row.line}: word id ${id} is past the sequence`);
      if (item.unit === 0) continue;
      const last = r[r.length - 1];
      if (last && last[0] === item.surah && last[1] === item.ayah) last[3] = item.unit;
      else r.push([item.surah, item.ayah, item.unit, item.unit]);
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
if (CHECK) {
  console.log(
    `pages ${Object.keys(pages).length}, lines ${lines}, joined verses ${Object.keys(groups).length}`
  );
  console.log('check only: nothing written');
} else {
  const body = JSON.stringify(grid);
  writeFileSync(OUT, body);
  writeFileSync(ANDROID_OUT, body);
  console.log(
    `wrote data/mushaf/lines.json and the android copy: ${Object.keys(pages).length} pages, ${lines} lines`
  );
}
