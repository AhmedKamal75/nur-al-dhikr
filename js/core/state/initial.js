/**
 * core/state — package root docs live in core/state.js (the facade).
 */

import {
  APP_VERSION,
  DEFAULT_SETTINGS,
  DEFAULT_VIEW,
  SCHEMA_VERSION,
  QUIZ_LENGTH,
  QUIZ_LIBRARY_ID,
} from '../config.js';
import { clone } from '../utils.js';
import { defaultTajweedPracticeStats } from '../../domain/tajweedPractice.js';
import { defaultLastPosition } from '../../domain/lastPosition.js';
import { defaultFastingPrefs } from '../../domain/fasting.js';
import { defaultNudgeState } from '../../domain/nudge.js';
import { defaultHiddenHome } from '../../domain/homePanels.js';

export function initialState() {
  const settings = clone(DEFAULT_SETTINGS);
  // (UX-1) fresh installs open on the capped Home (stored settings always
  // win at hydrate, so existing users keep exactly what they have).
  settings.hiddenHome = defaultHiddenHome();
  return {
    schemaVersion: SCHEMA_VERSION,
    booted: false,
    activeView: DEFAULT_VIEW,
    activeParams: {},
    moodSelection: null, // Temporary only: not persisted or restored.
    // (2027-01-02, Main) A URL IS NOT A DECISION. Arriving at the Kids route
    // arms the mode for THIS VISIT and never writes it to settings, which are
    // persisted: a shared link or a mistyped address would otherwise put a
    // device into a mode whose only exit is a two-second hold behind a parent
    // gate, and keep it there after the URL is gone. Deliberate arming stays
    // where a parent does it, in the settings toggle.
    kidsSession: false,
    // (2027-01-02, Main) AND AN EXIT IS AN ANSWER. Once a reader has left Kids
    // mode in this session, a Back press onto the #/kids history entry must not
    // put them back behind the hold-and-gate - the exit would otherwise be
    // undone by a gesture that means "go back", not "enter". A fresh load starts
    // with this false, so a link still opens the Kids screen.
    kidsExited: false,
    library: {
      // populated at boot by app.js from catalog + fetched documents
      documents: {}, // { libraryId: normalizedDocument }
      itemIndex: {}, // { itemId: { item, category, document } }
      order: [], // library ids in catalog order
    },
    settings,
    favorites: [],
    // (v5.2.0) Hadith bookmarks: ["<bookId>:<n>"] — the ayah-bookmark
    // equivalent for the hadith reader (hadith docs are ephemeral, so the
    // key carries everything needed to deep-link back).
    hadithBookmarks: [],
    // Personal notes on individual hadiths: { "<bookId>:<n>": text }.
    // Persisted + restore-sanitized like bookmarks (capped, key-shaped).
    hadithNotes: {},
    // (v5.17.192, C23) Personal notes on individual ayahs:
    // { "<surah>:<ayah>": text }. Local only, never shared; persisted +
    // restore-sanitized like hadithNotes (capped, key-shaped).
    ayahNotes: {},
    // Recitation queues (playlists): [{ id, name, items: [{ surah, from,
    // to }], createdAt }]. Persisted + restore-sanitized (capped counts,
    // clamped surah/ayah ints). Played in order through the verse engine.
    playlists: [],
    // Hadith memorization records: { "<bookId>:<n>": SRS record } reusing
    // the hifz interval ladder (domain/hifz.js key-agnostic twins).
    hadithMemRecords: {},
    // By-heart dhikr records: { "<itemId>": SRS record }, same ladder.
    byHeartRecords: {},
    // Kids-mode plain count: { total } finished listens. Degamified
    // (v5.17.58, merged-plan item 11) — no points, no days, no per-surah
    // breakdown; the parent dashboard is gone, the parent gate stays.
    kidsHeard: { total: 0 },
    // Kids memory-quiz session (ephemeral): { target, options, answered }
    // or null when idle. Deliberately NOT in PERSISTED_KEYS — a reload
    // restarts the round instead of resuming a stale question.
    // App-wide profiles (family sharing one device): named progress
    // identities. Only the PROGRESS slices travel (favorites, counters,
    // statistics, history) — settings stay device-global, exactly like the
    // hifz-only multi-profile pattern. 'main' is implicit (its data lives
    // in the top-level slices); the store holds every other profile.
    profiles: [],
    profileStore: {},
    activeProfile: 'main',
    // By-heart mode session (ephemeral): which category hides its Arabic
    // behind reveal taps + which items are currently revealed.
    byHeart: null,
    kidsQuiz: null,
    // Grammar-flashcard drill session (ephemeral): shuffled word cards from
    // the bundled morphology, self-graded Right/Wrong. Null when idle.
    grammarDrill: null,
    collections: [], // [{ id, name:{en,ar}, items:[ids], createdAt }]
    counters: {}, // { itemId: { count, target, completedCycles, lastUpdated } }
    // (v5.2.54) quick-tile tap counts { tileId: n } — drives the default
    // (usage) tile order until the person customizes it.
    tileVisits: {},
    reminders: [], // [{ id, type, time, section, enabled }]
    calendarNotes: [], // [{ id, title, body, startDate, recurrence, intervalDays, endDate, reminder, reminderTime, createdAt }]
    statistics: {
      // One entry per local day, written by three dispatch paths — keep this
      // in step with the restore whitelist in restore.js (B165):
      //   STATISTICS_RECORD   → recitations, sessions, itemIds
      //   READING_ADD_SECONDS → readingSec
      //   MUSHAF_PAGE_VISITED → pages, pagesVisited (per-day page dedup)
      dailyHistory: {}, // { 'YYYY-MM-DD': { recitations, sessions, itemIds:[], readingSec, pages, pagesVisited } }
      totalRecitations: 0,
      totalSessions: 0,
      longestStreak: 0,
      currentStreak: 0,
      lastActiveDate: null,
      favoriteCategories: {}, // { categoryId: count }
    },
    history: [], // [{ itemId, categoryId, ts }] most-recent-first, capped
    search: { historyList: [] },
    customContent: {}, // { libraryId: normalizedDocument } user-authored, mirrors library shape
    editor: { undoStack: [], redoStack: [] },
    // (v4.5.2) Transient UI state — deliberately NOT in PERSISTED_KEYS:
    // manage mode is per-visit, never restored across reloads. (v5.2.52)
    // the wizard position rides along: a reload restarts the wizard at the
    // first incomplete step, which is the honest resume point.
    ui: {
      contentManage: false,
      onboardingStep: null,
      reciteMore: false,
      playerMin: false,
      audioMuted: false,
      tasbihFloat: false,
      tasbihMeaningOpen: false,
      // (C61) the My-notes search. Ephemeral AND deliberately not in the URL:
      // a search over private notes can carry sensitive text, so it must not
      // reach history, storage, a backup or a share. NAVIGATE rebuilds `ui`,
      // which is what clears it when the reader leaves the page.
      notesQuery: '',
      journalQuery: '',
    },
    tasbih: { activeItemId: null, activePhrase: null },
    // (v5.2.46) user-authored dhikr for the tasbih dial:
    // [{ id, text, target, ts }] oldest-first, capped. Counter keys ride the
    // generic 'tasbih:'+id path, so increment() needs no changes.
    tasbihCustom: [],
    // Complete Qur'an text/meta, fetched lazily (never at boot) and cached
    // here in memory only — it's large enough (2.4MB across 114 files) that
    // persisting it to localStorage on every dispatch would be wasteful;
    // the browser HTTP cache / service worker already makes repeat visits fast.
    quran: { meta: null, surahs: {} },
    // v4.1 — transient per-tier fetch failure flags so views can render an
    // error + Retry instead of an infinite skeleton (keys like
    // 'quran-meta', 'mushaf-page', 'tafsir-editions', …). Ephemeral.
    loadErrors: {},
    loadRetryCount: 0,
    // (v5.2.77, BUG-01) ephemeral ticker notify counter — bumped by
    // TICKER_NUDGE only. Never persisted, never restored.
    tickerSeq: 0,
    // Mushaf (604-page book-style reader): meta is the compact page/juz/surah
    // index (mushaf-meta.json); pages caches individual page JSON as visited.
    // Both ephemeral — refetched (from cache-first storage.js/SW) each session.
    // pageOrder tracks load recency for the bounded cache (v5.9.0) —
    // object keys sort integer-like page numbers numerically, so recency
    // cannot ride on key order.
    mushaf: { meta: null, lines: null, glyphs: null, pages: {}, pageOrder: [] },
    // Per-word grammar (root/i'rab/sarf/POS) + English gloss, one entry per
    // surah, fetched lazily the first time word study is opened for that
    // surah. { [surahNumber]: { [ayahNumber]: [wordRecord, ...] } }
    quranWords: {},
    // Root -> occurrences index (data/quran-roots.json), fetched once.
    quranRoots: null,
    // (v5.2.75, UP-01) lemma dictionary (data/quran-dict.json, app-authored
    // study notes): { entries: { [lemma]: { ar, en, syn[], ant[] } } }.
    // Fetched once on first word-study open; ephemeral like quranRoots.
    wordDict: { index: null, failed: false },
    // (v5.6.0) root core-meanings (data/quran-roots-meaning.json,
    // app-authored one-line AR+EN senses): { entries: { [root]: {ar,en} } }.
    // Fetched once on first word-study open; ephemeral like wordDict.
    rootsMeaning: { index: null, failed: false },
    // (v5.17.224, C40) last few release notes (data/whats-new.json); ephemeral,
    // fetched when About opens. releases: null until loaded.
    whatsNew: { releases: null, failed: false },
    // (2026-12-26) occasion content, keyed by the calendar's own event keys.
    // null until fetched; the invitation renders without it rather than waiting.
    occasionContent: { entries: null, failed: false },
    // (v5.2.75, UP-01) per-word bookmarks: { "surah:ayah:i": true }.
    // Persisted + restore-sanitized like ayah bookmarks.
    wordBookmarks: {},
    // Root-family browser index (v3.22.0, data/quran-roots-full.json):
    // UNCAPPED occurrence lists, fetched once on first open of the roots
    // view. Ephemeral like quranRoots — refetchable cached data, never
    // persisted, never restored from a backup.
    quranRootsFull: null,
    // Tafsir/i'rab/sarf/gharib catalog (data/tafsir-editions.json) + cached
    // per-(edition, surah) text. { [editionId]: { [surahNumber]: {ayah:text} } }
    tafsirEditions: null,
    tafsir: {},
    // Ephemeral — which word's grammar popover is open, if any:
    // { surah, ayah, i } | null. Never persisted; closes on navigation.
    activeWordStudy: null,
    // (v5.17.54, merged-plan item 7) the inline study tray: which ayah row
    // carries the study panel ({ surah, ayah, word, surface } | null).
    // Ephemeral like activeWordStudy — NAVIGATE closes it (see shell slice)
    // and PERSISTED_KEYS ignores it.
    studyTray: null,
    // Curated ayah pool for the Tajweed practice/drill mode, fetched once.
    tajweedPool: null,
    // Persisted streak/accuracy stats for the drill mode.
    tajweedPracticeStats: defaultTajweedPracticeStats(),
    // (v5.4.0, P0-5b) cross-session weak-rule memory for the drill —
    // { ruleId: { m: misses, l: last-miss day } }, cap 200, sanitized.
    tajweedMissRecords: {},
    // (v5.17.19) { [sessionId]: { at } } — a mark of having studied a session,
    // not an exam result. The course is teaching, not testing the student.
    tajweedCourseProgress: {},
    // Last surah the reader opened, persisted so Home can offer a
    // "Continue Reading" shortcut back into the Qur'an, mirroring the
    // pattern already used for adhkar/dua reading history.
    quranBookmark: { surah: null, ts: null },
    // Last page opened in the Mushaf (book-style) reader, separate from the
    // classic reader's surah bookmark since they're different browsing modes.
    mushafBookmark: { page: null, surah: null, ayah: null, ts: null },
    // Per-ayah bookmarks created in the Mushaf reader. Keyed "surah:ayah"
    // with the page recorded at bookmark time (the mushaf page index has no
    // global ayah→page map, so we snapshot it while we know it). Each entry
    // can carry a free-text note and belong to one user-made folder.
    ayahBookmarks: [], // [{ key, surah, ayah, page, ts, note, folderId }]
    // User-defined folders for grouping ayah bookmarks.
    ayahBookmarkFolders: [], // [{ id, name, createdAt }]
    // Khatma progress: every Mushaf page the person has opened at least
    // once. Keys are page numbers as strings. A "reset" empties the map so
    // a fresh khatma can begin.
    mushafPagesRead: {},
    // Khatma plan (v2.9.0): { startDate: 'YYYY-MM-DD', targetDate: 'YYYY-MM-DD'|null,
    // dailyTarget: number|null } — at least one of targetDate/dailyTarget.
    // The plan is a schedule layered ON TOP of mushafPagesRead; removing it
    // never touches reading progress.
    khatmaPlan: null,
    // Completed khatmas, recorded automatically when the last page is read:
    // [{ id, completedAt, days, pages }]. Capped at 20 entries.
    khatmaHistory: [],
    // (v5.6.0, B-4) Juz milestones: { [juz 1..30]: 'YYYY-MM-DD' } stamped
    // by the dispatch that reads the juz's last unread page. The khatma
    // panel blooms freshly-stamped juz' and counts the rest. Reset with
    // progress (MUSHAF_PROGRESS_RESET) so a fresh khatma re-earns them.
    khatmaJuzDone: {},
    // Ramadan fasting log: { '1447-9': { '1': true, '2': true, … } } —
    // hijriYear-month keyed so every Ramadan keeps its own record forever.
    ramadanLog: {},
    // Zakat calculator: prefs (currency, metal prices, nisab basis) and the
    // in-progress inputs are both persisted — figures are often gathered
    // over days, and this app's whole privacy model is local-only storage.
    zakat: {
      prefs: {
        basis: 'gold',
        goldPricePerGram: '',
        silverPricePerGram: '',
        currency: '',
        fitrPer: '',
        fitrPeople: '',
      },
      inputs: {
        cash: '',
        goldGrams: '',
        silverGrams: '',
        investments: '',
        businessGoods: '',
        receivables: '',
        otherAssets: '',
        liabilities: '',
      },
    },
    zakatHistory: [], // [{ id, ts, due, currency, netWealth, nisabMet, fitrTotal }]
    // Offline audio registry: mirror of the audio IndexedDB (key "moshafId:surah"
    // -> { bytes, ts }) so download UI renders instantly without opening IDB.
    audioDownloads: {},
    // v3.14 Phase C: in-flight surah-audio downloads (key -> true) so the
    // per-surah grid can show a busy spinner instead of a dead-looking tap.
    // Ephemeral by design — a reload simply forgets what was mid-flight.
    audioDownloading: {},
    // (v5.2.61) verse-pack status cache { [voice]: { [surah]: { done, total } } }.
    // Ephemeral: IDB is the truth, rescanned when the audio view opens.
    audioVerse: {},
    // Ephemeral full-surah player state (DOM-patched per tick; only coarse
    // changes dispatch through here).
    player: { moshafId: null, surah: null, playing: false, offline: false },
    // Ephemeral download manager UI state (selected moshaf, search text,
    // and whether the catalog finished loading — flip once → one re-render).
    audioManager: {
      visibleCount: 60,
      query: '',
      catalogReady: false,
      batchRunning: false,
      batchResume: null,
      // (v5.17.191, C21) the reciter audition in flight — ephemeral like
      // batchRunning: { id, status: 'playing' | 'error' } or null.
      audition: null,
    },
    // (v5.3.0) Offline-library batch jobs. Ephemeral: progress resets on
    // reload; completion lands in settings.offline (persisted) per group.
    offlineJobs: { running: false, group: null, done: 0, total: 0, failed: 0, quota: null },
    // (CR-99) measured cache contents for the Offline rows; never persisted.
    offlineProbe: null,
    // (C75) true only when a check actually failed after a cache clear, so the
    // row says it could not check instead of claiming either state. Never set
    // on a normal load, so nothing flashes on a healthy screen.
    offlineProbeUnknown: false,
    // (C59) which hadith books' own files the data caches hold, bookId ->
    // present. Never persisted: a presence answer must not outlive its cache.
    hadithOfflineBooks: null,
    // Ahadeeth library (v3.9): lazy-loaded like the Qur'an corpus, never
    // persisted — the service worker caches the JSON files themselves, so a
    // fresh session refetches from cache at zero cost. `index` is the book
    // registry; `docs` holds loaded book documents; `daily` is today's
    // deterministic { bookId, n } pick for the Home card; bookView carries
    // the reader's in-book search/chapter/pager state; errors keys books
    // whose fetch failed so the reader can offer a retry instead of spinning.
    hadith: {
      index: null,
      indexFailed: false,
      docs: {},
      errors: {},
      daily: null,
      bookView: { query: '', section: 'all', page: 1 },
      // (v5.2.75, BUG-09) explicit consent to bulk-fetch every missing
      // book for cross-book search. Ephemeral (never persisted/backed up):
      // typing ranks loaded books until the person taps "index all".
      indexAllConfirmed: false,
    },
    // Continuous surah recitation (v3.10): the "listen and follow along"
    // session driven by js/surahPlayback.js over the shared per-ayah audio
    // element. Ephemeral — a half-finished listening session has exactly
    // the same lifetime as a half-finished quiz. The engine module owns
    // the truth; this slice mirrors it so views render reactively.
    surahPlayback: { active: false, surah: null, ayah: null, total: 0 },
    // (v4.4) TRUE fullscreen Mushaf reading: the book fills the whole
    // viewport (width AND height), all app chrome hidden, controls
    // auto-fade. Ephemeral on purpose — it is a reading *gesture*, not a
    // preference; a reload (or navigating anywhere else) starts windowed.
    // NAVIGATE resets it (see reducer) and PERSISTED_KEYS ignores it.
    focusWake: { enabled: false, status: 'off' },
    tasbihWake: { enabled: false, status: 'off' },
    mushafFullscreen: false,
    // (v4.5) Classic-reader immersive mode: the study reader hides the
    // app chrome (topbar / nav, playerbar stays for recitation sessions)
    // and widens the reading column — the reader-side sibling of the
    // Mushaf's TRUE fullscreen. Ephemeral gesture, not a preference:
    // NAVIGATE resets it and PERSISTED_KEYS ignores it.
    readerImmersive: false,
    // (v5.2.9) Mushaf session transients — the bookmark folder filter
    // and the study-modal tafsir tab. Ephemeral: visible to the reducer,
    // the patch engine, and the tests; never persisted, never restored;
    // survives in-app navigation like the module vars did. (The one-shot
    // flip/fullscreen animation tokens live in ui/readingTokens.js since
    // v5.2.16 — same ephemeral rationale, neutral module so app layers
    // need not import the view; see ARCHITECTURE.md.)
    mushafSession: { bookmarkFilter: '__all__', tafsirTab: null },
    // (v5.2.17) Classic-reader window memory (B12 — the last
    // module-scoped view state). Ephemeral session slice: which surah
    // the window belongs to, its bounds, and the honored ay param.
    // Derived in app/stateSub.js before each QURAN render (dispatch
    // only on change); never persisted, never restored.
    readerWindow: { surah: null, from: 1, to: 30, ayParam: null },
    // Ephemeral — which "surah:ayah" key is currently playing recited audio,
    // if any. Mirrors speakingItemId's reactive-highlight purpose.
    recitingAyahKey: null,
    // Daily habit checklist: { 'YYYY-MM-DD': { fajr: true, dhuhr: false, ... } }.
    // A private, local-only tracker — separate from the recitation-based
    // streak in `statistics`, and never auto-derived from it or vice versa.
    dailyChecklist: {},
    // 99 Names quiz: ephemeral in-progress session (never persisted — a
    // half-finished quiz shouldn't survive a reload any more than a
    // half-typed search does). `deck` is an array of
    // { itemId, choices: [itemId, itemId, itemId, itemId] } built once at
    // QUIZ_START time so the reducer itself never needs randomness.
    // (v5.2.75, UP-10) quizPrefs: the generalized deck's library,
    // direction and size. Ephemeral session memory, like the deck.
    quizPrefs: { libraryId: QUIZ_LIBRARY_ID, direction: 'ar-en', size: QUIZ_LENGTH },
    quiz: {
      deck: [],
      index: 0,
      correctCount: 0,
      wrongCount: 0,
      // (v5.2.80, UP-08) missed item ids in deck order — feeds the
      // Review-mistakes round. Ephemeral like the deck itself.
      wrongIds: [],
      revealed: false,
      selectedId: null,
      finished: false,
    },
    // Lifetime quiz stats — this part IS persisted, so "best score" survives reloads.
    quizStats: { bestScore: 0, totalAttempts: 0, totalCorrect: 0 },
    // (v5.2.85, UP-08) cross-session weak-item memory: { [itemId]: { m, l } }.
    // Persisted (small, capped, sanitized) — wrong answers accumulate here,
    // correct answers clear. Powers "Practice weak items" on the start screen.
    quizMissRecords: {},
    // Hifz (memorization, v3.17): per-surah spaced-repetition records —
    // PERSISTED (small, user-earned progress; see js/hifz.js for the
    // interval ladder and the hostile-shape sanitize rules).
    hifzRecords: {},
    // (v5.2.64) per-ayah hifz records ("s:a" keys) — same shape, own map
    // so surah counts/queues never see ayah keys. PERSISTED likewise.
    hifzAyahRecords: {},
    // Voluntary (sunnah) fasting prefs, v3.18 — PERSISTED. The fasts
    // themselves share the ramadanLog map (month keys ≠ 9); only the
    // category/reminder preferences live here. See js/fasting.js.
    fastingPrefs: defaultFastingPrefs(),
    // Quick-log sadaqah, v3.19 — PERSISTED. [{ id, ts, amount, note }]
    // newest-first, capped. The "given today" counter for the combined
    // worship card counts entries, never amounts; the v5.2.29 editor writes
    // the optional amount/note per entry.
    sadaqahLog: [],
    // (v4.4) Sunnah prayer tracker — { 'YYYY-MM-DD': { tahajjud, duha,
    // rawatib, witr } }. Separate from dailyChecklist so the fard log and
    // its streaks stay untouched. See domain/sunnah.js.
    sunnahLog: {},
    // (v4.4) Qada' (make-up) tracker — [{ id, prayer, reason, date, ts,
    // doneAt }], newest-first, capped. See domain/qada.js.
    qadaLog: [],
    // (v4.4) Named location profiles for prayer times (home/work/travel).
    // The ACTIVE location stays in settings.prayer; profiles are snapshots
    // the user re-applies in one tap. Capped at 5. See domain/locations.js.
    locationProfiles: [],
    // (v4.4) Private dua journal — [{ id, ts, date, text, answered,
    // answeredTs }] newest-first, capped. See domain/duaJournal.js.
    duaJournal: [],
    // (v4.4) Weekly reflections — [{ id, ts, week, promptId, text }].
    reflections: [],
    // (v4.4) Ramadan planner logs, same hijri-keyed shape as ramadanLog:
    // taraweeh nights, i'tikaf days, last-ten-nights checklist.
    // See domain/ramadanPlanner.js.
    taraweehLog: {},
    itikafLog: {},
    lastTenLog: {},
    // (v4.4) Multi-profile hifz: records for every NON-active profile
    // ({ [profileId]: recordsMap }); the active profile's records live in
    // hifzRecords untouched, so every existing consumer keeps working.
    hifzProfileStore: {},
    hifzActiveProfile: 'main',
    // Ephemeral (v4.4) — the look-alike (mutashabihat) drill session:
    // today's seed, the picked option, reveal flag, and the running score.
    mutashabihat: { seed: null, picked: null, reveal: false, right: 0, wrong: 0, pool: 'all' },
    // (Removed: the v4.4 immersiveReader twin of readerImmersive was never
    // dispatched or read anywhere — one rename away from a real bug.)
    // (merged-plan item 2) the unified last-position memory: five
    // explicit slots (adhkar set, tasbih phrase, hadith book+number,
    // tajweed lesson, tajweed rule). Qur'an/Mushaf keep their own
    // long-standing bookmarks; domain/lastPosition.js reads all seven
    // as one honest record. PERSISTED + restore-sanitized.
    lastPosition: defaultLastPosition(),
    // Gentle "it's been a while" nudge (v3.25) — the day the card last
    // actually painted (or was dismissed), as 'YYYY-MM-DD'. One small
    // persisted write; every decision rule and the anti-guilt contract
    // live in js/nudge.js.
    nudge: defaultNudgeState(),
    // Data health (v3.26) — the timestamp of the last backup EXPORT (the
    // only honest "backed up" this zero-server app can know). PERSISTED;
    // sanitized in restore. Written by the export-backup action.
    // (v5.2.53) the rolling on-device snapshot stamp rides beside it.
    // (v5.17.59, merged-plan item 12) the snapshot's byte count rides too,
    // so the shared summary card can state its size honestly.
    backupMeta: { lastBackupAt: null, lastAutoBackupAt: null, lastAutoBackupBytes: null },
    // Ephemeral (v3.26) — the Settings data-health readouts: the storage
    // estimate for this session's device and the last restore-dry-run
    // report. Describes this session, never persisted.
    dataHealth: { storage: null, dryRun: null },
    // Ephemeral (v3.25) — the nudge was dismissed this session; a reload
    // starts a new session, and the 7-day quiet-stretch spacing (not the
    // dismissal) governs any future showing.
    nudgeDismissed: false,
    // Ephemeral memorize session for the classic reader: which surah is in
    // memorize mode, the cloze level ('word' | 'ayah'), and what has been
    // revealed this session ({ [ayah]: { all } | { words: {[i]: true} } }).
    // `test` adds a recall check on top: 'firstword' (first word free) or
    // 'mcq' (translation matching, `mcq` holds the live question + score).
    // Never persisted — a study session has quiz-session lifetime.
    hifzSession: { mode: false, surah: null, level: 'word', revealed: {}, test: null, mcq: null },
    // Ephemeral (never persisted) — which item's TTS is currently playing,
    // if any. Lives in state (not a module-level var) so every card
    // showing that item re-renders its Play button reactively, and
    // starting playback on a new item correctly reverts any other card.
    speakingItemId: null,
    // (v5.17.30, OPEN-ISSUES #15 infra only) Ephemeral — which item's
    // per-dhikr recitation clip is currently playing, if any. Same
    // reactive-highlight purpose as speakingItemId, deliberately NOT in
    // PERSISTED_KEYS: a reload has no clip playing, so a persisted id
    // would render a stuck playing button.
    dhikrAudioItemId: null,
    // (v5.17.179, C18) Ephemeral — the category "Listen to all" TTS
    // session: { categoryId, itemIds, index, paused } or null. Same
    // reactive-render purpose as speakingItemId (the inline progress bar);
    // deliberately NOT in PERSISTED_KEYS — a reload has nothing playing.
    listenAll: null,
    // (v5.17.193, C25) Ephemeral — what the platform's voice list looks
    // like right now: { ready, all, arabic }. The list loads asynchronously
    // (B60), so the Settings row renders from this and re-renders when
    // `voiceschanged` lands instead of freezing on "checking". Never
    // persisted: it is a property of the device, not a preference.
    speechVoices: { supported: true, ready: false, all: 0, arabic: 0 },
    // (v5.17.182, C14) Ephemeral — the undoable last count tap: { itemId,
    // categoryId, step, target, cycleCompleted, dayKey, appliedRecitations,
    // appliedDayRecitations, appliedCycles, favCatApplied, surface, ts } or
    // null. One level, ~60s window, same-view only. Deliberately NOT in
    // PERSISTED_KEYS — a reload must never offer to rewind a stale tap.
    lastCountTap: null,
    // First-run onboarding ("Getting started" panel on Home). Persisted, but
    // self-dismissing for returning users — see sanitizeRestoredPayload:
    // anyone upgrading from an earlier version with existing progress is
    // never shown it, so v2.7.0 users won't meet a first-run wizard.
    // (v5.2.52) stepsSeen records the two setup confirms (prayer, goals).
    onboarding: { dismissed: false, settingsVisited: false, stepsSeen: {} },
    // Ephemeral — install-prompt state. beforeinstallprompt can only be
    // consumed once, so the event itself lives in the runtime context
    // (app/rt.js, wired by app/installPrompt.js); the store carries only
    // the reactive flags so surfaces re-render as the browser makes (or
    // uses up) the prompt available. `outcome` is the dialog's own last
    // answer (accepted/dismissed/null); `shellReady` flips when the
    // service worker reports its shell precache complete. The "not now"
    // memory ({ at, count }) is the one persisted half and lives in
    // settings.installDeferral, not here — a reload must not reset the
    // re-offer cooldown.
    install: { promptReady: false, installed: false, outcome: null, shellReady: false },
    // Ephemeral — the month the Statistics heatmap is focused on, as
    // 'YYYY-MM'. Defaults to the current month on boot; shifting it re-renders
    // the heatmap for browsing history. Never persisted: re-opening the app
    // should always land on "now".
    statsHeatmapRef: null,
    // Ephemeral (v5.17.184, C16) — the month the Prayer log's read-only
    // month grid is focused on, as 'YYYY-MM'. Same never-persisted rule
    // as statsHeatmapRef: a fresh open always lands on the current month.
    prayerLogMonthRef: null,
    // Ephemeral (v3.20) — prayer-alert reliability status for the honest
    // status row in the Prayer view: how the next adhan alerts will actually
    // fire in THIS session's browser. modes: 'unknown' (not measured yet,
    // row hidden) | 'off' (no alert enabled) | 'permission' (notifications
    // not granted) | 'tab' (in-tab scheduler only) | 'triggers' (next 24h
    // pre-scheduled with the browser; count = armed alerts). Never
    // persisted — it describes this session, not the user's progress.
    alertTriggerStatus: { mode: 'unknown', count: 0 },
  };
}

export const PERSISTED_KEYS = [
  // exported for the v3.14 ephemeral-state gate
  'settings',
  'favorites',
  'hadithBookmarks',
  'hadithNotes',
  'ayahNotes',
  'hadithMemRecords',
  'byHeartRecords',
  'kidsHeard',
  'profiles',
  'profileStore',
  'activeProfile',
  'playlists',
  'collections',
  'counters',
  'tileVisits',
  'reminders',
  'calendarNotes',
  'statistics',
  'history',
  'search',
  'customContent',
  'tasbih',
  'tasbihCustom',
  'quranBookmark',
  'dailyChecklist',
  'quizStats',
  'quizMissRecords',
  'mushafBookmark',
  'ayahBookmarks',
  'ayahBookmarkFolders',
  'wordBookmarks',
  'mushafPagesRead',
  'ramadanLog',
  'zakat',
  'zakatHistory',
  'audioDownloads',
  'onboarding',
  'khatmaPlan',
  'khatmaHistory',
  'khatmaJuzDone',
  'tajweedPracticeStats',
  'tajweedMissRecords',
  'tajweedCourseProgress',
  'hifzRecords',
  'hifzAyahRecords',
  'fastingPrefs',
  'sadaqahLog',
  'sunnahLog',
  'qadaLog',
  'locationProfiles',
  'duaJournal',
  'reflections',
  'taraweehLog',
  'itikafLog',
  'lastTenLog',
  'hifzProfileStore',
  'hifzActiveProfile',
  'nudge',
  'backupMeta',
  'lastPosition',
];

/**
 * (v5.17.378, C105) The market prices on the Zakat screen are the one thing
 * there the reader does not own: gold and silver per gram, and the local price
 * of one sa' of staple food. Everything else in `zakat` is his own figure and
 * persists — figures are often gathered over days. A price does not: a stored
 * price is last month's market wearing today's date, and on this screen a
 * stale price silently decides whether a reader owes money at all. So the
 * price fields are session-only, and both of them start empty on every load.
 */
export const ZAKAT_PRICE_KEYS = Object.freeze([
  'goldPricePerGram',
  'silverPricePerGram',
  'fitrPer',
]);

/** `zakat` slice with every market price blanked, for storage and restore. */
export function withoutZakatPrices(zakat) {
  const prefs = { ...(zakat && zakat.prefs ? zakat.prefs : {}) };
  for (const key of ZAKAT_PRICE_KEYS) prefs[key] = '';
  return { ...(zakat || {}), prefs };
}

export function pickPersisted(state) {
  // (v5.2.74, BUG-03) every persisted snapshot carries its writer's
  // version: hydrate and parseBackup refuse future schemaVersions instead
  // of mangling future-shaped payloads through the allowlist. Legacy
  // version-less blobs still hydrate (see isFuturePayload).
  const out = { schemaVersion: SCHEMA_VERSION, appVersion: APP_VERSION };
  for (const key of PERSISTED_KEYS) out[key] = state[key];
  // (v5.17.378, C105) prices never reach the snapshot — see ZAKAT_PRICE_KEYS.
  out.zakat = withoutZakatPrices(state.zakat);
  return out;
}
