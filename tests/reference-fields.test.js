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
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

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
// THE RULE IS NOW THE WHOLE LIBRARY, AND IT WAS ONLY EVER ONE CATALOGUE.
//
// This file read data/duas.json. Nine catalogues carry cards and the other eight
// were never asked the question, so "no collection field contains a digit, no
// exceptions, no ratchet" was a true statement about a ninth of the library and
// read as a statement about all of it. That is the same shape as the defect the
// file exists to catch: a check that looks at one place and reports on the world.
//
// Widened to every file data/catalog.json lists. It found 123 cards in four
// catalogues, all the identical fault - the narration number typed into the
// collection field, usually with a second source beside it:
//
//   adhkar         42   "Sahih al-Bukhari 6405, Sahih Muslim 2692"
//   daily-sunnah   61   "Sahih al-Bukhari 6312, Sahih Muslim 2711"
//   special-days   17   "Sahih al-Bukhari 968, Sunan at-Tirmidhi 534"
//   prophet-duas    3   "Sahih al-Bukhari 6369"
//
// duas.json is clean: 0 of 329. The 123 are listed below as a work item with a
// deadline, in the same shape this file already used for the 155 that were moved
// there. They are NOT repaired here, and the reason is the multi-source case:
// splitting "A 6405, B 2692" writes a sentence into the reader's notes, and that
// sentence is copy this change is not entitled to write.
//
// THE QUR'AN EXCEPTION IS A RULE, NOT A HOLE. A Qur'anic card's number is a
// surah and an ayah - "Quran 89:1-3" - and those are the citation, not a number
// hiding in the wrong field. 58 cards carry one and none of them is a violation.
const KNOWN = new Set([
  // data/adhkar.json — 42
  'glm-gt-006',
  'glm-gt-009',
  'glm-ds-002',
  'glm-ds-006',
  'glm-ds-007',
  'glm-ds-008',
  'glm-ds-009',
  'glm-ds-011',
  'glm-ds-012',
  'glm-ds-013',
  'glm-ds-014',
  'glm-ds-015',
  'glm-ds-016',
  'glm-ds-017',
  'glm-ds-031',
  'glm-ds-032',
  'glm-ds-034',
  'glm-ds-035',
  'glm-ds-023',
  'glm-ds-024',
  'glm-ds-025',
  'glm-ds-026',
  'glm-ds-045',
  'glm-ds-043',
  'glm-ds-027',
  'glm-ds-028',
  'glm-ds-030',
  'glm-ds-036',
  'glm-ds-060',
  'glm-ds-063',
  'glm-ds-065',
  'glm-ds-062',
  'glm-ds-042',
  'glm-ds-049',
  'glm-ds-050',
  'glm-ds-051',
  'glm-ds-046',
  'glm-ds-047',
  'glm-ds-048',
  'glm-ds-058',
  'glm-ds-061',
  'glm-ds-004',
  // data/prophet-duas.json — 3
  'glm-pd-23',
  'glm-pd-24',
  'glm-pd-25',
  // data/daily-sunnah.json — 61
  'glm-ds-001-2',
  'glm-ds-002-2',
  'glm-ds-003-2',
  'glm-ds-004-2',
  'glm-ds-005-2',
  'glm-ds-006-2',
  'glm-ds-007-2',
  'glm-ds-008-2',
  'glm-ds-009-2',
  'glm-ds-010-2',
  'glm-ds-011-2',
  'glm-ds-012-2',
  'glm-ds-013-2',
  'glm-ds-014-2',
  'glm-ds-015-2',
  'glm-sa-001',
  'glm-sa-002',
  'glm-sa-003',
  'glm-sa-004',
  'glm-sa-005',
  'glm-sa-006',
  'glm-sa-007',
  'glm-sa-008',
  'glm-sa-009',
  'glm-sa-010',
  'glm-sa-011',
  'glm-sa-013',
  'glm-sa-014',
  'glm-sa-015',
  'glm-sa-016',
  'glm-sa-017',
  'glm-sa-018',
  'glm-sa-019',
  'glm-sa-020',
  'glm-sa-021',
  'glm-sa-022',
  'glm-sa-023',
  'glm-sa-024',
  'glm-sa-025',
  'glm-sa-026',
  'glm-sa-027',
  'glm-sa-028',
  'glm-sa-029',
  'glm-sa-030',
  'glm-sa-031',
  'glm-sa-032',
  'glm-sa-033',
  'glm-sa-034',
  'glm-sa-035',
  'glm-sa-036',
  'glm-sa-037',
  'glm-sa-038',
  'glm-sa-039',
  'glm-sa-040',
  'glm-sa-041',
  'glm-sa-042',
  'glm-sa-044',
  'glm-sa-045',
  'glm-sa-046',
  'glm-sa-048',
  'glm-sa-050',
  // data/special-days.json — 17
  'glm-dh-001',
  'glm-dh-002',
  'glm-dh-003',
  'glm-dh-004',
  'glm-dh-005',
  'glm-dh-006',
  'glm-dh-007',
  'glm-dh-008',
  'glm-dh-010',
  'glm-dh-011',
  'glm-dh-014',
  'glm-eid-004',
  'glm-eid-005',
  'glm-eid-006',
  'glm-eid-008',
  'glm-eid-009',
  'glm-eid-010',
]);

const ROOT = new URL('../', import.meta.url).pathname;

/** Every catalogue file data/catalog.json lists, that exists on disk. */
function catalogFiles() {
  const catalog = JSON.parse(
    readFileSync(new URL('../data/catalog.json', import.meta.url), 'utf8')
  );
  return (catalog.libraries || [])
    .map((lib) => lib.file)
    .filter((f) => f && existsSync(join(ROOT, f)));
}

/** Items from a catalogue file, whatever shape its sections take. */
function itemsOf(file) {
  const doc = JSON.parse(readFileSync(new URL('../' + file, import.meta.url), 'utf8'));
  const out = [];
  for (const category of doc.categories || [])
    for (const item of category.items || []) out.push(item);
  for (const section of doc.sections || []) for (const item of section.items || []) out.push(item);
  for (const item of doc.items || []) out.push(item);
  return out;
}

/** A Qur'anic citation carries surah:ayah; that pair belongs where it is. */
function isQuranReference(reference) {
  const collection = String((reference && reference.collection) || '');
  const hadith = String((reference && reference.hadith) || '');
  return /qur|surah/i.test(collection) || /^\d{1,3}\s*:\s*\d{1,3}/.test(hadith);
}

describe('a reference keeps its number in the number field', () => {
  const files = catalogFiles();
  const cards = [];
  for (const file of files)
    for (const item of itemsOf(file)) cards.push({ file, id: item.id, reference: item.reference });

  const offenders = (field) =>
    cards
      .filter((c) => /\d/.test(String((c.reference && c.reference[field]) || '')))
      .filter((c) => !(field === 'collection' && isQuranReference(c.reference)));

  test('the check sees every catalogue and its cards', () => {
    // The denominator. A file that stops loading shows up here as a number that
    // moved, not as a suite that passes quietly over nothing.
    assert.equal(files.length, 9, `catalogues read: ${files.join(', ')}`);
    assert.equal(cards.length, 995, `cards read: ${cards.length}`);
  });

  test('no card puts a digit in its collection field', () => {
    const bad = offenders('collection')
      .map((c) => `${c.id} (${c.file})`)
      .filter((id) => !KNOWN.has(id.split(' ')[0]))
      .sort();
    assert.deepEqual(bad, [], `cards with a number in the collection field: ${bad.join(', ')}`);
  });

  // The same fault one field over: a citation typed into the grading field is a
  // number where nothing reads it, and it hides a second attestation from the
  // reader and from any check. A grade is a word - Sahih, Hasan, Athar, Da'if -
  // and anything after it belongs in the notes.
  test('no card puts a citation in its grading field', () => {
    const bad = offenders('grading')
      .map((c) => `${c.id} (${c.file})`)
      .sort();
    assert.deepEqual(bad, [], `cards with a number in the grading field: ${bad.join(', ')}`);
  });

  test('the known set has not gone stale', () => {
    const withDigit = new Set(offenders('collection').map((c) => c.id));
    const fixed = [...KNOWN].filter((id) => !withDigit.has(id)).sort();
    assert.deepEqual(fixed, [], `recorded as carrying a digit but no longer: ${fixed.join(', ')}`);
  });
});
