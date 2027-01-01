/**
 * tests/arabic-reference-line.test.js — an Arabic reference line is Arabic.
 *
 * The card, the focus view and the share card all draw their citation from
 * referencePartsFor, and the field they draw it from ships in English: a
 * collection name, a book, a chapter. In Arabic a Latin token there is the app
 * writing English inside a sentence that is otherwise Arabic, which is the same
 * fault as a Latin digit beside an Arabic-Indic one.
 *
 * This walks every catalog item that carries a reference and fails on any Latin
 * word in its Arabic line. The allow-list is empty on purpose: nothing in a
 * reference line is an identifier a reader copies out - the ayah number is a
 * number and travels as Arabic-Indic digits - so nothing legitimately stays
 * Latin. If an entry is ever added here it needs a reason beside it, because an
 * allow-list that quietly grows is how this fault comes back.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { referenceLineFor, referenceSourceFor } from '../js/domain/localeContent.js';
import { setSurahMetaList } from '../js/domain/surahMeta.js';

const ROOT = join(import.meta.dirname, '..');
const DATA = join(ROOT, 'data');

/**
 * Two named exceptions, and no others: a hadith number with a lettered variant
 * is a real scholarly identifier - «٢٣٤b» and «٢٧٢٣a» - so the letter belongs to
 * the number and the number is the thing a reader looks up. Every other Latin
 * character in an Arabic reference line fails this test, a single letter
 * included, which is why the pattern below matches one letter and not a word.
 */
const ALLOW = [
  '234b', // asma.json: a hadith number with a lettered variant, not a word
  '2723a', // duas.json: the same shape
];

/** Latin letters in a line, each token carrying the number it belongs to. */
function latinTokens(line) {
  const toAscii = (s) => s.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  const out = [];
  for (const m of line.matchAll(/[A-Za-z]+/g)) {
    const before = line.slice(0, m.index);
    const num = before.match(/[\u0660-\u0669\d]+$/);
    out.push(num ? toAscii(num[0]) + m[0] : m[0]);
  }
  return out;
}

function catalogs() {
  const meta = JSON.parse(readFileSync(join(DATA, 'quran-meta.json'), 'utf8'));
  setSurahMetaList(meta.surahs || []);
  const out = [];
  for (const file of readdirSync(DATA).filter((f) => f.endsWith('.json'))) {
    let doc;
    try {
      doc = JSON.parse(readFileSync(join(DATA, file), 'utf8'));
    } catch {
      continue;
    }
    for (const category of doc.categories || []) {
      for (const item of category.items || []) {
        if (item && item.reference) out.push({ file, id: item.id, item });
      }
    }
  }
  return out;
}

test('no Arabic reference line carries a Latin character but two lettered hadith numbers', () => {
  const offenders = [];
  let lines = 0;
  for (const { file, id, item } of catalogs()) {
    const line = referenceLineFor(item, 'ar');
    if (!line) continue;
    lines++;
    const latin = latinTokens(line).filter((token) => !ALLOW.includes(token));
    if (latin.length) offenders.push(`${file} ${id}: ${line}`);
  }
  assert.ok(lines > 500, `expected the catalogs to carry reference lines, saw ${lines}`);
  assert.deepEqual(
    offenders,
    [],
    `${offenders.length} Arabic reference lines carry Latin:\n  ${offenders.slice(0, 12).join('\n  ')}`
  );
});

test('the tasbih source line carries no Latin in Arabic either', () => {
  const offenders = [];
  let lines = 0;
  for (const { file, id, item } of catalogs()) {
    const { source, grade } = referenceSourceFor(item, 'ar');
    if (!source && !grade) continue;
    lines++;
    const latin = latinTokens(source + ' ' + grade).filter((token) => !ALLOW.includes(token));
    if (latin.length) offenders.push(`${file} ${id}: ${source} · ${grade}`);
  }
  assert.ok(lines > 500, `expected the catalogs to carry sources, saw ${lines}`);
  assert.deepEqual(
    offenders,
    [],
    `${offenders.length} tasbih sources carry Latin:\n  ${offenders.slice(0, 12).join('\n  ')}`
  );
});
