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
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildWhatsNew } from '../js/domain/whatsNew.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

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

/**
 * (2026-12-31) THE CHECK THAT BITES, AND WHY THE TWO OBVIOUS ONES DO NOT.
 *
 * "The newest card row is the newest entry with a body" is a tautology of the generator.
 * "No entry newer than the newest card row carries a body" is satisfied by the fault itself: give the
 * bookkeeping entry a bullet and it BECOMES the newest card row, so nothing sits above it and the
 * assertion passes. Both were measured against the real file with a bullet in place, both stayed green.
 *
 * With absence as the signal, a bullet IS the signal - the file cannot tell an entry that means to have
 * a body from one that has one by accident. So the anchor is not the note on its own: it is the note
 * against the generated file the app actually loads. An accidental bullet has to change
 * data/whats-new.json, and this fails until it does - which puts the change in the diff where a reader
 * of the diff sees a card being announced.
 */
test('the committed whats-new rows are the rows the note builds', () => {
  const markdown = readFileSync(join(ROOT, 'docs', 'RELEASES.md'), 'utf8');
  const committed = JSON.parse(readFileSync(join(ROOT, 'data', 'whats-new.json'), 'utf8'));
  const built = buildWhatsNew(markdown);
  const committedVersions = (committed.releases || []).map((r) => r.version);
  const builtVersions = built.releases.map((r) => r.version);
  assert.deepEqual(
    committedVersions,
    builtVersions,
    'data/whats-new.json is not what docs/RELEASES.md builds - run: npm run whats-new --write. ' +
      'If an entry gained a bullet by accident, that bullet is what put a card on the screen.'
  );
});

/**
 * (2027-01-01, Main) THE GATE'S BOOKKEEPING NEVER REACHES A READER.
 *
 * docs/RELEASES.md is what data/whats-new.json is generated from, so a line added to the note for
 * the verdict gate's sake is one edit away from a reader's What's new list - a commit sha and a
 * verdict id in front of someone opening the app. The parser ignores a bare `Repaired forward:`
 * line, and this pins the generated file rather than the parser: if a future change starts passing
 * those lines through, the file the app ships is what fails.
 */
test('the generated notes carry none of the gate bookkeeping', () => {
  const text = readFileSync(join(ROOT, 'data', 'whats-new.json'), 'utf8');
  // (2027-01-01, the reviewer) THE FORM THE LEAK ACTUALLY TAKES IS THE REFORMATTED ONE.
  // A parser that renders markdown rewrites "Repaired forward: <sha> (NO <id>)" - the colon
  // becomes a hyphen, the sha gets shortened - so a guard keyed on the literal phrase and on a
  // 40-character sha passed on a line that had leaked. The verdict id is the part that cannot
  // survive that: it appears in no reader copy, and ten or more alphanumerics after "agentmsg-"
  // is what identifies it however the line is dressed.
  // (2027-01-01, the reviewer) TWO EVASIONS, EACH CHECKED SEPARATELY rather than trusting a red
  // suite: "Repaired-forward 5e7e6ddfe0 (NO 01MB8SP0ZZBKM0781GKABBWY36)" passed everything. The
  // hyphen defeats /Repaired\s*forward/i, and stripping the "agentmsg-" transport prefix defeats an
  // id pattern keyed on it. So the hyphen is allowed for, and the id is matched on its own body:
  // every verdict id begins 01MB and runs 24 alphanumerics after it, prefix or no prefix.
  assert.ok(!/agentmsg-[A-Za-z0-9]{10,}/.test(text), 'a reader would see a verdict id');
  assert.ok(
    !/\b01MB[A-Z0-9]{20,}\b/.test(text),
    'a reader would see a verdict id without its prefix'
  );
  assert.ok(
    !/Repaired[\s-]*forward/i.test(text),
    'a reader would see the gate line, hyphen or colon'
  );
  assert.ok(!/\b[0-9a-f]{40}\b/.test(text), 'a reader would see a commit sha');
});
