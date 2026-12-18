/**
 * tests/decimal-mark-render.test.js — (v5.17.303) no Arabic render mixes an
 * ASCII separator into Arabic-Indic digits.
 *
 * digits() is toEasternArabicNumerals: it converts 0-9 and nothing else. A
 * value with a fraction therefore renders «٢.٥» — Arabic-Indic digits around
 * an ASCII full stop — and nothing fails, because the string is valid, the
 * glyphs are plausible, and only a reader who knows the Arabic decimal mark
 * sees it. It cost this app twice: the average-per-day card, and the Khatma
 * pace, which is fractional on the second day of any plan.
 *
 * The guard is at the place the mistake becomes visible: the rendered Arabic
 * string, whatever helper the call site reached for.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { ar } from '../js/core/i18n/ar.js';
import { buildMushafTrack } from '../js/views/khatma.js';

/** An ASCII full stop or comma BETWEEN two Arabic-Indic digits: the shape a
 *  fraction takes when only the digits were converted. A sentence period after
 *  a number is not this — Arabic prose ends sentences with the ASCII full stop
 *  — so both sides must be digits. */
const MIXED = /[\u0660-\u0669][.,][\u0660-\u0669]/;

test('the detector catches the shape it exists for', () => {
  assert.ok(MIXED.test('\u0662.\u0665'), 'digits() output with an ASCII dot is caught');
  assert.ok(!MIXED.test('\u0662\u066b\u0665'), 'the Arabic decimal mark is not');
  assert.ok(!MIXED.test('2.5'), 'a Latin number is not the failure');
});

test('the Khatma panel renders a fractional pace without an ASCII separator', () => {
  // A plan that began two days ago with five pages read: 5 / 3 = 1.7 a day.
  const now = new Date();
  const iso = (d) => d.toISOString().slice(0, 10);
  const start = new Date(now.getTime() - 2 * 864e5);
  const pagesRead = {};
  for (let i = 1; i <= 5; i++) pagesRead[String(i)] = true;
  const html = buildMushafTrack({
    settings: { language: 'ar' },
    mushafPagesRead: pagesRead,
    khatmaPlan: {
      startDate: iso(start),
      targetDate: iso(new Date(now.getTime() + 20 * 864e5)),
      dailyTarget: 20,
    },
    khatmaHistory: [],
  });
  const m = MIXED.exec(html);
  assert.equal(
    m,
    null,
    `the panel renders a mixed separator at «${m ? html.slice(Math.max(0, m.index - 20), m.index + 20) : ''}»`
  );
  assert.match(html, /\u0661\u066b\u0667/, 'the pace keeps its Arabic-Indic digits and the ٫ mark');
});

test('no Arabic dictionary string mixes an ASCII separator into its digits', () => {
  const offenders = [];
  for (const [key, value] of Object.entries(ar)) {
    if (typeof value !== 'string') continue;
    const m = MIXED.exec(value);
    if (m) offenders.push(`${key}: «${value.slice(Math.max(0, m.index - 12), m.index + 12)}»`);
  }
  assert.deepEqual(
    offenders,
    [],
    `Arabic strings with an ASCII separator between digits: ${offenders.join(' | ')}`
  );
});
