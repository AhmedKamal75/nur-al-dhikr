/**
 * tests/dua-notes.test.js — a du'a card's note tells the reader about the words,
 * not about our corrections log.
 *
 * (v5.17.373) reference.notes is printed on the card face (js/ui/card.js), in
 * focus mode (js/views/focus.js) and in reading mode's Details. By 5.17.372 the
 * field carried our working record: "Citation corrected 27 Dec 2026: the words
 * are at Sahih al-Bukhari 5046, verified at the page. It previously cited Sunan
 * Ibn Majah 3465." A reader reading a du'a saw that above the virtue.
 *
 * What a note may say: what the words are - a variant, a composite, a practice
 * rather than a saying - and where they are. What it may not say: a date, a
 * previous citation, or an account of our checks.
 *
 * No test looked at note content before this one; the two files that touched
 * reference notes pinned the field's presence, which stays green through any
 * amount of history leaking onto a card.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const doc = JSON.parse(readFileSync(join(ROOT, 'data/duas.json'), 'utf8'));

const items = [];
const walk = (node) => {
  if (Array.isArray(node)) return node.forEach(walk);
  if (node && typeof node === 'object') {
    if (node.arabic || node.reference) items.push(node);
    Object.values(node).forEach(walk);
  }
};
walk(doc);

/** Every note on every card, with where it lives. */
const notes = [];
for (const item of items) {
  for (const [where, value] of [
    ['notes', item.notes],
    ['reference.notes', item.reference?.notes],
    ['reference.reference_ar.notes', item.reference?.reference_ar?.notes],
  ]) {
    if (value && value.trim()) notes.push({ id: item.id, where, text: value.trim() });
  }
}

const DATE_EN =
  /\b20\d{2}\b|\b\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}\b|\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b/;
const DATE_AR =
  /٢٠[٠-٩]{2}|\b[٠-٩]{1,2}\s*(ديسمبر|نوفمبر|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر)/;
const HISTORY_EN =
  /\b(previously cited|previously said|previously recorded|citation corrected|number corrected|corrected\b|flagged\b|verified at|verified against|we (checked|verified|corrected)|our (check|correction)|has been (corrected|changed|fixed)|no longer cites|used to cite|it previously|already right|was the wrong word|the field read|awaiting a decision|removed on|was removed|which I read|editorial claim|different defect|it sits in a library|and now cite|removed (English|Arabic) read|content words verified|no home found|was cited|were cited)\b/i;
const HISTORY_AR =
  /أُزيلت|صُّحّحت|صُحّحت|صُحح|سابقًا|سابقا|تحقّقنا|تحققنا|أُضيفت|حُذفت|راجعناه|مراجعتنا/;

describe('a du’a card’s note carries the words, not our changelog', () => {
  test('no note carries a date', () => {
    const bad = notes.filter((n) => DATE_EN.test(n.text) || DATE_AR.test(n.text));
    assert.deepEqual(
      bad.map((n) => `${n.id} [${n.where}] ${n.text.slice(0, 80)}`),
      [],
      'a date in a note is our record, not the reader’s'
    );
  });

  test('no note carries a previous citation or an account of our checks', () => {
    const bad = notes.filter((n) => HISTORY_EN.test(n.text) || HISTORY_AR.test(n.text));
    assert.deepEqual(
      bad.map((n) => `${n.id} [${n.where}] ${n.text.slice(0, 80)}`),
      [],
      'the corrected citation is the citation; its history is not the reader’s'
    );
  });

  test('a note that survives is a whole statement, not a fragment left by the sweep', () => {
    // "Narrated by Aisha." and "Also Tirmidhi 3444" are whole notes and are
    // meant to be short. What must not survive is a piece of a sentence: the
    // sweep cuts sentences, so a cut that left half a clause is the failure.
    const fragments = notes.filter(
      (n) => !/[.!?»)\p{L}\p{N}]$/u.test(n.text) || n.text.split(/\s+/).length < 2
    );
    assert.deepEqual(
      fragments.map((n) => `${n.id} [${n.where}] ${n.text}`),
      [],
      'a note must end as a statement and say more than one word'
    );
  });

  test('the sweep did not empty the field: the cards that explain their words still do', () => {
    const cardsWithNotes = new Set(notes.map((n) => n.id));
    // Measured after the sweep: 191 of 329 cards carry at least one note. The
    // floor is a guard against "clean" meaning "deleted": a note that says the
    // words are a variant or a practice is the field working.
    assert.ok(
      cardsWithNotes.size >= 170,
      `only ${cardsWithNotes.size} cards still carry a note; the sweep removed substance rather than history`
    );
  });
});
