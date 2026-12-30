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
const MEASURED = {
  quran: { raw: 2.4, gz: 0.7 },
  translations: { raw: 4.9, gz: 1.5 },
  mushaf: { raw: 4.5, gz: 1.1 },
  mushafFonts: { raw: 93.22, gz: 93.22 },
  hadith: { raw: 35.3, gz: 5.3 },
  tafsir: { raw: 50.5, gz: 7.2 },
  words: { raw: 46.4, gz: 4.4 },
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
