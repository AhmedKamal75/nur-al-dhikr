/**
 * tests/home-resume-names.test.js — (C50 + CR-82, v5.17.249) the resume
 * panel names what it shows.
 *
 * C50: the continue-reading card names the surah in the reader's language,
 * resolved from the loaded Qur'an metadata (state.quran.meta.surahs, the
 * list data/quran-meta.json fills). "Surah N" stays as the honest fallback
 * while that list is absent, and the number is never printed beside the
 * name.
 *
 * CR-82: the tajweed lesson and rule rows resolve their names from the
 * course's own sessions (findSession, js/domain/tajweedCourse.js) and the
 * rule registry (tajweedRule, js/domain/tajweed.js), falling back to the
 * stored id only when the index has no entry — the shape the hadith row
 * already uses at home.js ("home.resume.hadith" + bookId fallback).
 *
 * The adhkar row is pinned here rather than changed: it already resolves
 * its category through categoryDisplayName(state.library.itemIndex[itemId]
 * .category, lang), and its only raw-id path is the missing-index branch,
 * which is the fallback the rule allows.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { initialState } from '../js/core/state/initial.js';
import { reduce } from '../js/core/state/reducer.js';
import { actions } from '../js/core/state/actions.js';
import { resumePanelHTML } from '../js/views/home.js';
import { resetSessionFlagsForTests } from '../js/domain/sessionFlags.js';

const ROOT = path.join(import.meta.dirname, '..');
const QURAN_META = JSON.parse(readFileSync(path.join(ROOT, 'data/quran-meta.json'), 'utf8'));

function fresh() {
  resetSessionFlagsForTests();
  return initialState();
}

/** A state whose Qur'an metadata has loaded, as it does after boot. */
function stateWithMeta({ lang = 'en', meta = QURAN_META } = {}) {
  const s = fresh();
  s.settings = { ...s.settings, language: lang };
  s.quran = { ...s.quran, meta };
  return s;
}

function stateWithoutMeta({ lang = 'en' } = {}) {
  const s = fresh();
  s.settings = { ...s.settings, language: lang };
  return s;
}

describe('C50: the continue card names the surah', () => {
  test('names it in the English UI, with no number beside it', () => {
    let s = stateWithMeta();
    s = reduce(s, actions.setQuranBookmark('2'));
    const html = resumePanelHTML(s);
    assert.ok(html.includes('Al-Baqarah'), 'the transliterated name, not the number');
    assert.doesNotMatch(html, /Surah\s*2/, 'no number beside the name');
  });

  test('names it in Arabic in the Arabic UI', () => {
    let s = stateWithMeta({ lang: 'ar' });
    s = reduce(s, actions.setQuranBookmark('2'));
    const html = resumePanelHTML(s);
    assert.ok(html.includes('البقرة'), 'the Arabic name');
    assert.doesNotMatch(html, /سورة\s*2/, 'no number beside the Arabic name');
  });

  test('keeps "Surah N" while the metadata has not loaded', () => {
    let en = stateWithoutMeta();
    en = reduce(en, actions.setQuranBookmark('2'));
    assert.match(resumePanelHTML(en), /Surah\s*2/, 'English fallback');

    let ar = stateWithoutMeta({ lang: 'ar' });
    ar = reduce(ar, actions.setQuranBookmark('2'));
    assert.match(resumePanelHTML(ar), /سورة\s*2/, 'Arabic fallback');
  });

  test('falls back to the number for a surah the metadata does not carry', () => {
    let s = stateWithMeta({ meta: { schema_version: 1, surahs: [], juz: [] } });
    s = reduce(s, actions.setQuranBookmark('36'));
    assert.match(resumePanelHTML(s), /Surah\s*36/, 'empty metadata list falls back');
  });

  test('escapes a hostile name coming from the metadata', () => {
    const hostile = '<img src=x onerror=alert(1)>';
    let s = stateWithMeta({
      meta: {
        schema_version: 1,
        surahs: [{ number: 2, nameAr: 'البقرة', nameEn: hostile, nameTransliteration: hostile }],
        juz: [],
      },
    });
    s = reduce(s, actions.setQuranBookmark('2'));
    const html = resumePanelHTML(s);
    assert.ok(!html.includes('<img'), 'no live tag reaches the markup');
    assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'), 'the name is shown, escaped');
  });
});

describe('CR-82: the tajweed rows name what they resume', () => {
  test('the lesson row shows the session title, not its id', () => {
    let s = fresh();
    s = reduce(s, actions.setTajweedLast({ sessionId: 'madd-natural' }));
    const html = resumePanelHTML(s);
    assert.ok(html.includes('Natural madd'), 'the session title');
    assert.ok(!html.includes('madd-natural'), 'the id is not printed');
  });

  test('the lesson row speaks the reader language', () => {
    let s = fresh();
    s.settings = { ...s.settings, language: 'ar' };
    s = reduce(s, actions.setTajweedLast({ sessionId: 'madd-natural' }));
    const html = resumePanelHTML(s);
    assert.ok(html.includes('المد الطبيعي'), 'the Arabic session title');
    assert.ok(!html.includes('madd-natural'), 'the id is not printed');
  });

  test('the rule row shows the registry name, not its id', () => {
    let s = fresh();
    s = reduce(s, actions.setTajweedLast({ ruleId: 'ghunnah' }));
    const html = resumePanelHTML(s);
    assert.ok(html.includes('Ghunnah'), 'the registry name');
    assert.ok(!html.includes('ghunnah'), 'the id is not printed');
  });

  test('the rule row speaks the reader language', () => {
    let s = fresh();
    s.settings = { ...s.settings, language: 'ar' };
    s = reduce(s, actions.setTajweedLast({ ruleId: 'ghunnah' }));
    const html = resumePanelHTML(s);
    assert.ok(html.includes('الغنة'), 'the Arabic registry name');
    assert.ok(!html.includes('ghunnah'), 'the id is not printed');
  });

  test('a session id the course does not know falls back to the id', () => {
    let s = fresh();
    s = reduce(s, actions.setTajweedLast({ sessionId: 'session-from-a-later-build' }));
    const html = resumePanelHTML(s);
    assert.ok(html.includes('session-from-a-later-build'), 'the stored id is the fallback');
  });

  test('a rule id the registry does not know falls back to the id', () => {
    let s = fresh();
    s = reduce(s, actions.setTajweedLast({ ruleId: 'rule_from_a_later_build' }));
    const html = resumePanelHTML(s);
    assert.ok(html.includes('rule_from_a_later_build'), 'the stored id is the fallback');
  });
});

describe('CR-82: the adhkar row, pinned as it stands', () => {
  test('resolves its category name from the library index', () => {
    let s = fresh();
    s = reduce(s, actions.pushHistory('morning-1', 'morning'));
    s = reduce(
      s,
      actions.setLibraryIndex({
        'morning-1': {
          item: { id: 'morning-1', title: { en: 'On waking', ar: 'عند الاستيقاظ' } },
          category: { id: 'morning', name: { en: 'Morning remembrance', ar: 'أذكار الصباح' } },
          document: { id: 'adhkar' },
        },
      })
    );
    const html = resumePanelHTML(s);
    assert.ok(html.includes('Morning remembrance'), 'the category name');
    assert.ok(html.includes('On waking'), 'the item title');
  });

  test('falls back to the stored category id when the index has no entry', () => {
    let s = fresh();
    s = reduce(s, actions.pushHistory('morning-1', 'morning'));
    const html = resumePanelHTML(s);
    assert.ok(html.includes('morning'), 'the raw id is the fallback, as the rule allows');
  });
});
