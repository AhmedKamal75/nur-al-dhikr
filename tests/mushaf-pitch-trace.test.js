/**
 * tests/mushaf-pitch-trace.test.js — the substitution counter has a witness.
 *
 * THE FAULT THIS HOLDS (owner's swipe log, 1 January): the debug panel read "Pages that
 * borrowed a neighbour pitch: 2" and nothing anywhere named a page. A count with nothing
 * behind it is a number he cannot act on, and the two sites that increment it are in
 * different functions answering different questions, so the count alone could not even
 * say which of the two had fired. The second fault on the same screen: the perf ring
 * ended the session at `kept 400/400  dropped 464` - more than half the marks gone - and
 * that sentence lived in the export header, under the fold, not in the panel.
 *
 * The property, not the line: every substitution leaves a record naming the page, the
 * path it came from and the value it used; and a ring that dropped entries says so at
 * the top of the panel.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  rememberMushafPitch,
  committedPitchStyle,
  rememberMushafFit,
  committedFitScale,
  mushafPitchSubstitutions,
  mushafPitchTrace,
  resetMushafPitchSubstitutions,
  resetMushafFit,
} from '../js/domain/mushafFit.js';
import { fitAuditRows, debugExportText } from '../js/views/debugPanel.js';
import { perfMark, perfSetVerbose, perfSnapshot, perfReset } from '../js/core/perf.js';

const AUDIT_OK = { ok: true, checked: 3, bad: [] };

test('a page that borrows a pitch records its number, the path and the value', () => {
  resetMushafFit();
  resetMushafPitchSubstitutions();
  rememberMushafPitch('8.05cqw', 'auto:1:390x844', '1');
  // Page 999 was never fitted, so it borrows the surface's last pitch.
  assert.equal(committedPitchStyle('auto:1:390x844', '999'), '--mushaf-row-pitch:8.05cqw;');
  assert.equal(mushafPitchSubstitutions(), 1);
  const trace = mushafPitchTrace();
  assert.deepEqual(trace, {
    page: '999',
    path: 'pitch',
    pitch: '8.05cqw',
    surface: 'auto:1:390x844',
  });
});

test('a page that falls back to another surface scale records its number too', () => {
  resetMushafFit();
  resetMushafPitchSubstitutions();
  rememberMushafFit('1.828', 'auto:1:390x844');
  assert.equal(committedFitScale('auto:1:390x844', '999'), '1.828');
  assert.equal(mushafPitchSubstitutions(), 1);
  const trace = mushafPitchTrace();
  assert.equal(trace.page, '999');
  assert.equal(trace.path, 'scale');
  assert.equal(trace.pitch, '1.828');
  assert.equal(trace.surface, 'auto:1:390x844');
});

test('the panel prints the page beside the counter, so the number has a witness', () => {
  resetMushafFit();
  resetMushafPitchSubstitutions();
  rememberMushafPitch('8.05cqw', 'auto:1:390x844', '1');
  committedPitchStyle('auto:1:390x844', '525');
  const rows = fitAuditRows({}, AUDIT_OK);
  assert.match(rows, /page 525/);
  assert.match(rows, /8\.05cqw/);
  // The counter's own line still follows, with the hint under it.
  assert.match(rows, /Pages that borrowed a neighbour pitch/);
  assert.ok(rows.indexOf('page 525') < rows.indexOf('>1<'), 'the witness comes before the count');
  // (2027-01-01, the reviewer) AND THE SAME WITNESS IN THE COPY HE SENDS. The panel named the
  // page and the export did not, and the export is the file that reaches anyone else.
  const exported = debugExportText({}, 'en');
  assert.match(exported, /page 525/, 'the pasted copy names the page too');
  assert.match(
    exported,
    /last · page 525/,
    'and says it is the last substitution, not all of them'
  );
});

test('with nothing borrowed the panel does not invent a trace line', () => {
  resetMushafFit();
  resetMushafPitchSubstitutions();
  const rows = fitAuditRows({}, AUDIT_OK);
  assert.doesNotMatch(rows, /page undefined/);
  assert.doesNotMatch(rows, /page \d/);
});

test('the ring holds a whole swipe session, so the record he sends is not half a record', () => {
  // THE NUMBER THAT MATTERS IS HIS SESSION, NOT THE CONSTANT. On 1 January the ring ended at
  // kept 400/400 with dropped 464 - 864 marks pushed and more than half of them gone. The
  // assertion is that a session of that size fits with room to spare; a capacity that would
  // drop that session again fails here whatever the constant is called.
  const SESSION_THAT_DROPPED = 864;
  const snapshot = perfSnapshot();
  assert.ok(
    snapshot.capacity >= SESSION_THAT_DROPPED,
    `a session of ${SESSION_THAT_DROPPED} marks would drop ${SESSION_THAT_DROPPED - snapshot.capacity} of them at capacity ${snapshot.capacity}`
  );
});

test('with nothing dropped the panel does not print a drop line', () => {
  // A line that appears every session is a line that means nothing: "dropped 0" is the same
  // fault as "wired, nothing yet". It is printed only when the ring actually lost something.
  perfReset();
  const rows = fitAuditRows({}, AUDIT_OK);
  assert.doesNotMatch(rows, /dropped/);
  assert.doesNotMatch(rows, /kept \d+\/\d+/);
});

test('a ring that dropped entries says so at the top of the panel', () => {
  perfReset();
  perfSetVerbose(true);
  const capacity = perfSnapshot().capacity;
  for (let i = 0; i < capacity + 3; i += 1) perfMark('test.mark', 1, { page: '1' });
  const snapshot = perfSnapshot();
  assert.equal(snapshot.dropped, 3);
  const rows = fitAuditRows({}, AUDIT_OK);
  assert.match(rows, /dropped 3/);
  assert.ok(
    rows.indexOf('dropped 3') < rows.indexOf('Pages that borrowed'),
    'the drop line is above the counter'
  );
});
