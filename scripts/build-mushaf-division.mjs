#!/usr/bin/env node
/**
 * scripts/build-mushaf-division.mjs — the print's page-and-line division, as data.
 *
 * The mushaf page is the Madinah print's page: 604 pages, fifteen lines, and
 * the words of each line fixed by the printed edition. That division is not in
 * our text — our text is continuous ayah text — so it is imported here.
 *
 * SOURCE. The KFGQPC V2 (1421H print) layout, published by the Quranic
 * Universal Library (qul.tarteel.ai) under CC BY 4.0, taken from a mirror of
 * that publication. The licence travels with the work; the attribution is in
 * CREDITS.md. The file is vendored at data/qpc/qpc-v2-15-lines.db so the build
 * needs no network and no account.
 *
 * WHAT IT PRODUCES
 *   data/mushaf/division.json   page -> line -> {type, first, last}, where
 *                               first/last are indices into our own word
 *                               sequence (words in book order, one ayah marker
 *                               after each ayah), not into anyone's glyphs.
 *   data/mushaf/pagination.json ayah -> page, derived from the division.
 *
 * THE ONE TOKENISATION RULE. QPC counts 37:130 «إِلْ يَاسِينَ» as one word; our
 * text carries a space inside it. The division is layout and the text is not
 * ours to change, so the tokeniser joins those two tokens into one item for
 * word-ID purposes only. The text keeps its space; nothing in data/mushaf/*.json
 * is edited by that rule.
 *
 *   node scripts/build-mushaf-division.mjs          # write the data
 *   node scripts/build-mushaf-division.mjs --check  # report, write nothing
 */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const DB = join(ROOT, 'data', 'qpc', 'qpc-v2-15-lines.db');
const MUSHAF = join(ROOT, 'data', 'mushaf');
const CHECK = process.argv.includes('--check');

/** Tokens that are not words: standalone waqf and pause marks. */
function isWord(tok) {
  for (const ch of tok) {
    if (ch >= '\u0621' && ch <= '\u064a') return true;
  }
  return false;
}

/** Pairs our text splits that the print sets as one word. Layout only. */
const JOINED = new Set(['إِلْ\u0000يَاسِينَ']);

function wordsOf(text) {
  const toks = text.split(/\s+/).filter(isWord);
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    if (i + 1 < toks.length && JOINED.has(toks[i] + '\u0000' + toks[i + 1])) {
      out.push(toks[i] + ' ' + toks[i + 1]);
      i++;
    } else {
      out.push(toks[i]);
    }
  }
  return out;
}

const pageFiles = readdirSync(MUSHAF)
  .filter((f) => /^\d+\.json$/.test(f))
  .sort((a, b) => parseInt(a, 10) - parseInt(b, 10));

// our sequence: every word, then the ayah marker, in book order
const seq = [];
const ayahPage = {};
for (const file of pageFiles) {
  const d = JSON.parse(readFileSync(join(MUSHAF, file), 'utf8'));
  for (const ch of d.chapters) {
    for (const v of ch.verses) {
      for (const w of wordsOf(v.text)) {
        seq.push({ surah: ch.number, ayah: v.number, kind: 'word', text: w });
      }
      seq.push({ surah: ch.number, ayah: v.number, kind: 'marker', text: null });
      ayahPage[`${ch.number}:${v.number}`] = d.page;
    }
  }
}

const db = new DatabaseSync(DB);
const rows = db
  .prepare(
    'select page_number, line_number, line_type, is_centered, first_word_id, last_word_id, surah_number from pages order by page_number, line_number'
  )
  .all();
const info = db.prepare('select * from info').get();
const maxId = rows.reduce((m, r) => (r.line_type === 'ayah' ? Math.max(m, r.last_word_id) : m), 0);

if (seq.length !== maxId) {
  console.error(`sequence length ${seq.length} does not match the layout's ${maxId} word ids`);
  process.exit(1);
}

const division = { source: 'KFGQPC V2 1421H print via QUL (CC BY 4.0)', pages: {} };
const derivedPage = {};
for (const r of rows) {
  const p = division.pages[r.page_number] || (division.pages[r.page_number] = []);
  p.push({
    line: r.line_number,
    type: r.line_type,
    // (2026-12-26) is_centered is the print's own flag for a line set centred
    // on the page (the surah bands and the short opening lines). It is data
    // from the source, not a rule of ours: the Android renderer reads it as
    // `c`, and dropping it here is what made the Android grid impossible to
    // regenerate without inventing the rule.
    centered: r.is_centered === 1,
    first: r.line_type === 'ayah' ? r.first_word_id : null,
    last: r.line_type === 'ayah' ? r.last_word_id : null,
    surah: r.surah_number || null,
  });
  if (r.line_type === 'ayah') {
    for (let id = r.first_word_id; id <= r.last_word_id; id++) {
      const item = seq[id - 1];
      if (item.kind === 'marker') derivedPage[`${item.surah}:${item.ayah}`] = r.page_number;
    }
  }
}

const missing = Object.keys(ayahPage).filter((k) => !derivedPage[k]);
const moved = Object.keys(derivedPage).filter((k) => derivedPage[k] !== ayahPage[k]);

console.log(
  `${info.name}: ${info.number_of_pages} pages, ${info.lines_per_page} lines, ${maxId} word ids`
);
console.log(`our sequence: ${seq.length} items (words + ayah markers)`);
console.log(`ayahs with no derived page: ${missing.length}`);
console.log(`ayahs whose page changes: ${moved.length}`);
for (const k of moved.sort()) console.log(`  ${k}: ${ayahPage[k]} -> ${derivedPage[k]}`);

if (!CHECK) {
  writeFileSync(join(MUSHAF, 'division.json'), JSON.stringify(division, null, 0) + '\n');
  writeFileSync(
    join(MUSHAF, 'pagination.json'),
    JSON.stringify({ source: division.source, pageOf: derivedPage }, null, 0) + '\n'
  );
  console.log('wrote data/mushaf/division.json and data/mushaf/pagination.json');
}
