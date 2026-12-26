#!/usr/bin/env node
/**
 * scripts/build-mushaf-meta.mjs — regenerate data/mushaf-meta.json from the
 * page files.
 *
 * WHY THIS EXISTS (2026-12-26). The page files now hold the print's ayah
 * boundaries (data/mushaf/pagination.json, derived in commit 3a885c77 and
 * applied in 16641b36). mushaf-meta.json carried its own copy of the same
 * fact — ayahPages, surahFirstPage, juzFirstPage, pages — computed from the
 * OLD boundaries. Left alone it would have gone on telling the app that
 * 5:77 is on page 121 while page 121 no longer contains 5:77, so
 * resolvePage() (the single reader of ayahPages) would send a reader asking
 * for 5:77 to a page that cannot show it.
 *
 * One source of truth: the page files. Everything derived is derived here,
 * not maintained by hand.
 *
 *   node scripts/build-mushaf-meta.mjs --check   report, write nothing
 *   node scripts/build-mushaf-meta.mjs           write data/mushaf-meta.json
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const PAGE_DIR = join(ROOT, 'data/mushaf');
const META_PATH = join(ROOT, 'data/mushaf-meta.json');
const PAGE_COUNT = 604;

const check = process.argv.includes('--check');

const old = JSON.parse(readFileSync(META_PATH, 'utf8'));

const pages = [];
const ayahPages = {};
const surahFirstPage = {};
const juzFirstPage = {};
const derivedNames = {};
let ayahTotal = 0;

for (let n = 1; n <= PAGE_COUNT; n++) {
  const doc = JSON.parse(readFileSync(join(PAGE_DIR, `${n}.json`), 'utf8'));
  if (doc.page !== n) throw new Error(`page ${n}: file says page ${doc.page}`);
  if (!Array.isArray(doc.chapters) || doc.chapters.length === 0) {
    throw new Error(`page ${n}: no chapters`);
  }
  const chapters = doc.chapters.map((ch) => {
    if (typeof ch.number !== 'number' || ch.number < 1 || ch.number > 114) {
      throw new Error(`page ${n}: bad chapter number ${ch.number}`);
    }
    if (ch.startsHere) {
      if (surahFirstPage[ch.number] !== undefined) {
        throw new Error(`surah ${ch.number} starts on pages ${surahFirstPage[ch.number]} and ${n}`);
      }
      surahFirstPage[ch.number] = n;
      if (ch.titleEn) derivedNames[ch.number] = { en: ch.titleEn, ar: ch.titleAr || '' };
    }
    for (const v of ch.verses || []) {
      const key = `${ch.number}:${v.number}`;
      if (ayahPages[key] !== undefined) throw new Error(`${key} appears twice`);
      ayahPages[key] = n;
      ayahTotal++;
    }
    return { number: ch.number, startsHere: ch.startsHere === true };
  });
  if (typeof doc.juz !== 'number' || doc.juz < 1 || doc.juz > 30) {
    throw new Error(`page ${n}: bad juz ${doc.juz}`);
  }
  if (juzFirstPage[doc.juz] === undefined) juzFirstPage[doc.juz] = n;
  pages.push({ page: n, juz: doc.juz, chapters });
}

if (ayahTotal !== 6236) throw new Error(`ayah references ${ayahTotal}, expected 6236`);
if (Object.keys(surahFirstPage).length !== 114) {
  throw new Error(`surahs with a start page: ${Object.keys(surahFirstPage).length}, expected 114`);
}
if (Object.keys(juzFirstPage).length !== 30) {
  throw new Error(`juz with a start page: ${Object.keys(juzFirstPage).length}, expected 30`);
}

// chapterNames is not derivable from every page (only a surah's opening page
// carries its titles), so it is carried over — but only after the names the
// page files DO carry are checked against it, so a stale name cannot ride in.
const chapterNames = { ...old.chapterNames };
const nameConflicts = [];
for (const [s, name] of Object.entries(derivedNames)) {
  const kept = chapterNames[s];
  if (!kept || kept.en !== name.en || kept.ar !== name.ar) {
    nameConflicts.push({ surah: Number(s), kept, derived: name });
    chapterNames[s] = name;
  }
}

const meta = {
  pageCount: PAGE_COUNT,
  pages,
  surahFirstPage,
  juzFirstPage,
  chapterNames,
  ayahPages,
};

if (check) {
  const moved = Object.keys(ayahPages).filter((k) => old.ayahPages[k] !== ayahPages[k]);
  const gone = Object.keys(old.ayahPages).filter((k) => ayahPages[k] === undefined);
  const added = Object.keys(ayahPages).filter((k) => old.ayahPages[k] === undefined);
  const sChanged = Object.keys(surahFirstPage).filter(
    (k) => old.surahFirstPage[k] !== surahFirstPage[k]
  );
  const jChanged = Object.keys(juzFirstPage).filter((k) => old.juzFirstPage[k] !== juzFirstPage[k]);
  const pChanged = pages.filter((p, i) => JSON.stringify(p) !== JSON.stringify(old.pages[i]));
  console.log(`ayahs: ${ayahTotal}, pages: ${PAGE_COUNT}`);
  console.log(
    `ayahPages moved: ${moved.length}${moved.length ? ` -> ${moved.slice(0, 8).join(', ')}${moved.length > 8 ? ' ...' : ''}` : ''}`
  );
  console.log(`ayahPages missing/extra: ${gone.length}/${added.length}`);
  console.log(`surahFirstPage changed: ${sChanged.length ? sChanged.join(', ') : 'none'}`);
  console.log(`juzFirstPage changed: ${jChanged.length ? jChanged.join(', ') : 'none'}`);
  console.log(
    `pages[] entries changed: ${pChanged.length}${pChanged.length ? ` -> ${pChanged.map((p) => p.page).join(', ')}` : ''}`
  );
  console.log(
    `chapterNames conflicts: ${nameConflicts.length}${nameConflicts.length ? ` -> ${nameConflicts.map((c) => c.surah).join(', ')}` : ''}`
  );
  console.log('check only: nothing written');
} else {
  writeFileSync(META_PATH, JSON.stringify(meta, null, 1));
  console.log(`wrote data/mushaf-meta.json: ${PAGE_COUNT} pages, ${ayahTotal} ayahs`);
}
