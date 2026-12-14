/**
 * tests/spoken-time.test.js — (C67) the seek slider's spoken elapsed time.
 *
 * The slider keeps its native 0-100 range and its commit-on-change; only the
 * value it announces changes, from a bare percentage to the elapsed time in
 * words. The three cases that must stay silent are the point of the module:
 * unknown, zero and non-finite durations.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { spokenTime, seekValueText } from '../js/domain/spokenTime.js';

describe('(C67) spoken elapsed time', () => {
  test('English reads natural units, singular and plural', () => {
    assert.equal(spokenTime(0, 'en'), '0 seconds');
    assert.equal(spokenTime(1, 'en'), '1 second');
    assert.equal(spokenTime(30, 'en'), '30 seconds');
    assert.equal(spokenTime(60, 'en'), '1 minute');
    assert.equal(spokenTime(90, 'en'), '1 minute 30 seconds');
    assert.equal(spokenTime(120, 'en'), '2 minutes');
    assert.equal(spokenTime(3600, 'en'), '1 hour');
    assert.equal(spokenTime(3661, 'en'), '1 hour 1 minute 1 second');
    assert.equal(spokenTime(3601, 'en'), '1 hour 1 second', 'a whole hour needs no "0 minutes"');
  });

  test('Arabic reads natural spoken units, including the dual and the counted plural', () => {
    assert.equal(spokenTime(1, 'ar'), 'ثانية واحدة');
    assert.equal(spokenTime(2, 'ar'), 'ثانيتان');
    assert.equal(spokenTime(5, 'ar'), '5 ثوانٍ');
    assert.equal(spokenTime(11, 'ar'), '11 ثانية');
    assert.equal(spokenTime(60, 'ar'), 'دقيقة واحدة');
    assert.equal(spokenTime(120, 'ar'), 'دقيقتان');
    assert.equal(spokenTime(90, 'ar'), 'دقيقة واحدة و30 ثانية');
    assert.equal(spokenTime(3600, 'ar'), 'ساعة واحدة');
    assert.equal(spokenTime(7200, 'ar'), 'ساعتان');
    assert.equal(spokenTime(0, 'ar'), '0 ثانية');
  });

  test('seconds are spoken only when they are the whole answer or follow minutes', () => {
    assert.equal(spokenTime(3600, 'en').includes('0 seconds'), false);
    assert.equal(spokenTime(3660, 'en'), '1 hour 1 minute');
  });

  test('a time that cannot be spoken is null, never a number that looks like one', () => {
    for (const bad of [NaN, Infinity, -1, -0.5, 'abc', undefined, null]) {
      assert.equal(spokenTime(bad, 'en'), null, `spokenTime(${String(bad)})`);
    }
  });

  test('the slider says nothing while the duration is unknown, zero or non-finite', () => {
    for (const dur of [0, NaN, Infinity, -5, undefined, null]) {
      assert.equal(seekValueText(12, dur, 'en'), null, `duration ${String(dur)}`);
    }
  });

  test('a known duration speaks the position, and a position past the end is clamped', () => {
    assert.equal(
      seekValueText(0, 180, 'en'),
      '0 seconds',
      'zero elapsed is valid when the total is known'
    );
    assert.equal(seekValueText(90, 180, 'en'), '1 minute 30 seconds');
    assert.equal(
      seekValueText(999, 180, 'en'),
      '3 minutes',
      'clamped to the duration, never past it'
    );
    assert.equal(seekValueText(90, 180, 'ar'), 'دقيقة واحدة و30 ثانية');
    assert.equal(seekValueText(NaN, 180, 'en'), null);
  });
});

describe('(C67) the seek slider wiring keeps its input/change split', () => {
  const fakeAudio = {
    duration: 120,
    currentTime: 0,
    addEventListener() {},
    removeEventListener() {},
  };
  const fakeTimeEl = { textContent: '0:00' };
  const fakeBar = { querySelector: (sel) => (sel === '[data-player-time]' ? fakeTimeEl : null) };

  function seekEl(value) {
    const attrs = new Map();
    return {
      value,
      hasAttribute: (n) => attrs.has(n),
      getAttribute: (n) => (attrs.has(n) ? attrs.get(n) : null),
      setAttribute: (n, v) => attrs.set(n, v),
      removeAttribute: (n) => attrs.delete(n),
    };
  }

  test('input previews the target in both the label and the spoken value, and does not seek', async () => {
    globalThis.Audio = function Audio() {
      return fakeAudio;
    };
    globalThis.document = { querySelector: (sel) => (sel === '.player-bar' ? fakeBar : null) };
    try {
      const { inputHandlers, changeHandlers } = await import('../js/app/handlers/audio.js');
      const input = inputHandlers.find((h) => h.sel === '[data-player-seek]');
      assert.ok(input, 'the seek input arm is registered');

      const el = seekEl('50');
      input.run({}, el, {});
      assert.equal(el.getAttribute('aria-valuetext'), '1 minute', 'the preview speaks the target');
      assert.equal(fakeTimeEl.textContent, '1:00', 'the visible label previews the same target');
      assert.equal(fakeAudio.currentTime, 0, 'input alone never seeks');

      const change = changeHandlers.find((h) => h.sel === '[data-player-seek]');
      assert.ok(change, 'the seek change arm is registered');
      change.run({}, el, {});
      assert.equal(fakeAudio.currentTime, 60, 'change seeks to exactly the previewed target');
    } finally {
      delete globalThis.Audio;
      delete globalThis.document;
    }
  });
});
