#!/usr/bin/env node
/**
 * scripts/build-mushaf-glyphs.mjs — the print's glyph stream, per line.
 *
 * WHY THIS EXISTS (2026-12-28). The page draws the print's own glyph fonts
 * (QCF v2, one font per page). A line is a run of glyphs from that page's font;
 * the renderer's only job is the gaps between them. The glyph codes come from
 * the published word records, but the records are segmented by quran.com, not by
 * us: their word count differs from ours on some ayahs (they split 22:57 into
 * eight words where our grid has seven units, and they set «بَعْدَ مَا» as one
 * record where we count two units). Aligning by position or by count therefore
 * shifts whole ayahs by a word, which is the fault this build exists to make
 * impossible.
 *
 * THE JOIN IS THE TEXT. For every ayah, our units (the grid's numbering, from
 * the page documents) are walked against the published records in order: a
 * record owns the run of units whose letters it spells, comparing without
 * diacritics, tatweel, alef forms, ta-marbuta and spaces. Both sequences must be
 * consumed to the end. A record that cannot be aligned is reported by name, not
 * absorbed by a shift - there are two of them, both a waqf or sajdah sign set
 * inside the record's own text.
 *
 * WHAT IT WRITES. data/mushaf/glyphs.json: page -> line -> the glyphs in order,
 * with the ayah medallion closing the line that carries the ayah's last unit.
 * The grid (lines.json) still owns the line breaks and the text; this file owns
 * only which glyphs are on a line.
 *
 *   node scripts/build-mushaf-glyphs.mjs --from <dir>   # use fetched records
 *   node scripts/build-mushaf-glyphs.mjs --fetch        # fetch, then build
 *
 * The records are the quran.com API's by_chapter word list with code_v2 and
 * text_uthmani (114 files). The glyphs are the print's; the layout is CC BY 4.0
 * (see CREDITS.md).
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MUSHAF = join(ROOT, 'data', 'mushaf');
const OUT = join(MUSHAF, 'glyphs.json');
const ANDROID_OUT = join(ROOT, 'android', 'app', 'src', 'main', 'assets', 'mushaf', 'glyphs.json');

const argOf = (name) => {
  const i = process.argv.indexOf(name);
  return i === -1 ? null : process.argv[i + 1];
};

const MARKS =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u0653-\u0655\u08F0-\u08FF\u06DD]/g;
export function normalise(text) {
  return String(text || '')
    .replace(MARKS, '')
    .replace(/[\u0622\u0623\u0625\u0627\u0671]/g, '\u0627')
    .replace(/[\u0649\u064A]/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/\s+/g, '');
}

const isWordToken = (tok) => [...tok].some((c) => c >= '\u0621' && c <= '\u064a');
/** Our units for an ayah: word tokens, with the one join the print makes
 *  (37:130 «إِلْ يَاسِينَ»). Mirrors scripts/build-mushaf-lines.mjs. */
const JOINED = new Set(['إِلْ\u0000يَاسِينَ']);
export function unitsOf(text) {
  const raw = String(text || '')
    .split(/\s+/)
    .filter(isWordToken);
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    if (i + 1 < raw.length && JOINED.has(raw[i] + '\u0000' + raw[i + 1])) {
      out.push(raw[i] + ' ' + raw[i + 1]);
      i++;
    } else out.push(raw[i]);
  }
  return out;
}

async function fetchRecords(dir) {
  mkdirSync(dir, { recursive: true });
  for (let s = 1; s <= 114; s++) {
    const file = join(dir, `${s}.json`);
    if (existsSync(file)) continue;
    const url =
      `https://api.quran.com/api/v4/verses/by_chapter/${s}` +
      '?words=true&word_fields=code_v2,text_uthmani&per_page=300';
    const res = await fetch(url);
    if (!res.ok) throw new Error(`chapter ${s}: HTTP ${res.status}`);
    writeFileSync(file, await res.text());
  }
}

export function buildGlyphs(recordsDir) {
  const grid = JSON.parse(readFileSync(join(MUSHAF, 'lines.json'), 'utf8'));

  // The page corpus: the text the page draws.
  const pageText = new Map();
  for (let p = 1; p <= 604; p++) {
    const doc = JSON.parse(readFileSync(join(MUSHAF, `${p}.json`), 'utf8'));
    for (const ch of doc.chapters)
      for (const v of ch.verses) {
        const key = `${ch.number}:${v.number}`;
        if (!pageText.has(key)) pageText.set(key, v.text);
      }
  }
  const verseUnits = new Map();
  for (const [key, text] of pageText) verseUnits.set(key, unitsOf(text).length);

  // The published records, per ayah, in order.
  const records = new Map();
  const medallion = new Map();
  for (let s = 1; s <= 114; s++) {
    const doc = JSON.parse(readFileSync(join(recordsDir, `${s}.json`), 'utf8'));
    for (const v of doc.verses) {
      const list = [];
      for (const w of v.words) {
        const glyph = (w.code_v2 || '').split(' ').filter(Boolean).join('');
        if (w.char_type_name === 'end') medallion.set(v.verse_key, glyph);
        else list.push({ text: w.text_uthmani || w.text, glyph });
      }
      records.set(v.verse_key, list);
    }
  }

  // Align by text: a record owns the run of units whose letters it spells.
  const owned = new Map();
  const exceptions = [];
  for (const [key, text] of pageText) {
    const units = unitsOf(text).map(normalise);
    let at = 0;
    const out = [];
    for (const rec of records.get(key) || []) {
      const target = normalise(rec.text);
      const start = at;
      let acc = '';
      while (at < units.length && acc.length < target.length) acc += units[at++];
      if (acc !== target) {
        exceptions.push({ verse: key, record: rec.text, units: units.slice(start, at) });
        out.push({ glyph: rec.glyph, from: start + 1, to: Math.max(at, start + 1) });
        continue;
      }
      out.push({ glyph: rec.glyph, from: start + 1, to: at });
    }
    if (at < units.length) exceptions.push({ verse: key, unitsLeft: units.slice(at) });
    owned.set(key, out);
  }

  // Place the glyphs on the print's lines.
  const pages = {};
  let slots = 0;
  for (let p = 1; p <= 604; p++) {
    const rows = [];
    for (const row of grid.pages[String(p)]) {
      if (!row.r) {
        rows.push({ n: row.n, c: row.c, t: row.t, ...(row.s ? { s: row.s } : {}) });
        continue;
      }
      // Each glyph carries the unit it draws: [glyph, surah, ayah, fromUnit,
      // toUnit]. A glyph can cover more than one unit (the print sets
      // «بَعْدَ مَا» as one), so the range is what a tap resolves against.
      // A medallion is [glyph, surah, ayah, 0, 0].
      const glyphs = [];
      for (const [c, v, from, to] of row.r) {
        const key = `${c}:${v}`;
        for (const item of owned.get(key) || [])
          if (item.from >= from && item.from <= to)
            glyphs.push([item.glyph, c, v, item.from, item.to]);
        // The medallion closes the AYAH, so it sits on the line that carries the
        // ayah's last unit - not the line's last unit for that ayah.
        if (to === verseUnits.get(key)) {
          const mark = medallion.get(key);
          if (mark) glyphs.push([mark, c, v, 0, 0]);
        }
      }
      slots += glyphs.length;
      rows.push({ n: row.n, c: row.c, t: 'ayah', g: glyphs });
    }
    pages[String(p)] = { p, rows };
  }

  return { pages, exceptions, slots, body: JSON.stringify({ pages }) };
}

const isMain = process.argv[1] && process.argv[1].endsWith('build-mushaf-glyphs.mjs');
if (isMain) {
  const dir = argOf('--from') || join(ROOT, '.cache', 'qpc-records');
  if (process.argv.includes('--fetch')) await fetchRecords(dir);
  const { body, exceptions, slots } = buildGlyphs(dir);
  writeFileSync(OUT, body);
  writeFileSync(ANDROID_OUT, body);
  writeFileSync(`${OUT}.gz`, gzipSync(body, { level: 9 }));
  console.log(`wrote ${OUT}: ${slots} glyph slots, ${exceptions.length} alignment exceptions`);
  for (const e of exceptions) console.log('  exception', JSON.stringify(e));
}
