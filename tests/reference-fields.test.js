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

const KNOWN = new Set([
  'glm-jum-001',
  'glm-jum-003',
  'glm-jum-004',
  'glm-jum-005',
  'glm-jum-007',
  'glm-jum-008',
  'glm-jum-009',
  'glm-jum-011',
  'glm-jum-012',
  'glm-jum-013',
  'glm-jum-014',
  'glm-jum-015',
  'glm-jum-016',
  'glm-jum-017',
  'glm-jum-018',
  'glm-jum-019',
  'glm-jum-020',
  'glm-jum-021',
  'glm-jum-022',
  'glm-jum-025',
  'glm-ram-001',
  'glm-ram-003',
  'glm-ram-006',
  'glm-ram-007',
  'glm-ram-008',
  'glm-ram-011',
  'glm-ram-014',
  'glm-ram-015',
  'glm-ram-016',
  'glm-ram-022',
  'glm-ram-023',
  'glm-ram-024',
  'glm-ram-025',
  'glm-ram-027',
  'glm-ram-028',
  'glm-ram-031',
  'glm-ruqyah-ayat-al-kursi',
  'glm-ruqyah-baqarah-end',
  'glm-ruqyah-baqarah-full',
  'glm-ruqyah-children',
  'glm-ruqyah-comprehensive',
  'glm-ruqyah-evil-eye-wudu',
  'glm-ruqyah-falaq-1x',
  'glm-ruqyah-fatihah',
  'glm-ruqyah-great-lord',
  'glm-ruqyah-hand-on-pain',
  'glm-ruqyah-ikhlas-1x',
  'glm-ruqyah-illness-tasbih',
  'glm-ruqyah-lord-of-mankind',
  'glm-ruqyah-muawwidhat-method',
  'glm-ruqyah-nas-1x',
  'glm-ruqyah-perfect-words',
  'glm-ruqyah-quran-10-57',
  'glm-ruqyah-quran-16-69',
  'glm-ruqyah-quran-17-82',
  'glm-ruqyah-quran-21-83',
  'glm-ruqyah-quran-23-118',
  'glm-ruqyah-quran-26-80',
  'glm-ruqyah-quran-41-44',
  'glm-ruqyah-quran-6-17',
  'glm-ruqyah-quran-7-155',
  'glm-ruqyah-steadfastness',
  'glm-ruqyah-water',
  'glm-topical-ax-001',
  'glm-topical-ax-002',
  'glm-topical-ax-003',
  'glm-topical-ax-004',
  'glm-topical-fa-001',
  'glm-topical-fa-003',
  'glm-topical-fd-003',
  'glm-topical-fd-006',
  'glm-topical-fd-007',
  'glm-topical-fd-010',
  'glm-topical-fd-011',
  'glm-topical-fg-004',
  'glm-topical-fg-004-2',
  'glm-topical-fg-005',
  'glm-topical-fg-006',
  'glm-topical-fg-007',
  'glm-topical-fg-008',
  'glm-topical-fg-009',
  'glm-topical-fg-010',
  'glm-topical-fm-002',
  'glm-topical-fm-004',
  'glm-topical-fm-007',
  'glm-topical-fm-008',
  'glm-topical-fm-009',
  'glm-topical-gd-002',
  'glm-topical-gd-004',
  'glm-topical-gd-005',
  'glm-topical-gd-007',
  'glm-topical-gd-008',
  'glm-topical-gr-001',
  'glm-topical-gr-002',
  'glm-topical-gr-003',
  'glm-topical-hl-001',
  'glm-topical-hl-002',
  'glm-topical-hl-006',
  'glm-topical-hs-003',
  'glm-topical-hs-004',
  'glm-topical-hs-005',
  'glm-topical-kn-004',
  'glm-topical-kn-005',
  'glm-topical-me-002',
  'glm-topical-me-003',
  'glm-topical-me-004',
  'glm-topical-me-005',
  'glm-topical-me-006',
  'glm-topical-pa-001',
  'glm-topical-pa-002',
  'glm-topical-pa-003',
  'glm-topical-pt-001',
  'glm-topical-pt-002',
  'glm-topical-pt-003',
  'glm-topical-pt-004',
  'glm-topical-pt-005',
  'glm-topical-pt-010',
  'glm-topical-pv-001',
  'glm-topical-pv-003',
  'glm-topical-pv-004',
  'glm-topical-pv-005',
  'glm-topical-st-003',
  'glm-topical-tr-001',
  'glm-topical-tr-006',
  'glm-topical-tr-008',
  'glm-topical-wd-001',
  'glm-topical-wd-002',
  'glm-topical-wz-004',
  'glm-topical-wz-005',
  'glm-topical-wz-006',
  'glm-yd-001',
  'glm-yd-002',
  'glm-yd-003',
  'glm-yd-004',
  'glm-yd-006',
  'glm-yd-008',
  'glm-yd-009',
  'glm-yd-010',
  'glm-yd-011',
  'glm-yd-012',
  'glm-yd-014',
  'glm-yd-015',
  'glm-yd-016',
  'glm-yd-017',
  'glm-yd-018',
  'glm-yd-019',
  'glm-yd-020',
  'glm-yd-021',
  'glm-yd-022',
  'glm-yd-023',
  'glm-yd-024',
  'glm-yd-025',
  'glm-yd-026',
  'glm-yd-027',
  'glm-yd-029',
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
