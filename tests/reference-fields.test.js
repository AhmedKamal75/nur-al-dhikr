/**
 * tests/reference-fields.test.js — a number belongs in the number field.
 *
 * A reference is collection, number, note. When the number is typed into the
 * collection field, nothing reads it: the card looks cited and the citation is
 * invisible to every check that asks for a collection and a number. Two cards
 * this afternoon were "repaired" into looking resolved because of it, and the
 * citation sweep could only see 43 of the cards that carry a number at all.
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

// The 142 cards that carried a number in the collection field have had it moved
// into the hadith field. What remains is one class that a mechanical move cannot
// resolve: a reference naming MORE THAN ONE source, where "Sahih al-Bukhari 5675;
// Sahih Muslim 2191" is not one collection and one number but two of each, and
// "Compiled from ..." is prose. Those need a decision - split the primary
// citation into the fields and move the rest to the notes, or add a field that
// holds several - and until it is made they are recorded here by id.
const KNOWN = new Set([
  'glm-jum-009',
  'glm-ram-006',
  'glm-ruqyah-comprehensive',
  'glm-ruqyah-evil-eye-wudu',
  'glm-ruqyah-great-lord',
  'glm-ruqyah-hand-on-pain',
  'glm-ruqyah-illness-tasbih',
  'glm-ruqyah-lord-of-mankind',
  'glm-ruqyah-muawwidhat-method',
  'glm-ruqyah-perfect-words',
  'glm-ruqyah-water',
  'glm-topical-gr-001',
  'glm-topical-me-002',
]);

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
