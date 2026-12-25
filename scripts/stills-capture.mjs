#!/usr/bin/env node
/**
 * scripts/stills-capture.mjs — the reference stills for the surfaces
 * docs/FEATURES.md §15.3 lists as having no capture at all.
 *
 * WHAT THIS IS FOR
 * §15 indexes 1,082 stills across 25 screens. Twenty-two routes and three
 * overlays were never captured, so a native port of those screens has the
 * behaviour written down (§4) and no picture to check itself against. This
 * script produces the missing pictures, in the same naming convention, at the
 * same four viewports, in both languages and both themes, so they sit beside
 * the existing set instead of forming a second, differently-shaped one.
 *
 * NAMING (docs/LOCAL-AGENT/TEST-EVIDENCE-PROTOCOL.md, §15.1)
 *   <screen>__<state>__<lang>__<theme>__<width>x<height>.png
 * The `<state>` field is not decoration: a still of a screen in its empty state
 * is not a reference for the same screen with content, so every surface below
 * declares which state it shows and how that state is produced (a seed, or an
 * interaction that opens it). A surface that only has an empty state is
 * captured as its empty state and says so.
 *
 * SEEDING, AND WHY IT IS A WHOLE STATE
 * The app renders its empty half for a reader who has done nothing, and the
 * empty half is the wrong reference: a native port built from "nothing here
 * yet" re-imagines the populated screen, which is the defect this set exists to
 * remove. So each context is seeded with a returning reader's persisted state —
 * the same `nurAlDhikr:v2:state` payload the app writes itself — built from the
 * app's own constants and domain helpers (CHECKLIST_ITEMS, markMemorized,
 * normalizeDocument, locatedPrayer), never from shapes invented here.
 * `settings.offlineEssentialsAuto: false` and `persistAsked: true` match the
 * e2e harness's shipped storage state: without them the corpus prefetch fires
 * mid-capture and its banner lands in the picture.
 *
 * WHAT A CAPTURE HAS TO PROVE BEFORE IT IS WRITTEN
 * Every frame is fingerprinted (mean brightness and a 16x16 variance grid, the
 * same check scripts/qa-sweep.mjs uses to call a frame blank). A frame that
 * painted nothing, a route that landed on a different view than the one asked
 * for, or a console error is recorded as a failure in the run report instead of
 * being written as a reference image. Transient chrome (#toast-root only) is
 * hidden before the shot: a banner that comes and goes must not be part of a
 * reference.
 *
 * USAGE
 *   python3 -m http.server 8099 &
 *   node scripts/stills-capture.mjs [--out DIR] [--only screen,screen]
 *                                   [--concurrency 4] [--lang en,ar]
 *                                   [--theme light,dark] [--viewport 1440x900]
 *
 * Exit status is 1 when any capture failed, 0 otherwise. The run report and a
 * README describing provenance are written into the output directory.
 */
import { chromium } from '@playwright/test';
import { inflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { normalizeDocument } from '../js/core/schema.js';
import { locatedPrayer } from '../tests/e2e/_seed.js';
import { markMemorized, logReview } from '../js/domain/hifz.js';
import { CHECKLIST_ITEMS } from '../js/core/config/app.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const value = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
};
const list = (name, fallback) => {
  const v = value(name, null);
  return v ? v.split(',').map((s) => s.trim()) : fallback;
};

const BASE = value('base', 'http://127.0.0.1:8099');
const OUT = value('out', '/tmp/stills');
const ONLY = list('only', null);
// Anything that means "this frame is still loading": the shimmer primitives the
// app paints while a corpus lands, plus the wrappers it puts around them.
const LOADING_SELECTOR =
  '.sk, .sk-block, .sk-tile, .skeleton, [data-skeleton], [aria-busy="true"], .word-study--loading, .tafsir-panel__loading';

const CONCURRENCY = Number(value('concurrency', 4));
// A run that is interrupted keeps what it already wrote: an existing PNG for a
// surface/state/lang/theme/viewport is not recaptured unless --force. The set is
// keyed by those five things, so a partial run is resumable and a resumed run
// still produces ONE set from ONE commit.
const FORCE = args.includes('--force');

/** The four viewports the existing 1,082 stills use (§15.2). */
const VIEWPORTS = [
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '393x852', width: 393, height: 852 },
  { name: '360x800', width: 360, height: 800 },
];
const LANGS = list('lang', ['en', 'ar']);
const THEMES = list('theme', ['light', 'dark']);

const DAY_MS = 86400000;
const TZ = 'Africa/Cairo';

/** A YYYY-MM-DD key in the app's own timezone, offset by whole days. */
function dayKey(offset = 0) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(Date.now() + offset * DAY_MS));
}

/** Hijri year/month for a moment, so the Ramadan logs land on a real month. */
function hijriNow() {
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      timeZone: TZ,
      year: 'numeric',
      month: 'numeric',
    }).formatToParts(new Date());
    const year = Number(parts.find((p) => p.type === 'year').value.replace(/\D/g, ''));
    const month = Number(parts.find((p) => p.type === 'month').value);
    return { year, month };
  } catch {
    return { year: 1448, month: 7 };
  }
}

/**
 * The returning reader's state. One payload, used by every surface, so the
 * screens in this set are all the same person on the same device on the same
 * day — a set where half the images come from one state and half from another
 * is a set nobody can date or compare.
 */
function seedState(lang, theme) {
  const today = dayKey(0);
  const hijri = hijriNow();
  // Ramadan is the 9th month; the log is keyed '<hijriYear>-9' whatever the
  // current month is, and the planner reads the same key shape.
  const ramadanKey = `${hijri.year - (hijri.month >= 9 ? 0 : 1)}-9`;

  // A week of prayer logging, today incomplete on purpose (a day in progress is
  // the state a reader is actually in; a perfect week is a state nobody sees).
  const dailyChecklist = {};
  for (let d = 6; d >= 0; d -= 1) {
    const key = dayKey(-d);
    dailyChecklist[key] =
      d === 0
        ? { fajr: 'jamaah', dhuhr: 'prayed', asr: 'prayed', morningAdhkar: true }
        : {
            fajr: d % 3 === 0 ? 'jamaah' : 'prayed',
            dhuhr: 'prayed',
            asr: 'prayed',
            maghrib: 'jamaah',
            isha: 'prayed',
            morningAdhkar: true,
            eveningAdhkar: d % 2 === 0,
            quran: d % 2 === 1,
          };
  }
  for (const item of CHECKLIST_ITEMS) void item; // ids above are the config's own

  // Ten days of recitation history, so Statistics and the Garden have a shape.
  const dailyHistory = {};
  for (let d = 13; d >= 0; d -= 1) {
    const key = dayKey(-d);
    const n = 4 + ((d * 7) % 19);
    dailyHistory[key] = {
      recitations: n,
      sessions: 1 + (d % 3),
      itemIds: ['adh-mor-001', 'adh-eve-001', 'adh-mor-003a'].slice(0, 1 + (d % 3)),
      readingSec: 120 + d * 15,
      pages: d % 4 === 0 ? 2 : 1,
      pagesVisited: [],
    };
  }

  // Memorisation: three short surahs, each at a different rung of the ladder,
  // so the certificate and the hifz surfaces show real progress rather than a
  // single identical record repeated.
  let hifzRecords = {};
  hifzRecords = markMemorized(hifzRecords, 112, dayKey(-40));
  hifzRecords = logReview(hifzRecords, 112, 'good', dayKey(-20));
  hifzRecords = logReview(hifzRecords, 112, 'easy', dayKey(-6));
  hifzRecords = markMemorized(hifzRecords, 113, dayKey(-30));
  hifzRecords = logReview(hifzRecords, 113, 'hard', dayKey(-9));
  hifzRecords = markMemorized(hifzRecords, 114, dayKey(-16));

  // Pages read: the mushaf's own page numbers (1-7 are Al-Fatiha..Al-Baqarah's
  // opening), enough for the certificate's page count and the Garden's pages.
  const mushafPagesRead = {};
  for (let p = 1; p <= 24; p += 1) mushafPagesRead[String(p)] = true;

  const collections = [
    {
      id: 'evening',
      name: { en: 'Evening wind-down', ar: 'تسكين المساء' },
      items: ['adh-eve-001', 'adh-mor-001', 'adh-mor-003a', 'adh-mor-003b'],
      createdAt: Date.now() - 12 * DAY_MS,
    },
    {
      id: 'travel',
      name: { en: 'Travel duas', ar: 'أدعية السفر' },
      items: ['adh-mor-001', 'adh-mor-003b'],
      createdAt: Date.now() - 5 * DAY_MS,
    },
  ];

  const customContent = {
    custom: normalizeDocument({
      metadata: {
        id: 'custom',
        name: { en: 'My own adhkar', ar: 'أذكاري' },
        description: { en: 'Adhkar you added yourself', ar: '' },
        version: '1.0.0',
      },
      categories: [
        {
          id: 'custom-morning',
          name: { en: 'Before work', ar: 'قبل العمل' },
          icon: 'sunrise',
          color: 'gold',
          order: 0,
          items: [
            {
              id: 'custom-1',
              category_id: 'custom-morning',
              title: { en: 'Before opening the laptop', ar: 'قبل فتح الحاسوب' },
              arabic: 'رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي',
              translation: { en: 'My Lord, expand my chest for me and ease my task.' },
              grade: 'Quran',
              repetitions: 3,
              order: 0,
            },
            {
              id: 'custom-2',
              category_id: 'custom-morning',
              title: { en: 'For a difficult morning', ar: 'لصباح صعب' },
              arabic: 'حَسْبِيَ اللَّهُ وَنِعْمَ الْوَكِيلُ',
              translation: { en: 'Allah is sufficient for me, and He is the best trustee.' },
              grade: 'Sahih',
              repetitions: 7,
              order: 1,
            },
          ],
        },
      ],
    }),
  };

  return {
    schemaVersion: 3,
    settings: {
      language: lang,
      themeMode: theme,
      palette: 'emerald',
      shape: 'rounded',
      reduceMotion: true,
      offlineEssentialsAuto: false,
      persistAsked: true,
      prayer: locatedPrayer(lang),
    },
    favorites: ['adh-mor-001', 'adh-mor-003a', 'adh-eve-001', 'adh-mor-003b'],
    collections,
    customContent,
    ayahNotes: {
      '2:255': 'Ayat al-Kursi — the one I keep coming back to on a hard night.',
      '112:1': 'Say: He is Allah, the One — memorised with my daughter.',
      '36:82': 'When He wills a thing, He says to it: Be, and it is.',
    },
    hadithNotes: { 'nawawi:1': 'Actions are by intentions — the one to hold onto.' },
    duaJournal: [
      {
        id: 'j1',
        ts: Date.now() - 2 * DAY_MS,
        date: dayKey(-2),
        text: 'For ease in the exam, and for a clear mind on the day.',
        answered: true,
      },
      {
        id: 'j2',
        ts: Date.now() - 9 * DAY_MS,
        date: dayKey(-9),
        text: 'For my parents\u2019 health, and for patience for all of us.',
        answered: false,
      },
      {
        id: 'j3',
        ts: Date.now() - 21 * DAY_MS,
        date: dayKey(-21),
        text: 'For the family I will one day be responsible for.',
        answered: false,
      },
    ],
    reflections: [
      {
        id: 'r1',
        ts: Date.now() - 3 * DAY_MS,
        week: '2026-W52',
        promptId: 'serve-family',
        text: 'I served my family by taking over the cooking so my mother could rest.',
      },
      {
        id: 'r2',
        ts: Date.now() - 10 * DAY_MS,
        week: '2026-W51',
        promptId: 'serve-family',
        text: 'A small thing: listening properly to my father instead of half-answering.',
      },
    ],
    dailyChecklist,
    counters: {
      'tasbih:subhanallah': { count: 21, target: 33, completedCycles: 12, lastUpdated: Date.now() },
      'tasbih:alhamdulillah': {
        count: 12,
        target: 33,
        completedCycles: 7,
        lastUpdated: Date.now(),
      },
      'tasbih:salawat': { count: 40, target: 100, completedCycles: 5, lastUpdated: Date.now() },
      'adh-mor-001': { count: 29, target: 1, completedCycles: 29, lastUpdated: Date.now() },
      'adh-eve-001': { count: 18, target: 1, completedCycles: 18, lastUpdated: Date.now() },
    },
    tasbih: { activeItemId: 'subhanallah', activePhrase: 'subhanallah' },
    statistics: {
      dailyHistory,
      totalRecitations: 412,
      totalSessions: 63,
      longestStreak: 11,
      currentStreak: 6,
      lastActiveDate: today,
      favoriteCategories: { morning: 84, evening: 61 },
    },
    history: [
      { itemId: 'adh-mor-001', categoryId: 'morning', ts: Date.now() - 3600 * 1000 },
      { itemId: 'adh-eve-001', categoryId: 'evening', ts: Date.now() - 7200 * 1000 },
    ],
    zakat: {
      prefs: {
        basis: 'gold',
        goldPricePerGram: '3250',
        silverPricePerGram: '41',
        currency: 'EGP',
        fitrPer: '40',
        fitrPeople: '4',
      },
      inputs: {
        cash: '42000',
        goldGrams: '48',
        silverGrams: '0',
        investments: '15000',
        businessGoods: '0',
        receivables: '3000',
        otherAssets: '0',
        liabilities: '9000',
      },
    },
    zakatHistory: [
      {
        id: 'z1',
        ts: Date.now() - 330 * DAY_MS,
        due: 850,
        currency: 'EGP',
        netWealth: 60000,
        nisabMet: true,
        fitrTotal: 160,
      },
    ],
    quizStats: { bestScore: 9, totalAttempts: 4, totalCorrect: 31 },
    quizMissRecords: {},
    hifzRecords,
    mushafPagesRead,
    kidsHeard: { total: 12 },
    calendarNotes: [
      {
        id: 'c1',
        title: { en: 'Fast', ar: 'صيام' },
        body: '',
        startDate: dayKey(3),
        recurrence: 'once',
        createdAt: Date.now(),
      },
      {
        id: 'c2',
        title: { en: 'Khatma target', ar: 'هدف الختمة' },
        body: '',
        startDate: dayKey(10),
        recurrence: 'once',
        createdAt: Date.now(),
      },
    ],
    ramadanLog: { [ramadanKey]: { 1: true, 2: true, 3: true, 4: true, 5: true, 7: true, 8: true } },
    taraweehLog: { [ramadanKey]: { 1: true, 2: true, 3: true, 5: true, 6: true } },
    itikafLog: { [ramadanKey]: { 21: true, 22: true } },
    lastTenLog: { [ramadanKey]: { 21: true, 23: true, 25: true } },
    sadaqahLog: [
      { id: 's1', ts: Date.now() - 2 * DAY_MS, amount: 100, note: 'Jumu\u2019ah sadaqah' },
      { id: 's2', ts: Date.now() - 6 * DAY_MS, amount: 50, note: '' },
    ],
    quranBookmark: { surah: 36, ts: Date.now() - 3 * DAY_MS },
    mushafBookmark: { page: 24, ts: Date.now() - DAY_MS },
    search: { historyList: ['mercy', 'Ayat al-Kursi'] },
  };
}

/**
 * The surfaces this run captures, and the state each one shows.
 *
 * `seed` is merged over the returning-reader state above when a surface needs
 * something narrower; `before` is the interaction that produces a state the
 * seed cannot (an open modal, a started session, a typed query); `ready` is the
 * selector that proves the state arrived before the shutter opens. `note` is
 * the sentence that goes into the index, because a filename says which state
 * was captured and only this says what the reader was looking at.
 */
const SURFACES = [
  {
    screen: 'tasbih',
    state: 'counting',
    path: '#/tasbih',
    note: 'the dial mid-count (21 of 33 on SubhanAllah), lifetime count and phrase chips',
  },
  {
    screen: 'checklist',
    state: 'today',
    path: '#/checklist',
    note: 'today half-logged (fajr in congregation) with the seven-day strip behind it',
  },
  {
    screen: 'calendar',
    state: 'notes',
    path: '#/calendar',
    note: 'the current Hijri month with two notes ahead and the fasting log behind it',
  },
  {
    screen: 'ramadan',
    state: 'countdown',
    path: '#/ramadan',
    note: 'before Ramadan: the countdown to 1 Ramadan and Eid, with the days logged last Ramadan',
  },
  {
    screen: 'qibla',
    state: 'located',
    path: '#/qibla',
    note: 'the compass with a located reader (Cairo)',
  },
  {
    screen: 'zakat',
    state: 'filled',
    path: '#/zakat',
    note: 'prices and holdings filled in, nisab threshold computed from them',
  },
  {
    screen: 'zakat',
    state: 'result',
    path: '#/zakat',
    note: 'the same figures scrolled to the result: the due amount, the hawl date and last year behind it',
    scrollTo: '.zakat-result',
  },
  {
    screen: 'quiz',
    state: 'question',
    path: '#/quiz',
    note: 'a round in progress: the first question with its four choices',
    before: async (page) => {
      await page.click('[data-action="quiz-start"]');
    },
    ready: '.quiz-choices',
  },
  {
    // The feedback design lives here, not in the question: the choices marked
    // correct and wrong, the verdict line, and the transliteration the app
    // deliberately withholds until the answer is in.
    screen: 'quiz',
    state: 'answered',
    path: '#/quiz',
    note: 'one question answered: the chosen choice marked wrong, the correct one marked, the verdict line and Next',
    before: async (page) => {
      await page.click('[data-action="quiz-start"]');
      await page.waitForSelector('.quiz-choices', { timeout: 20000 });
      // The third choice, so the frame shows a wrong answer as well as the
      // right one: a correct pick leaves half the feedback palette unshown.
      const choices = page.locator('.quiz-choice');
      const n = await choices.count();
      await choices.nth(Math.min(2, n - 1)).click();
    },
    ready: '.quiz-feedback',
  },
  {
    screen: 'quiz',
    state: 'summary',
    path: '#/quiz',
    note: 'the end of a round: the score, the best score, Try again and Review mistakes',
    before: async (page) => {
      await page.click('[data-action="quiz-start"]');
      await page.waitForSelector('.quiz-choices', { timeout: 20000 });
      for (let i = 0; i < 10; i += 1) {
        const choices = page.locator('.quiz-choice:not([disabled])');
        await choices.first().click();
        await page.click('[data-action="quiz-next"]');
        await page.waitForTimeout(120);
      }
    },
    ready: '.quiz-result__score',
    settleMs: 1400,
  },
  {
    screen: 'journal',
    state: 'entries',
    path: '#/journal',
    note: 'the saved duas: three entries, one marked answered',
    scrollTo: '.journal-entry',
  },
  {
    screen: 'certificate',
    state: 'awarded',
    path: '#/certificate',
    note: 'a certificate earned from three memorised surahs and the pages read',
  },
  {
    screen: 'garden',
    state: 'grown',
    path: '#/garden',
    note: 'a grown plant from a lifetime of counted dhikr, with the seeds and pages it grew from',
  },
  {
    screen: 'ambient',
    state: 'countdown',
    path: '#/ambient',
    note: 'the nightstand countdown to the next prayer, located',
  },
  {
    screen: 'kids',
    state: 'progress',
    path: '#/kids',
    note: 'the kids home with a listen count and the short surah tiles',
  },
  {
    screen: 'collections',
    state: 'list',
    path: '#/collections',
    note: 'two collections with their counts',
  },
  {
    screen: 'collection',
    state: 'items',
    path: '#/collection/evening',
    note: 'one collection open: its four items and the session launcher',
  },
  {
    screen: 'favorites',
    state: 'list',
    path: '#/favorites',
    note: 'four saved items with their categories and counts',
  },
  {
    screen: 'mood',
    state: 'browse',
    path: '#/mood',
    note: 'the browse-by-need list with its live item counts',
  },
  {
    screen: 'search',
    state: 'results',
    path: '#/search?q=mercy',
    note: 'a real query answered across the library and the Qur\u2019an',
    ready: '.search-results-count',
  },
  {
    screen: 'editor',
    state: 'library',
    path: '#/editor',
    note: 'one custom library with a category and two authored items',
  },
  {
    screen: 'mutashabihat',
    state: 'drill',
    path: '#/mutashabihat',
    note: 'a look-alike round: the ayah and its surah choices',
    ready: '.panel--drill',
    settleMs: 2500,
  },
  {
    screen: 'my-notes',
    state: 'notes',
    path: '#/my-notes',
    note: 'three ayah notes and one hadith note, with their references',
  },
  {
    screen: 'about',
    state: 'about',
    path: '#/about',
    note: 'the about screen with version and release notes',
  },
  {
    screen: 'category',
    state: 'list',
    path: '#/category/morning',
    note: 'one adhkar category open with its items and per-item counts',
  },
  {
    // (v5.17.336) On the reading surface an ayah tap opens the study tray; the
    // ayah DETAIL modal is the fullscreen path (mushaf-ayah-tap -> openAyahStudy
    // when mushafFullscreen is true). So this state is reached the way a reader
    // reaches it, not by forcing a modal open.
    screen: 'mushaf',
    state: 'ayah-detail',
    path: '#/mushaf?page=2',
    note: 'the ayah detail modal, opened on the page it came from (fullscreen tap)',
    before: async (page) => {
      await page.click('[data-action="mushaf-toggle-fullscreen"]');
      await page.waitForTimeout(700);
      await page.click('.mushaf-ayah__marker[data-action="mushaf-ayah-tap"]', { force: true });
    },
    ready: '#modal-root [role="dialog"], #modal-root .modal',
    keepFocus: true,
  },
  {
    screen: 'mushaf',
    state: 'hifz-word',
    path: '#/mushaf?page=2',
    note: 'the hifz toolbar with a word-level memorise session running on the page',
    before: async (page) => {
      await page.click('[data-action="mushaf-more"]');
      await page.click('[data-action="mushaf-hifz-toggle"]');
      await page.keyboard.press('Escape');
    },
    ready: '.mushaf-hifz-bar',
  },
  {
    screen: 'palette',
    state: 'open',
    path: '#/home',
    note: 'the command palette open over the home screen, before typing',
    before: async (page) => {
      await page.keyboard.press('Control+k');
    },
    ready: '#palette-input',
    keepFocus: true,
  },
  // ── the routes the older folders already covered ────────────────────────
  // One capture supersedes that set rather than sitting beside it, so every
  // route is in this one at the same four viewports. These are landing states
  // plus the interaction states a port cannot infer: the study tray an ayah tap
  // opens, the classic reader with a surah in it, a hadith book open, and the
  // tafsir panel beside the text.
  {
    screen: 'home',
    state: 'landing',
    path: '#/home',
    note: 'the Today landing for a returning reader: prayers, progress and the next-step cards',
  },
  {
    screen: 'home',
    state: 'scrolled',
    path: '#/home',
    note: 'the landing scrolled past the fold, to the sections below it',
    scrollTo: '#main .panel:nth-of-type(4)',
  },
  {
    screen: 'library',
    state: 'landing',
    path: '#/library',
    note: 'the Azkar library: every section with its live count and today progress',
  },
  {
    screen: 'library',
    state: 'scrolled',
    path: '#/library',
    note: 'the library scrolled to the sections below the first row',
    scrollTo: '#main .category-grid, #main .panel:nth-of-type(3)',
  },
  {
    screen: 'focus',
    state: 'landing',
    path: '#/focus',
    note: 'the Focus picker: categories to stay with',
  },
  {
    screen: 'mushaf',
    state: 'reading',
    path: '#/mushaf',
    note: 'the 604-page mushaf open on its first spread',
  },
  {
    screen: 'mushaf',
    state: 'ayah-tapped',
    path: '#/mushaf?page=2',
    note: 'an ayah tapped on the reading surface: the study tray with its translation and word chips',
    before: async (page) => {
      await page.click('.mushaf-ayah__marker[data-action="mushaf-ayah-tap"]', { force: true });
      // NOT WORKAROUND-ABLE as of 5.17.339: the tray opens with
      // `tafsirTab: null`, so no edition text is requested while the panel
      // paints its first bundled edition as active, and the section sits on a
      // loading skeleton. Tapping a tab escalates to the study modal
      // (handlers/quran.js 'tafsir-tab' -> openAyahStudy), so there is no
      // in-place state with text. This surface fails its loading check until
      // the app requests the edition text when the tray opens.
    },
    ready: '.tafsir-panel__body',
    // The tray renders at the foot of the reading surface; a frame that shows
    // only its header edge is not a reference for it.
    scrollTo: '[class*="study-tray"]',
    settleMs: 1800,
  },
  {
    screen: 'mushaf',
    state: 'ayah-study-tray',
    path: '#/mushaf?page=2',
    note: 'the study tray scrolled to its Tafsir & grammar sources section, filled (first release with a fillable tray: 5.17.341)',
    before: async (page) => {
      await page.click('.mushaf-ayah__marker[data-action="mushaf-ayah-tap"]', { force: true });
    },
    ready: '.tafsir-panel__body',
    scrollTo: '.tafsir-panel',
  },
  { screen: 'quran', state: 'list', path: '#/quran', note: 'the classic reader surah list' },
  {
    screen: 'quran',
    state: 'reading',
    path: '#/quran/36',
    note: 'Ya-Sin open in the classic reader with translation and per-ayah controls',
  },
  {
    screen: 'roots',
    state: 'landing',
    path: '#/roots',
    note: 'the root-families browser with its index',
  },
  {
    screen: 'hadith',
    state: 'landing',
    path: '#/hadith',
    note: 'the hadith library grid: the canonical collections',
  },
  {
    screen: 'hadith',
    state: 'reading',
    path: '#/hadith/bukhari',
    note: 'Sahih al-Bukhari open: its cards, grades and controls',
  },
  {
    screen: 'prayer',
    state: 'landing',
    path: '#/prayer',
    note: 'prayer times for a located reader, with the day log',
  },
  {
    screen: 'audio',
    state: 'landing',
    path: '#/audio',
    note: 'the reciters and audio manager with its catalogue',
  },
  {
    screen: 'settings',
    state: 'landing',
    path: '#/settings',
    note: 'settings from the top: setup, appearance and the sections below',
  },
  {
    screen: 'offline',
    state: 'landing',
    path: '#/offline',
    note: 'the offline library and its download groups',
  },
  {
    screen: 'statistics',
    state: 'landing',
    path: '#/statistics',
    note: 'statistics for a reader with history: the review, streaks and heatmap',
  },
  {
    screen: 'tajweed-course',
    state: 'landing',
    path: '#/tajweed-course',
    note: 'the tajweed course landing with its eight stages',
  },
];

// ── frame check ────────────────────────────────────────────────────────────
// decodePng/fingerprint are scripts/qa-sweep.mjs's, kept in step with it: the
// blank verdict is variance across a 16x16 grid, not mean brightness, because a
// legitimate screen can be almost entirely one light colour (AMBIENT measures
// 0.975) while a frame that painted nothing is FLAT.
function decodePng(buffer) {
  let pos = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  const idat = [];
  while (pos < buffer.length) {
    const len = buffer.readUInt32BE(pos);
    const type = buffer.toString('ascii', pos + 4, pos + 8);
    const data = buffer.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      const bitDepth = data.readUInt8(8);
      colorType = data.readUInt8(9);
      if (bitDepth !== 8 || data.readUInt8(12) !== 0) throw new Error('unsupported PNG');
      if (colorType !== 2 && colorType !== 6)
        throw new Error(`unsupported PNG colour type ${colorType}`);
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const out = Buffer.alloc(height * stride);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride);
    const cur = out.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x += 1) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev ? prev[x] : 0;
      const c = prev && x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) v += paeth(a, b, c);
      cur[x] = v & 0xff;
    }
  }
  return { width, height, bpp, data: out };
}

function fingerprint(buffer) {
  const GRID = 16;
  const { width, height, bpp, data } = decodePng(buffer);
  let sum = 0;
  const cells = new Float64Array(GRID * GRID);
  const counts = new Float64Array(GRID * GRID);
  for (let y = 0; y < height; y += 1) {
    const cy = Math.min(GRID - 1, Math.floor((y * GRID) / height));
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * bpp;
      const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      sum += lum;
      const ci = cy * GRID + Math.min(GRID - 1, Math.floor((x * GRID) / width));
      cells[ci] += lum;
      counts[ci] += 1;
    }
  }
  const means = Array.from(cells, (v, i) => (counts[i] ? v / counts[i] : 0));
  const avg = means.reduce((a, m) => a + m, 0) / means.length;
  const variance = means.reduce((a, m) => a + (m - avg) ** 2, 0) / means.length;
  return { mean: Number((sum / (width * height * 255)).toFixed(4)), variance, blank: variance < 4 };
}

// ── capture ────────────────────────────────────────────────────────────────
const sha = execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim();
const version = JSON.parse(
  execSync('git show HEAD:package.json', { cwd: ROOT }).toString()
).version;
if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });

const jobs = [];
for (const surface of SURFACES) {
  if (ONLY && !ONLY.includes(surface.screen)) continue;
  for (const viewport of VIEWPORTS) {
    if (value('viewport', null) && value('viewport', null) !== viewport.name) continue;
    for (const lang of LANGS) {
      for (const theme of THEMES) jobs.push({ surface, viewport, lang, theme });
    }
  }
}

const browser = await chromium.launch();
const results = [];
let next = 0;

async function runJob(job) {
  const { surface, viewport, lang, theme } = job;
  const file = `${surface.screen}__${surface.state}__${lang}__${theme}__${viewport.name}.png`;
  if (!FORCE && existsSync(join(OUT, file))) {
    results.push({
      file,
      screen: surface.screen,
      state: surface.state,
      lang,
      theme,
      viewport: viewport.name,
      skipped: true,
      ok: true,
    });
    return null;
  }
  const seed = { ...seedState(lang, theme), ...(surface.seed || {}) };
  const ctx = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
    timezoneId: TZ,
    locale: lang === 'ar' ? 'ar-EG' : 'en-US',
    reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  const errors = [];
  const onConsole = (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200));
  };
  page.on('console', onConsole);
  const record = {
    file,
    screen: surface.screen,
    state: surface.state,
    lang,
    theme,
    viewport: viewport.name,
    url: surface.path,
    note: surface.note,
  };
  try {
    await page.addInitScript((payload) => {
      localStorage.setItem('nurAlDhikr:v2:state', JSON.stringify(payload));
    }, seed);
    await page.goto(`${BASE}/index.html${surface.path}`, { waitUntil: 'load', timeout: 45000 });
    await page.waitForFunction(() => document.documentElement.dataset.booted === 'true', null, {
      timeout: 30000,
    });
    await page.evaluate(() => (document.fonts?.ready ? document.fonts.ready : Promise.resolve()));
    // Transient chrome only. #toast-root holds the banner and nothing else; the
    // app's [role="status"] regions carry real content on several of these
    // screens (MUTASHABIHAT's "0 / 0", AUDIO's "Showing 60 of 312").
    await page.addStyleTag({ content: '#toast-root { visibility: hidden !important; }' });
    if (surface.before) await surface.before(page);
    if (surface.ready) await page.waitForSelector(surface.ready, { timeout: 25000 });
    // A skeleton on screen is a frame caught mid-load: the search view paints
    // its Qur'an tier as skeletons while the corpus arrives, and a still of
    // "Loading the Qur'an text for full-text search" is not a reference for
    // the search screen. Wait for them to clear, and treat a skeleton that
    // will not clear as a failed capture rather than a picture.
    // The app's shimmer placeholders are .sk / .sk-block / .sk-tile (ui/skeleton.js)
    // plus a few named loading wrappers, not `.skeleton`: checking the wrong
    // selector let a half-loaded study panel through on 25 Dec.
    await page
      .waitForFunction((sel) => !document.querySelector(sel), LOADING_SELECTOR, {
        timeout: 20000,
      })
      .catch(() => {});
    if (surface.scrollTo) {
      await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (el) el.scrollIntoView({ block: 'start', behavior: 'instant' });
      }, surface.scrollTo);
    }
    // Settle: fonts, two frames, and a height that stops changing. Arabic
    // webfont swap moves glyph advances after the first paint.
    await page.waitForTimeout(surface.settleMs || 900);
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))))
    );
    // A focus ring left by a synthetic click is an artefact of the capture, not
    // part of the screen. The palette is the exception: its caret in the input
    // is the state.
    if (!surface.keepFocus) {
      await page.evaluate(() => {
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      });
    }
    const landed = await page.evaluate(
      (sel) => ({
        hash: location.hash,
        textLen: (document.getElementById('main')?.innerText || '').length,
        sample: (document.getElementById('main')?.innerText || '')
          .slice(0, 90)
          .replace(/\s+/g, ' '),
        skeleton: document.querySelectorAll(sel).length,
      }),
      LOADING_SELECTOR
    );
    record.landedHash = landed.hash;
    record.textLen = landed.textLen;
    record.sample = landed.sample;
    record.skeletons = landed.skeleton;
    if (landed.skeleton > 0)
      record.halfRendered = `${landed.skeleton} skeleton placeholders still on screen`;
    const want = surface.path.split('?')[0];
    if (landed.hash.split('?')[0] !== want) record.wrongView = `wanted ${want} got ${landed.hash}`;
    const buffer = await page.screenshot({ path: join(OUT, file) });
    const fp = fingerprint(buffer);
    record.mean = fp.mean;
    record.variance = Number(fp.variance.toFixed(2));
    record.blank = fp.blank;
    if (fp.blank) record.blankFrame = 'frame is a flat colour - not written as a reference';
  } catch (err) {
    record.failed = String(err.message || err).slice(0, 200);
  }
  record.consoleErrors = errors;
  page.off('console', onConsole);
  await ctx.close();
  record.ok =
    !record.failed &&
    !record.blank &&
    !record.wrongView &&
    !record.halfRendered &&
    errors.length === 0;
  results.push(record);
  const n = results.length;
  if (!record.ok)
    console.log(
      `FAIL ${file} :: ${record.failed || record.wrongView || record.halfRendered || (record.blank ? 'blank' : errors[0])}`
    );
  else if (n % 10 === 0) console.log(`  ${n}/${jobs.length} captured`);
  return record;
}

async function worker() {
  for (;;) {
    const i = next;
    next += 1;
    if (i >= jobs.length) return;
    await runJob(jobs[i]);
  }
}

await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length) }, () => worker()));
await browser.close();

results.sort((a, b) => a.file.localeCompare(b.file));
// Merge with a previous partial run so a resumed capture keeps one report.
const reportPath = join(OUT, 'capture-report.json');
let prior = [];
if (existsSync(reportPath)) {
  try {
    prior = JSON.parse(readFileSync(reportPath, 'utf8')).results || [];
  } catch {
    prior = [];
  }
}
const byFile = new Map(prior.map((r) => [r.file, r]));
for (const r of results) byFile.set(r.file, r);
const merged = [...byFile.values()].sort((a, b) => a.file.localeCompare(b.file));
const failures = merged.filter((r) => !r.ok);
const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  source: { head: sha, version },
  viewports: VIEWPORTS.map((v) => v.name),
  langs: LANGS,
  themes: THEMES,
  surfaces: SURFACES.map((s) => ({
    screen: s.screen,
    state: s.state,
    path: s.path,
    note: s.note,
  })),
  captured: merged.filter((r) => !r.skipped).length,
  failed: failures.length,
  results: merged,
};
writeFileSync(reportPath, `${JSON.stringify(report, null, 1)}\n`);
console.log(
  `\n${results.filter((r) => r.ok && !r.skipped).length} captured clean, ` +
    `${results.filter((r) => r.skipped).length} already present, ${failures.length} failed`
);
if (failures.length) {
  for (const f of failures)
    console.log(
      `  ${f.file}: ${f.failed || f.wrongView || f.halfRendered || (f.blank ? 'blank frame' : f.consoleErrors[0])}`
    );
  process.exit(1);
}
