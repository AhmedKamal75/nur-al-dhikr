# V5.2.28 — DOC-DRIFT CORRECTIONS + FIRST-CLASS REMINDER SETTINGS (2026-09-11)

# - [x] **B-2.** `jumuahReminder` / `dailyVerseNotification` /

# `zakatFitrReminder` (persisted + sanitized since v4.4, never read)

# now fire through `services/notifications.js` (Friday-gated Jumu'ah,

# daily verse with home deep link, 28-Ramadan Fitr morning — all silent

# notifications with day-persisted dedup, no adhan audio) with Settings

# toggles + clock-time inputs (`toggle-jumuah-reminder` /

# `toggle-dailyverse-reminder` / `toggle-zakatfitr-reminder`,

# `jumuah-reminder-time` / `dailyverse-reminder-time` change arms) and

# 10 new EN+AR keys. Tests: `tests/reminder-settings.test.js` (4) +

# change-registry count 27 → 29 in `tests/event-registries.test.js`.

# - [x] **D-1.** `docs/APP-FLOW.md` route count corrected (30/31 → 33

# routes, 34 table rows — the classic-reader list and `quran/:id`

# share one VIEWS entry).

# - [x] **D-8.** Six stale `- [ ]` duplicates below annotated as superseded

# (long-press, Jumu'ah/daily-verse presets, playlists, timetable,

# elderly mode, transliteration — all shipped with `[x]` above).

# Genuinely open items (Uthmani/IndoPak + qira'at, shake-to-count,

# DND, cross-device sync, reading insight, T7/Arabic backlogs) untouched.

# V5.2.21 — PERMANENT BROWSER SPECS, AUDIT DEBT (USER REQUEST, 2026-09-10)

# `npm run check`: eslint 0, 1043/1043 green, prettier clean (no new

# unit tests — this wave is e2e-only).

# `npm run e2e`: 9/9 green first run (3 existing + 4 promoted probes +

# 2 esc-order). The "temporary, removed after the run" pattern the

# audits condemned ends here.

# - [x] **Kept e2e.** tests/e2e/{lazy-views,lazy-sheets,longpress,

# typing}.spec.js promoted verbatim from their probes;

# esc-order.spec.js proves I2 (modal→immersive, drawer) in a real

# browser at mobile + desktop widths. Markers 5.2.20 → 5.2.21 +

# re-stamp (230, bytes unchanged).

# - [ ] Still open (explicit): F-015 remainder, features/ strangler.

# V5.2.20 — F-015 FIRST CUT, SAFE SLICES (USER REQUEST, 2026-09-10)

# `npm run check`: eslint 0, 1043/1043 green (1037 + 6 focus), prettier clean.

# `npm run e2e`: 3/3 green + a temporary typing probe (search/roots/

# quran boxes navigate with q= and keep focus; probe removed after run).

# - [x] **F-015.** Shared cycleTabFocus (modal + drawer), offlineStub()

# builder (v4.3 gate updated to shape-once/uses-twice),

# makeSearchDebounce factory (rt fields preserved). Left with

# reason: hadith/zakat/trigger debounces, Esc ownership, SW↔app

# split. `tests/focus-cycle.test.js` (6). Markers 5.2.19 → 5.2.20

# + re-stamp (230).

# - [ ] Still open (explicit): F-015 remainder (above), features/ strangler.

# V5.2.19 — HONEST LAZY SHEETS, SELF-REVIEW (USER REQUEST, 2026-09-10)

# `npm run check`: eslint 0, 1037/1037 green (1033 + 4 modal), prettier clean.

# `npm run e2e`: 3/3 green + a temporary long-press probe (real

# press-hold on a reader ayah opens the quick sheet; zero console

# errors; probe removed after the run).

# - [x] **Lazy honesty.** `openLazyModal` in ui/modal.js (failure toast,

# optional viewGuard); converted forms ×2, events long-press

# (QURAN guard), handlers/content viewSheets. Dropped two newly

# unused openModal imports. `tests/lazy-modal.test.js` (4).

# Markers 5.2.18 → 5.2.19 + re-stamp (230).

# - [x] **Audit-trail check.** B6 (SWR recency) and B9 (meta single-flight)

# re-verified live in-tree — both fixed with comments + tests, no

# action. Every P1/P2/P3 with a reproduction across both audit

# documents is now fixed and gated.

# - [ ] Still open (explicit): F-015 dedupe, features/ strangler.

# V5.2.18 — HEAVY VIEWS ON DEMAND, F-013 CORE (USER REQUEST, 2026-09-10)

# `npm run check`: eslint 0, 1033/1033 green, prettier clean. (Count

# re-verified at stamp time — see below.)

# `npm run e2e`: 3/3 green + a temporary sheet probe (every converted

# modal/sheet opened in a real browser, zero console errors; probe

# removed after the run).

# - [x] **F-013 core.** Renderer-lazy mushaf/quran/hadith + dynamic

# builder edges (facade chunks; leaf retarget where the module

# was already split). `hifzReviewCardHTML` → home.js,

# `hadithCardHTML`/`dailyHadithCardHTML` → views/hadithCard.js

# (both moved verbatim; one test import retargeted). Budget gate

# now bans static lazy-view edges tree-wide. Markers 5.2.17 →

# 5.2.18 + re-stamp (230).

# - [ ] Still open: F-015 dedupe, features/ strangler (both explicitly

# deferred — tested contracts, rewire risk exceeds return).

# V5.2.17 — READER WINDOW TO THE STORE, B12 CLOSED (USER REQUEST, 2026-09-10)

# `npm run check`: eslint 0, 1033/1033 green (1028 + 5 window), prettier clean.

# `npm run e2e`: 3/3 green + a temporary reader probe (deep link, both

# sentinels, recitation slide — real DOM windows, zero console errors;

# probe removed after the run).

# - [x] **B12.** `js/domain/readerWindow.js` (pure) + ephemeral slice +

# validated reducer + stateSub derivation + pure view read.

# Handler batches expand with its nudge (one notify). Ported v4.2

# (§6) + v4.3 (§4) cases; new `tests/reader-window.test.js` (4).

# Markers 5.2.16 → 5.2.17 + re-stamp (229).

# - [ ] Still open: heavy-view laziness (unblocked — no view state left),

# F-015 dedupe, features/ strangler.

# V5.2.16 — NEUTRAL READING TOKENS, F-013 PREREQUISITE (USER REQUEST, 2026-09-10)

# `npm run check`: eslint 0, 1028/1028 green (1025 + 3 boundary), prettier clean.

# `npm run e2e`: 3/3 green (page-turn, fullscreen, and follow paths all

# exercise the moved tokens in a real browser).

# - [x] **Tokens.** `js/ui/readingTokens.js` owns flipDirection +

# fullscreenAnim (set/consume-once); view re-exports setters,

# consumes via readers — byte-identical renders. retargeted:

# events.js, fullscreen.js, recitationFollow.js, handlers/quran.js.

# `tests/view-boundary.test.js` (3) pins single ownership + the

# decoupled edge. Markers 5.2.15 → 5.2.16 + re-stamp (227).

# - [ ] Still open: heavy-view laziness (readerWindow store wave first),

# readerWindow promotion, F-015 dedupe, features/ strangler.

# V5.2.15 — LAZY LEAF VIEWS, F-013 FIRST CUT (USER REQUEST, 2026-09-10)

# `npm run check`: eslint 0, 1025/1025 green (1021 + 4 budget), prettier clean.

# `npm run e2e`: 3/3 green + a temporary 5-route lazy-resolve probe

# (quiz/garden/about/journal/certificate reach real content, zero console

# errors — probe removed after the run, like the U5 harness before it).

# - [x] **F-013 first cut.** `js/app/renderer.js`: 9 renderer-only leaf

# views go dynamic (skeleton + `view-<name>` error/Retry, no new

# data-actions); editor stays static (handlers import it); heavy

# views stay static (transient extraction is its own wave).

# `tests/startup-budget.test.js` (4) pins the cap. Markers

# 5.2.14 → 5.2.15 + re-stamp (227).

# - [ ] Still open: heavy-view laziness (needs neutral transient module),

# F-015 debounce/focus-trap dedupe (deferred — tested contracts,

# rewire risk exceeds return), features/ strangler.

# TODO — Digital Inquisitor Audit Findings (v5.1.0, 2026-09-04)

# Status update 2026-09-04: all items fixed except U5 (needs a real device).

# HOSTILE BLUEPRINT VERIFICATION + PHASE-0 HOTFIXES (v5.2.2, 2026-09-07)

# Source: external "Hostile Audit & Rebuild Blueprint" (.docx/.pdf in repo

# root, 1 P1 + 7 P2 + 5 P3 + 9 UX + debt map + 5 blueprints + roadmap).

# Independently re-verified: evidence base TRUE (934/934 green, all-5.1.0

# markers vs v5.2.x docs, 38 views, 72 test files, mushafReader 1082 lines,

# events.js 966 lines), every B-bug reproduced at the cited lines, every

# UX finding spot-checked (UX-2 keys, UX-3 icons, UX-4 chevrons, UX-5 console

# twins, UX-9 H1 all confirmed). Blueprint deviations: player keeps a

# token-guarded `switching` suppress (plain removal flickers the store

# mid-swap); fetch timeout is a ref'd setTimeout, not AbortSignal.timeout

# (whose timer does not hold the Node event loop); recitation fix adds a

# session-active guard so one dead verse yields one toast, not two.

# `npm run check`: eslint 0, 951/951 green (934 + 17 new), prettier clean.

- [x] **B1 (P1) player race** — `services/player.js`: sequence token,
      stale ended/error guards, `stop()` invalidates. Test:
      `tests/player-race.test.js` (3).
- [x] **B2/B8 catalog + fetch** — `loadCatalog()` caches its promise;
      `fetchJSON` gains a 15s timeout into loadErrors. Test:
      `tests/fetch-timeout-catalog.test.js` (4).
- [x] **B5 Ramadan re-adhan** — suhoor/iftar use `wasDayFired` /
      `markDayFired`. Test: `tests/ramadan-dedup.test.js` (reload
      simulation fails on old code, verified via stash).
- [x] **B4 storage boundary** — new `js/core/idb/openDB.js`
      (settle-don't-hang, no failure memo, versionchange evict,
      abort-aware `withStore`); `core/storage.js` delegates; precache + B13 dead-code cleanup in `sw.js`. Test:
      `tests/idb-boundary.test.js` (6).
- [x] **B3 recitation clobber** — listener sets + `off*` removers,
      `surahPlayback.stop()` unregisters, toast skips while a session
      is active. Test: `tests/recitation-listeners.test.js` (3).
- [x] **B7 version lockstep** — markers 5.1.0 → 5.2.2 (package, config,
      sw, manifest ×2) + `docs/RELEASES.md` entries for the unmarked
      v5.2.0/v5.2.1 + this release; README/ARCHITECTURE counts re-synced
      (77 files / 951 tests).
- [ ] Blueprint remainder (NOT started): B6 SWR recency, B9–B12 P3s,
      UX-1–UX-9, events.js registries, mushafReader decomposition,
      features/ strangler. (Playwright + CI + version-hash gate are DONE
      below — the "process and safety net" phase.)

# PHASE 1 — PROCESS AND SAFETY NET (v5.2.2, 2026-09-07)

# `npm run check`: eslint 0, 953/953 green (951 + 2 gate tests), prettier clean.

# (v5.2.3: 955/955 — trigger-plan ×2. Counts below stay as-run.)

# `npm run e2e`: 3/3 green on local Chromium (smoke ×2, B1 race ×1).

- [x] **CI.** `.github/workflows/check.yml`: `check` job (`npm ci` +
      `npm run check`) and `e2e` job (Chromium + `npm run e2e`) on push
      and pull_request. No CI configuration shipped before this.
- [x] **Version-stamp gate (B7, permanent).** `tests/app-shell-hashes.json`
      snapshots sha256 of all 219 cache-first bytes at the bumped version;
      `tests/contracts.test.js §8` fails on (a) any byte change at the
      stamped version and (b) markers moved without re-stamping.
      `npm run snapshot-shell` (scripts/, dev-only, never shipped)
      re-stamps; release protocol §7 now requires it. Both drift
      directions verified to fail; shared logic in
      `tests/helpers/shell-hash.mjs`.
- [x] **Playwright, kept in-tree.** `playwright.config.js` (chromium,
      python http.server, `.spec.js` so node --test never picks them up),
      `tests/e2e/smoke.spec.js` (9 routes render, zero console/page
      errors; tasbih burst +5 survives reload), `tests/e2e/races.spec.js`
      (B1: sync triple-tap over route-fulfilled WAV silence → one track,
      zero alert toasts, zero console errors). The race spec was proven
      against the pre-fix player: it fails with the exact ghost
      (`play() rejected AbortError … interrupted by pause()`). Adhan-window
      reload e2e still needs an app-exposed time seam — the dedup itself
      stays pinned by `tests/ramadan-dedup.test.js`.
- [x] **Docs.** Release protocol gains "docs numbers are regenerated
      from counts, never typed" + the snapshot-shell step.

# V5.2.14 — HOSTILE-AUDIT WAVE, REPORT 2026-09-09 (CH)

# `npm run check`: eslint 0, 1021/1021 green, prettier clean.

# `npm run e2e`: 3/3 green. Markers 5.2.13 → 5.2.14 + re-stamp (227).

# Report in-repo: Nur-al-Dhikr-Audit-Report.docx. Every finding below

# was re-verified against the tree (a CLAIMED pre-existing failing test

# pair in §2.1 does not exist in the repo — equivalent tests written

# here instead). Deviations from its blueprints are noted inline.

- [x] **F-001 (P1) pause race.** Verified both windows; play intent now
      declared before the first await and honored at every checkpoint
      (BP-1 adapted — no seq bump in pause, so ended/autoplay survive).
      `tests/player-pause.test.js` (2 fail loud on old code + 1 guard).
- [x] **F-004.** New `core/fetch.js` kernel primitive (the report's
      services→app import would violate layer rules — deviated
      deliberately); adhan HEAD probe, surah downloads (120s budget),
      catalog all ride it. Static gate: raw `fetch(` only in core.
- [x] **F-005.** Deleted unread `dailyAyahTheme`, orphan
      `dailyAyah.js`/`planExport.js`, precache entries. Reachability
      gate: every shipped JS module walks from `js/app.js`.
- [x] **F-002/F-006.** 21 icons mirrored (home CTAs via a helper,
      back links, month shifters, focus pager); book-order, media,
      CSS-mirrored sites pinned as exemptions.
      `tests/rtl-mirror.test.js` (proven to bite on revert).
- [x] **P3s.** Cross-tab dedup (event invalidation + merge-on-write,
      `tests/notifications-dedup.test.js`); favicon precached; tafsir
      h2→h3; audio title + This-Week unified; Scheherazade woff2
      (786→208KB). Accepted with rationale: 32px chips (40px effective,
      overlap risk), edge tap zones (labeled controls + arrows exist),
      existing-user density (stored settings win by design).
      Disputed with reason: "Memorize" is a mode verb, "Saved" is
      persistence state, bookmarks are position markers — not drift.
- [x] **F-003.** Count-free badge, no all-green claims (README +
      ARCHITECTURE), `tests/docs-honesty.test.js`.
- [ ] Deferred with rationale: F-013/F-015 (architectural — lazy views,
      debounce/focus-trap dedupe need their own waves), ishmam/imalah
      rules (unchanged), features/ strangler (unchanged).

# `npm run check`: eslint 0, 1009/1009 green, prettier clean.

# `npm run e2e`: 3/3 green. Markers 5.2.12 → 5.2.13 + re-stamp.

- [x] **Storage mode.** `settings.compressedDownloads` (default off):
      fetch layer transparently tries sibling `.json.gz`
      (`scripts/compress-data.mjs` builds them at packaging), gunzips
      via DecompressionStream, falls back to plain on 404-only, skips
      cleanly without the API. Shared by fetchJSON + hadith bulk
      fetches; SW data route extended. ~150 MB → ~27 MB measured.
- [x] **Toggle UX.** Offline-library storage section; flipping wipes
      the old-encoding data cache + resets measured rows (else both
      encodings would sit side by side costing more). Quota preflight
      and size labels follow the mode.
- [x] **Proof.** `tests/offline-gzip.test.js` (10: decode, pre-decoded
      fallback, 404 fallback, no failure-masking, pref-off single
      fetch, sanitizer, toggle wipe, script) + a live dumb-server run
      (python http.server, byte-identical parse).

# V5.2.12 — OFFLINE LIBRARY (USER REQUEST, 2026-09-07)

# `npm run check`: eslint 0, 999/999 green, prettier clean.

# `npm run e2e`: 3/3 green (smoke walks 10 routes now).

# Markers 5.2.11 → 5.2.12 + re-stamp (227 files).

- [x] **One-tap full-text offline.** New `offline` route + view (nav
      drawer Tools, Settings data section, back-link → settings;
      APP-FLOW table 31 routes): big button + per-group rows + storage
      meter + audio pointer. `domain/offline.js` inventory (~2,000
      files, ~150 MB), `app/offlineJobs.js` fetch-and-discard 3-wide
      pool (never loads state), cancellable, quota/online preflights,
      throttled progress, per-group completion in settings.offline
      (sanitized). Reciter audio stays per-reciter in Audio, as chosen.
      Tests: `tests/offline-library.test.js` (6: inventory, id
      validation, slice, sanitizer, view states); dead-action,
      precache, i18n-parity gates all cover the new surface.
- [ ] Still open: features/ strangler (deferred).

# V5.2.11 — TAJWEED CORRECTNESS (USER REPORT, 2026-09-07)

# `npm run check`: eslint 0, 993/993 green, prettier clean.

# `npm run e2e`: 3/3 green. Markers 5.2.10 → 5.2.11 + re-stamp.

- [x] **Pop-up off-by-one (P0).** Canonical word index across mushaf
      pages, classic docs, and grammar records (2722 divergences →
      6 residuals) + content-anchored fallback (exact, containment) + tapped-surface plumbing (`openWordStudy` 4th field, sanitized).
      `tests/tajweed-words.test.js` incl. the reported 100:5–9 case.
- [x] **Engine coverage.** Variant tanween 0656/0657/065E, small-high
      marks 06E4/06E7/06E8/06ED, inert attach 06E0/06DF/06DA/06DB/06DC/
      06EC/065C/06E9/waqf ligatures; silah sughra; prefixed-ال;
      lazim-via-shaddah-or-consonant-jazm (silent-alif excluded).
- [x] **Palette.** Madd to Dar Al-Maarifah reds (AA-verified both
      themes; dark heat ramp documented); legend/pickers follow.
- [ ] Deliberately not done: ishmam (تَأۡمَ۬نَّا) and imalah
      (مَجۡرٜىٰهَا) as colored rules — 2 ultra-rare marks needing new
      legend/i18n surface; recorded as future work.

# V5.2.8 — CAPPED HOME, UX-1 (2026-09-07)

# `npm run check`: eslint 0, 979/979 green, prettier clean.

# `npm run e2e`: 3/3 green. Markers 5.2.7 → 5.2.8 + re-stamp.

- [x] **UX-1.** Fresh installs show 5 content panels (ramadan,
      continue, progress, verse, hadith) via
      `domain/homePanels.js#defaultHiddenHome`, applied in
      `initialState()` (sanctioned core→domain edge). Stored settings
      win at hydrate — existing users untouched; Settings toggles are
      the opt-in path (already listed all panels). The starter panel
      and nudge were already first-run-scoped; no new UI built.
      Tests: `homePanels.test.js` +3 (default set, fresh state,
      stored-hides-verbatim).
- [ ] Still open: features/ strangler (deferred — see v5.2.6 note).

# V5.2.7 — ONE SESSION + TOUCH HONESTY, UX-7/UX-8 (2026-09-07)

# `npm run check`: eslint 0, 976/976 green, prettier clean.

# `npm run e2e`: 3/3 green. Markers 5.2.6 → 5.2.7 + re-stamp.

- [x] **UX-7.** `selectors.audioSession` (verse wins when active);
      surah tiles render session glyph + engine-named labels (new
      `audio.pauseRecitation`/`resumeRecitation` keys, EN+AR);
      `quran-play-surah` owns its surah (verse pause/resume in place).
      Test: `tests/audio-session.test.js` (3).
- [x] **UX-8.** Polar times `aria-describedby` the visible footnote;
      console icon-only buttons gain ≥900px labels
      (`.rec-console-label`, `:has()` width escape, touch floor kept).
      Test: label spans pinned in `tests/recitation-console.test.js`.
- [ ] Still open: UX-1 (Home density), features/ strangler (deferred).

# V5.2.6 — MUSHAF SPLITS, BLUEPRINT E STEP 2 (2026-09-07)

# `npm run check`: eslint 0, 972/972 green, prettier clean.

# `npm run e2e`: 3/3 green. Markers 5.2.5 → 5.2.6 + re-stamp (223 files).

- [x] **God-file split.** `views/mushafReader.js` 1058 → 715 lines:
      bookmarks+folders → `views/mushafBookmarks.js`, Khatma
      tracker+plan form → `views/khatma.js`, ayah-study modal →
      `views/ayahStudy.js`. Each move render-verified byte-identical
      against the original before deletion; the facade re-exports keep
      all 10+ importers and 4 test files untouched. Test:
      `tests/mushaf-structure.test.js` (4: size cap, import allowlist,
      no back-edges, facade resolution).
- [x] **B12.** Stale folder filter corrects read-only at render (no more
      mid-render write-back).
- [x] **B11.** `mushaf-toggle-bookmark` + `practice-this-ayah` clamp
      dataset values at the handler edge (canonical strings keep stored
      shape identical); `open-in-study`/`ayah-share` already clamped,
      `copy-ayah` is a text sink (safe as-is).
- [ ] Still open: UX-1/UX-7/UX-8, features/ strangler (deliberately
      deferred — moves without re-exports would churn all importers).

# V5.2.5 — ONE CONSOLE, BLUEPRINT E STEP 1 (2026-09-07)

# `npm run check`: eslint 0, 968/968 green, prettier clean.

# `npm run e2e`: 3/3 green. Markers 5.2.4 → 5.2.5 + re-stamp (220 files).

- [x] **UX-5 console triplication.** New `js/ui/recitationConsole.js`
      (snapshot + 13 chips + echo banner, precached): Mushaf fullscreen,
      reader immersive, and player-bar consoles render from it with
      per-host classes, zero visual change. `reciterShortLabel` moves
      there too (ends the view→view imports). Player-bar ayah prev/next
      unified to mushaf order (was the LTR odd one out). Test:
      `tests/recitation-console.test.js` (6).
- [ ] Still open: B11/B12, UX-1/UX-7/UX-8, Blueprint E step 2 (mushaf
      splits), features/ strangler.

# V5.2.4 — DECLARATIVE CHANGE/INPUT WIRING, BLUEPRINT D (2026-09-07)

# `npm run check`: eslint 0, 962/962 green, prettier clean.

# `npm run e2e`: 3/3 green. Markers 5.2.3 → 5.2.4 + re-stamp.

- [x] **Blueprint D.** `app/events.js` 966 → 778 lines: the change/input
      `if/else` chains are `changeRegistry` (27) + `inputRegistry` (10),
      assembled from feature-owned `{ sel, run }` arrays (audio, content,
      system, worship, location, items, quran, navigation, zakat), first
      match wins, same rejection boundary as clicks (file-import async
      paths included — previously unhandled). `events.js` keeps no
      feature knowledge beyond the two app-wide file inputs.
      `tests/event-registries.test.js` (7): completeness counts,
      selector uniqueness, first-match order, round-trips
      (prayer-method, home-panel-toggle, fontScale), throwing-run
      boundary. Zero behavior change by construction.
- [ ] Still open: B11/B12, UX-1/UX-5/UX-7/UX-8, Blueprint E (console +
      mushaf splits), features/ strangler.

# V5.2.3 — SWR, LATCHES, PORTS, CHROME HONESTY (2026-09-07)

# `npm run check`: eslint 0, 955/955 green, prettier clean.

# `npm run e2e`: 3/3 green. Markers 5.2.2 → 5.2.3 + re-stamp (the

# version-stamp gate caught these very changes mid-flight, as designed).

- [x] **B6 SWR recency.** `sw.js#staleWhileRevalidate`: recency bump
      serialized behind revalidation via `bumpRecency()` (no new unit
      surface — SW has no Node harness; syntax + lint + review).
      `tests/v4.3-fixes.test.js` now pins the new chain, not the old one.
- [x] **B9 meta latch.** `app/lazyData.js#fetchQuranMetaShared`: reader,
      mushaf, and ayah-study modal share one meta promise (late joiners
      wait; failures flag + toast instead of a silent empty modal).
- [x] **B10 trigger ports.** `app/triggers.js#sendTriggerPlan`: first
      reply wins, port closes, orphans reaped after 10s. Test:
      `tests/trigger-plan.test.js` (2).
- [x] **UX-2 names.** Recent-adhkar panel takes the Settings name
      ("Recently read"); the dead `home.continueReading` key is deleted
      in both languages (parity gate green).
- [x] **UX-3 icons.** Home quick-actions use prayer-rug/compass like the
      corrected rail.
- [x] **UX-4 arrows.** Hadith pager, both in-view back links, and the
      prayer month modal mirror by UI language (the shell's U7 rule).
      Quranic-sequence chevrons (surah/ayah order) stay RTL-book
      deliberately — chrome mirrors, content order doesn't.
- [x] **UX-6 dead row.** The calendar sheet's self-link is now
      `calendar-goto-fasting`: closes the sheet, scrolls to
      `#calendar-fasting` (the existing settings section landing pattern). New `data-action`
      resolves (dead-action gate green).
- [x] **UX-9 H1.** Home hero H1 is the app name; the tagline is a styled
      paragraph (`.home-hero__tagline`, `--fs-base` token).
- [ ] Still open: B11/B12, UX-1/UX-5/UX-7/UX-8, Blueprint D (event
      registries), Blueprint E (console + mushaf splits), features/
      strangler.

# Status update 2026-09-04: all items fixed except U5 (needs a real device).

# `npm test`: 813/813 green after fixes. eslint/prettier not runnable here

# (dev deps not installed); edits follow existing style. Re-run `npm run check` on a dev machine.

# PLAYER AUDIT + FIXES (v5.2.1, 2026-09-04)

# Report: "player broken, fullscreen and outside". Verified live in headless

# Chromium (Playwright, app served over HTTP): engine advances correctly

# (Al-Falaq 5/5 files, An-Nas console live), CDN healthy (206), zero JS errors.

# Two real defects found and fixed, both re-verified live, suite 845/845 green.

#

- [x] **P1 — "X / 0" counter everywhere.** The boot mirror (`app/boot.js`
      `onAyahChange`) dropped the engine's total/end, so the reader console AND
      the fullscreen glass bar (`mushaf-fs-controls__ayah`) read "1 / 0".
      FIXED: mirror now carries total + end. Live-verified: "1 / 7", "2 / 4", "1 / 6".
- [x] **P2 — console chips tapped the wrong action.** `.player-bar__chip::after`
      (44px hit-expansion) had no `position: relative` on its parent, so every
      chip's invisible hit box anchored to the bar and stacked over its neighbors
      (e.g. tapping Repeat toggled Sleep). FIXED: one-line `position: relative`
      (`assets/css/components.css:1447`). Live-verified: repeat→×3, echo toggle,
      stop unmounts the bar, zero errors.
- [x] Checked healthy, no change: engine advance/surah scoping, fullscreen
      enter/exit (idle auto-fade is by design; pointer activity wakes controls),
      reader immersive bar, Audio view (60 rows), one-voice stops, buffering/error
      toasts, offline-first resolution order in `services/player.js`.

# FEATURE AUDIT + IMPLEMENTATIONS (v5.2.0, 2026-09-04)

# `npm test`: 828/828 green (813 + 15 new). New domain modules are in the SW

# precache list (sw.js APP_SHELL) per the precache coverage gate.

#

# PART 2 (same day): About feature guide, hadith bookmarks, reminder presets,

# echo mode, ambient display, language plumbing. Suite: 845+/845 green.

Source: full audit of code + data + live web verification (sunnah.com) + `npm test` (813/813 green).
Priority order: 🔴 critical → 🟠 moderate → 🟡 minor/polish. Check off with `[x]` when fixed + re-verified.

## 🔴 Critical (fix before any release claim)

- [x] **T1 — Wrong hadith number on tawakkul dua (`data/duas.json`)**
      File: `data/duas.json` → `dua-mor-ex-002` ("Allahumma Anta Rabbi… alayka tawakkaltu…").
      Claims `Sunan Abi Dawud 5050`, but Abu Dawud 5050 is the bed-dusting dua
      ("Bismika Rabbi wada'tu janbi…", verified on sunnah.com).
      FIXED: now cites Ibn al-Sunni 'Amal al-Yawm wal-Laylah 57 / al-Tabarani al-Du'a 343,
      narrator Abu al-Darda via Talq ibn Habib, grade Daif ("very weak", Albani Silsilat al-Da'ifa 6420),
      honest virtues text. Documented in `data/SOURCES.md`.
- [x] **T2 — Ayat al-Kursi virtues conflates two hadiths (`data/adhkar.json`)**
      File: `data/adhkar.json` → `adh-mor-001` virtues (EN+AR).
      Text merges Muslim 810 (greatest-ayah dialogue with Ubayy — verified) with the
      "after every prayer → Paradise" narration (Nasa'i/Ibn Hibban) and the
      "before sleeping → no devil till morning" narration (Bukhari 2311 / Hakim),
      attributing the blend to "(al-Hakim, sahih)".
      FIXED: virtues split with separate cites — Muslim 810 / al-Nasa'i 100 (sahih per Albani) /
      Bukhari 2311, EN+AR; reference now Sahih Muslim 810. Same conflation fixed on
      `adh-eve-001` (dropped Hakim cite, now Muslim 810 + Bukhari 2311). Consistent with existing `adh-pos-003`.

## 🟠 Moderate (attribution / grading honesty)

- [x] **T3 — Tirmidhi 3391 wording/citation mismatch**
      Files: `data/adhkar.json` → `adh-mor-023` (morning …النُّشُورُ, cites Tirmidhi 3391);
      `adh-eve-014` (evening …الْمَصِيرُ, cites Tirmidhi 3391);
      `data/duas.json` → `dua-mor-ex-001`, `glm-topical-me-001/002`, `glm-jum-023`.
      Verified on sunnah.com: Tirmidhi 3391 morning ends وَإِلَيْكَ الْمَصِيرُ, evening ends
      وَإِلَيْكَ النُّشُورُ — the app uses the Hisn al-Muslim/Abu Dawud convention (morning=النشور).
      Both wordings are authentically attested, but the citation is imprecise.
      FIXED: all six items now cite "Sunan Abi Dawud; Jami' at-Tirmidhi (3391)" with a notes field
      explaining the wording direction; dropped the unverifiable "Muslim 2799" claim on
      adh-mor-023/adh-eve-014. Source: https://sunnah.com/tirmidhi:3391
- [x] **T4 — 99 Names list hides Tirmidhi 3507 weakness (`data/asma.json`)**
      File: `data/asma.json` metadata claims "authentic 99 Names … (Tirmidhi 3507)".
      The 3507 name-enumeration hadith is graded gharib/da'if by Tirmidhi himself and many scholars.
      Per-item `reference.url`/`notes` point to blogs (`myislam.org`, Yaqeen article URL in a hadith field).
      FIXED: metadata source + category description state the gharib grading (EN+AR); all 23 blog
      `url` fields moved into "Further reading" notes; 99 "Source:" labels renamed "Further reading".
- [x] **T5 — Ambiguous cross-reference (`data/quranic.json`)**
      File: `data/quranic.json` → `quranic-002` notes: "Also reported: Quran 23."
      The dua is Al-A'raf 7:23; "Quran 23" reads as surah 23.
      FIXED: notes now "Qur'an 7:23".
- [x] **S1 — `h()` HTML sink has zero callers today but no guard (`js/core/utils.js:214`)**
      `h()` supports `el.innerHTML = value` via `{html: …}`; grep confirms no current callers (good),
      but any future caller passing user/backup content = stored XSS.
      FIXED: `html` branch deleted, replaced with a comment forbidding re-adding it without a
      sanitizer + contract test.
- [x] **S2 — Static `index.html` file-notice uses `innerHTML` (`index.html:128`)**
      Self-contained static string (no user input) → not exploitable today, but it is the one
      unsanitized `innerHTML` assignment outside the escaped render pipeline.
      FIXED: annotated as static-only with a never-interpolate-without-escaping comment.

## 🟡 Minor / UX / resilience (polish, still actionable)

- [x] **U1 — Sub-44px touch targets in Manage stepper (`assets/css/cards.css:2759-2801`)**
      `.manage-seg__btn` (44×36) and `.manage-seg__value input` (52×36) fail the 44px-height rule
      the app itself gates elsewhere (`--touch-target: 44px`, `variables.css:185`).
      FIXED: both raised to `min-height: var(--touch-target)`.
- [x] **U2 — Sub-44px leftovers (`assets/css/quran.css:205` 36px; `cards.css:1540` 34px; `cards.css:1856` 40px; `cards.css:1811` 40px; `quran.css:1404` 40px tab)**
      Each has an explanatory comment, but they are still <44px exact-size controls.
      FIXED: `.tafsir-tab` (quran.css) + `.fast-dot` (cards.css) got `::after` hit-area expansion
      to 44px (documented .chip pattern). No change needed for `.ayah-card__badge`, `.hadith-card__number`
      (non-interactive badges, not touch targets) and `.event-row` (plain div, not clickable: calendar.js:72,284).
- [x] **U3 — 12px type below body floor (`assets/css/cards.css:1296`, `accessibility.css:183`)**
      12px is the gated floor for secondary text — acceptable — but verify tashkeel legibility
      at 12px in Amiri on 390px viewports; if the denominator/complement carries diacritics, bump to 13px.
      VERIFIED no change: cards.css:1296 is the focus-counter denominator (tabular numerals, no Arabic),
      accessibility.css:183 is a ✓ glyph. Neither carries tashkeel.
- [x] **U4 — Hardcoded EN fallbacks to sweep (`js/` grep `toLocaleString`, countdown units)**
      v4.1 localized most; do a final grep for raw "AM/PM", month names, and unit strings in
      `js/views/ramadan.js`, `js/views/prayer.js`, `js/domain/ramadan.js` and route through `t()`.
      VERIFIED no change: all `toLocaleDateString`/`toLocaleString` call sites already branch on
      `lang` (e.g. prayer.js:136-148, ramadan.js:271, calendar.js:72-74); no raw AM/PM or month names found.
- [x] **U5 — Real-browser pass (was: needs a real device; now: headless Chromium)**
      Pinch-zoom vs swipe-turn arbitration + wake-lock re-arm + 503-offline Retry on mushaf pages
      are all implemented; re-verify on a real device after T1–T5 edits since data edits touch the same views.
      DONE round-2b via headless Chromium (Playwright-bundled shell present on
      the machine; temporary harness, removed after the run — recreate with
      playwright-core + `python3 -m http.server`): all 9 routes render with
      ZERO console errors; counter-tap re-renders; settings TOC scrolls
      (scrollY 328); offline quran serves 107KB from SW cache (no blank, no
      skeleton-stuck); AR toggle sets dir=rtl lang=ar; back chevron mirrors
      (chevronRight in RTL, verified unit-level with seeded navBackStack);
      ambient shows the honest locationNeeded empty state + exit (no fake
      countdown without location); drawer/fs taps crash-free.
      STILL device-only (no headless equivalent): pinch-vs-swipe arbitration,
      wake-lock re-arm, haptics, adhan audio, compass sensor.
- [x] **U6 — Docs: stamp this audit**
      Append the verdict line to README release notes or `docs/` (e.g. "Inquisitor audit 2026-09-04:
      813 tests green; T1–T5 fixed; U1–U2 expanded to 44px") so the next audit starts from evidence.
      DONE: corrections log appended to `data/SOURCES.md` ("2026-09 independent audit corrections").

## Verified-clean (do NOT "fix")

- Qur'an corpus: `data/quran/` ↔ `quran-meta` verse counts gated by tests. No change.
  (2026-12-25: the first clause of this bullet was false and is removed. The corpus
  does not byte-match Tanzil: 0 of the first 266 verses are identical to Tanzil's
  Uthmani text, and they agree only after the marks are stripped. The text is the
  KFGQPC/QPC Hafs Uthmani text; the provenance is recorded in `data/SOURCES.md`
  under "Qur'an text".)
- Sayyid al-Istighfar (Bukhari 6306), Rabbana atina refs (notes Bukhari 4522 / Muslim 2690),
  Muslim 810 greatest-ayah wording: verified correct. No change.
- Render pipeline: `js/ui/card.js`, hadith/quran/focus views escape all content via `escapeHTML`;
  Arabic nodes carry `lang="ar" dir="rtl"`; restore path enforces PERSISTED_KEYS allowlist
  (`js/core/state/restore.js:96`); custom reciter servers http(s)-validated
  (`js/core/config/sanitize.js:287`); no API keys/secrets in repo; network limited to recitation CDN +
  on-demand tafsir + no analytics. No change.
- `npm test`: 813/813 green at audit time. Re-run after every fix (`npm run check`).

---

# Feature-request audit (2026-09-04) — what was claimed missing vs. reality

Most "missing" items already exist (verified by grep + test run). Only the
genuinely-missing, web-feasible items were built (A–D below, all tested).

## Already implemented — no work needed

- Qur'an: true fullscreen + reader immersive mode, wake lock (`js/app/fullscreen.js`),
  landscape two-page spread (`services/mushaf.js`), swipe page turns + pinch zoom
  (`app/events.js`), ayah-range playback with per-ayah repeat (`services/surahPlayback.js`
  `start({from,to,repeat})`, `REPEAT_CYCLE`), audio sleep timer, tajweed engine +
  drill, word study (POS/i'rab/verb-form/root), roots browser, tafsir tabs,
  paper themes, full-text search, reciter catalog + offline per-surah downloads
  with storage indicator (`views/audioManager.js`, `views/settings.js`).
- Prayer: 7-method astronomy, Qibla+WMM2025 compass, prayer log, sunnah tracker
  (`domain/sunnah.js`: duha/witr/tahajjud/rawatib), qada' backlog (`domain/qada.js`),
  traveler mode, multiple saved location profiles, custom adhan import,
  suhoor/iftar alerts, "Open in Maps" nearby-mosque link (`views/prayer.js:446`),
  PWA shortcuts (Qur'an/Morning/Evening/Tasbih in `manifest.json`).
- Adhkar: focus mode with auto-advance, haptics + tick sound + ripple, tasbih
  counter, favorites/collections/notes, mood browsing, dua journal
  (`domain/duaJournal.js`), sadaqah log (`domain/worship.js`), Zakat al-Fitr
  (`domain/zakat.js` `computeFitr`), Jumu'ah dua content in library.
- Hifz: SRS engine with struggled→1-day ladder, cloze word/ayah modes, due
  tracking, mutashabihat drill view (`views/mutashabihat.js`), multi-profile
  records (`initial.js:238`), khatma planner with on-track projection
  (`domain/khatma.js`), certificates, plan export/import (`domain/planExport.js`).
- Settings already carried `quranTranslationB` + `tasbihMilestone` keys with
  sanitizers but no UI — wired up by A and B below.

## Implemented 2026-09-04 (all with tests, 828/828 green)

- [x] **A — Translation-compare view.** `quranTranslationB` was a dead setting;
      now a "Compare translation" picker in Settings + second-translation line
      under each ayah in the classic reader (own dir/lang/edition label, CSS
      `ayah-card__translation--compare`). Files: `domain/translationCompare.js`,
      `app/quranData.js` (`ensureTranslationBDoc`, single-flight, silent-fail),
      `app/lazyData.js` hook, `views/quran.js`, `views/settings.js`,
      `assets/css/quran.css`, i18n `settings.compare*`, `tests/translationCompare.test.js`.
- [x] **B — Tasbih milestone ping.** `tasbihMilestone` was a dead setting; now
      every Nth tap gives a stronger buzz + higher tick (skipped on cycle-complete
      taps), with Off/10/25/33/50/100 chips in Settings → Counting feedback.
      Files: `domain/celebrate.js` (`milestoneHit`), `services/tasbih.js`,
      `views/settings.js`, i18n `settings.milestone*`, `tests/milestone.test.js`.
- [x] **C — Prayer-times .ics export.** "Export today's times (.ics)" row in the
      Prayer ⋯ menu → downloads a floating-local-time calendar file (15-min events,
      polar fallbacks excluded, midnight-wrap correct). Files:
      `domain/prayerExport.js`, `app/handlers/viewMenus.js` (`prayer-export-ics`),
      `views/viewSheets.js`, i18n `prayer.sheet.exportIcs`/`prayer.exportedIcs`,
      `tests/prayerExport.test.js`.
- [x] **D — Full-day prayer timeline.** Strip above the times list: six dots
      (next prayer filled) + moving "now" line, `dir=ltr` like a clock face,
      `role=img` with localized label; rows stay canonical. Files:
      `domain/prayerTimeline.js`, `views/prayer.js`, `assets/css/cards.css`,
      i18n `prayer.timelineLabel`, `tests/prayerTimeline.test.js`.

## External test report, part 5 (2026-09-06)

- "Save to queue" totally broken — confirmed + fixed: `playlist-save-range`
  read `.closest` off the dispatcher's SECOND arg (the Event), not the
  element (third), so it silently bailed before dispatching. Only handler in
  the tree with that shape (sweep-verified). Pure core extracted as
  `resolveRangeSave` with unit tests; queues are playable end to end now.

## External test report, part 4 (2026-09-06)

- 2e tap-layering note confirmed real but by design: verse words always
  resolve to word-taps (v4.6.0 tajweed answers), so the ﴿n﴾ marker glyph is
  the only pointer path to the ayah detail (keyboard path already works via
  the ayah's own tab stop; the word panel's Tafsir button reaches the same
  modal in two labeled taps). Fix: invisible hitbox expansion on the marker
  (paper untouched) so the 12px glyph taps like 30px+.
- Stale tally items (setup gate, titles, cross-surah, tap overlap) are all
  fixed on current branch — agent needs a fresh zip.

## External test report, part 3 (2026-09-06)

- 1e re-verified on current branch: the truncation fix holds (regression
  test mirrors the exact 1:6→2:2 and 284→3:3 cases). The agent's FAIL came
  from the pre-fix zip — no code change needed beyond 4e62c1c.
- 1h doc note confirmed: word data preloads on surah open (wordByWordStudy
  default), so transliteration usually precedes any tap. Test-plan wording
  corrected; behavior kept (nicer UX, tap fallback intact).
- 1i stolen tap: fixed at the root class — ayah/hadith cards now carry
  scroll margins clearing the sticky topbar + fixed nav/playerbar, so no
  programmatic scroll can park tappable content under chrome.

## External test report, part 2 (2026-09-06)

- Cross-surah truncation confirmed + fixed: the end surah's ayah leaked
  into the starting surah's bound (1:6→2:2 played only 1:6). `start()` now
  resolves the cross-surah stop first and always plays the starting surah
  through; regression test mirrors the reported case exactly.
- Console matrix, mid-recitation voice switch, and compare mode all PASS
  per the external run (real execution, CDN blocked by sandbox egress).

## External test report, part 1 (2026-09-06)

- Setup gate failure was real: prettier flagged `docs/ADD-LANGUAGE.md` +
  `README.md`, aborting `npm run check` before tests. Fixed (both
  formatted); gates re-verified end to end.
- Missing tab titles confirmed: `title.mutashabihat/journal/certificate/
garden/kids` absent EN+AR → fallback-to-Home titles. Added both languages.
- Verse pause button (user note): the verse console genuinely had stop but
  no pause. Added engine `pause()/resume()` (freeze in place, echo-safe,
  played-through replays fresh), pause buttons on all three consoles, and
  lock-screen play/pause (verse toggle, else full-surah toggle).

## Missing-rail diagnosis (2026-09-06, user screenshot)

- The vanished desktop rail was persisted kids mode (`body.is-kids` hides
  `#bottomnav` on every route) while the exit hold was undiscoverable.
- Fixes: hold-progress fill + keyboard hold already shipped; added a
  tap-counter that toasts the hold instructions after 3 plain taps, and
  zeroed the desktop rail margin under `is-kids`. Verified the rail
  element, its render path, and every other `display:none` in layout.css —
  no other route-independent hider exists.

## Reader header rebuild (2026-09-06, user screenshots)

- One-row top bar (back + Mushaf/Reciters/immersive grouped end, never
  stacked); centered surah identity with eyebrow, Arabic hero, deduped
  English name ("Al-Baqarah — Al-Baqarah" is gone); slim recitation toolbar
  (Recite/Range/Follow — voice+compare live in the console only).
- Note: the floating dark countdown card in the screenshots is not app UI
  (no such string/markup in the tree) — an OS-level overlay in the capture.

## Independent audit round (2026-09-05, three read-only passes + verification)

Three parallel audits (shell/router/persist, prayer/worship, library/cards/habits)
returned ~30 code-verified findings; each was re-verified in-session before
fixing. Full suite 916/916 green + eslint/prettier clean after fixes.

### Fixed P0 (broken)

- Scheduler hardening (`services/notifications.js`): a corrupt reminder time
  threw inside the 30s tick and killed every prayer/Ramadan/zakat/fasting
  alert — `shouldFire` now degrades to false, never throws.
- Tasbih target healing (`services/tasbih.js`): the passed-in effective
  target wins over the stale stored one (manage stepper 3→10 completed at 3).
- Focus-vs-lens (`app/focusRuntime.js`): arrows/auto-advance walk the manage
  lens (hidden skipped, custom order) instead of stranding on hidden ids.

### Fixed P1 (wrong behavior)

- Journal tab param (`app/handlers/navigation.js`): `data-query` pairs now
  forward (Reflections tab works by tap, not just middle-click).
- Back/pop staleness (`app/renderer.js`, `core/router.js`): same-hash `go()`
  no longer arms the pop flag; same-view traversals consume it; scroll keys
  include page/q/tab; mobile drawer closes on any NAVIGATE.
- Month DST (`domain/prayerExport.js`): per-day UTC offsets (was 1st-of-month
  for all days); regression test spans a real DST boundary.
- Calendar today (`views/calendar.js`): start-of-day comparison — today's
  event no longer vanishes at 00:00:01.
- Alert dedup (`services/notifications.js`): reminders/notes/prayer alerts
  use the persisted day-dedup (reload in the catch-up window no longer
  double-fires a full-volume adhan).
- TTS race (`services/speech.js`): generation token — rapid Listen A→B no
  longer wipes the new session's state.
- By-heart leaks (`ui/card.js`, `views/focus.js`): transliteration hidden and
  listening parked in recall mode (translation stays as the prompt).
- Section reset + collection counts + search honesty (target/lens/count fixes).

### Fixed P2 + hygiene

- Ramadan backfill (past days tappable), fitr floor (no phantom person),
  journal export local dates, qibla uncorrected-magnetic hint, lens
  per-key fallback, mushafBookmark restore clamp, dead `immersiveReader`
  twin removed, tasbih stepper ceiling, polar-fallback skip in tab alerts.
- Kids exit: hold-progress fill (stepped, motion-contract-safe), keyboard
  hold (Enter/Space), `body.is-kids` rail-margin fix — the "vanished
  sidebar" was persisted kids mode hiding the rail, plus a leftover margin.
- Deliberately NOT changed: forward-vs-back disambiguation (no reliable
  signal), `quranWords` restore sanitizer (unreachable but harmless),
  polar engine math (upstream of the app), shake-to-count (needs a device).

## Scoped follow-ups (verified missing, NOT built — need data/view/routes work)

- [x] Tafsir compare (second source column under the active tab; `settings.tafsirCompareB`,
      bundled + cached-remote only — remote fetch stays on the primary tab's download flow).
- [x] Grammar-flashcard drill UI — done (see above).
- [x] Listen-and-repeat mode, reciter A/B compare, A–B range loop ×N
      (engine `loop`/`loopsLeft`, range-picker loop select, console loop chips).
- [x] Cross-surah playback ranges: engine `stopAt` (rolls + clamps, implied
      listen mode, junk ignored), end-surah picker in the range modal.
- [x] Grammar-flashcard drill on the bundled morphology (`domain/grammarDrill.js`,
      10-card self-graded rounds in the Roots view, ephemeral session).
- [x] Hadith memorization reusing the hifz SRS ladder (key-agnostic domain twins,
      per-card memorize mode with reveal + Recalled/Struggled, persisted records).
- [x] Verse speed control (0.5–2×, live, persisted `audio.verseRate`) + lock-screen
      Media Session controls (prev/next ayah or surah + metadata, `services/mediaSession.js`).
- [x] Hifz test modes: first-word prompt (free opening word) + translation-matching
      MCQ with score (`HIFZ_TEST/MCQ_NEW/MCQ_PICK`, `buildMcqOptions`).
- [x] Long-press ayah quick actions (550ms hold → recite/copy/tafsir/range sheet;
      release-click suppressed, scrolls unaffected).
- [x] Elderly one-tap mode (`body.is-elder` XL type + 52px targets, one-time
      font/high-contrast bump, toggle in Settings → Accessibility).
- [x] Recitation queues (playlists): persisted named `[{surah,from,to}]` lists, engine
      queue advance with junk-skipping + prefetch, Audio-view panel, save-from-range,
      queue position in all consoles, toggle-play. (`state.playlists`, `PLAYLIST_*`.)
- [x] Reading session timer: wall-clock in Qur'an/Mushaf banks into
      `dailyHistory[key].readingSec` (nav/tab-hide/pagehide flush), Statistics
      "Reading today" card. (Also fixed `STATISTICS_RECORD` wiping sibling day keys.)
- [x] Time-of-day adhan volume schedule: day volume + quiet-hours window at its own
      volume (`effectiveAdhanVolume`, wraps midnight), applied to adhan + tones;
      OS notification sound stays system-controlled (documented in UI).
- [x] Long-press ayah quick actions — superseded (stale duplicate): shipped above as the 550ms hold sheet.
- [ ] Uthmani vs IndoPak script toggle; multiple qira'at text (data project).
- [x] Hadith bookmarks + personal notes (`hadithNotes`, per-card note button + note
      display + modal editor, persisted + restore-sanitized, capped).
- [x] Hadith memorization — done (see above).
- [x] Adhkar-by-heart mode: category-level hide-and-recall with per-card Reveal +
      Recalled/Struggled on the shared ladder (`byHeartRecords`, ephemeral session).
- [x] Verse transliteration line in the classic reader (joined from the bundled
      per-word romanization behind the existing toggle; Mushaf paper untouched).
- [x] Monthly prayer timetable: modal table with month nav, month .ics download,
      print-only-timetable stylesheet.
- [x] Jumu'ah (Surah Al-Kahf) + daily-verse OS notification presets — shipped (one-tap `add-preset` on the existing scheduler); v5.2.28 adds first-class Settings toggles on the same scheduler.
- [ ] Shake-to-count (needs DeviceMotion permission UX + flakiness handling).
- [ ] Contextual home-panel reorder; time-of-day reading insight from local stats.
- [x] Kids' mode: Kids home route (Al-Fatiha + surahs 93–114 tiles, tasbih door,
      star per naturally finished listen, hold-2s-to-exit back home with mode off,
      bottom nav hidden, spec row in APP-FLOW.md).
- [x] App-wide second profile: named family profiles with own favorites/counters/
      statistics/history (settings stay device-global), Settings panel + home hero
      chip, stash pattern mirroring hifz profiles.
- [x] Contextual home-panel reorder: saved order + per-panel hides (Settings →
      Content), stale ids degrade to book order.
- [x] Weekly shareable summary: last-7-days recitations/active-days/reading/streak
      as localized text via Web Share / clipboard (same helpers the view renders).
- [ ] Auto-silence/DND during prayer: NOT feasible on the web (no browser DND API) —
      document as native-wrapper-only.
- [ ] Cross-device sync: needs a transport; explicitly out of scope for zero-server.
- [x] Recitation playlists/queue — superseded (stale duplicate): shipped above (`state.playlists`, engine queue advance, Audio-view panel).
- [x] Monthly prayer timetable export/print — superseded (stale duplicate): shipped above (month modal + .ics + print CSS).
- [x] Elderly/low-vision one-tap mode — superseded (stale duplicate): shipped above (`body.is-elder`, Settings toggle).
- [x] Verse transliteration line under the Arabic in the classic reader — superseded (stale duplicate): shipped above (bundled per-word romanization behind the toggle).

## Implemented 2026-09-04, part 2 (all tested)

- [x] **About → feature guide.** New "Feature guide — tap to open" panel on the
      About page: 12 tappable rows (Mushaf, Qur'an, Ahadeeth, Library, Prayer,
      Qibla, Tasbih, Ramadan, Zakat, Journal, Calendar, Statistics), each with a
      one-line helper and a deep link (existing `navigate` action only — no new
      handlers). Files: `views/about.js`, `assets/css/cards.css` (44px rows, RTL
      chevron flip), 16 i18n keys EN+AR (`about.guide*`, `about.gd.*`).
- [x] **Hadith bookmarks.** Bookmark toggle on every hadith card (4th action
      beside copy/share/listen), "Bookmarked" filter chip with live count in the
      book reader, persisted `hadithBookmarks` (`<bookId>:<n>` keys, allowlist
      sanitizer, 1000-cap). Files: `core/state/{initial,actions,reducer,restore}.js`,
      `views/hadith.js`, `app/handlers/items.js` (`hadith-bookmark`), 6 i18n keys
      EN+AR, `tests/hadithBookmarks.test.js`.
- [x] **Reminder presets.** One-tap "Friday: Surah Al-Kahf" (recurring Friday
      calendar note via interval:7 anchored on a Friday, fires as OS notification)
      and "Daily verse" (morning reminder deep-linking home) in Settings →
      Notifications; idempotent with already-added toast. Files:
      `domain/reminderPresets.js`, `app/handlers/system.js` (`add-preset`),
      `views/settings.js`, 9 i18n keys EN+AR, `tests/reminderPresets.test.js`.
- [x] **Listen-and-repeat (echo) mode.** Recitation-console chip: after each
      ayah holds 8s silence for recite-back, then advances; "Your turn" banner;
      skip/stop/mode-off/repeat-change cancel pending pauses (token+key guarded,
      no stale advance); ends cleanly at last ayah. Files:
      `services/surahPlayback.js`, `views/playerBar.js`, `app/handlers/quranAudio.js`
      (`recite-echo-toggle`), `app/boot.js` mirror, 5 i18n keys EN+AR, CSS banner,
      5 new engine tests in `tests/surahPlayback.test.js`.
- [x] **Ambient nightstand display.** New `#/ambient` route: giant next-prayer
      countdown (tested `nextPrayerCountdown()`), place + date, chrome hidden via
      `body.is-ambient` (same contract as mushaf fullscreen), wake lock while open
      (separate handle + route lifecycle + tab-return re-arm), exit button, entry
      in Prayer ⋯ menu. Files: `views/ambient.js`, `app/renderer.js`,
      `app/stateSub.js`, `app/fullscreen.js`, `assets/css/{layout,cards}.css`,
      `views/viewSheets.js`, 4 i18n keys EN+AR.
- [x] **Language plumbing.** `LANGUAGE_LABELS` + `languageLabel()` registry
      (Settings switcher no longer hardcodes two languages), `docs/ADD-LANGUAGE.md`
      recipe (copy dict → translate values → register → sanitizer allowlist →
      parity gate → native-speaker review), with suggested order Urdu → Bengali →
      Turkish → French → Indonesian.

## Arabic-content backlog (measured 2026-09-04, NOT translated)

UI chrome is fully bilingual (parity-gated). Library _content_ gaps — items
missing the Arabic side (English fallback shows instead). counts = items:

- `duas.json` (527): missing AR meaning 393 · AR virtues 419 · translit 213
- `adhkar.json` (168): missing AR meaning 52 · AR virtues 49 · translit 2
- `asma.json` (99): AR virtues 99 (names themselves are Arabic + transliterated)
- `daily-sunnah.json` (69): AR meaning 21 · AR virtues 46
- `pdf-duas.json` (75): AR meaning 32 · AR virtues 28
- `prophet-duas.json` (59): AR meaning 28 · AR virtues 28
- `reflections.json` (68): AR meaning 20 · AR virtues 20
- `special-days.json` (24): AR meaning 24 · AR virtues 24
- `quranic.json` (103): complete.

Deliberately unfilled by automation: these are religious meanings, not UI
strings — machine-filling them would violate the "never paraphrase a sacred
text" rule. Needs qualified human translators, file by file. Note the Arabic
_matn itself is always present_; English mode already shows matn + EN meaning.

---

# Digital Inquisitor audit, round 2 (v5.1.0 post-refactor, 2026-09-04)

Method: zero-memorization web verification (quran.com, sunnah.com) for every
text below; static read-only code audit (no live browser available — Phase 4
journeys verified against code + test gates, not pixels); full suite
845/845 green + `npm run lint` clean after the v5.2 refactor
(slices/ + config/ split, SW precache completion). No destructive input
testing performed. Prior findings T1–T5, S1–S2, U1–U6 NOT repeated here.
Priority order: 🔴 critical → 🟠 moderate → 🟡 minor. Check off with `[x]`.

## Verdict: 🌿 Jannah (minor polish only)

No critical theological errors, no reachable XSS/RCE, no data exfiltration,
offline-first honesty holds. One must-fix attribution error (T6), one
defense-in-depth hardening (S3), and minor/moderate UX polish (U7–U15).

## 🔴 Critical

None. Quran corpus samples (Al-Fatiha, 2:255, 114:1) match quran.com
Uthmani script word-for-word; Bukhari #1 matches sunnah.com with full isnad;
Quran-extracted adhkar graded `Quran` with verbatim notes; grades honest
(`Daif`/`Unknown` labeled, never inflated).

## 🟠 Moderate (fix before release claim)

- [x] **T6 — Wrong narrator on morning dua (`data/adhkar.json` → `adh-mor-010`)**
      Claims narrator "Abu Hurayrah", Sahih Muslim 2723. Verified on sunnah.com:
      Muslim 2723a is narrated by **Abdullah ibn Mas'ud** (عَنْ عَبْدِ اللَّهِ بْنِ
      مَسْعُودٍ; evening wording أَمْسَيْنَا, morning counterpart 2723b أصبحنا of
      the same narration). The Arabic matn itself is correct — only the narrator
      name + notes ("taught Abu Hurayrah") are wrong.
      FIXED: `adh-mor-010` + evening twin `adh-eve-010` (same error) now name
      Abdullah ibn Mas'ud, cite "Sahih Muslim; Sunan Abi Dawud" 2723; 5071
      (Abu Dawud 5071 verified same narrator, sahih per Albani), virtues
      rewritten to the verified wording (EN+AR). Logged in `data/SOURCES.md`.
      Source: https://sunnah.com/muslim:2723
- [x] **S3 — `__proto__` pollution via crafted backup import (defense in depth)**
      `SAFE_ID_RE = /^[A-Za-z0-9_-]{1,64}$/` **accepts `__proto__`**, so
      `out["__proto__"] = …` assignments pollute: `js/core/config/sanitize.js`
      `cleanFlags/cleanTargets/cleanOrders/cleanItemOverrides/cleanMetaOverrides/
cleanAddedItems/cleanAddedCategories/cleanFieldToggles` (+ `cleanHadithPrefs`
      flag maps), `js/core/state/restore.js:103,226,231,235` (`asObject`
      passthroughs: tajweedPracticeStats.byRule, quranWords, tasbih, ramadanLog,
      dailyChecklist), `restore.js:127-134` `hifzProfileStore`, `restore.js:276`
      `counters`, `restore.js:375` `statistics.favoriteCategories`,
      `js/core/schema.js:201-210` `normalizeCustomContentMap`.
      Reachability: crafted backup file / hand-edited localStorage imported by
      the victim (self-import only — no remote vector, no XSS sink reached;
      stored XSS boundary itself holds: `escapeHTML` + PERSISTED_KEYS allowlist
  - http(s) server validation all verified intact).
    FIXED: shared `isSafeKey()` + `cleanObject()` in `js/core/utils.js`,
    applied at every sink above AND the downstream index sinks
    (`app/net.js` buildItemIndex/documents, `domain/contentLens.js`
    lensLibrary) plus `sanitizeUserItem/Category` ids; hostile regression
    suite `tests/protoGuard.test.js` (7 tests). Full suite 852/852 green.
- [x] **U12 — `#/ambient` route missing from the navigation spec
      (`docs/APP-FLOW.md`)**
      29 routes specified; `VIEWS` has 30 — AMBIENT (v5.2.0, `views/ambient.js`,
      `renderer.js` `is-ambient`) has no spec row/back path, violating the
      "new routes are added to that file BEFORE the view" rule.
      FIXED: §2.1 now lists 30 routes with the ambient row (Prayer ⋯ menu entry,
      exit ✕ → prayer) and §5 gained the ambient column (chrome hidden, own ✕,
      route-scoped wake lock released on leave).
- [x] **U14 — Settings is one ~30-control scroll (`js/views/settings.js:151-259`)**
      11 panels (10 palettes, 8 shapes, sliders, reciter + 2 translation lists,
      6 card-field toggles, notifications, data). No memorization forced, but
      high cognitive load for low-vision/motor-impaired users.
      FIXED: the settings view uses 12 native accordion panels as its single
      navigation surface. The redundant in-page table of contents, its
      handler, CSS, and translation keys were removed; deep links still open
      and focus the requested `settings-sec-*` panel.

## 🟡 Minor (polish)

- [x] **U7 — Topbar back chevron never mirrors in RTL (`js/ui/shell.js:122-124`)**
      Always `chevronLeft`; Mushaf/reader nav already swap correctly.
      FIXED: `isRTL(lang) ? chevronRight : chevronLeft` (`js/ui/shell.js`).
- [x] **U8 — Physical `left/right` in book CSS (`assets/css/quran.css:545-594,943,946`)**
      Likely intentional (fixed physical book), but fragile under RTL.
      FIXED: documented as intentional with `physical: fixed book edges` comments
      (zones are positional screen edges; chevrons inside already swap per RTL;
      corner ornaments exist symmetrically in all four positions).
- [x] **U9 — Missing `lang="ar"` on Arabic nodes (`js/views/tafsirPanel.js:222,404,447`)**
      `dir="rtl"` present but no `lang` (siblings at :153,161,191,252,347 have it).
      FIXED: `lang="ar"` added to the word-study root text and the Mushaf font
      sample (the bismillah sample already had it — no change there).
- [x] **U10 — Small touch targets without 44px expansion**
      `.icon-btn--sm` 36px (`components.css:166-175`, hit via `::after` only —
      helps touch, not sighted aiming); `.chip__x` 36px with NO `::after`
      (`components.css:254-264`); `.tajpick__swatch` 32px, no `::after`, and
      `:focus-visible` removes the outline (`quran.css:2138-2155`); `.qword`
      inline spans with no padding (`quran.css:255-268`); `.quran-window-load`
      sentinel no `min-height` (`quran.css:2078-2085`).
      FIXED: `::after` hit expansion added to `.chip__x`, `.tajpick__swatch`
      (32px dot kept; visible `:focus-visible` ring was already present via
      `--shadow-focus` — kept), vertical-only expansion on `.qword`/`.pu`
      (inline layout untouched, no neighbor-tap stealing), `min-height:
var(--touch-target)` + centering on `.quran-window-load`. `.icon-btn--sm`
      already had the expansion — no change.
- [x] **U11 — Nav landmarks (`js/ui/shell.js:162,178`)**
      `div[aria-label]` (label ignored without role) and `<div
role="navigation">`. FIXED: both are now `<nav>` (class hooks unchanged,
      CSS/test selectors unaffected).
- [x] **U13 — Hadith view has no error branch (`js/views/hadith.js:21,95,248`)**
      Only `skeletonHadithCard` imported — no `loadErrorStateHTML` + Retry like
      quran/mushaf/search/tafsir/audio. FIX: add the error branch if the hadith
      tier is lazy; if the corpus is always local, comment why.
      VERIFIED no change: the finding was inaccurate — both the book grid
      (`indexFailed` → `hadith.loadFailed` + `hadith-retry-index`) and the book
      reader (per-book `errors` → `hadith.loadFailed` + `hadith-retry`, handlers
      in `app/handlers/items.js:303-307`) already render error + Retry. The
      bespoke `indexFailed` flag predates the shared `loadErrorStateHTML`
      helper, which is why the import scan missed it.
- [x] **U15 — Mushaf fullscreen tap zones in the AT tree
      (`js/views/mushafReader.js:293-294`, `quran.css:927-947`)**
      `tabindex="-1"`, transparent, no `aria-label` — pointer-only by design,
      keyboard path via the fs bar. FIX: add `aria-hidden="true"`.
      VERIFIED no change: the parent `.mushaf-fs-taps` already carries
      `aria-hidden="true"`, which hides the whole subtree (both buttons) from
      assistive tech — the finding missed the wrapper.
- [ ] **T7 — `Unknown`-grade review backlog (`data/duas.json`: 178 `Unknown`)**
      Honest labeling (not inflated to Sahih) — kept as backlog, not an error.
      FIX: scholar review pass to confirm-or-grade, file by file; never
      machine-fill (same rule as the Arabic-content backlog above).
      PROGRESS round-2b (2026-09-04, 178 → 98): every item's Arabic was
      content-matched against the bundled hadith corpus (34k docs, tashkeel-
      stripped), then each cited number was verified on sunnah.com and each
      grade taken from sunnah.com (Darussalam/Albani verdicts) — never from
      memory. Resolved 80: ~45 → Sahih (Sahihayn-verbatim or Albani/Darussalam
      Sahih), ~15 → Hasan, ~10 → Daif (incl. 1546/1555/3483/3516/3491/3520/
      3586/3599/3833 — labeled weak, not hidden), 1 → Quran (3:173 phrase),
      1 corrupt fragment fixed to its sourced wording (my-03-009 → 3599 tail).
      8 wrong citations corrected in the process (adhkar T6-style): 2191→5743,
      763→6316, 589→6377 (×2 items), 590→6367, 2730→Muslim 2730, 2707→Muslim
      2707, 1742→4115, 824→3742, 2654→2655, 1547→1546 (my-14-018), 3484→3235,
      2723-narrator (T6), plus new citations added where text matched
      (985/850/5085/3846/3586/3419/3599/3833/3173). Full per-item proof in the
      session record; spot-check any item via its sunnah.com number.
      STILL OPEN (~98): Tabarani/Ahmad/Hakim/Bazzar/Bayhaqi/Ibn-Abi-Shaybah/
      Abu-Ya'la/Adab-al-Mufrad/man-yaduni items (no bundled corpus to match;
      need per-item takhrij), paraphrase-derivations (my-02-013, my-03-012),
      no-source stubs (my-04-010). Method for continuation: content-match
      script (normalize tashkeel → substring windows) + sunnah.com number
      check + Darussalam/Albani grade; keep Unknown where unverifiable.

## Verified-clean round 2 (do NOT "fix")

- Phase 1: 2:255, 1:1-3, 114:1 ↔ quran.com; Bukhari 1 ↔ sunnah.com (isnad +
  matn); Muslim 810/Ubayy, Tirmidhi 3391/Abu Hurayrah (+Darussalam Sahih
  grading) re-verified. Asma list = 99 items. No عقيدة/textual errors found.
- Phase 2: zero analytics/telemetry/keys (network = same-origin data +
  user-tapped CDN/tafsir/maps only); SW 503 offline stub (no cache
  poisoning); notification-plan mirrors sanitized; no `RegExp` built from
  user queries (no ReDoS); no `eval`; no disabled security checks; storage
  plaintext-by-design (local-only, no secrets exist). Only S3 hardening above.
- Phase 3/4 (static): body ≥16px, `--lh-arabic` 2.05–2.15, Amiri preload +
  swap, 12px type floor holds, `lang/dir` set at runtime, modal focus
  trap + restore, skip-link + landmarks, forced-colors + reduced-motion +
  high-contrast gated by tests, error+Retry on every lazy tier (except U13),
  dead-`data-action` gate green, no forced-memorization flows. Only U7–U15.
- Phase 4 limitation: no live browser in this environment — state
  transitions (patch engine, modal/drawer/fullscreen lifecycles, entry-link
  gate) verified against code + gates; U5 (real-device pass) still open.

## Bug-report wave (v5.2.22, 2026-09-10) — 7 items, disposition

1. RTL swipe direction: AUDITED, no behavior change. The Mushaf swipe
   (events.js) already maps right-to-left travel → next page and
   left-to-right → previous in every UI language — exactly the reported
   expectation — matching the ArrowLeft=next keyboard rule. Pinned by
   `mushafSwipeTurn` in new `js/domain/gestures.js` +
   `tests/gestures.test.js` so keys/buttons/swipes can never disagree.
2. Gesture conflict: FIXED. Mushaf touchstart now ignores touches
   beginning on guarded control surfaces (player bar, consoles, nav,
   buttons/links/inputs, modals, drawer) via `isSwipeGuardTarget` —
   swiping over player controls no longer turns the page or steals taps.
3. Settings layout: FIXED. 12 panels are native `<details>` accordions
   (first open; TOC opens its target before scrolling). Zero JS,
   keyboard- and screen-reader-operable.
4. Azkar card overlap: FIXED. `.card__actions` wraps with gap instead of
   gap:0; mini-card titles truncate; hadith-card actions wrap.
5. Offline library overlap: FIXED. Row wraps; title truncates with
   ellipsis; status badge holds the inline-end with truncation.
6. Global overlap rule: ADDED. Documented guard block in
   components.css (min-width:0 + ellipsis on text holders,
   shrink-proof wrapping action clusters, no absolute in-flow
   neighbors); reciter/reminder rows verified already clean.
7. Mini-player dismiss: FIXED. Explicit X on the recitation bar wired to
   the existing recite-stop path (engine stop → store mirror unmounts
   the bar → media metadata cleared in boot.js), full-surah X tagged,
   and swipe-down-to-dismiss via `data-player-dismiss` clicks the same
   control (`isPlayerDismissSwipe`: downward + mostly-vertical only, so
   seek and scroll never dismiss).

## Follow-up wave (v5.2.23, 2026-09-10) — probe-verified in headless Chromium

- Fullscreen "crash": NOT REPRODUCED — fs enter/exit + page turns
  mid-recitation throw zero errors and the engine session survives
  (an early probe scare was the probe's own wake-taps landing on
  surah-banner play toggles). The real defect underneath was
  control-less audio: page-turned-away sessions showed neither the
  glass console nor the (CSS-hidden) player bar. Fixed via
  `fsRecitationState` — console + `surah:ayah/total` counter ride the
  session; verified live (controls persist on the foreign page).
- Player size: measured 172px on a 390px viewport — now a compact head
  (pause + X) over one scrollable 13-chip strip, 114px on pixels.
- Settings TOC removed entirely per user call (redundant over the
  accordion): markup, handler, CSS, and en+ar keys.
- Offline rows reworked to a two-line grid after a real screenshot
  showed titles crushed to ~5 chars ("Qur'a…") between badge and
  button — truncation CSS alone was insufficient. Re-shot clean;
  Azkar headers re-shot clean in English and RTL Arabic.

## Follow-up wave (v5.2.24, 2026-09-11) — all five shot-verified

- Accordion auto-close: reproduced by reasoning (details openness is
  DOM state, settings re-renders from store) and fixed with view-local
  memory + capture-phase toggle listener (single-expansion); verified
  live, including the switch-toggle-keeps-open case.
- Reflections overlap: SHOT — heart button painted over the category
  chip text. Fixed with wrapping card__top (dedicated action row) +
  chip ellipsis; re-shot clean.
- Responsive: systematic rule documented in CSS; converted the genuine
  text-container px risks (card footer, hadith jump, shape buttons),
  kept icon/target/art px deliberately.
- Counter vanish: session-local dismissal (domain/completedCards.js)
  with exit animation; statistics/counters untouched; Focus excluded
  (auto-advance owns it).
- Focus rework: SHOT — grade chip collided with Arabic diacritics.
  Gapped content column, position pill, 72px counter, directional
  item-change slides (RTL-mirrored), tap renders replay-free.

## Counter-standards wave (v5.2.25, 2026-09-11) — reproduced live

- "6 / 1" + instant-vanish: the pill rendered lifetime cycles first
  ("1 / 3" flashed right after completing 3/3). Probed 1/3 → 2/3 →
  completion on the live app; threshold logic was already exact, the
  DISPLAY conflated the numbers. Separated everywhere (pill, focus).
- Dismissal still fires exactly at count == target (verified tap walk);
  target-1 cards completing on one tap is the rule working, not a bug.
- Boot zeroing exempts `tasbih:*` deliberately (dial reload gate).
- "Done today" reads lastCompletedDay; feed dedup is first-wins
  across verse/recent/favorites with a fresh-pick fallback.

## Hadith-of-the-day wave (v5.2.26, 2026-09-11)

- "Always the same": 2-book pool × `seed % len` with a +1/day seed —
  lockstep by construction. Now mulberry32-scattered (same-day
  stable), plus a session-only shuffle button over all loaded docs.

## Fresh audit — v5.2.67 takeover sweep (2026-09-14, read-only)

Scope: baseline gates in handover order, release-protocol archaeology
(v5.2.31 → v5.2.67), independent re-verification of the v5.2.31 audit
claims, and a fresh-eyes separation + data pass. No app code or data
modified; the tree stayed green throughout.

### Baselines (all run, numbers quoted from execution)

- Markers agree at 5.2.67: package.json, manifest.json (version +
  version_name), sw.js VERSION, js/core/config.js APP_VERSION.
- `node scripts/audit-content.mjs`: exit 0 (gap table unchanged).
- `npm run check`: eslint 0, prettier clean, 1481/1481 unit green.
- `npm run e2e`: 11/12 green on local Chromium. The one red is F1 below
  (stale spec, not app behavior) — verified by isolating the spec.
- `docs/RELEASES.md` covers every release 5.2.18 → 5.2.67 including the
  previously-missing v5.2.31 entry (takeover finding B4: closed).

### Re-verified v5.2.31 claims (all hold)

- 15/15 restored matn (glm-quran-001…015, data/quranic.json) recomputed
  from data/quran/: verbatim contiguous token slices of their cited
  verses, zero Latin in any Arabic field.
- content-i18n-audit: 27/27 green, six baselines at their pins.
- v5.2.32 separation fixes (quiz feedback, mini-card, category, editor
  titles): all four re-verified PASS in-tree and live-gated by tests.

### Findings (no crashes, no data loss, no wrong worship data found)

- [ ] **F1 (medium, test).** `tests/e2e/recovered.spec.js` fails on main:
      after the reload the v5.2.48 accordion persistence restores the
      notifications section OPEN, so the spec's blind summary click toggles
      it CLOSED and the jumuah toggle times out invisible (30s). App
      behavior is correct; the spec must expand-if-closed instead of
      blind-clicking. Fixes e2e to 12/12 with no app bytes.
- [ ] **F2 (medium, contract).** The out-of-box AR Quran experience
      violates the advertised strict contract (suppressed regardless of
      toggles): `showTranslation`/`showTransliteration` default true and
      the Quran surfaces gate on prefs only — classic reader translit line
  - translation (`views/quran.js` joinTranslitLine, :446 incl. compare
    line), search hits (`views/search.js:43`), mutashabihat drill,
    roots previews/gloss/drill (`views/roots.js`), mushaf translation
    tray, word-study modal, audioManager queue rows + bilingual
    `surahName()`. Either conjoin `lang !== 'ar'` (hadithCard.js:81
    pattern) or amend the contract — current state advertises strict
    and renders loose on the flagship surface.
- [ ] **F3 (low-medium, contract).** Three renders ignore even the
      prefs: ayah-study translation (`views/ayahStudy.js:94`), kids tile
      Latin names (`views/kids.js:43`, incl. SR aria-label), palette
      secondary (`views/palette.js:125`, explicitly Latin in AR).
- [ ] **F4 (low-medium, needs a product call).** `views/audioManager.js:52`
      subtitle shows nameEn in AR (and nameAr in EN) — if bilingual
      proper-noun display is intended (like `surahName()`), bless it in
      the separation doc; otherwise the ternary is inverted. Same class:
      always-bilingual queue labels.
- [ ] **F5 (low, data tradition).** The 30 non-restored quranic items
      use simplified orthography vs the bundled Uthmani corpus
      (shadda/kasra order, open-sukun, superscript-alef) — pre-existing,
      not the Latin corruption v5.2.31 fixed, and outside its scope.
      Options: rebuild like 001…015, normalize at render, or document the
      boundary. Scholarship-adjacent: flag only, never machine-fill.

### Verified-clean (do NOT "fix")

- New v5.2.64–67 surfaces: playerBar repeat badge (localized), ayahStudy
  grade chips, Hizb/Juz labels with Eastern-Arabic numerals, verse-voice
  reciter names, kids exit flow, share/file/protocol launch intents
  (fail-closed, silent where unsupported).
- Precache covers both new modules (launchIntents, audioQueue);
  layer gates green; no new data-actions; en-mukhtasar attributed in
  data/SOURCES.md + catalog; hadith standing stays collection-level.
- The mushaf-reorg `hifz-ayah-mark` allowlist entry is a planned
  item-21 surface (ayah-study modal), not drift.

## Audit follow-up — F1–F4 closed in v5.2.68 (2026-09-14)

- [x] **F1.** Recovered e2e spec expands accordions if-closed
      (`ensureOpen` helper, incl. the Data section); 3/3 green in-browser.
- [x] **F2/F3.** Study surfaces render in the UI language (tafsir
      picker, AR grammar, gated translit/names/gloss, ayah-study toggle
      honor). Translation lines stay edition-driven by explicit user
      choice — choice legitimizes display.
- [x] **F4 (decision, not a code change).** Proper-noun bilingualism is
      intended: reciter/surah names render in both scripts (same principle
      as the edition pickers' never-translated native names). Sentence
      content (translations, glosses, virtues) stays strictly gated.
- [ ] **F5** remains flagged by rule (scholarship-adjacent, never
      machine-filled).

## Audit follow-up — twin-backfill slice verified empty (2026-09-14)

Rank 3/5's assumed-cheap first slice ("15 my-* items with verified
twins") does not reproduce under exact-matn verification and is
CLOSED as no-op, not deferred. Method: all four library datasets
normalized (NFKD, diacritics stripped, alef/ta-marbuta unified),
grouped by identical matn (91 groups, min length 20).

- Zero my-* items missing `translation.en` have ANY translated twin —
  not even a disagreeing one. The 194 missing translations are unique
  matns (whole chapters: my-14, my-02, my-05…), fillable only by real
  scholarship, never by copying.
- Same-category virtue consensus and same-narration grading candidacy:
  also zero.
- Stronger reason to stop: 56 of the 91 twin groups carry DISAGREEING
  translations (different translators, morning/evening wording splits
  like the T3 asbahna/amsayna case). Picking one twin over another
  would be an editorial ruling, not a mechanical backfill.
  The scholarship queue (ranks 3–6) therefore stays rule-blocked with no
  cheap slice remaining; F5 stands.
