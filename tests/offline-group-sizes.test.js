/**
 * tests/offline-group-sizes.test.js — every row's number against its measurement.
 *
 * (2026-12-30, verdict fa18e628) The ceiling was a comment and seven pinned
 * numbers: the next person to add a file to a group, or to lower a figure, broke
 * it silently. This walks the groups and holds each figure to the measurement it
 * came from - never below it (a row may not promise less than the download
 * costs) and never more than a megabyte above it (a row that over-declares by
 * more than its rounding is a wrong number too).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { OFFLINE_GROUPS, mushafFontUrls } from '../js/domain/offline.js';

/**
 * What a real download of each group put on the device, in MiB, measured in the
 * harness on 2026-12-30 (the faces from HEAD on all 604 URLs, which answered
 * 604 of 604 and summed to 97,748,500 bytes). Update a figure here only by
 * measuring again; a group with no entry fails this test on purpose.
 */
// (2 Jan 2027) RE-MEASURED as a device delta: each group downloaded on its own
// fresh profile in Chromium at 390x844 with service workers allowed, waiting
// until the caches went quiet, taking navigator.storage.estimate().usage after
// minus before. That is what the reader's device loses, which is the quantity a
// row is about; the earlier figures here were cache bytes, which under-state it
// by about half for four of the seven groups. The gz figures are unchanged: they
// are transfer sizes and this measurement did not capture the network.
const MEASURED = {
  quran: { raw: 5.11, gz: 0.7 },
  translations: { raw: 10.42, gz: 1.5 },
  mushaf: { raw: 5.01, gz: 1.1 },
  mushafFonts: { raw: 94.06, gz: 93.22 },
  hadith: { raw: 70.6, gz: 5.3 },
  tafsir: { raw: 51.35, gz: 7.2 },
  words: { raw: 68.66, gz: 4.4 },
};

test('every group has a recorded measurement', () => {
  for (const group of OFFLINE_GROUPS) {
    assert.ok(
      MEASURED[group.id],
      `${group.id} has no measured size: download it, sum the bytes, and record it here before it gets a row`
    );
  }
});

test('no row promises less than the download costs, and none over-declares past its rounding', () => {
  for (const group of OFFLINE_GROUPS) {
    const measured = MEASURED[group.id];
    assert.ok(
      group.sizeMB >= measured.raw,
      `${group.id} says ${group.sizeMB}MB and weighs ${measured.raw}MiB: a row may never promise less than the download costs`
    );
    assert.ok(
      group.sizeMB - measured.raw <= 1,
      `${group.id} says ${group.sizeMB}MB for ${measured.raw}MiB: more than the rounding the ceiling allows`
    );
    assert.ok(
      group.gzMB >= measured.gz,
      `${group.id} says ${group.gzMB}MB compressed and weighs ${measured.gz}MiB compressed`
    );
    assert.ok(
      group.gzMB - measured.gz <= 1,
      `${group.id} compressed says ${group.gzMB}MB for ${measured.gz}MiB`
    );
  }
});

test('the faces row counts the faces the renderer asks for', () => {
  const urls = mushafFontUrls();
  assert.equal(urls.length, 604, 'one face per page, 604 of them');
  assert.equal(new Set(urls).size, 604, 'and no page asked for twice');
});
