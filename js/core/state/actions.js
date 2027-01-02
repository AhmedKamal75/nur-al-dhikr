/**
 * core/state — package root docs live in core/state.js (the facade).
 */

/* Action creators — the only shape-correct way to produce dispatch
 * payloads. Thin by design: validation lives in the reducer, which treats
 * every payload (even ones forged through dispatch) as hostile. */

export const actions = {
  // (v5.17.300) `initial` marks boot's route resolution (see router.applyFromHash):
  // it is not a reader navigation, so it does not close an open dialog.
  navigate: (view, params, opts) => ({
    type: 'NAVIGATE',
    view,
    params,
    initial: !!opts?.initial,
    door: !!opts?.door,
  }),
  bootComplete: (library) => ({ type: 'BOOT_COMPLETE', library }),
  updateSettings: (patch) => ({ type: 'SETTINGS_UPDATE', patch }),
  updatePrayerSettings: (patch) => ({ type: 'SETTINGS_UPDATE_PRAYER', patch }),
  setAlertTriggerStatus: (status) => ({ type: 'ALERT_TRIGGER_STATUS', status }),
  toggleFavorite: (itemId) => ({ type: 'FAVORITE_TOGGLE', itemId }),
  // (v5.2.51) bulk favorites management: clear-all + the move half.
  clearFavorites: () => ({ type: 'FAVORITE_CLEAR' }),
  // (v5.2.54) quick-tile tap (drives the usage order until customized).
  recordTileVisit: (tileId) => ({ type: 'TILE_VISITED', tileId }),
  createCollection: (id, name) => ({ type: 'COLLECTION_CREATE', id, name }),
  deleteCollection: (id) => ({ type: 'COLLECTION_DELETE', id }),
  renameCollection: (id, name) => ({ type: 'COLLECTION_RENAME', id, name }),
  addToCollection: (collectionId, itemId) => ({
    type: 'COLLECTION_ADD_ITEM',
    collectionId,
    itemId,
  }),
  removeFromCollection: (collectionId, itemId) => ({
    type: 'COLLECTION_REMOVE_ITEM',
    collectionId,
    itemId,
  }),
  // (v5.2.50) reorder (dir -1/+1) + bulk add (deduped) for the collection view.
  moveCollectionItem: (collectionId, itemId, dir) => ({
    type: 'COLLECTION_MOVE_ITEM',
    collectionId,
    itemId,
    dir,
  }),
  addItemsToCollection: (collectionId, itemIds) => ({
    type: 'COLLECTION_ADD_ITEMS',
    collectionId,
    itemIds,
  }),
  setCounter: (itemId, patch, target) => ({ type: 'COUNTER_SET', itemId, patch, target }),
  resetCounter: (itemId, target) => ({ type: 'COUNTER_RESET', itemId, target }),
  recordCountTap: (tap) => ({ type: 'COUNT_TAP_RECORD', tap }),
  clearCountTap: (ts) => ({ type: 'COUNT_TAP_CLEAR', ts }),
  undoCountTap: () => ({ type: 'COUNT_TAP_UNDO' }),
  addReminder: (reminder) => ({ type: 'REMINDER_ADD', reminder }),
  updateReminder: (id, patch) => ({ type: 'REMINDER_UPDATE', id, patch }),
  deleteReminder: (id) => ({ type: 'REMINDER_DELETE', id }),
  addCalendarNote: (note) => ({ type: 'CALENDAR_NOTE_ADD', note }),
  updateCalendarNote: (id, patch) => ({ type: 'CALENDAR_NOTE_UPDATE', id, patch }),
  deleteCalendarNote: (id) => ({ type: 'CALENDAR_NOTE_DELETE', id }),
  recordStatistic: (itemId, categoryId, count, newSession) => ({
    type: 'STATISTICS_RECORD',
    itemId,
    categoryId,
    count,
    newSession,
  }),
  addReadingSeconds: (seconds) => ({ type: 'READING_ADD_SECONDS', seconds }),
  pushHistory: (itemId, categoryId) => ({ type: 'HISTORY_PUSH', itemId, categoryId }),
  addSearchHistory: (query) => ({ type: 'SEARCH_HISTORY_ADD', query }),
  clearSearchHistory: () => ({ type: 'SEARCH_HISTORY_CLEAR' }),
  upsertCustomLibrary: (library) => ({ type: 'CUSTOM_LIBRARY_UPSERT', library }),
  deleteCustomLibrary: (libraryId) => ({ type: 'CUSTOM_LIBRARY_DELETE', libraryId }),
  setTasbihActive: (itemId, phrase) => ({ type: 'TASBIH_SET_ACTIVE', itemId, phrase }),
  tasbihCustomAdd: (text, target) => ({ type: 'TASBIH_CUSTOM_ADD', text, target }),
  tasbihCustomRemove: (id) => ({ type: 'TASBIH_CUSTOM_REMOVE', id }),
  setSpeakingItem: (itemId) => ({ type: 'SPEECH_SET_ACTIVE', itemId }),
  // (v5.17.30) per-dhikr recitation highlight twin of setSpeakingItem —
  // ephemeral, never persisted (see initial.js).
  setDhikrAudioItem: (itemId) => ({ type: 'DHIKR_AUDIO_SET_ACTIVE', itemId }),
  // (v5.17.179, C18) category "Listen to all" session — ephemeral, never
  // persisted (see initial.js). `session` is
  // { categoryId, itemIds, index, paused } or null.
  setListenAll: (session) => ({ type: 'LISTEN_ALL_SET', session }),
  // (v5.17.193, C25) the device's live voice list ({ ready, all, arabic }) —
  // ephemeral, dispatched when `voiceschanged` lands so the Settings row
  // stops saying "checking" without a reload (see initial.js).
  setSpeechVoices: (value) => ({ type: 'SPEECH_VOICES_SET', value }),
  // (v5.2.77, BUG-01) notify-only re-render nudge for per-second tickers.
  // The old code abused setSpeakingItem(null) as a cheap pulse, which
  // nulled a genuinely-speaking TTS item on every prayer/day/phase
  // rollover. TICKER_NUDGE only bumps the ephemeral tickerSeq — it forces
  // a notify + re-render without touching speech, player, or persisted
  // slices (see reduceShell; tickerSeq is NOT in PERSISTED_KEYS).
  tickerNudge: () => ({ type: 'TICKER_NUDGE' }),
  setLibraryIndex: (itemIndex) => ({ type: 'LIBRARY_SET_INDEX', itemIndex }),
  contentManageToggle: () => ({ type: 'CONTENT_MANAGE_TOGGLE' }),
  // (v5.10.6) recitation console "more" panel: ephemeral, never persisted.
  reciteMoreToggle: () => ({ type: 'RECITE_MORE_TOGGLE' }),
  // (v5.12.0) player minimize: ephemeral (per-visit, never persisted) —
  // the bar collapses to a slim pill, audio keeps playing.
  playerMinToggle: () => ({ type: 'PLAYER_MIN_TOGGLE' }),
  playerMinSet: (on) => ({ type: 'PLAYER_MIN_SET', on: on === true }),
  // (v5.12.0) element mute mirror (M key / mute chip): ephemeral — the
  // services own the element flags, this owns the rendered chip state.
  audioMutedSet: (on) => ({ type: 'AUDIO_MUTED_SET', on: on === true }),
  // (v5.17.15) the floating-counter button's pressed state. Ephemeral like
  // the rest of state.ui: a reload has no floating window open, so a
  // persisted "on" would render a dead control.
  tasbihFloatSet: (on) => ({ type: 'TASBIH_FLOAT_SET', on: on === true }),
  tasbihMeaningSet: (on) => ({ type: 'TASBIH_MEANING_SET', on: on === true }),
  restoreState: (payload) => ({ type: 'RESTORE_STATE', payload }),
  resetAll: () => ({ type: 'RESET_ALL' }),
  kidsExit: () => ({ type: 'KIDS_EXIT' }),
  setQuranMeta: (meta) => ({ type: 'QURAN_META_LOADED', meta }),
  setLoadError: (key, failed) => ({ type: 'LOAD_ERROR_SET', key, failed }),
  retryDataLoad: (key) => ({ type: 'DATA_LOAD_RETRY', key }),
  setQuranSurah: (number, surah) => ({ type: 'QURAN_SURAH_LOADED', number: String(number), surah }),
  setQuranSurahsBulk: (docs) => ({ type: 'QURAN_SURAHS_BULK_LOADED', docs }),
  // (v5.2.0) Translation-compare: second-edition overlay text per surah.
  setQuranTranslationBDoc: (number, doc) => ({
    type: 'QURAN_TRANSLATION_B_LOADED',
    number: String(number),
    doc,
  }),
  // (v5.2.78, UP-06) third-edition overlay text per surah.
  setQuranTranslationCDoc: (number, doc) => ({
    type: 'QURAN_TRANSLATION_C_LOADED',
    number: String(number),
    doc,
  }),
  setQuranBookmark: (surah) => ({ type: 'QURAN_BOOKMARK_SET', surah }),
  setMushafMeta: (meta, lines = null) => ({ type: 'MUSHAF_META_LOADED', meta, lines }),
  setMushafPage: (page, doc) => ({ type: 'MUSHAF_PAGE_LOADED', page: String(page), doc }),
  // (v5.17.377) The print's glyph stream: 604 pages of glyph codes in one file,
  // fetched once. The fonts are never here - they are fetched per page from the
  // CDN and cached by the service worker.
  setMushafGlyphs: (glyphs) => ({ type: 'MUSHAF_GLYPHS_LOADED', glyphs }),
  // (2026-12-26) `anchor` is the ayah the reader is at ({surah, ayah}) — the
  // part of the bookmark that survives a page being repaginated.
  setMushafBookmark: (page, anchor) => ({
    type: 'MUSHAF_BOOKMARK_SET',
    page,
    surah: anchor?.surah ?? null,
    ayah: anchor?.ayah ?? null,
  }),
  // (v4.4) TRUE fullscreen Mushaf — see reducer MUSHAF_FULLSCREEN_SET.
  setMushafFullscreen: (on) => ({ type: 'MUSHAF_FULLSCREEN_SET', on: on === true }),
  // (v4.5) Classic-reader immersive mode — see reducer READER_IMMERSIVE_SET.
  setReaderImmersive: (on) => ({ type: 'READER_IMMERSIVE_SET', on: on === true }),
  // (v5.2.9) Mushaf session transients — see reducer MUSHAF_SESSION_SET.
  setMushafSession: (patch) => ({ type: 'MUSHAF_SESSION_SET', patch }),
  // (v5.2.17) Reader-window memory — see reducer READER_WINDOW_*.
  setReaderWindow: (window) => ({ type: 'READER_WINDOW_SET', window }),
  expandReaderWindow: (dir) => ({ type: 'READER_WINDOW_EXPAND', dir }),
  setQuranWords: (number, words) => ({ type: 'QURAN_WORDS_LOADED', number: String(number), words }),
  setQuranRoots: (roots) => ({ type: 'QURAN_ROOTS_LOADED', roots }),
  setQuranRootsFull: (roots) => ({ type: 'QURAN_ROOTS_FULL_LOADED', roots }),
  setTafsirEditions: (editions) => ({ type: 'TAFSIR_EDITIONS_LOADED', editions }),
  setTafsirText: (editionId, number, text) => ({
    type: 'TAFSIR_TEXT_LOADED',
    editionId,
    number: String(number),
    text,
  }),
  openWordStudy: (surah, ayah, i, surface = null) => ({
    type: 'WORD_STUDY_OPEN',
    surah: String(surah),
    ayah: String(ayah),
    i: Number(i),
    surface: typeof surface === 'string' && surface ? surface.slice(0, 140) : null,
  }),
  closeWordStudy: () => ({ type: 'WORD_STUDY_CLOSE' }),
  // (v5.17.54, merged-plan item 7) the inline study tray: open under an
  // ayah row (word/surface optional — a word tap inside selects it).
  // Validation lives in the reducer — forged payloads no-op.
  setStudyTray: (surah, ayah, word = null, surface = null) => ({
    type: 'STUDY_TRAY_SET',
    surah: String(surah),
    ayah: String(ayah),
    word: word == null ? null : Number(word),
    surface: typeof surface === 'string' && surface ? surface.slice(0, 140) : null,
  }),
  closeStudyTray: () => ({ type: 'STUDY_TRAY_CLOSE' }),
  // (v5.2.75, UP-01) lemma-dict readiness + per-word bookmarks.
  setWordDict: (index) => ({ type: 'WORD_STUDY_DICT_READY', index }),
  // (v5.6.0) root-meaning readiness (ephemeral, same tier as wordDict).
  // (v5.17.224, C40) the bundled release notes for About (ephemeral).
  setWhatsNew: (releases) => ({ type: 'WHATS_NEW_READY', releases }),
  setOccasionContent: (entries) => ({ type: 'OCCASION_CONTENT_READY', entries }),
  setRootsMeaning: (index) => ({ type: 'ROOTS_MEANING_READY', index }),
  toggleWordBookmark: (key) => ({ type: 'WORD_BOOKMARK_TOGGLE', key }),
  removeWordBookmark: (key) => ({ type: 'WORD_BOOKMARK_REMOVE', key }),
  setTajweedPool: (pool) => ({ type: 'TAJWEED_POOL_LOADED', pool }),
  // (v5.17.19) Which course sessions have been studied. A mark of having
  // studied, not an exam result — the course teaches, it does not test.
  setTajweedCourseProgress: (progress) => ({ type: 'TAJWEED_COURSE_PROGRESS', progress }),
  setHadithIndex: (index) => ({ type: 'HADITH_INDEX_LOADED', index }),
  hadithIndexFailed: () => ({ type: 'HADITH_INDEX_FAILED' }),
  setHadithBook: (bookId, doc) => ({ type: 'HADITH_BOOK_LOADED', bookId, doc }),
  hadithBookFailed: (bookId) => ({ type: 'HADITH_BOOK_FAILED', bookId }),
  setHadithDaily: (daily) => ({ type: 'HADITH_DAILY_SET', daily }),
  setHadithView: (patch) => ({ type: 'HADITH_VIEW_SET', patch }),
  // (merged-plan item 2) explicit last-position stamps: the hadith just
  // opened (book+number) and the tajweed just touched (lesson and/or
  // rule). Validation lives in the reducer — forged payloads no-op.
  setHadithLast: (bookId, n) => ({ type: 'HADITH_LAST_SET', bookId, n }),
  setTajweedLast: ({ sessionId = null, ruleId = null } = {}) => ({
    type: 'TAJWEED_LAST_SET',
    sessionId,
    ruleId,
  }),
  // (v5.2.75, BUG-09) consent to bulk-fetch every missing book for search.
  confirmHadithIndexAll: () => ({ type: 'HADITH_INDEX_ALL_CONFIRM' }),
  // (v5.2.0) Hadith bookmarks — key is "<bookId>:<n>".
  toggleHadithBookmark: (bookId, n) => ({
    type: 'HADITH_BOOKMARK_TOGGLE',
    key: `${String(bookId)}:${String(n)}`,
  }),
  // Kids-mode plain count for a naturally finished recitation
  // (v5.17.58, merged-plan item 11): no points, no awards — the quiz
  // never dispatches this, listening only increments the heard total.
  recordKidsHeard: () => ({ type: 'KIDS_HEARD' }),
  // Kids memory-quiz session (ephemeral): prebuilt round only, the
  // reducer never shuffles — same contract as GRAMMAR_DRILL_START.
  kidsQuizStart: (round) => ({ type: 'KIDS_QUIZ_START', round }),
  kidsQuizAnswer: (surah) => ({ type: 'KIDS_QUIZ_ANSWER', surah }),
  kidsQuizExit: () => ({ type: 'KIDS_QUIZ_EXIT' }),
  // App-wide progress profiles (family sharing).
  createProfile: (id, name) => ({ type: 'PROFILE_CREATE', id, name }),
  switchProfile: (id) => ({ type: 'PROFILE_SWITCH', id }),
  deleteProfile: (id) => ({ type: 'PROFILE_DELETE', id }),
  // Personal hadith notes — empty/blank text deletes the note.
  setHadithNote: (key, text) => ({ type: 'HADITH_NOTE_SET', key, text }),
  // (v5.17.192, C23) Personal ayah notes — empty/blank text deletes.
  setAyahNote: (key, text) => ({ type: 'AYAH_NOTE_SET', key, text }),
  // Hadith memorization (SRS records over "<bookId>:<n>" keys).
  markHadithMemorized: (key) => ({ type: 'HADITH_MEM_MARK', key }),
  reviewHadithMem: (key, grade) => ({ type: 'HADITH_MEM_REVIEW', key, grade }),
  // By-heart dhikr mode (SRS records over library item ids).
  startByHeart: (categoryId) => ({ type: 'BYHEART_START', categoryId }),
  exitByHeart: () => ({ type: 'BYHEART_EXIT' }),
  revealByHeart: (itemId) => ({ type: 'BYHEART_REVEAL', itemId }),
  markByHeart: (key) => ({ type: 'BYHEART_MARK', key }),
  reviewByHeart: (key, grade) => ({ type: 'BYHEART_REVIEW', key, grade }),
  // Grammar-flashcard drill (ephemeral session over prebuilt decks).
  startGrammarDrill: (cards) => ({ type: 'GRAMMAR_DRILL_START', cards }),
  revealGrammarCard: () => ({ type: 'GRAMMAR_DRILL_REVEAL' }),
  gradeGrammarCard: (right) => ({ type: 'GRAMMAR_DRILL_GRADE', right }),
  exitGrammarDrill: () => ({ type: 'GRAMMAR_DRILL_EXIT' }),
  // Recitation queues (playlists) of { surah, from, to } ranges.
  createPlaylist: (id, name) => ({ type: 'PLAYLIST_CREATE', id, name }),
  renamePlaylist: (id, name) => ({ type: 'PLAYLIST_RENAME', id, name }),
  deletePlaylist: (id) => ({ type: 'PLAYLIST_DELETE', id }),
  addPlaylistItem: (id, item) => ({ type: 'PLAYLIST_ADD_ITEM', id, item }),
  removePlaylistItem: (id, index) => ({ type: 'PLAYLIST_REMOVE_ITEM', id, index }),
  // (v5.2.75, UP-11) reorder one range up/down inside its queue.
  movePlaylistItem: (id, index, dir) => ({ type: 'PLAYLIST_MOVE_ITEM', id, index, dir }),
  setSurahPlayback: (patch) => ({ type: 'SURAH_PLAYBACK_SET', patch }),
  // (v5.17.220, C37) where verse-by-verse listening stopped; validated in the slice.
  setListeningPosition: (record) => ({ type: 'LISTENING_POSITION_SET', record }),
  // Hifz (memorization, v3.17)
  hifzSessionStart: ({ surah, level }) => ({ type: 'HIFZ_SESSION_START', surah, level }),
  hifzSessionEnd: () => ({ type: 'HIFZ_SESSION_END' }),
  hifzTest: (test) => ({ type: 'HIFZ_TEST', test }),
  hifzMcqNew: (mcq) => ({ type: 'HIFZ_MCQ_NEW', mcq }),
  hifzMcqPick: (ayah) => ({ type: 'HIFZ_MCQ_PICK', ayah }),
  hifzLevel: (level) => ({ type: 'HIFZ_LEVEL', level }),
  hifzReveal: ({ ayah, word = null }) => ({ type: 'HIFZ_REVEAL', ayah, word }),
  hifzRehide: () => ({ type: 'HIFZ_REHIDE' }),
  hifzMarkMemorized: ({ surah }) => ({ type: 'HIFZ_MARK_MEMORIZED', surah }),
  hifzReview: ({ surah, grade, ayah = null }) => ({ type: 'HIFZ_REVIEW', surah, grade, ayah }),
  hifzMarkAyah: ({ surah, ayah }) => ({ type: 'HIFZ_AYAH_MARK', surah, ayah }),
  // Voluntary fasting prefs (v3.18) — the fasts themselves reuse the
  // generic RAMADAN_FAST_TOGGLE on non-Ramadan month keys (shared log).
  fastingToggleCategory: (cat) => ({ type: 'FASTING_TOGGLE_CATEGORY', cat }),
  fastingToggleRemind: (cat) => ({ type: 'FASTING_TOGGLE_REMIND', cat }),
  fastingSetRemindTime: (time) => ({ type: 'FASTING_SET_REMIND_TIME', time }),
  // Quick-log sadaqah (v3.19; amount/note editor v5.2.29)
  logSadaqah: (note = '', amount = null) => ({ type: 'SADAQAH_LOG', note, amount }),
  updateSadaqah: (id, patch) => ({ type: 'SADAQAH_UPDATE', id, patch }),
  removeSadaqah: (id) => ({ type: 'SADAQAH_REMOVE', id }),
  // (v4.4) Sunnah prayer tracker
  toggleSunnah: (id) => ({ type: 'SUNNAH_TOGGLE', id }),
  // (v4.4) Qada' (make-up) tracker
  qadaAdd: (prayer, n, reason = 'other', date = '') => ({
    type: 'QADA_ADD',
    prayer,
    n,
    reason,
    date,
  }),
  qadaComplete: (prayer) => ({ type: 'QADA_COMPLETE', prayer }),
  qadaRemoveAll: (prayer) => ({ type: 'QADA_REMOVE_ALL', prayer }),
  // (v4.4) Location profiles
  saveLocationProfile: (name, id = null) => ({ type: 'LOCATION_PROFILE_SAVE', name, id }),
  applyLocationProfile: (id) => ({ type: 'LOCATION_PROFILE_APPLY', id }),
  removeLocationProfile: (id) => ({ type: 'LOCATION_PROFILE_REMOVE', id }),
  // (v4.4) Dua journal + reflections
  addDua: (text) => ({ type: 'DUA_JOURNAL_ADD', text }),
  toggleDuaAnswered: (id) => ({ type: 'DUA_JOURNAL_TOGGLE_ANSWERED', id }),
  removeDua: (id) => ({ type: 'DUA_JOURNAL_REMOVE', id }),
  editDua: (id, text) => ({ type: 'DUA_JOURNAL_EDIT', id, text }),
  addReflection: (text, week, promptId) => ({
    type: 'REFLECTION_ADD',
    text,
    week,
    promptId,
  }),
  removeReflection: (id) => ({ type: 'REFLECTION_REMOVE', id }),
  editReflection: (id, text) => ({ type: 'REFLECTION_EDIT', id, text }),
  // (v4.4) Ramadan planner (taraweeh / i'tikaf / last-ten checklist)
  ramadanPlannerToggle: (slice, key, day) => ({
    type: 'RAMADAN_PLANNER_TOGGLE',
    slice,
    key,
    day,
  }),
  // (v4.4) Multi-profile hifz
  switchHifzProfile: (id) => ({ type: 'HIFZ_PROFILE_SWITCH', id }),
  // (v4.4) Mutashabihat drill session (ephemeral)
  updateMutashabihat: (patch) => ({ type: 'MUTASHABIHAT_SESSION_UPDATE', patch }),

  // (v4.4) Plan import (family sharing, zero-account)
  importPlan: (plan) => ({ type: 'PLAN_IMPORT', plan }),
  markNudgeShown: () => ({ type: 'NUDGE_SHOWN' }),
  dismissNudge: () => ({ type: 'NUDGE_DISMISS' }),
  // Data health (v3.26)
  markBackupExported: () => ({ type: 'BACKUP_EXPORTED' }),
  // (v5.2.53) the rolling on-device snapshot landed.
  // (v5.17.59, merged-plan item 12) the snapshot's byte count rides along
  // so the shared summary card can state its size; the reducer cleans it.
  markAutoBackupSaved: (bytes = null) => ({ type: 'BACKUP_AUTO_SAVED', value: bytes }),
  setDataHealthStorage: (value) => ({ type: 'DATA_HEALTH_STORAGE', value }),
  setDataHealthDryRun: (value) => ({ type: 'DATA_HEALTH_DRYRUN', value }),
  recordTajweedPracticeResult: (ruleId, perfect) => ({
    type: 'TAJWEED_PRACTICE_RESULT',
    ruleId,
    perfect,
  }),
  updateMushafPrefs: (patch) => ({ type: 'SETTINGS_UPDATE_MUSHAF_PREFS', patch }),
  toggleAyahBookmark: (key, surah, ayah, page) => ({
    type: 'AYAH_BOOKMARK_TOGGLE',
    key,
    surah,
    ayah,
    page,
  }),
  updateAyahBookmark: (key, patch) => ({ type: 'AYAH_BOOKMARK_UPDATE', key, patch }),
  createBookmarkFolder: (id, name) => ({ type: 'BOOKMARK_FOLDER_CREATE', id, name }),
  renameBookmarkFolder: (id, name) => ({ type: 'BOOKMARK_FOLDER_RENAME', id, name }),
  deleteBookmarkFolder: (id) => ({ type: 'BOOKMARK_FOLDER_DELETE', id }),
  removeAyahBookmark: (key) => ({ type: 'AYAH_BOOKMARK_REMOVE', key }),
  markMushafPageVisited: (page) => ({ type: 'MUSHAF_PAGE_VISITED', page: String(page) }),
  resetMushafProgress: () => ({ type: 'MUSHAF_PROGRESS_RESET' }),
  setKhatmaPlan: (plan) => ({ type: 'KHATMA_PLAN_SET', plan }),
  clearKhatmaPlan: () => ({ type: 'KHATMA_PLAN_CLEAR' }),
  toggleRamadanFast: (logKey, day) => ({ type: 'RAMADAN_FAST_TOGGLE', logKey, day: String(day) }),
  setZakatPrefs: (patch) => ({ type: 'ZAKAT_PREFS_SET', patch }),
  setZakatInput: (field, value) => ({ type: 'ZAKAT_INPUT_SET', field, value }),
  clearZakatInputs: () => ({ type: 'ZAKAT_INPUTS_CLEAR' }),
  saveZakatSnapshot: (snapshot) => ({ type: 'ZAKAT_SNAPSHOT_SAVE', snapshot }),
  deleteZakatSnapshot: (id) => ({ type: 'ZAKAT_SNAPSHOT_DELETE', id }),
  updateZakatSnapshot: (id, patch) => ({ type: 'ZAKAT_SNAPSHOT_UPDATE', id, patch }),
  pruneDanglingRefs: (validIds) => ({ type: 'PRUNE_DANGLING_REFS', validIds }),
  setAudioPlayer: (patch) => ({ type: 'AUDIO_SET_PLAYER', patch }),
  setAudioPrefs: (patch) => ({ type: 'AUDIO_SET_PREFS', patch }),
  addCustomReciter: (entry) => ({ type: 'AUDIO_CUSTOM_ADD', entry }),
  removeCustomReciter: (id) => ({ type: 'AUDIO_CUSTOM_REMOVE', id }),
  markAudioDownload: (key, bytes, remove) => ({ type: 'AUDIO_DOWNLOAD_DONE', key, bytes, remove }),
  markAudioDownloadStart: (key) => ({ type: 'AUDIO_DOWNLOAD_START', key }),
  markAudioDownloadEnd: (key) => ({ type: 'AUDIO_DOWNLOAD_END', key }),
  // (v5.2.61) verse-pack status cache write ({voice, surah, done, total}
  // or {voice, reset:true} to drop a voice).
  setVersePackStatus: (patch) => ({ type: 'VERSE_PACK_STATUS', ...patch }),
  expandAudioCatalog: (count) => ({ type: 'AUDIO_CATALOG_EXPAND', count }),
  setAudioManagerQuery: (query) => ({ type: 'AUDIO_MANAGER_QUERY', query }),
  // (v4.2) batch download lifecycle: flips the Download All button to Stop.
  setAudioBatchRunning: (running) => ({ type: 'AUDIO_BATCH_RUNNING', running }),
  // (NF03-RESUME) rehydrated resume prompt ({ moshaf, left } or null).
  // Ephemeral like batchRunning: the queue itself persists in IDB.
  setAudioBatchResume: (resume) => ({ type: 'AUDIO_BATCH_RESUME', resume }),
  // (v5.3.0) offline-library batch progress (ephemeral; throttled).
  setOfflineProgress: (progress) => ({ type: 'OFFLINE_PROGRESS_SET', progress }),
  // (CR-99) what the data cache holds, measured when the Offline view opens.
  // Ephemeral by design: derived truth must never be persisted.
  setOfflineProbe: (probe) => ({ type: 'OFFLINE_PROBE_SET', probe }),
  // (C75) the post-clear check could not read the caches: unknown, not empty.
  setOfflineProbeUnknown: (unknown) => ({ type: 'OFFLINE_PROBE_UNKNOWN_SET', unknown }),
  // (C61) the My-notes filter, transient: never in the URL, never persisted.
  setNotesQuery: (q) => ({ type: 'NOTES_QUERY_SET', q }),
  setJournalQuery: (q) => ({ type: 'JOURNAL_QUERY_SET', q }),
  // (C59) which hadith books are on the device, read when the Ahadeeth view
  // opens and re-read after a download or a removal. Ephemeral by design.
  setHadithOfflineBooks: (books) => ({ type: 'HADITH_OFFLINE_BOOKS_SET', books }),
  setAudioCatalogReady: () => ({ type: 'AUDIO_CATALOG_READY' }),
  // (v5.17.191, C21) reciter audition lifecycle: { id, status } or null.
  setAudioAudition: (audition) => ({ type: 'AUDIO_AUDITION_SET', audition }),
  setRecitingAyah: (key) => ({ type: 'RECITATION_SET_ACTIVE', key }),
  toggleChecklistItem: (item, date) => ({ type: 'CHECKLIST_TOGGLE', item, date }),
  // (v4.6.0) "Clear today's checklist" — the sheet affordance. Deletes the
  // day entry entirely so the checkbox rows all render unchecked.
  resetChecklistDay: (date) => ({ type: 'CHECKLIST_DAY_RESET', date }),
  cyclePrayerLog: (item) => ({ type: 'PRAYER_LOG_CYCLE', item }),
  startQuiz: (deck) => ({ type: 'QUIZ_START', deck }),
  // (v5.2.75, UP-10) generalized deck preferences (library/direction/size).
  setQuizPrefs: (patch) => ({ type: 'QUIZ_PREFS_SET', patch }),
  answerQuiz: (itemId) => ({ type: 'QUIZ_ANSWER', itemId }),
  nextQuiz: () => ({ type: 'QUIZ_NEXT' }),
  exitQuiz: () => ({ type: 'QUIZ_EXIT' }),
  shiftStatsHeatmapMonth: (delta, baseRef) => ({
    type: 'STATS_HEATMAP_MONTH_SHIFT',
    delta,
    baseRef,
  }),
  // (v5.17.184, C16) focus the Prayer log month grid on a given month
  // ('YYYY-MM'); ref null returns to the current month (the Today button).
  setPrayerLogMonth: (ref, baseRef) => ({ type: 'PRAYER_LOG_MONTH_SET', ref, baseRef }),
  dismissOnboarding: () => ({ type: 'ONBOARDING_DISMISS' }),
  // (v5.2.52) wizard: record a setup confirm; move the ephemeral position.
  markOnboardingStepSeen: (stepId) => ({ type: 'ONBOARDING_STEP_SEEN', stepId }),
  setOnboardingStep: (index) => ({ type: 'ONBOARDING_STEP_SET', index }),
  // (v5.17.48) re-open the introduction from Settings: undismiss and start
  // the 3-step wizard over (seen-flags cleared, position released).
  reshowOnboarding: () => ({ type: 'ONBOARDING_RESHOW' }),
  installPromptReady: () => ({ type: 'INSTALL_PROMPT_READY' }),
  installPromptClear: () => ({ type: 'INSTALL_PROMPT_CLEAR' }),
  // (v5.17.31) prompt deferral: hide the offer without consuming the
  // stashed event (the deferral memory itself rides persisted settings).
  installPromptDefer: () => ({ type: 'INSTALL_PROMPT_DEFER' }),
  // (v5.17.31) re-offer after the deferral cooldown: re-surface the offer
  // for the still-stashed event.
  installPromptReoffer: () => ({ type: 'INSTALL_PROMPT_REOFFER' }),
  // (v5.17.31) the browser dialog's own answer — only the two literal
  // userChoice outcomes mean anything (hostile values are dropped by the
  // reducer, never trusted).
  installPromptDone: (outcome) => ({ type: 'INSTALL_PROMPT_DONE', outcome }),
  // (v5.17.31) the shell precache landed — the app is offline-ready.
  shellOfflineReady: () => ({ type: 'SHELL_OFFLINE_READY' }),
  markAppInstalled: () => ({ type: 'INSTALL_DONE' }),
};
