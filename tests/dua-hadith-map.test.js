/**
 * dua-hadith-map.test.js
 *
 * data/dua-hadith-map.json is the lookup that sends a reader from a du'a card to
 * the hadith record that actually carries its words, because for 20 of the 21
 * mapped Sahih Muslim cards the citation and our corpus disagree on the number.
 *
 * An id-to-number file is a claim nobody can audit, so every entry carries the
 * words that placed it there. This test is the audit: it re-derives each entry
 * from the card and the corpus and fails if the words do not sit where the entry
 * says they do. It also checks the map cannot drift from the catalogue - an
 * entry whose card no longer cites that collection and number is a stale claim.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { normalizeArabic } from '../js/core/utils.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const MAP = JSON.parse(read('../data/dua-hadith-map.json'));

/** The app's normalizeArabic plus the punctuation step normalizeSearch adds. */
function fold(text) {
  return normalizeArabic(String(text || ''))
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cards() {
  const doc = JSON.parse(read('../data/duas.json'));
  const out = new Map();
  for (const category of doc.categories) {
    for (const item of category.items || []) out.set(item.id, item);
  }
  return out;
}

const COLLECTIONS = new Map();
function collection(id) {
  if (!COLLECTIONS.has(id)) {
    const doc = JSON.parse(read(`../data/hadith/${id}.json`));
    const byNumber = new Map();
    for (const h of doc.hadiths) byNumber.set(Number(h.n), h.ar || '');
    COLLECTIONS.set(id, byNumber);
  }
  return COLLECTIONS.get(id);
}

test('every entry names a card that cites that collection and number', () => {
  const byId = cards();
  const problems = [];
  for (const e of MAP.entries) {
    const card = byId.get(e.id);
    if (!card) {
      problems.push(`${e.id}: no such card in data/duas.json`);
      continue;
    }
    const ref = card.reference || {};
    const cited = String(ref.hadith || '').trim();
    if (String(e.cited) !== cited) {
      problems.push(`${e.id}: entry says cited ${e.cited}, the card cites ${cited || 'nothing'}`);
    }
  }
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('the record at `corpus` carries the matched words', () => {
  const problems = [];
  for (const e of MAP.entries) {
    const records = collection(e.collection);
    const ar = records.get(Number(e.corpus));
    if (ar === undefined) {
      problems.push(`${e.id}: ${e.collection} has no record ${e.corpus}`);
      continue;
    }
    const needle = fold(e.matched);
    if (!needle) {
      problems.push(`${e.id}: entry carries no matched words, so it cannot be audited`);
      continue;
    }
    if (!fold(ar).includes(needle)) {
      problems.push(`${e.id}: ${e.collection} ${e.corpus} does not contain the quoted words`);
    }
  }
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('the matched words come from the card, not from the record', () => {
  const byId = cards();
  const problems = [];
  for (const e of MAP.entries) {
    const card = byId.get(e.id);
    if (!card) continue;
    if (!fold(card.arabic).includes(fold(e.matched))) {
      problems.push(`${e.id}: the quoted words are not in the card's own Arabic`);
    }
  }
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('same_number agrees with cited and corpus, and no card appears twice', () => {
  const seen = new Set();
  const problems = [];
  for (const e of MAP.entries) {
    if (seen.has(e.id)) problems.push(`${e.id}: appears more than once`);
    seen.add(e.id);
    if (e.same_number !== (Number(e.cited) === Number(e.corpus))) {
      problems.push(`${e.id}: same_number ${e.same_number} but cited ${e.cited} / corpus ${e.corpus}`);
    }
    if (Number(e.matched_words) < 3) {
      problems.push(`${e.id}: an entry with fewer than 3 matched words cannot place a card`);
    }
  }
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('the counts in the file describe the entries it holds', () => {
  assert.equal(MAP.counts.entries, MAP.entries.length);
  assert.equal(MAP.counts.same_number, MAP.entries.filter((e) => e.same_number).length);
  assert.equal(MAP.counts.different_number, MAP.entries.filter((e) => !e.same_number).length);
  assert.equal(MAP.counts.sub_narration, MAP.entries.filter((e) => e.kind === 'sub_narration').length);
  assert.equal(MAP.counts.different_record, MAP.entries.filter((e) => e.kind === 'different_record').length);
  assert.equal(MAP.counts.low_confidence, MAP.low_confidence.length);
  // A low-confidence row is never usable for a lookup: it must not also be an entry.
  const entryIds = new Set(MAP.entries.map((e) => e.id));
  const overlap = MAP.low_confidence.filter((r) => entryIds.has(r.id)).map((r) => r.id);
  assert.deepEqual(overlap, [], `low-confidence rows that are also entries: ${overlap.join(', ')}`);
  for (const row of MAP.low_confidence) {
    assert.ok(row.reason, `${row.id}: a low-confidence row must say why it is not usable`);
  }
});

/**
 * `kind` is the difference between a card that is right and a card that is not.
 * sub_narration: the cited number is the same hadith, only our corpus files it
 * elsewhere, so the reference the reader sees stays as it is.
 * different_record: the cited number does not carry the card's words, so the
 * card must show `display` instead - a reader who sees one number and lands on a
 * record that does not carry the words is the fault this map exists to remove.
 */
test('every entry says which kind it is, and different_record carries the true number', () => {
  const problems = [];
  for (const e of MAP.entries) {
    if (e.kind !== 'sub_narration' && e.kind !== 'different_record') {
      problems.push(`${e.id}: kind is ${JSON.stringify(e.kind)}`);
      continue;
    }
    if (e.kind === 'different_record') {
      const shown = String(e.display ?? '').trim();
      if (!shown) problems.push(`${e.id}: different_record with no display number`);
      else if (shown === String(e.cited)) problems.push(`${e.id}: different_record whose display equals the cited number`);
      else if (shown !== String(e.corpus)) {
        problems.push(`${e.id}: display ${shown} is not the record our corpus carries it in (${e.corpus})`);
      }
    } else if (e.display !== undefined && String(e.display) !== String(e.cited)) {
      problems.push(`${e.id}: sub_narration with a display that moves the number`);
    }
  }
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('a different_record entry can honour the number it will show', () => {
  const problems = [];
  for (const e of MAP.entries) {
    if (e.kind !== 'different_record') continue;
    const ar = collection(e.collection).get(Number(e.display));
    if (ar === undefined) {
      problems.push(`${e.id}: ${e.collection} has no record ${e.display} to show the reader`);
      continue;
    }
    if (!fold(ar).includes(fold(e.matched))) {
      problems.push(`${e.id}: the record at display ${e.display} does not carry the quoted words`);
    }
  }
  assert.deepEqual(problems, [], problems.join('\n'));
});
