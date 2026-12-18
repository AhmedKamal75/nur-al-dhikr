/**
 * tests/audio-download-count.test.js — (C68) the bulk download names what it
 * will queue, and the two ways of having nothing to queue say different things.
 *
 * The count is a snapshot of download records and known reciter 404s, shared
 * with the handler so the button and the tap cannot disagree.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  batchEligibility,
  downloadActionKey,
  emptyBatchKey,
  BATCH_SURAHS,
} from '../js/domain/audioBatch.js';

const downloadsFor = (moshafId, surahs) =>
  Object.fromEntries(surahs.map((n) => [`${moshafId}:${n}`, { bytes: 1000 }]));
const all = (from = 1, to = BATCH_SURAHS) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('(C68) batch eligibility', () => {
  test('a fresh catalog has every surah eligible', () => {
    const b = batchEligibility({ downloads: {}, moshafId: 'm1', isUnavailable: () => false });
    assert.equal(b.eligible.length, 114);
    assert.equal(b.downloaded, 0);
    assert.equal(b.unavailable, 0);
    assert.equal(b.allDownloaded, false);
  });

  test('one remaining file is the only thing eligible', () => {
    const b = batchEligibility({
      downloads: downloadsFor('m1', all(1, 113)),
      moshafId: 'm1',
      isUnavailable: () => false,
    });
    assert.deepEqual(b.eligible, [114]);
    assert.equal(b.downloaded, 113);
    assert.equal(b.allDownloaded, false);
  });

  test('everything recorded is the all-downloaded zero state, not the unavailable one', () => {
    const b = batchEligibility({
      downloads: downloadsFor('m1', all()),
      moshafId: 'm1',
      isUnavailable: () => true,
    });
    assert.deepEqual(b.eligible, []);
    assert.equal(b.allDownloaded, true);
    assert.equal(b.unavailable, 0, 'recorded files are counted as downloaded, not unavailable');
  });

  test('known 404s with nothing recorded is the unavailable zero state, not all-downloaded', () => {
    const b = batchEligibility({
      downloads: {},
      moshafId: 'm1',
      isUnavailable: (n) => n <= 3,
    });
    assert.equal(b.eligible.length, 111);
    assert.equal(b.unavailable, 3);
    assert.equal(b.allDownloaded, false);
  });

  test('records for another reciter do not count', () => {
    const b = batchEligibility({
      downloads: downloadsFor('other', all()),
      moshafId: 'm1',
      isUnavailable: () => false,
    });
    assert.equal(b.eligible.length, 114);
    assert.equal(b.downloaded, 0);
  });

  test('two labels: the counted action, and the remainder above ten', () => {
    assert.equal(downloadActionKey(1), 'audio.downloadAction');
    assert.equal(downloadActionKey(2), 'audio.downloadAction');
    assert.equal(downloadActionKey(3), 'audio.downloadAction');
    assert.equal(downloadActionKey(10), 'audio.downloadAction');
    assert.equal(downloadActionKey(11), 'audio.downloadMany');
    assert.equal(downloadActionKey(114), 'audio.downloadMany');
    assert.equal(downloadActionKey(0), null, 'nothing eligible has no action label');
  });
});

describe('(C68) what the download panel shows', () => {
  const CUSTOM = {
    id: 'custom-c68',
    nameEn: 'C68 Voice',
    nameAr: 'صوت',
    server: 'https://x/',
    rewaya: '',
    source: 'custom',
  };

  async function panel({ lang = 'en', downloads = {}, unavailable = [] } = {}) {
    const avail = await import('../js/services/moshafAvailability.js');
    const { renderAudio } = await import('../js/views/audioManager.js');
    avail._resetAvailabilityForTests();
    for (const n of unavailable) avail.markSurahMissing('custom-c68', n);
    const state = {
      settings: {
        language: lang,
        customReciters: [CUSTOM],
        audio: { moshafId: 'custom-c68' },
      },
      audioManager: {},
      audioDownloads: downloads,
      audioDownloading: {},
      quran: {},
      loadErrors: {},
    };
    const html = renderAudio(state);
    avail._resetAvailabilityForTests();
    return html;
  }

  const label = (html) => {
    const m = html.match(/<button[^>]*data-action="audio-download-all"[^>]*>([\s\S]*?)<\/button>/);
    return m
      ? m[1]
          .replace(/<[^>]*>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      : null;
  };
  const status = (html) => {
    const m = html.match(/<p class="dl-status"[^>]*>([\s\S]*?)<\/p>/);
    return m
      ? m[1]
          .replace(/<[^>]*>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      : null;
  };

  test('a fresh reciter names all 114 files', async () => {
    assert.equal(label(await panel()), 'Download 114 files');
  });

  test('one remaining file says so in the singular', async () => {
    const downloads = downloadsFor('custom-c68', all(1, 113));
    assert.equal(label(await panel({ downloads })), 'Download 1 file');
  });

  test('the Arabic count uses Eastern digits and the right noun form', async () => {
    const downloads = downloadsFor('custom-c68', all(1, 111));
    assert.equal(label(await panel({ lang: 'ar', downloads })), 'تحميل ٣ ملفات');
    const twoLeft = downloadsFor('custom-c68', all(1, 112));
    assert.equal(label(await panel({ lang: 'ar', downloads: twoLeft })), 'تحميل ملفين');
    const elevenLeft = downloadsFor('custom-c68', all(1, 103));
    assert.equal(
      label(await panel({ lang: 'ar', downloads: elevenLeft })),
      'تحميل الملفات المتبقية (١١)'
    );
  });

  test('everything recorded is a status, not an action, and says all downloaded', async () => {
    const html = await panel({ downloads: downloadsFor('custom-c68', all()) });
    assert.equal(label(html), null, 'no bulk action when nothing is eligible');
    assert.equal(status(html), 'Everything is already downloaded.');
  });

  test('nothing left from this reciter is a different status, never the all-downloaded one', async () => {
    const html = await panel({ unavailable: all() });
    assert.equal(label(html), null, 'no bulk action when nothing is eligible');
    assert.equal(status(html), 'No more files are available from this reciter.');
    assert.notEqual(status(html), 'Everything is already downloaded.');
  });
});

describe('(C68) the tap recomputes, and an empty queue never starts a batch', () => {
  async function tapWith({ downloads = {}, unavailable = [] } = {}) {
    const avail = await import('../js/services/moshafAvailability.js');
    const { clickHandlers } = await import('../js/app/handlers/audio.js');
    const { store, actions } = await import('../js/core/state.js');
    avail._resetAvailabilityForTests();
    for (const n of unavailable) avail.markSurahMissing('custom-c68', n);
    store.dispatch(actions.setAudioBatchRunning(false));
    for (const key of Object.keys(downloads)) store.dispatch(actions.markAudioDownload(key, 1000));
    await clickHandlers['audio-download-all']({ moshaf: 'custom-c68' });
    const running = store.getState().audioManager?.batchRunning === true;
    avail._resetAvailabilityForTests();
    return running;
  }

  test('nothing eligible starts no batch, in either zero state', async () => {
    assert.equal(await tapWith({ downloads: downloadsFor('custom-c68', all()) }), false);
    assert.equal(await tapWith({ unavailable: all() }), false);
  });
});

describe('(C68) the empty-queue message follows the same distinction', () => {
  test('each zero state names its own sentence', () => {
    assert.equal(emptyBatchKey(true), 'audio.allDone');
    assert.equal(emptyBatchKey(false), 'audio.noneAvailable');
    assert.notEqual(emptyBatchKey(true), emptyBatchKey(false));
  });
});
