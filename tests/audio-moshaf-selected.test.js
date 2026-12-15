/**
 * tests/audio-moshaf-selected.test.js — C74.
 *
 * The full-surah reciter choice used to show the current selection only as the
 * row class `reciter-row--active`, which no screen reader reports. The choice
 * button now carries the same `active` boolean as `aria-pressed`, the way the
 * verse-voice buttons on the same screen already do.
 *
 * What this file pins down: exactly one choice is pressed, the pressed one is
 * the selected reciter and not the pin or the audition, and the audition's own
 * pressed state on the sample button stays independent of the selection.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from '../js/core/state/initial.js';

const entries = [
  {
    id: 'r-a',
    nameEn: 'Reader A',
    nameAr: 'قارئ أ',
    rewaya: '',
    source: 'custom',
    server: 'https://a.test/',
  },
  {
    id: 'r-b',
    nameEn: 'Reader B',
    nameAr: 'قارئ ب',
    rewaya: '',
    source: 'custom',
    server: 'https://b.test/',
  },
  {
    id: 'r-c',
    nameEn: 'Reader C',
    nameAr: 'قارئ ج',
    rewaya: '',
    source: 'custom',
    server: 'https://c.test/',
  },
];

function stateFor({ lang, moshafId, query = '', audition = null }) {
  const s = initialState();
  s.settings.language = lang;
  s.settings.customReciters = entries;
  s.settings.audio.moshafId = moshafId;
  s.audioManager.catalogReady = true;
  s.audioManager.query = query;
  s.audioManager.audition = audition;
  return s;
}

/** Every moshaf choice button in render order, with its data-id and pressed value. */
function choices(html) {
  return [...html.matchAll(/<button[^>]*data-action="audio-select-moshaf"[^>]*>/g)].map((m) => ({
    id: /data-id="([^"]*)"/.exec(m[0])?.[1],
    pressed: /aria-pressed="([^"]*)"/.exec(m[0])?.[1],
  }));
}

/** Every sample button in render order, with its data-id and pressed value. */
function samples(html) {
  return [...html.matchAll(/<button[^>]*data-action="audio-audition-toggle"[^>]*>/g)].map((m) => ({
    id: /data-id="([^"]*)"/.exec(m[0])?.[1],
    pressed: /aria-pressed="([^"]*)"/.exec(m[0])?.[1],
  }));
}

for (const lang of ['en', 'ar']) {
  test(`the selected reciter's choice is pressed and no other is (${lang})`, async () => {
    const { renderAudio } = await import('../js/views/audioManager.js');
    const rows = choices(renderAudio(stateFor({ lang, moshafId: 'r-b' })));
    assert.equal(rows.length, entries.length, `every reciter renders a choice (${lang})`);
    const pressed = rows.filter((r) => r.pressed === 'true');
    assert.deepEqual(
      pressed.map((r) => r.id),
      ['r-b'],
      `exactly the selected reciter is pressed (${lang})`
    );
    for (const r of rows) {
      assert.ok(
        r.pressed === 'true' || r.pressed === 'false',
        `every choice states pressed (${lang})`
      );
    }
    // Nothing selected: no choice claims to be.
    const none = choices(renderAudio(stateFor({ lang, moshafId: null })));
    assert.equal(
      none.filter((r) => r.pressed === 'true').length,
      0,
      `no selection, no pressed (${lang})`
    );
  });

  test(`a filter that hides the selection keeps it pressed in the pinned row (${lang})`, async () => {
    const { renderAudio } = await import('../js/views/audioManager.js');
    const html = renderAudio(stateFor({ lang, moshafId: 'r-a', query: 'Reader B' }));
    const rows = choices(html);
    // The pinned row is the selection, rendered outside the results.
    assert.equal(rows[0].id, 'r-a', `pinned row comes first (${lang})`);
    assert.equal(rows[0].pressed, 'true', `pinned selection stays pressed (${lang})`);
    assert.ok(
      html.includes(
        lang === 'ar'
          ? 'القارئ المحدد (خارج النتائج المعروضة)'
          : 'Selected reciter (outside shown results)'
      ),
      `the pinned row still says why it is there (${lang})`
    );
    assert.equal(
      rows.filter((r) => r.pressed === 'true').length,
      1,
      `still one pressed row (${lang})`
    );
    const matching = rows.filter((r) => r.id !== 'r-a');
    assert.ok(matching.length > 0, `the filter still matches rows (${lang})`);
    for (const r of matching) assert.equal(r.pressed, 'false', `a match is not pressed (${lang})`);
  });

  test(`auditioning another reciter does not move the selection (${lang})`, async () => {
    const { renderAudio } = await import('../js/views/audioManager.js');
    const html = renderAudio(
      stateFor({ lang, moshafId: 'r-a', audition: { id: 'r-b', status: 'playing' } })
    );
    const rows = choices(html);
    assert.equal(
      rows.find((r) => r.id === 'r-a').pressed,
      'true',
      `selection still pressed (${lang})`
    );
    assert.equal(
      rows.find((r) => r.id === 'r-b').pressed,
      'false',
      `auditioned choice not pressed (${lang})`
    );
    // The audition speaks through its own sample control only.
    const sample = samples(html).find((s) => s.id === 'r-b');
    assert.equal(sample.pressed, 'true', `the auditioned row's sample reports playing (${lang})`);
    assert.equal(
      samples(html).find((s) => s.id === 'r-a').pressed,
      'false',
      `other samples stay unpressed (${lang})`
    );
  });
}
