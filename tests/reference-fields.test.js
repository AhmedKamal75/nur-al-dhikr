/**
 * tests/reference-fields.test.js — a number belongs in the number field.
 *
 * A reference is collection, number, note. When the number is typed into the
 * collection field, nothing reads it: the card looks cited and the citation is
 * invisible to every check that asks for a collection and a number. Two cards
 * this afternoon were "repaired" into looking resolved because of it, and the
 * citation sweep could only see 43 of the cards that carry a number at all.
 *
 * A FIELD WHICH NOTHING READS IS WHERE A CITATION GOES TO HIDE. Three of them
 * were found in one afternoon, and each by asking what reads the field rather
 * than by reading the cards:
 *
 *   1. the collection field holding the number - "Sahih Muslim 2692" - 155 cards;
 *   2. the grading field holding a second attestation - "Sahih (al-Albani, Sahih
 *      Abi Dawud 1493)" - 9 cards;
 *   3. the reference line rendering a bare grade where a citation belonged, when
 *      a card had a grading and no collection at all.
 *
 * The fourth field is out there and the question that finds it is the same one:
 * what reads this, and what would a reader never see?
 *
 * THE RULE: no collection field may contain a digit. A card whose collection
 * reads "Sunan at-Tirmidhi 3575" is asserting a narration and hiding which one.
 *
 * THE DECISION IS MOVE, NOT DROP, and it is recorded here so it is not
 * re-litigated: a number we hold is a claim we should make properly. Dropping it
 * makes the card honest and the library permanently ignorant - 155 narrations we
 * know the address of and refuse to name. A wrong number moved into the number
 * field becomes a visible, checkable error; the same number in the collection
 * field is invisible. Visible and checkable is better even when it is wrong.
 *
 * TWO EXCEPTIONS, neither a hadith number: a Qur'an reference parses to surah
 * and ayah as its own pair, not into a hadith field; and a collection we do not
 * hold (Musnad Ahmad) keeps its number and is reported unverifiable rather than
 * absent, because those are different verdicts and only one is the card's fault.
 *
 * THIS RATCHET ENDS AT ZERO. The ids below are a work item with a deadline, not
 * a permanent state: when the 155 are moved, KNOWN is deleted and the first test
 * becomes absolute - no collection field contains a digit, no exceptions.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The 142 that carried a number in the collection field had it moved. The 13
// that named more than one source are now split, and the rule is recorded here
// so it is not re-litigated:
//
//   The first named source becomes the collection and the number, because a card
//   cites one narration and the first named is the one it was written from.
//   Every other source goes into the notes as a plain sentence, so the second
//   attestation stays visible to the reader and the sweep still has exactly one
//   citation to check. A card that says it was COMPILED from several places puts
//   the whole line in the notes and leaves the reference collection-only: it is
//   making the weaker claim and should say so rather than pretend to one
//   narration.
//
// ONE EXCEPTION, and it is a rule rather than a patch: "first named" is a
// heuristic for "the one the card was written from", and when the first named
// source carries no number while the second does, the number is the evidence.
// glm-topical-me-002 read "Sunan Abi Dawud; Jami' at-Tirmidhi 3391" and the
// number belongs to at-Tirmidhi, so at-Tirmidhi is the primary and Abu Dawud is
// in the note. Applied literally the heuristic would have turned a cited card
// into an uncited one.
//
// A card that names NO source at all - no collection, no number - is a different
// thing and this file does not judge it. Nine cards are in that state and every
// one of them carries a note saying what its basis is (a scholarly
// recommendation, a fiqh formula, a compiled method). The empty reference field
// is the correct representation of "this is not a narration"; the note is what
// the reader sees in its place.
//
// Not a field that holds several. A reference that holds several cannot be
// swept, and a citation the sweep cannot check is the state this file exists to
// get out of.
//
// THE SET IS EMPTY AND THE TEST IS ABSOLUTE. No collection field contains a
// digit, with no exceptions and no ratchet.
const KNOWN = new Set([]);

describe('a reference keeps its number in the number field', () => {
  const doc = JSON.parse(readFileSync(new URL('../data/duas.json', import.meta.url), 'utf8'));
  const cards = [];
  for (const category of doc.categories) for (const item of category.items || []) cards.push(item);

  test('the check sees the cards', () => {
    assert.ok(cards.length > 0, 'no cards loaded');
  });

  test('no new card puts a digit in its collection field', () => {
    const bad = cards
      .filter((c) => /\d/.test(String((c.reference && c.reference.collection) || '')))
      .map((c) => c.id)
      .filter((id) => !KNOWN.has(id))
      .sort();
    assert.deepEqual(bad, [], `cards with a number in the collection field: ${bad.join(', ')}`);
  });

  // The same fault one field over: a citation typed into the grading field is a
  // number where nothing reads it, and it hides a second attestation from the
  // reader and from any check. A grade is a word - Sahih, Hasan, Athar, Da'if -
  // and anything after it belongs in the notes.
  test('no card puts a citation in its grading field', () => {
    const bad = cards
      .filter((c) => /\d/.test(String((c.reference && c.reference.grading) || '')))
      .map((c) => c.id)
      .sort();
    assert.deepEqual(bad, [], `cards with a number in the grading field: ${bad.join(', ')}`);
  });

  test('the known set has not gone stale', () => {
    const withDigit = new Set(
      cards
        .filter((c) => /\d/.test(String((c.reference && c.reference.collection) || '')))
        .map((c) => c.id),
    );
    const fixed = [...KNOWN].filter((id) => !withDigit.has(id)).sort();
    assert.deepEqual(fixed, [], `recorded as carrying a digit but no longer: ${fixed.join(', ')}`);
  });
});
