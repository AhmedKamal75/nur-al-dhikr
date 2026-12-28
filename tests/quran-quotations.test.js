/**
 * tests/quran-quotations.test.js — a card that quotes the Qur'an quotes the verse.
 *
 * (2026-12-28) The app ships two Qur'an texts in two hands: `data/quran` is the
 * QPC Hafs text and `data/mushaf` is the same words in ordinary harakat, which is
 * the text the page draws. The cards are in a third, simpler hand of their own.
 * So the question a gate can answer is not "is the hand the same" - it never will
 * be - but "are these the verse's words".
 *
 * The comparison is therefore the consonantal frame: the marks come off, the alef
 * forms and the hamza seats are unified, the standalone hamza is dropped (the two
 * hands spell it differently), punctuation is dropped, and the long alefs are set
 * aside because the printed rasm writes الصرط where modern spelling writes
 * الصراط. What is left is the letters in order.
 *
 * Three rules, ruled by the reviewer on 2026-12-28:
 *   1. A fragment is legitimate. A card that quotes the clause it needs is doing
 *      its job, and a contiguous run inside the cited verse passes with no reason
 *      required. Requiring 133 reasons would produce 133 pieces of boilerplate.
 *   2. Words that are not a contiguous run inside the cited verse fail.
 *   3. A citation wider than the card's text - a range whose last verse the card
 *      stops short of - fails unless the card records a reason.
 *
 * The 21 cards that fail rule 2 today are named in
 * tests/quran-quotation-baseline.json. The list may only ever shrink.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const DATA = join(ROOT, 'data');

/** The verse index, from data/mushaf: the text the page itself draws. */
const verses = new Map();
for (const file of readdirSync(join(DATA, 'mushaf'))) {
  if (!file.endsWith('.json')) continue;
  const page = JSON.parse(readFileSync(join(DATA, 'mushaf', file), 'utf8'));
  for (const chapter of page.chapters ?? [])
    for (const verse of chapter.verses ?? [])
      verses.set(`${chapter.number}:${verse.number}`, verse.text);
}

const MARKS =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640\u200C\u200D\u200E\u200F]/g;

/** The consonantal frame of a Qur'anic text, for comparing two hands. */
const frame = (text) =>
  text
    .replace(MARKS, '')
    // punctuation is the editor's, not the verse's: the cards carry ، ؛ ۔ where
    // the mushaf carries nothing.
    .replace(/[\u060C\u061B\u061F\u06D4.,;:!?()[\]"'«»]/g, ' ')
    // a hamza's seat: ؤ -> و, ئ -> ي, and the alef forms to a bare alef
    .replace(/\u0624/g, '\u0648')
    .replace(/\u0626/g, '\u064A')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/\u0621/g, '')
    // the long alefs are written in modern spelling and left out of the printed
    // rasm, so they are set aside on both sides
    .replace(/\u0627/g, '')
    .replace(/\u0649/g, '\u064A')
    .replace(/\s+/g, ' ')
    .trim();

const CITATION = /(\d{1,3})\s*[:.]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?/;

const LIBRARIES = [
  'adhkar',
  'duas',
  'pdf-duas',
  'reflections',
  'quranic',
  'daily-sunnah',
  'prophet-duas',
  'asma',
  'special-days',
];

const cards = [];
for (const lib of LIBRARIES) {
  const file = join(DATA, `${lib}.json`);
  if (!existsSync(file)) continue;
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    const reference = node.reference ?? {};
    const cite = [reference.hadith, reference.collection, reference.book, reference.chapter]
      .filter(Boolean)
      .join(' | ');
    const citesQuran =
      /Quran|Qur'an|Surah/i.test(cite) ||
      /^\s*\d{1,3}\s*[:.]\s*\d{1,3}/.test(reference.hadith ?? '');
    if (citesQuran && node.arabic) {
      const m = CITATION.exec(cite);
      if (m) {
        cards.push({
          id: node.id,
          lib,
          surah: +m[1],
          from: +m[2],
          to: m[3] ? +m[3] : +m[2],
          arabic: node.arabic,
          cite,
          reason: `${reference.notes ?? ''} ${node.notes ?? ''}`,
        });
      }
    }
    Object.values(node).forEach(walk);
  };
  walk(JSON.parse(readFileSync(file, 'utf8')));
}

const judged = [];
for (const card of cards) {
  const keys = [];
  for (let ayah = card.from; ayah <= card.to; ayah++) keys.push(`${card.surah}:${ayah}`);
  const text = keys
    .map((k) => verses.get(k))
    .filter(Boolean)
    .join(' ');
  if (!text) continue; // a citation we cannot resolve is not this test's business
  const cardFrame = frame(card.arabic);
  const verseWords = frame(text).split(' ').filter(Boolean);
  const cardWords = cardFrame.split(' ').filter(Boolean);

  let at = -1;
  for (let i = 0; i + cardWords.length <= verseWords.length; i++) {
    let ok = true;
    for (let j = 0; j < cardWords.length; j++)
      if (verseWords[i + j] !== cardWords[j]) {
        ok = false;
        break;
      }
    if (ok) {
      at = i;
      break;
    }
  }
  judged.push({
    ...card,
    at,
    endsAt: at < 0 ? null : at + cardWords.length,
    verseWords: verseWords.length,
  });
}

const baselinePath = join(ROOT, 'tests/quran-quotation-baseline.json');
const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));

describe('a card that quotes the Qur’an quotes the verse', () => {
  test('the verse index is the whole book', () => {
    assert.equal(verses.size, 6236, 'data/mushaf no longer holds all 6236 verses');
  });

  test('the baseline is exactly the list the reviewer has, and it may only shrink', () => {
    assert.equal(
      baseline.ids.length,
      21,
      'the baseline holds a different number of ids than the reviewer ruled: adding one needs their word in writing'
    );
    assert.deepEqual(
      [...baseline.ids].sort(),
      [...new Set(baseline.ids)].sort(),
      'the baseline repeats an id'
    );
  });

  test('the words of a citing card are a contiguous run inside the verse it cites', () => {
    const failing = judged
      .filter((c) => c.at < 0)
      .map((c) => c.id)
      .sort();
    const known = new Set(baseline.ids);
    const outside = failing.filter((id) => !known.has(id));
    assert.deepEqual(
      outside,
      [],
      'a card quoting words that are not a run inside the verse it cites: ' +
        'either the card is wrong or the citation is'
    );
    // and the list may only ever shrink: every baseline id must still fail
    const healed = baseline.ids.filter((id) => !failing.includes(id));
    assert.deepEqual(
      healed,
      [],
      'these ids no longer fail and must come out of tests/quran-quotation-baseline.json'
    );
  });

  test('a citation wider than the card’s text records its reason', () => {
    const failing = judged
      .filter((c) => c.at >= 0 && c.endsAt < c.verseWords)
      .filter((c) => c.to > c.from) // a single verse may be quoted in part
      .filter((c) => !/\b(fragment|part of|opening|first|excerpt|words of)\b/i.test(c.reason))
      .map((c) => `${c.id} (${c.cite})`);
    assert.deepEqual(
      failing,
      [],
      'a card that cites a range and stops before its last verse says why in a note'
    );
  });
});
