/**
 * (v5.17.368, reviewer) The word sheet's failure state.
 *
 * With every word-study file blocked the sheet kept its title, the word and the
 * verse, dropped every heading, and printed "grammar and roots appear when word
 * data has loaded" - a description of normal operation shown during a failure,
 * with no Retry anywhere. A reader could not tell a failed load from a word that
 * simply has no study entry, and there was nothing to press.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWordStudyPanel } from '../js/views/tafsirPanel.js';
import { en } from '../js/core/i18n/en.js';

const surah = {
  number: 1,
  nameAr: 'الفاتحة',
  nameEn: 'Al-Fatiha',
  ayahs: [{ number: 1, text: 'بِسْمِ اللَّهِ', translation: 'In the name of Allah' }],
};

const baseState = (over = {}) => ({
  settings: { language: 'en' },
  activeWordStudy: { surah: 1, ayah: 1, i: 2 },
  quran: { surahs: { 1: surah } },
  quranWords: {},
  quranRoots: {},
  wordDict: { index: null },
  rootsMeaning: { index: null },
  wordBookmarks: {},
  ...over,
});

test('a failed word-data tier gets the shared failure card, with Retry', () => {
  const html = buildWordStudyPanel(baseState({ loadErrors: { 'quran-words': true } }));
  assert.match(html, /data-action="retry-load"/, 'the card carries the retry action');
  assert.match(html, /data-key="quran-words"/, 'and it retries the tier that failed');
  assert.match(html, /word-study--failed/);
  assert.ok(
    !html.includes(en['wordStudy.tajweedOnly']),
    'it does not describe normal operation during a failure'
  );
});

test('a word the index simply does not cover keeps the honest fallback, not a failure card', () => {
  const html = buildWordStudyPanel(baseState({ loadErrors: {} }));
  assert.ok(!html.includes('data-action="retry-load"'), 'no retry when nothing failed to load');
  assert.match(html, /word-study--fallback/);
});
