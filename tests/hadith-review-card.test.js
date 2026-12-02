/**
 * tests/hadith-review-card.test.js — (v5.17.215, C32) the Home due list
 * for memorized hadith.
 *
 * The contract, in one place:
 *  1. Hidden until the person has memorized a hadith; with memorized
 *     records it renders even when nothing is ready yet (calm empty
 *     line, no chips).
 *  2. A calm count plus up to three chips, oldest-ready first, each
 *     deep-linking into the reader via ?n=.
 *  3. The gentle tone survives in both languages: the same banned
 *     queue/shame vocabulary as the gentle-ledger gate.
 *  4. The panel is registered (opt-in via Settings, like every optional
 *     Home panel) and renders through the real renderHome.
 *  5. Hostile keys from an unsanitized backup cannot render a chip.
 *
 * The SRS day math is date-key based; this file pins explicit dates so
 * it passes in any timezone (CI runs TZ=UTC).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { hadithReviewCardHTML, renderHome } from '../js/views/home.js';
import { HOME_PANEL_IDS, resolveHomePanels } from '../js/domain/homePanels.js';
import { sanitizeSettings } from '../js/core/config.js';
import { initialState } from '../js/core/state/initial.js';

/* Mirrors the gentle-ledger gate (tests/gentle-ledger.test.js): none of
 * this vocabulary may reach Home, in either language. */
const BANNED_EN = [
  'overdue',
  'due for review',
  'due today',
  'behind',
  'catch-up',
  'catch up',
  'missed',
  'streak',
  'shame',
  'guilt',
  'failure',
  'failed',
  'lost',
  'hurry',
  'urgent',
  'last chance',
  "don't miss",
  'too late',
  'act now',
];
const BANNED_AR = [
  'مستحق',
  'متأخر',
  'تأخر',
  'فوات',
  'فوت',
  'ذنب',
  'عار',
  'ضيّع',
  'ضيع',
  'خسر',
  'كسر',
  'تخلّف',
];

const rec = (due) => ({
  level: 1,
  due,
  since: '2026-11-01',
  lastReviewed: '2026-11-01',
  reviews: 1,
  lapses: 0,
});

/** State with five ready records (all long past) across two books. */
function dueState(lang = 'en', withIndex = false) {
  const base = initialState();
  return {
    ...base,
    settings: { ...base.settings, language: lang, homeOrder: ['hadithreview'], hiddenHome: {} },
    hadithMemRecords: {
      'muslim:2690': rec('2020-01-05'),
      'bukhari:1': rec('2020-01-01'),
      'bukhari:8': rec('2020-01-03'),
      'muslim:10': rec('2020-01-02'),
      'tirmidhi:42': rec('2020-01-04'),
    },
    hadith: withIndex
      ? {
          index: {
            books: [
              { id: 'bukhari', name: { en: 'Sahih al-Bukhari', ar: 'صحيح البخاري' } },
              { id: 'muslim', name: { en: 'Sahih Muslim', ar: 'صحيح مسلم' } },
            ],
          },
        }
      : { index: null },
  };
}

describe('C32: hidden until something is memorized', () => {
  test('absent with no records at all', () => {
    const base = initialState();
    const st = { ...base, settings: { ...base.settings, language: 'en' } };
    assert.equal(hadithReviewCardHTML(st), '', 'undefined records');
    assert.equal(hadithReviewCardHTML({ ...st, hadithMemRecords: {} }), '', 'empty records');
  });

  test('memorized but nothing ready: calm line, no chips', () => {
    const base = initialState();
    const st = {
      ...base,
      settings: { ...base.settings, language: 'en' },
      hadithMemRecords: { 'bukhari:1': rec('2999-01-01') },
    };
    const html = hadithReviewCardHTML(st);
    assert.ok(html.includes('panel--hadith-review'), 'the card still renders');
    assert.ok(html.includes('Reviewed hadith return here'), 'the calm nothing-ready line');
    assert.doesNotMatch(html, /class="chip"/, 'no chips when nothing is ready');
  });
});

describe('C32: count plus up to three chips, oldest first', () => {
  test('count is the full ready list; chips cap at three', () => {
    const html = hadithReviewCardHTML(dueState('en'));
    assert.ok(html.includes('5 available for review'), 'the count covers all ready records');
    assert.equal((html.match(/class="chip"/g) || []).length, 3, 'three chips at most');
    const first = html.indexOf('#/hadith/bukhari?');
    const second = html.indexOf('#/hadith/muslim?');
    const third = html.indexOf('#/hadith/bukhari?n=8'.replace('bukhari', 'bukhari'));
    assert.ok(first > -1 && second > first && third > second, 'oldest-ready order kept');
    assert.ok(html.includes('?n=1'), 'deep link carries the number');
    assert.ok(!html.includes('tirmidhi'), 'the fourth and fifth stay off Home');
  });

  test('chips deep-link with book id and n as data attributes', () => {
    const html = hadithReviewCardHTML(dueState('en'));
    assert.ok(html.includes('data-view="hadith"'), 'SPA navigation wired');
    assert.ok(html.includes('data-id="bukhari" data-n="1"'), 'reader params present');
    assert.ok(
      html.includes('Memorized · available January 1, 2020'),
      'chip title carries the locale date'
    );
    const arHtml = hadithReviewCardHTML(dueState('ar'));
    assert.ok(arHtml.includes('محفوظ · متاح 1'), 'Arabic chip title localizes the date');
    assert.ok(!arHtml.includes('متاح 2020-01-01'), 'no raw ISO date leaks into the title');
  });

  test('labels localize from the index and fall back to the raw id', () => {
    const withIndex = hadithReviewCardHTML(dueState('ar', true));
    assert.ok(withIndex.includes('صحيح البخاري · #1'), 'Arabic book name from the index');
    assert.ok(
      withIndex.includes('3 متاحة للمراجعة') === false,
      'count is the full list, not chips'
    );
    const noIndex = hadithReviewCardHTML(dueState('en', false));
    assert.ok(noIndex.includes('bukhari · #1'), 'raw id until the index loads');
  });

  test('a hostile key renders no chip', () => {
    const base = initialState();
    const st = {
      ...base,
      settings: { ...base.settings, language: 'en' },
      hadithMemRecords: { '../evil': rec('2020-01-01'), 'bukhari:1': rec('2020-01-02') },
    };
    const html = hadithReviewCardHTML(st);
    assert.ok(!html.includes('evil'), 'bad key dropped');
    assert.ok(html.includes('1 available for review'), 'the count skips it too');
  });
});

describe('C32: the gentle tone holds in both languages', () => {
  for (const lang of ['en', 'ar']) {
    test(`card (${lang}): no queue/shame words, ready and empty states`, () => {
      const banned = lang === 'en' ? BANNED_EN : BANNED_AR;
      const ready = hadithReviewCardHTML(dueState(lang)).toLowerCase();
      for (const w of banned) assert.ok(!ready.includes(w), `card must not say "${w}"`);
      const base = initialState();
      const empty = hadithReviewCardHTML({
        ...base,
        settings: { ...base.settings, language: lang },
        hadithMemRecords: { 'bukhari:1': rec('2999-01-01') },
      }).toLowerCase();
      for (const w of banned) assert.ok(!empty.includes(w), `empty state must not say "${w}"`);
    });
  }
});

describe('C32: the panel registry', () => {
  test('registered after hifz, opt-in like every optional panel', () => {
    assert.ok(HOME_PANEL_IDS.includes('hadithreview'), 'registered');
    assert.equal(
      HOME_PANEL_IDS.indexOf('hadithreview'),
      HOME_PANEL_IDS.indexOf('hifz') + 1,
      'sits beside the hifz card'
    );
    assert.ok(
      !resolveHomePanels(null, {}).includes('hadithreview'),
      'never auto-inserted on the capped Home'
    );
    assert.ok(
      resolveHomePanels(['hadithreview'], {}).includes('hadithreview'),
      'a saved order brings it in'
    );
  });

  test('the settings sanitizer keeps the panel (the toggle persists)', () => {
    const out = sanitizeSettings({
      homeOrder: ['hadithreview'],
      hiddenHome: { hadithreview: true },
    });
    assert.deepEqual(out.homeOrder, ['hadithreview'], 'homeOrder keeps it');
    assert.equal(out.hiddenHome.hadithreview, true, 'hiddenHome keeps it');
  });

  test('renders through the real renderHome when enabled', () => {
    const html = renderHome(dueState('en'));
    assert.ok(html.includes('panel--hadith-review'), 'the panel is on Home');
    assert.ok(html.includes('#/hadith/bukhari?n=1'), 'its chips are live');
  });
});
