/**
 * whats-new-bookkeeping.test.js — a release that changed nothing a reader sees produces no card.
 *
 * (2026-12-31, Main) Every heading in docs/RELEASES.md became a row the app shows, so a bookkeeping
 * release produced a card saying nothing had changed. The note stays in the file; it simply has no
 * reader-facing body, and an entry with nothing in it produces nothing.
 *
 * Three claims, and the second and third are the ones a one-directional guard would miss: the
 * bookkeeping entry is absent, an entry WITH a body still produces a row, and the entry before the
 * bookkeeping one becomes the newest - because the card is decided by the newest row, not by the
 * absence of one.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWhatsNew } from '../js/domain/whatsNew.js';

// The versions below are ones already in docs/RELEASES.md on purpose: tests/releases-version-guard
// holds every version cited anywhere in the tree to a release entry, and a fixture that invents a
// version makes the guard fire on a test.
const NOTES = `# releases

## v5.17.409 - bookkeeping

Date: 2026-12-31

## v5.17.408 - You can see who recites what

- The reciter list now says who recites what, and the pair row says it in both languages.
Arabic: قائمة القراء بقت تقول مين بيقرأ إيه.
Date: 2026-12-30

## v5.17.407 - A card that says what changed

- Something a reader can read.
Date: 2026-12-29
`;

test('a note entry with no reader-facing body produces no row', () => {
  const doc = buildWhatsNew(NOTES);
  const versions = doc.releases.map((r) => r.version);
  assert.equal(
    versions.includes('5.17.409'),
    false,
    `bookkeeping entry reached the app: ${versions}`
  );
});

test('an entry with a body still produces a row', () => {
  const doc = buildWhatsNew(NOTES);
  const versions = doc.releases.map((r) => r.version);
  assert.ok(versions.includes('5.17.408'), 'a real note stopped producing a row');
  assert.ok(versions.includes('5.17.408'), 'a real note stopped producing a row');
});

test('the entry before the bookkeeping one becomes the newest the app shows', () => {
  const doc = buildWhatsNew(NOTES);
  assert.equal(doc.releases[0].version, '5.17.408');
  assert.match(doc.releases[0].en, /reciter list/);
});
