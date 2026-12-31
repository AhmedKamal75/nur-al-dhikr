# Nūr al-Dhikr — Web Feature Inventory

**The specification the native Android app implements.**

| Field                  | Value                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source of truth        | this repository, commit `109f2f00` (the tree at 5.17.413)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| App version at capture | `5.17.413` (package.json, `APP_VERSION`, `sw.js` `VERSION`, `manifest.json` `version` + `version_name`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Last drift pass        | 2027-01-01 against `109f2f00`, the tree at 5.17.413. v5.17.334 to v5.17.337 changed the sheet-dismissal rule (twice), the form-submit binding, the leaving overlay, the audio grids, the sadaqah save affordance, how the reveal watch proves a refusal and the journal's date labels; v5.17.338 extended the discard guard to every form holding a text field; v5.17.339 rebuilt the du'a library and retired the ids it dropped; v5.17.340 fixed the quiz score badge and the desktop background edge; v5.17.341 filled the tafsir panel in place and named the surah in an Arabic citation; v5.17.342 cut the library to what has a source and made every card name its narration; the citation repairs corrected the du'a citations card by card, the About count became computed, the Arabic typeface split into two rows, and the mushaf page learned to keep its text offline, to draw every mark the print sets, to set its fullscreen lines from the printed line and to keep them inside the page under manual zoom; the page then took the print's shape and Scheherazade as its face, broke its lines where the printed page breaks them, rendered a spread as two printed pages, fitted the screen it is given, repaired its own stored copy and stopped costing anything until it is asked for; the app grew a Sources section in About, a word sheet that reaches its definition once, and a prayer card that asks for a location only while the answer is still open; the note under a du'a card stopped carrying the editorial record; the mushaf page took the screen, filled it head to foot, drew the surah's name and the basmala on it, and lost the composite stylesheet and the facsimile module; and a page now counts as read when it has been read rather than when it loads; a tap on a verse on the printed page then opened it in one tap; the page stopped redrawing itself under the reader's hand, gained a way back from a zoom, kept its drag, and began settling sooner after a turn; and the app started drawing its own screen while it loads; the pages a reader is about to turn to then began loading ahead of them, the timing log moved into Settings under Developer options and says what it measures, the top of the page says where you are, the printed page opens in its own typeface, and a page can be kept on the phone; a copied link then said it had copied, a link to a verse opened on that verse, a turn drew the page once, the page carried its controls while a recitation ran, the book opened after a recitation, the reader could see who recites what, and the page took a size measured on the screen it is given. Two releases in that span, 5.17.410 and 5.17.411, are bookkeeping and change nothing a reader sees. All are applied here |
| Captured               | 2026-12-25                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Scope                  | every route, view, layer, sheet, panel, setting, corpus and disclosure the web app ships                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| What this is not       | not a design document, not a native plan, not a redesign. It describes what exists, in the order it should be rebuilt.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

This file exists because the native app started inventing its own design instead of copying the web
version. It replaces judgement with a list: every entry below is anchored to a file path, an
identifier, or a count that can be re-derived from the tree.

---

## 0. How to use this document

**STATUS: COMPLETE for version 5.17.413.** §0–§15 are written: the maintenance rules (§0), the build
order (§1), the platform contract PL-01…PL-12 (§2), the corpus inventory D-01…D-15 with reproducible
counts (§3), the screens S01…S50 (§4), the cross-cutting engines X01…X14 (§5), the settings reference
SET-01…SET-03 with all 148 setting leaves (§6), the reader-facing count audit (§7), the strings
contract (§8), the limitations and disclosures L-01…L-33 (§9), the observed defects BUG-01…BUG-09
(§10), the web-only/native matrix (§11), what could not be established (§12), the commands that
reproduce every number (§13), the design tokens and layout read out of the CSS (§14), and the index of
the reference stills (§15), and the parity audit of the web and the phone (§16). It goes stale the
moment a version marker moves; §0.1 is the procedure
and §13 is the check.

**Read it in the order the sections appear.** Section 1 is the build order and says why. Sections
2–3 are the platform contract and the corpus inventory: they apply to every screen. Sections 4–5 are
the screens and the engines behind them. Section 6 is the settings table. Section 7 checks every count
the reader sees against the data. Section 8 is the strings contract. Section 9 is the limitations and
disclosures, which are features. Section 10 is the defects found while writing this. Section 11 is what
the phone replaces and what it adds. Section 12 is what could not be established, section 13 is how to
reproduce every number, section 14 is the look (tokens, scale, dimensions, breakpoints, RTL), and
section 15 indexes the reference stills.

**Every entry has the same nine fields:**

| Field                     | Meaning                                                                                                                                                  |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ID**                    | Stable identifier. Use it in tickets, commit messages, and test names. Never renumber.                                                                   |
| **Name**                  | What a person calls it.                                                                                                                                  |
| **Where it lives**        | Route, view module, and the handlers/services that own the behaviour.                                                                                    |
| **What it does**          | One paragraph, plain.                                                                                                                                    |
| **Behaviours and states** | The exact list: what triggers it, what it changes, what it persists, what it does on failure, what it does with no data. This is the load-bearing field. |
| **Data source**           | The file(s) it reads, with counts where the count matters.                                                                                               |
| **Strings**               | The i18n key namespace(s). The dictionary is the copy; do not retype English or Arabic.                                                                  |
| **Native notes**          | What changes on Android, and what must not.                                                                                                              |
| **Done when**             | One line, checkable.                                                                                                                                     |

**"Not established"** means the code did not settle the question and this document will not guess.
Where it appears, the entry names the files that were read, so the next person can look in one place.

---

## 0.1 How a future version updates this file

This document is derived, not remembered. When the web app changes, the change lands here by this
procedure, in this order:

1. **Bump the header table first.** Version, commit, date. A FEATURES.md whose header does not match
   `package.json` is stale by definition and must not be used as a spec.
2. **Re-run the counters** in §13 and replace the numbers in §3 and in any entry that quotes one.
   Counts are the part a reader can check; a wrong count teaches them to stop checking.
3. **Walk the release notes** in `docs/RELEASES.md` since the recorded version, newest first, and for
   each entry ask: new route? new view? new setting? new corpus? changed behaviour? Each answer edits
   a specific entry (or adds one at the end of its area with the next free ID).
4. **Diff the contract surfaces**, which are the only places a behaviour can change without a
   release note: `js/core/config/views.js` (routes, palettes, shapes, fonts, papers, `DEFAULT_SETTINGS`),
   `js/core/config/nav.js` (the seven doors and the app-menu tail), `js/core/state/initial.js`
   (`PERSISTED_KEYS`), `js/core/config/sanitize.js` (every clamp and allowlist), and
   `js/core/i18n/en.js` (the string keys). If any of these changed, the affected entries change.
5. **Add the entry before the code, not after.** The repository's own rule (`docs/APP-FLOW.md` §7) is
   that a new route or mode is specified before the view is written. This file inherits that rule.
6. **Mark removals.** Never delete an entry silently: strike the name, keep the ID, write "removed in
   vX" and what replaced it. A native implementer needs to know a feature was dropped, not discover
   it missing.
7. **Move the parity row.** A feature added on either side is a row in §16 in the same commit that adds
   it, and a feature that reaches the other side moves out of §16.1 or §16.2 into §16.3, or off the
   section. Parity is a fact about two trees today, not a plan, and a row nobody moved is how a gap
   becomes a surprise.

## 0.2 What makes this file stale

Any one of these makes the affected entry unsafe to implement from:

- **A version marker moved** (`package.json`, `APP_VERSION`, `sw.js` `VERSION`, `manifest.json`) and
  the header table here did not. The release protocol bumps all five in lockstep
  (`ARCHITECTURE.md` §7).
- **`DEFAULT_SETTINGS` changed.** Every default in §10 is read from `js/core/config/views.js`; a
  changed default silently changes behaviour for every new install.
- **A sanitizer clamp changed** (`js/core/config/sanitize.js`). The clamps in §10 are the actual
  contract; the slider ranges in the views are presentation.
- **A route was added to `VIEWS`** (`js/core/config/views.js`) without an entry here. The renderer
  maps 35 routes; §6–§9 must cover all of them.
- **A corpus file was replaced or re-sourced** without `data/SOURCES.md` and `CREDITS.md` changing.
  Counts and provenance in §5 are tied to those files.
- **`docs/OPEN-ISSUES.md` closed an OPEN row that §12 lists as a limitation.** Limitations are
  features here; a closed limitation is a changed feature.
- **A data file's item count changed.** §5 counts are exact; they are also the fastest way to notice
  that the corpus moved.

## 0.3 Counting rules

Every number in this file is reproducible from the tree with the commands in §13. The rules:

- **An item is a row in a library JSON's `categories[].items[]`.** A category is a row in
  `categories[]`. Nothing is counted from rendered HTML.
- **A hadith is a row in a book JSON's `hadiths[]`.** The eight book files are counted separately and
  summed; `index.json` carries the same totals and is the cross-check.
- **An ayah is `surahs[].ayahCount` summed from `data/quran-meta.json`**, not from the corpus files.
- **A page is `pageCount` in `data/mushaf-meta.json`.**
- **A string key is an `Object.keys()` entry of the exported dictionary object** in
  `js/core/i18n/en.js`, with `ar.js` compared key-for-key.
- **A setting is a leaf of `DEFAULT_SETTINGS`** in `js/core/config/views.js`.
- Where a number in this file comes from a source other than the tree (a doc, a comment), the entry
  says so, and §7 and §10 record the drift when the tree disagrees with the prose.

---

## 1. Build order

The order is not the order of the navigation. It is the order in which a native app becomes useful
to Ahmed, and then honest, and then complete. Each phase ends with something installable.

### Phase 0 — Platform contract (PL-01 … PL-12)

Nothing visible ships before this. A screen built before the shell, the persistence contract, the
theme pipeline and the string pipeline exists will have to be rebuilt, which is exactly the failure
this document is meant to stop. Reason: every later entry depends on these, and each one is cheap
once and expensive twice.

### Phase 1 — The counting loop (S01 … S09, X01, X05)

The library browser, the category list, the card, the counter, focus mode, favorites, collections,
search. Reason: counting a dhikr is the app's reason to exist and it is the only loop that works with
no permissions, no location, no network and no setup. It also puts the largest corpus (995 items
across 9 libraries) in the app on day one, so the app is worth installing before any permission
dialog appears.

### Phase 2 — Reading the Qur'an (S10 … S19, X02)

Mushaf reader first, classic reader second, then translation, tafsir, word study, roots, recitation.
Reason: the Mushaf is the app's default reading experience by explicit decision (`ARCHITECTURE.md`
§4, "Mushaf-first reading"), and it is the surface a competitor does not have. Building the classic
reader first would produce two readers with different behaviour, which is the defect the web app
already had to fix.

### Phase 3 — The worship clock (S20 … S26, X03)

Prayer times, qibla, calendar, reminders, adhan alerts, Ramadan companion. Reason: this phase needs
location permission and background scheduling, which are the two things the native app can do that
the web cannot. It also unlocks adhkar window reminders and Ramadan, which depend on real prayer
times. Do not build alerts before the times engine is golden-tested — the web app's prayer engine is
verified against an independent NOAA reference (`ARCHITECTURE.md` §4), and a native port that skips
that check will ship wrong times in every high-latitude city.

### Phase 4 — Practice and progress (S27 … S35)

Tasbih, checklist, statistics, streak, garden, certificate, journal, zakat, quiz. Reason: these are
the reasons to come back tomorrow, and every one of them reads data Phase 1 already writes. Building
them earlier would mean inventing data shapes; building them later means the app has no retention.

### Phase 5 — Study depth (S36 … S44, X04)

Hadith browser (34,239 narrations), mutashabihat, tajweed course and drills, hifz SRS, khatma, my
notes, audio manager and playlists. Reason: this is the deepest content and the highest risk of
getting a religious claim wrong; it belongs after the reading surfaces are stable and after the
disclosure machinery in §12 exists to label it honestly.

### Phase 6 — Content authority and data safety (S45 … S50, X06, X07)

Editor, manage mode, the content lens, backup and restore, offline library, profiles, kids mode,
elder mode, and the sadaqah log (S50, the last entry and the one whose data is free text the reader
typed). Reason: the content lens rewrites what every other screen reads, so it must land once the
read paths are fixed. Backup must land before the app is trusted with years of a person's counts.

### Phase 7 — Native-only surfaces (X08 … X12)

Widget, lock screen, notification channels, share sheet, background audio, quick settings. Reason:
these are the reason to be native at all, and every one of them mirrors a web feature that must exist
first (the countdown, the counter, the player, the share card).

---

## 2. Platform contract (PL)

Every screen inherits these. If a screen contradicts one of them, the screen is wrong.

### PL-01 — The shell and the seven doors

- **ID** PL-01 · **Where** `js/ui/shell.js`, `js/core/config/nav.js`, `assets/css/layout.css`
- **What it does** Draws the persistent top bar (hamburger, title, search shortcut, theme toggle) and
  the navigation: seven sections on every viewport.
- **Behaviours and states** Seven doors, in this order, derived from `DOORS`:
  `HOME` (`nav.home`) · `LIBRARY` labelled Azkar (`nav.azkar`) · `MUSHAF` (`nav.quran`) · `HADITH`
  (`nav.hadith`) · `PRAYER` (`nav.prayer`) · `TASBIH` entry labelled Practise (`nav.practise`) ·
  `CHECKLIST` entry labelled You (`nav.you`). Desktop ≥960px: a side rail; the hamburger collapses it
  to icon-only and that state persists (`settings.navCollapsed`). Mobile: a bottom bar with all seven
  plus a drawer (hamburger) carrying the same hierarchy plus the app-menu tail: Zakat, Offline,
  Settings, About. Members that need a parameter (category, collection) are **tile-depth only**
  (`direct: false`) and the drawer offers no row for them. Kids mode replaces the chrome with two
  entries (`kids.title`, `nav.tasbih`) — see S42.
- **Data source** `DOORS` and `APP_MENU_GROUPS` in `js/core/config/nav.js`.
- **Strings** `nav.*` (28 keys), `title.*` (33 keys for document titles).
- **Native notes** Android: a `BottomNavigationView` with seven items is over the practical limit
  (Material guidance is 3–5). Keep the seven-door model as the information architecture, but expect
  to move two doors into the drawer and record the deviation. The active-door underline is a known
  open issue (L-22). Do not re-derive the tree in the app: the section-to-route membership table in
  `nav.js` is the specification.
- **Done when** every one of the 35 routes is reachable in ≤3 taps from a door, and no route is
  reachable only by deep link.

### PL-02 — Routes and the state model

- **ID** PL-02 · **Where** `js/core/config/views.js` (`VIEWS`), `js/core/router.js`, `js/app/renderer.js`
- **What it does** A hash router over 35 routes. A state is a `(route, layer)` pair; two chrome-removing
  _modes_ modify presentation without being routes.
- **Behaviours and states** 35 `VIEWS` keys: `home`, `library`, `category`, `mood`, `focus`,
  `search`, `favorites`, `collections`, `collection`, `statistics`, `tasbih`, `prayer`, `qibla`,
  `checklist`, `quiz`, `calendar`, `ramadan`, `zakat`, `audio`, `quran`, `roots`, `hadith`, `mushaf`,
  `settings`, `about`, `editor`, `mutashabihat`, `journal`, `certificate`, `garden`, `ambient`,
  `kids`, `offline`, `tajweed-course`, `my-notes`. Five of them take a parameter and therefore have a
  second URL shape: `category/:id`, `collection/:id`, `focus/:cat/:item`, `quran/:id`,
  `hadith/:collection`, plus `settings/:slug` for the accordion deep link. Params carried: `page`,
  `spread`, `q`, `ay`, `mem`, `id`, `n`, `sort`, `date`, `proto`. Unknown routes fall back to home.
  Hash changes push history; typing in search **replaces** history instead of pushing.
- **Data source** `VIEWS` is the single list. `renderer.js` maps each to a view module; 17 views are
  dynamic `import()` on first visit (`LAZY_VIEW_LOADERS`) with skeleton + error/Retry.
- **Strings** `title.*` per route.
- **Native notes** Model each route as a destination in a single `NavHost` with a deep-link pattern
  per route so that the URL contract survives (I5, PL-03). The web app's deep links are the native
  app's deep links: `#/quran/2?ay=255`, `#/hadith/bukhari?n=7544`, `#/mushaf?page=42`,
  `#/settings/data`, `#/journal?date=…`.
- **Done when** every route has a deep link that opens the same state the web hash opens.

### PL-03 — Navigation invariants I1–I9

- **ID** PL-03 · **Where** `docs/APP-FLOW.md` §1, enforced by `js/core/state/reducer.js` (NAVIGATE),
  `js/app/events.js`, `js/ui/modal.js`
- **What it does** Nine invariants that define "you can never get stuck".
- **Behaviours and states** I1 every state has an always-visible exit within one thumb reach. I2 `Esc`
  unwinds exactly one layer in the order modal → drawer → mushaf-fullscreen → reader-immersive →
  nothing. I3 the OS back button is a real back (history in lockstep with the logical back path).
  I4 a chrome-removing mode dies with its route (`NAVIGATE` resets `mushafFullscreen` and
  `readerImmersive`). I5 every reading position is a URL. I6 the card body is the count target.
  I7 in focus mode the whole stage is the count target. I8 counting is never gated behind a mode.
  I9 a visible Back affordance exists whenever forward navigation left somewhere to return to
  (`rt.navBackStack`, driven by real history).
- **Data source** the DFA in `docs/APP-FLOW.md`; `tests/v4.5-flow.test.js` pins the machine-checkable
  part.
- **Strings** `common.back` and per-view exit labels.
- **Native notes** Android's predictive back replaces the browser history; the invariant that matters
  is I2's ordering, which maps to a single `BackHandler` that closes one layer per press. I4 maps to
  clearing mode state in the destination's `onNavigatedFrom`.
- **Done when** a UI test presses back from every route with every layer open and lands on the
  expected predecessor, never on a dead screen.

### PL-04 — Layers: modal, drawer, player bar

- **ID** PL-04 · **Where** `js/ui/modal.js`, `js/ui/overlayPress.js`, `js/app/drawer.js`,
  `js/views/playerBar.js`, `js/ui/viewSheet.js`, `js/ui/editorDiscardGuard.js`
- **What it does** Three overlay types, at most one modal and one drawer at a time.
- **Behaviours and states** A modal always renders its own close button and a click-away overlay; it is
  the only layer allowed to cover the navigation. A modal may re-open itself (settings panels, the
  practice round) but never stacks a second panel. Every route may own one "⋯" options sheet
  (`view-menu` action → `views/viewSheets.js` builders) — those are layers, never routes, and never
  appear in history. The player bar is a control, not a trap: Esc does not close it.
  **A typed field is guarded by existing, not by a scope flag** (v5.17.338). The discard guard installs
  on any modal that holds a text field, whatever its scope: v5.17.334 and v5.17.335 fixed the custom
  editors, and a bundled item, category or library still opened a fully editable form with no guard, so
  a backdrop click, Cancel or Escape discarded typed text silently. The opt-out is one enumerated list
  in `js/ui/editorDiscardGuard.js`, each entry a modal that was looked at, with the reason it closes
  silently; today it holds only the single-field rename prompt. The programmatic door is closed too:
  `closeModal()` asks the guard, and a caller that must close regardless says `force: true`. **A submit
  is not a commit, a successful save is**: a failed save keeps the form open and the guard armed, and
  the handlers that know a save succeeded close with `closeModal({ force: true })`. A native rewrite
  that models the modal as a bottom sheet inherits the rule: the sheet's dismiss callback asks the form
  before it drops typed text.
  **A backdrop tap dismisses only if the press behind it started on the backdrop** (`js/ui/overlayPress.js`,
  v5.17.334, refined in v5.17.335). The answer is tri-state: a press that started on the overlay
  dismisses; a press that started inside the sheet does **not**, because a press that begins on a control
  and finishes on the backdrop is a mis-aimed tap on that control, and under load the sheet can be
  replaced under the pointer between press and release; and a click with **no press behind it at all**
  dismisses, because assistive-technology activation, a synthetic click and a click after `pointercancel`
  all arrive without a `pointerdown`, and treating those as "not a dismissal" would leave a screen-reader
  user with a sheet they cannot close. A press answers a click only when the gesture that produced it
  **completed with a release the app saw** (`pointerdown` arms, `pointerup` completes, `pointercancel`
  drops): a gesture released outside the window produces no click, and without that rule its press sat
  pending and answered a later click, so a sheet refused to close. A gesture may take as long as it takes;
  there is no timer. And **reading is not consuming**: the click-capture listener snapshots the press and
  clears the pending one at the start of every click, so both call sites (`app/events.js` and
  `ui/editorDiscardGuard.js`) see the same evidence for the same click and neither can take it from the
  other. The first version cleared the press when it answered, so the guard declined (its decline does not
  stop propagation), the app delegation then found no evidence, and the fallback dismissed a sheet with
  the reader's typing in it.
- **Data source** `views/viewSheets.js` (17 sheet builders), `app/handlers/viewMenus.js` (24 actions).
- **Strings** `viewMenu.*` (21), per-sheet keys.
- **Native notes** `ModalBottomSheet` + `Dialog`; the "one modal, re-opened in place" behaviour is what
  makes the settings accordion and the practice round work, so do not model it as a stack.
- **Done when** opening a sheet from a sheet replaces rather than stacks, and every sheet closes on
  scrim tap and on back.

### PL-05 — Theme: 11 palettes × 8 shapes × 3 modes, and fixed brand gold

- **ID** PL-05 · **Where** `js/core/config/views.js` (`PALETTES`, `SHAPES`, `THEME_MODES`),
  `js/core/theme.js`, `assets/css/variables.css`, `assets/css/deslopify.css`
- **What it does** The reader's colour choice, separate from light/dark.
- **Behaviours and states** 11 palettes with primary/accent: emerald `#0F766E`/`#10B981` (default),
  sapphire `#1D4ED8`/`#60A5FA`, royal `#6D28D9`/`#A78BFA`, amber `#92400E`/`#FBBF24`, slate
  `#334155`/`#94A3B8`, rose `#BE123C`/`#FB7185`, forest `#14532D`/`#4ADE80`, ocean `#0369A1`/`#38BDF8`,
  midnight `#1a2338`/`#6B7280`, ivory `#57534E`/`#A8A29E`, amoled `#0F766E`/`#D4BD77`. 8 shapes:
  soft 12px, rounded 20px (default), pill 9999px, square 0, material 8px, elegant 16px, compact 6px,
  comfortable 18px. 3 modes: light (default), dark, auto. The **grounds do not vary by palette**:
  one light ground (`#f7f1e2` / `#fffdf6` / `#f2ebda` / `#e2d7bd`) and one dark ground
  (`#141109` / `#1d1912` / `#242017` / `#332d21`) shared by all eleven. `amoled` is forced dark and
  replaces the ground with pure black. Brand gold (`--color-gold #b8912a`) is fixed and survives every
  palette.
- **Data source** `PALETTES`, `SHAPES`, `THEME_MODES`; dark values live as CSS overrides in
  `assets/css/deslopify.css`, not in the config — a native mirror built from the config alone gets 11
  correct light palettes and 11 wrong dark ones.
- **Strings** `settings.palette.*`, `settings.shape.*`, `settings.themeMode.*`.
- **Native notes** Three independent axes: fixed brand gold on top, reader palette underneath, mode as
  a third. Primary and accent are never used raw as text: light mode derives `primary-text` at 78%
  toward `#06201c`; dark mode derives both at 50% toward white. Those derivations are where the AA
  contrast numbers come from. Known web defect: the settings swatches paint the light value even in
  dark mode (BUG-01).
- **Done when** all 11 palettes pass AA in both modes on every surface, computed, not eyeballed.

### PL-06 — Bilingual contract and RTL

- **ID** PL-06 · **Where** `js/core/i18n.js`, `js/core/i18n/en.js`, `js/core/i18n/ar.js`,
  `js/core/i18n/plural.js`, `js/domain/localeContent.js`
- **What it does** Two languages, both shipped, both first-class.
- **Behaviours and states** 2,649 keys per language with exact key parity and placeholder parity,
  gated by `tests/contracts.test.js`. `t(key, lang, params)` is synchronous (both dictionaries load
  before first paint, so a language switch never flashes). `dir` is `rtl` for Arabic and applied on
  `<html>`. Plurals go through `core/i18n/plural.js` and numerals through `digits()` (Arabic-Indic
  digits in Arabic). **Content language separation is a separate, stricter rule**: in the Arabic UI a
  dhikr renders the Arabic matn only — transliteration and translation are never shown, and
  virtue/source/grade labels read from the Arabic side only with no English fallback
  (`domain/localeContent.js`). In English: matn, then transliteration, then translation.
- **Data source** the two dictionaries; `availableLanguages()` and `languageLabel()` in `i18n.js`.
- **Strings** all 85 namespaces; §11 lists them with counts.
- **Native notes** Use one `strings.xml` per locale generated from the dictionaries so the key names
  survive; do not translate from the English file by hand. RTL needs `android:supportsRtl` plus
  bidi isolation for the places where Latin data (a hadith reference, a method name, "DST") lands
  inside an Arabic paragraph — the web app has an open defect class here (BUG-02).
- **Done when** a locale-parity test fails the build when one language gains a key the other lacks.

### PL-07 — Persistence: one key, 60 slices, a schema stamp

- **ID** PL-07 · **Where** `js/core/storage.js`, `js/core/state/store.js`,
  `js/core/state/initial.js` (`PERSISTED_KEYS`), `js/core/state/restore.js`,
  `js/core/config/app.js` (`STORAGE_KEY`, `SCHEMA_VERSION`)
- **What it does** Persists a named allowlist of state slices to `localStorage` under
  `nurAlDhikr:v2:state`, debounced 200ms with a synchronous flush on `pagehide`/`hidden`.
- **Behaviours and states** 60 persisted keys, in this order: `settings`, `favorites`,
  `hadithBookmarks`, `hadithNotes`, `ayahNotes`, `hadithMemRecords`, `byHeartRecords`, `kidsHeard`,
  `profiles`, `profileStore`, `activeProfile`, `playlists`, `collections`, `counters`, `tileVisits`,
  `reminders`, `calendarNotes`, `statistics`, `history`, `search`, `customContent`, `tasbih`,
  `tasbihCustom`, `quranBookmark`, `dailyChecklist`, `quizStats`, `quizMissRecords`, `mushafBookmark`,
  `ayahBookmarks`, `ayahBookmarkFolders`, `wordBookmarks`, `mushafPagesRead`, `ramadanLog`, `zakat`,
  `zakatHistory`, `audioDownloads`, `onboarding`, `khatmaPlan`, `khatmaHistory`, `khatmaJuzDone`,
  `tajweedPracticeStats`, `tajweedMissRecords`, `tajweedCourseProgress`, `hifzRecords`,
  `hifzAyahRecords`, `fastingPrefs`, `sadaqahLog`, `sunnahLog`, `qadaLog`, `locationProfiles`,
  `duaJournal`, `reflections`, `taraweehLog`, `itikafLog`, `lastTenLog`, `hifzProfileStore`,
  `hifzActiveProfile`, `nudge`, `backupMeta`, `lastPosition`. Everything else (Qur'an text, mushaf
  pages, tafsir, player, quiz session, modes) is ephemeral by rule. A payload stamped with a newer
  `SCHEMA_VERSION` (currently 3) is **refused** rather than half-read, and a rescue copy is kept. Since
  v5.17.339 restore also drops the ids in `js/core/retiredIds.js` (258 item ids, 16 category ids) from
  `favorites` and from the category counts, so a payload written before a corpus rebuild restores clean
  instead of carrying ids that no longer resolve.
- **Data source** `PERSISTED_KEYS`; `SCHEMA_VERSION`; `STORAGE_KEY` is an address, not a stamp, and
  deliberately never changes.
- **Strings** `backup.*`, `error.*`, `stale.*`.
- **Native notes** Room + DataStore. The allowlist and the schema stamp are the contract: a native
  build that writes a newer stamp must refuse an older build's payload the same way, and must keep
  the same key names so a backup crosses platforms (PL-08).
- **Done when** a payload written by the web app restores into the native app and back, with the same
  60 slices and the same refusal behaviour for a future stamp.

### PL-08 — Backup and restore (the only cross-device path)

- **ID** PL-08 · **Where** `js/services/backup.js`, `js/core/state/restore.js`,
  `js/views/backupSummary.js`, `js/services/dataHealth.js`
- **What it does** Exports the persisted slices as one JSON file; imports and sanitizes one back.
- **Behaviours and states** Export writes `{schemaVersion, appVersion, ...PERSISTED_KEYS}`. Import
  refuses with a stable code and never throws: `backup/invalid-json`, `backup/future-version`,
  `backup/no-data`, `backup/empty-file`; every refusal carries both a code and an English sentence so
  an Arabic-only reader never sees a raw token. Restore runs the same sanitizer the live store uses,
  and a **dry run** of the same sanitizer powers the Settings health check so the two cannot drift.
  Restoring prunes per-day history older than two years; totals, streaks and the heatmap are
  unaffected. The offline+backup summary card is one shared builder used by two surfaces
  (`views/backupSummary.js`).
- **Data source** `PERSISTED_KEYS`, `dryRunRestore()`, `navigator.storage.estimate()`.
- **Strings** `backup.*` (12), `settings.data*`.
- **Native notes** Android: `ACTION_CREATE_DOCUMENT` / `ACTION_OPEN_DOCUMENT` with the same JSON
  shape and the same four refusal codes. Also register the `.json` intent filter so an imported file
  can open the app (the web manifest already declares `file_handlers` for `application/json`).
- **Done when** a web export imports into the native app and the native app's dry run reports the
  same verdict the web app reports for the same file.

### PL-09 — Rendering, empty states and failure states

- **ID** PL-09 · **Where** `js/app/renderer.js`, `js/ui/emptyState.js`, `js/ui/skeleton.js`,
  `js/ui/staleBanner.js`, `js/ui/missingData.js`, `js/ui/toast.js`
- **What it does** Every async surface has a skeleton, an empty state and a user-facing failure path.
- **Behaviours and states** A silent failure is a defect by rule. Lazy data tiers record failures in
  `state.loadErrors` and the view renders an error plus Retry instead of an infinite skeleton; Retry
  clears the flag, bumps `loadRetryCount` and genuinely refetches (the fetch guards were reset on
  failure). The missing-data vocabulary is closed: `missingData.grade-unknown`,
  `missingData.translation-missing`, `missingData.audio-missing`, `missingData.tafsir-missing`,
  `missingData.location-missing`, `missingData.offline-missing`. A stale-tab banner appears when a
  second tab wrote the state (`stale.*`, 21 keys). Toasts are the last resort and always say what
  happened.
- **Data source** `loadErrors` tier names: `quran-surah`, `mushaf-page`, `tafsir-text`, `library`,
  `view-<name>`.
- **Strings** `error.*`, `missingData.*`, `stale.*`, `common.retry`.
- **Native notes** The six `missingData` sentences are the app's honesty vocabulary; carry them
  verbatim in meaning, not as a generic "no data".
- **Done when** every network-backed surface has three rendered states and a test that forces each.

### PL-10 — Motion, touch and accessibility floors

- **ID** PL-10 · **Where** `assets/css/animations.css`, `assets/css/accessibility.css`,
  `docs/ACCESSIBILITY.md`, `tests/motion.test.js`, `tests/cssDesign.test.js`
- **What it does** Hard floors, test-enforced.
- **Behaviours and states** Entrances ≤300ms and scoped to the entering view; transitions ≤300ms; the
  only >300ms animations are two 700ms celebration blooms and the named ambient loops. Reduced motion
  kills everything globally. Touch targets ≥44px. Type floor 12px. Text resizable to 200% without
  loss (the type scale clamps 0.85–2). Every palette's text tiers hold 4.5:1 in both themes, computed
  by test. A forced-colors block exists.
- **Data source** the CSS tokens; the tests recompute the numbers from the CSS.
- **Strings** `a11y.*` (8).
- **Native notes** 44dp minimum, `fontScale` respected up to 200%, `Settings.Global.ANIMATOR_DURATION_SCALE`
  honoured, and the same 12sp floor.
- **Done when** the accessibility checks that the web gates by test are gated by test on Android.

### PL-11 — Security boundary

- **ID** PL-11 · **Where** `js/core/config/sanitize.js`, `js/core/schema.js`, `js/core/utils.js`
  (`escapeHTML`), `js/core/state/restore.js`, `SECURITY.md`
- **What it does** Treats every input as hostile: `localStorage`, IndexedDB, fetched JSON, DOM
  attributes, backup files, custom adhan audio URLs.
- **Behaviours and states** Shape-check, enum-allowlist, clamp numbers, range-check ids (surah 1–114,
  ayah 1–286), escape everything rendered. Content strings are data, never markup. Custom audio
  servers must be `https` (http allowed only for localhost/LAN). Nothing leaves the device except the
  documented CDN set: recitation audio, on-demand tafsir, and the reciter catalog.
  **A submitted sheet must never navigate, and a field value must never reach the URL** (v5.17.334).
  The form-submit delegation is bound beside the click, key and input delegations — before the first
  paint — not at the end of boot: a sheet opened and submitted inside that window had no listener to
  stop it, so the browser did what a form does, a `GET` navigation carrying every field, and a note typed
  into that sheet reached the URL bar and the browser history. That is a private note escaping, not only
  a lost draft, which is why it is a security rule and not a UI bug. The binding is capture-phase,
  calls `preventDefault()` before anything else, and is scoped to forms carrying `data-form` or
  `data-action` (all sixteen forms the app renders carry one).
- **Data source** `sanitize.js` (1,018 lines) is the contract; §10 quotes its clamps.
- **Strings** `error.*`.
- **Native notes** The native app has no DOM to escape, but it has the same three hostile inputs:
  imported backups, typed content, and remote JSON. Keep the allowlists; do not relax a clamp because
  a Kotlin type "can't" be a string.
- **Done when** a fuzz corpus of malformed backups and settings blobs cannot produce a crash, an
  unclamped value, or a rendered injection.

### PL-12 — Offline-first, install and the service worker

- **ID** PL-12 · **Where** `sw.js`, `manifest.json`, `index.html`, `offline.html`,
  `js/app/installPrompt.js`, `js/domain/install.js`, `js/views/installRow.js`
- **What it does** The app shell is precached on install; data files are stale-while-revalidate in a
  cache that survives releases.
- **Behaviours and states** `APP_SHELL` (HTML, CSS, JS, manifest, icons, fonts) is precached and
  served cache-first; `data/*.json` uses a migrated data cache so a release never deletes downloaded
  surahs or books; navigation requests serve the cached shell instantly and refresh in the background;
  `offline.html` is the last-resort fallback. The install row is one shared component with an honest
  per-platform status: the browser dialog where `beforeinstallprompt` exists, manual per-platform
  steps where it does not (iOS Safari never fires it), and an "offline ready" badge once the shell
  precache has landed. Deferrals are remembered across reloads
  (`settings.installDeferral {at, count}`).
- **Data source** `sw.js` `APP_SHELL`; `manifest.json` (share_target, file_handlers,
  protocol_handlers `web+nurdhikr`, 4 shortcuts, 10 icons, 3 screenshots).
- **Strings** `install.*`, `offline.*` (65).
- **Native notes** This whole entry is replaced by the APK: precache becomes bundled assets, the
  install row becomes the Play Store, and the four manifest shortcuts become launcher shortcuts. The
  behaviour to keep is the **honesty**: never claim offline readiness the app does not have.
- **Done when** a cold start with no network reaches every surface that the web app reaches offline,
  and the app says which surfaces are not downloaded.

---

## 3. Data and content inventory (D)

Every text a person reads comes from a file in `data/`. This section is the corpus contract: what the
file is, how many rows it has, where it came from, and what the app is allowed to claim about it.

### D-01 — The library catalog and the nine adhkar/dua libraries

- **ID** D-01 · **Where** `data/catalog.json` → `data/{adhkar,duas,quranic,prophet-duas,asma,reflections,pdf-duas,daily-sunnah,special-days}.json`
- **What it does** Nine bundled libraries, 66 categories, **995 items**, loaded at boot into
  `state.library` and indexed for search.
- **Behaviours and states** Per library, counted as `categories[].items[]`:

  | Library id     | Categories | Items   | What it is                                                                                        |
  | -------------- | ---------- | ------- | ------------------------------------------------------------------------------------------------- |
  | `adhkar`       | 8          | 170     | Morning, evening, post-prayer, night prayer, sleep, wake-up, tasbih formulas, daily supplications |
  | `duas`         | 25         | 329     | Topical du'a collection: supplications from many collections, filed by topic                      |
  | `quranic`      | 1          | 103     | Duas that are Qur'anic verses                                                                     |
  | `prophet-duas` | 12         | 59      | Prophetic supplications by occasion                                                               |
  | `asma`         | 1          | 99      | The 99 Names (also the quiz corpus)                                                               |
  | `reflections`  | 9          | 68      | Short reflections                                                                                 |
  | `pdf-duas`     | 6          | 75      | Duas from printed collections                                                                     |
  | `daily-sunnah` | 2          | 69      | Daily Sunnah practices                                                                            |
  | `special-days` | 2          | 23      | Occasion-specific content                                                                         |
  | **Total**      | **66**     | **995** |                                                                                                   |

  Every item carries thirteen fields: `id`, `category_id`, `title`, `arabic`, `transliteration`,
  `translation`, `reference`, `grade`, `repetitions`, `virtues`, `tags`, `related`, `order`,
  `notes` on 989 of 995; `custom_grade` on 914; `review` on 17. `audio` and `image` are keys on 470
  items and every one of them is null, so no card can offer Listen today: the control renders only for
  a verified recording (`hasVerifiedDhikrAudio`, `js/core/schema.js:105`, called at
  `js/ui/card.js:276`), and whether per-reciter adhkar audio is permissible is still open (L-25).

- **Data source** `data/catalog.json` (`catalog_version` `3.0.0`, nine `libraries[]` rows, each with
  `file`, `order`, `builtin`, `enabled`). v5.17.339 rebuilt `duas.json`: the 213-card chapter set is
  gone, the cards that duplicated one the library already held were retired, and the ones that could be
  re-cited to the collection each one cites were re-derived under new `drv-*` ids. The
  `catalog_version` did not move, which is why the count is worth re-deriving rather than trusting.
- **Every card names its narration** (v5.17.342): the reference line names the collection and the number
  the text was found at, and a card with no translation says "Arabic only" in the reader's language
  instead of apologising for a missing translation. Seven cards gained published translations in that
  release, each named to its source. The citation repairs carried that rule through the citation line:
  a card with no page to point at no longer claims a citation, a card whose citation pointed at the
  wrong book, number or narration now says what it actually is, and three cards that never had one say
  what they are instead of showing an empty space.
- **The card note says what the words are.** Every item carries a `notes` field; 179 of the 995 items
  carry text in it (74 of the 329 du'as, 40 of the 170 adhkar, 40 of the 75 `pdf-duas`, 23
  `reflections`, 2 `quranic`), and the card renders it as its own line under the reference
  (`js/ui/card.js:219`, printed at `:334`). 81 of the 179 name the narrator ("Narrated by Aisha.");
  four of the du'a cards say the entry is a practice, not a du'a to recite, and name the practice the
  Arabic describes (the Friday-prayer recitation, a ruqyah method, wudu for the evil eye, reciting
  al-Baqarah in full). No note carries a date. Since v5.17.374 a note carries what the words are and
  where they are - a variant, a composite, a practice rather than a saying - and no longer the date a
  citation was corrected, what the card used to cite, or any other account of our own checks:
  `tests/dua-notes.test.js` fails on a date, a previous citation or that kind of prose in either
  language.
- **Strings** `library.*` (13), `category.*` (10). Content is data, not strings.
- **Native notes** Ship the nine JSON files as bundled assets, not as a network fetch: the web app
  treats them as boot-critical (Home shows library content with zero network). The phone bundles only
  `adhkar.json` so far, and `tests/android-assets-parity.test.js` asserts that copy is identical to
  `data/adhkar.json` (and the 604 `mushaf/` page files to their sources), so a corpus edit that is not
  copied across fails a test instead of reaching a reader through a stale bundle. `mushaf/lines.json`
  and `prayer-countries.json` exist only in the bundle and have no generator in the repository. The
  README states the catalogue total, 995 across nine libraries, which is this table's sum.
  `scripts/measure.mjs` counts a narrower seven-library set that excludes `asma` and `special-days`
  (170+329+59+75+69+103+68 = 873); use 995 when you mean "everything in the catalog" and 873 only when
  quoting that set.
  offline, on first launch.

### D-02 — Grades, honest grading and the review flag

- **ID** D-02 · **Where** `js/domain/grades.js`, `js/domain/localeContent.js`
  (`hasPendingScholarlyReview`), `js/ui/card.js`, `js/app/shared.js`
- **What it does** Renders an authenticity grade only where the source states one, and labels an
  unconfirmed attribution in every surface.
- **Behaviours and states** The grade vocabulary is closed: `Quran`, `Sahih`, `Hasan`, `Daif`,
  `Athar`, `Custom`, `Unknown` (`GRADES`). Measured distribution across the whole library - the 995
  items of all nine files (adhkar 170, asma 99, daily-sunnah 69, duas 329, pdf-duas 75, prophet-duas
  59, quranic 103, reflections 68, special-days 23), not one file: Sahih 468, Quran 372, Hasan 113,
  Daif 10, Custom 5, Unknown 25, Athar 2. `Unknown` renders
  `missingData.grade-unknown` ("No grade given" / «بدون حكم») rather than a claim - the word the
  library uses since 5.17.389, which says we have not recorded a grade rather than that the card is
  ungraded. A `Custom` grade renders its
  `custom_grade` text. **17 items** carry a non-empty `review` string; those render
  `content.reviewPending` ("Unconfirmed attribution — verify before relying on it") on the card, in
  the share image, and in the share/copy text. The internal review reason stays in the data and is
  not shown.
- **Data source** the `grade` field on every item; `review` on 17.
- **Strings** `content.grade*`, `content.reviewPending`, `content.reviewPendingLong`,
  `missingData.grade-unknown`.
- **Native notes** Do not "improve" an Unknown into a Sahih. The flag is the feature: an Unknown grade
  beats a confident error, and the same rule must survive the port.
- **Done when** the count of items rendering an explicit grade equals the count in the data, and the
  17 flagged items carry the notice on every surface that shows them.

### D-03 — The Qur'an corpus

- **ID** D-03 · **Where** `data/quran/{1..114}.json`, `data/quran-meta.json`
- **What it does** The complete text: 114 surahs, **6,236 ayahs**, 30 juz, Uthmani script, with the
  English translation inline.
- **Behaviours and states** Loaded lazily per surah (never at boot), cached in `state.quran`
  (ephemeral). Meta carries `number`, `nameAr`, `nameEn`, `nameTransliteration`, `ayahCount`,
  `revelationType`, `juz[]` per surah, plus the 30 juz rows. A contract test pins the corpus verse
  counts to `quran-meta` for all 114 surahs.
- **Data source** `data/quran/` (114 files, 2.5 MB), `data/quran-meta.json`.
- **Strings** `quran.*` (36). Surah names come from meta, not from the dictionary.
- **Native notes** Bundle the corpus. The web app's default is "Qur'an + mushaf download once by
  default (~2.7 MB gzipped)" (`settings.offlineEssentialsAuto`); a native app that cannot read the
  Qur'an on a fresh install with no network is a regression against the web app.
- **Done when** all 6,236 ayahs render and the per-surah counts match `quran-meta` exactly.

### D-04 — The 604-page Mushaf

- **ID** D-04 · **Where** `data/mushaf/{1..604}.json`, `data/mushaf-meta.json`,
  `js/services/mushaf.js`
- **What it does** A page-faithful Madani mushaf: **604 pages**, with `surahFirstPage`,
  `juzFirstPage`, `chapterNames` and an `ayahPages` index.
- **Behaviours and states** **Every mark the print sets is drawn where it sets it.** The reader was
  dropping the waqf, hizb and sajdah marks that fall at a line break or before a verse's first word, and
  one ayah was not drawn at all (As-Saffat 130, page 451): 708 places across the 604 pages, four of them
  the words of that ayah. Both are fixed, and every mark the print sets now appears where it sets it.
  **The page keeps its text offline.** A file the page needs to place a verse's words on a printed line
  was never stored for offline use, so opening the mushaf once online and again without a connection
  gave a page with no text on it; it is stored now, and a saved mushaf opens with its text.
  **The page keeps the print's shape**, and its default face is the Complex's Uthmani Hafs face: the
  line breaks are the printed page's, not a reflow, and a shared verse carries the mushaf's own text rather than a reconstruction of
  it. A spread renders as **two printed pages**, not one page beside a stretched copy, and the page fits
  the screen it is given instead of a fixed width. It costs nothing until it is asked for: the printed
  page is not fetched or built for a reader who never opens it, its stored copy repairs itself when it is
  damaged, and a page that cannot be filled says so rather than showing a blank sheet.
  **The page takes the screen and fills it.** Opening it draws no bar above the page and nothing over
  it, the type is as large as the width allows, zoom enlarges the type rather than the frame around it,
  every line stays reachable, and the lines run from the top of the screen to the bottom so the first and
  last lines are no longer cut. The surah's name and the basmala are drawn on the page as the print sets
  them. The composite stylesheet and the facsimile module that used to build the page are gone: the page
  is drawn from the line grid, not composited from an image.
  The bundled default face draws every mark the corpus uses (#329): a face
  that cannot draw a mark the text carries renders a blank or a substitute glyph, so the face is checked
  against the corpus rather than against a sample. Pages load lazily per page or per spread; `ayahPages` answers "which page
  carries 2:255". Page math is pure: odd pages are right pages; `spreadRightPage`, `spreadLeftPage`,
  `nextSpreadPage`/`prevSpreadPage` return null at the covers.
- **Data source** `data/mushaf/` (604 files, 1.7 MB), `data/mushaf-meta.json`.
- **Strings** `mushaf.*` (113).
- **Native notes** The page model is the whole point, and there are now two of them. The web page is
  this file's verse list, flowed into a paragraph and fitted by bisection. The Android build draws
  each page on the print's own line grid: `android/app/src/main/assets/mushaf/lines.json` carries, for
  all 604 pages, fifteen ruled lines (eight on pages 1 and 2), each line a line of verse, a centred
  surah name or a centred bismillah, and a verse line names **word ranges into our own text** rather
  than carrying text of its own, in placement units with a `groups` map for the one place our
  tokenisation splits a word the print counts as one (37:130). It is generated by
  `android/scripts/build-mushaf-lines.py` from the KFGQPC V1 1405H layout, and its provenance, edition
  comparison and byte hashes are in `android/docs/SOURCES.md`. The web's `data/mushaf/` carries no line
  data and has not changed, so the two are **different mechanisms serving the same mushaf**, and a port
  must not assume the web's. The grid is not a facsimile either: it says which words sit on which line
  and nothing about where they sit, and the bundled faces do not carry the print's line widths. The
  paper colours (D-07) apply to the page surface in both.
- **Done when** page N shows exactly what page N shows on the web app, in both single and spread mode.

### D-05 — Translations: five editions

- **ID** D-05 · **Where** `data/translations/{ur-jalandhry,fr-hamidullah,tr-diyanet,id-kemenag}/`,
  `js/core/config/quran.js` (`TRANSLATION_EDITIONS`)
- **What it does** One inline English translation plus four complete overlay editions.
- **Behaviours and states** `en-sahih` (Sahih International) is **inline in the corpus** and is the
  default. Four overlays ship as per-surah files (114 each): `ur-jalandhry` (Urdu, RTL),
  `fr-hamidullah` (French), `tr-diyanet` (Turkish), `id-kemenag` (Indonesian). An overlay merges onto
  the corpus at load time without mutating either input; the Arabic text is always the app's own.
  Settings allows a primary edition plus a second (B) and a third (C) compare edition; `en-sahih` is
  excluded from the compare pickers because it is already inline.
- **Data source** the four directories (5.1 MB) plus the corpus; `TRANSLATION_EDITIONS` declares id,
  native name, language, translator, dir and `inline`.
- **Strings** `settings.translation*`, `settings.compare*`, `quran.compare*`.
- **Native notes** Keep the translator attribution visible next to the text, in the translation's own
  script, exactly as the picker does ("native name — author"). A translation without its translator
  is an unattributed religious claim.
- **Done when** every edition renders per ayah with its translator named, and switching editions does
  not lose the reader's position.

### D-06 — Tafsir: 16 editions, 8 bundled and 8 on demand

- **ID** D-06 · **Where** `data/tafsir-editions.json`, `data/tafsir/{edition}/{surah}.json`,
  `js/core/config/quran.js` (`TAFSIR_TEXT_URL`, `TAFSIR_REMOTE_URL`)
- **What it does** Tabbed commentary in the ayah study panel, with a second and third source for
  comparison.
- **Behaviours and states** 16 editions, 8 bundled (always offline) and 8 fetched on demand from one
  public host (`raw.githubusercontent.com`, the `spa5k/tafsir_api` dataset) only when the reader taps
  Download; once fetched it is cached forever, cache-first, because a classical tafsir's text for a
  given ayah does not change. Bundled: `muyassar` (default), `mukhtasar`, `en-mukhtasar` (English),
  `jalalayn`, `jadwal`, `irab-muyassar`, `tahlil-kalimat`, `gharib`. On demand: `saadi`, `ibn-kathir`,
  `qurtubi`, `tabari`, `baghawi`, `wasit`, `tanwir-miqbas`, `darwish`. Each edition carries `nameAr`,
  `nameEn`, `authorAr`, `authorEn` and `category` (`tafsir` or `grammar`).
- **Data source** `data/tafsir/` (8 dirs × 114 files, 51 MB), `data/tafsir-editions.json`.
- **Strings** `tafsir.*` (11), `settings.defaultTafsir`.
- **Native notes** The on-demand path is a network dependency on a mutable upstream (`main` branch);
  this is an open provenance issue (L-05). Bundle the eight bundled editions; make the other eight an
  explicit download with the same "downloaded forever after" behaviour.
- **Done when** the eight bundled editions read offline and the eight on-demand ones state that they
  are not downloaded (never a silent empty panel — `missingData.tafsir-missing`).

### D-07 — Mushaf papers, typefaces and the Arabic text font

- **ID** D-07 · **Where** `js/core/config/views.js` (`MUSHAF_FONTS`, `MUSHAF_PAPERS`,
  `ARABIC_TEXT_FONTS`), `assets/fonts/`
- **What it does** Independent of the app theme, the way a printed mushaf's paper does not change when
  the room lights do.
- **Behaviours and states** 11 papers with `bg`/`ink`/`border`/`dark`: ivory `#FBF6E9` (default),
  sepia `#F1E4C6`, parchment `#EFE6D3`, white `#FFFFFF`, madinah `#FDFDF6`, cream `#F7E6A2`,
  royal-black `#101010` (dark), mint `#EEF6EF`, rose `#FBEEEE`, night `#1B2420` (dark), amoled
  `#000000` (dark). 4 mushaf typefaces: `hafs` (default; Uthmani Hafs, the KFGQPC face the print was
  set in), `amiriQuran`, `scheherazade`, `amiri`.
  The Arabic typeface is **two settings, not one** (v5.17.346), and the split is by what the reader is
  reading. `arabicFont` (`amiri` default) is the first row: the adhkar, the du'a cards and the tasbih
  follow it. `quranFont` (`amiri` default) is the second row: the Qur'an reader follows that one, so a
  reader who picks a face for the Qur'an page does not change the adhkar with it, and the reverse is
  also true. Each offers `amiri`, `amiriQuran`, `scheherazade` and `system`, and **neither** applies to
  the mushaf, which keeps its own face (`mushafPrefs.font`).
- **Data source** the three frozen arrays; the fonts are bundled (OFL) and precached.
- **Strings** `mushaf.paper.*`, `mushaf.font.*`, `settings.arabicFont*`.
- **Native notes** Ship Amiri, Amiri Quran and Scheherazade New as assets; "system" must resolve to
  the device's own Arabic face. The paper is a page surface colour, not a theme: a dark-mode reader
  can still want an ivory page.
- **Done when** changing paper or font repaints only the page surface, and the Arabic text font
  setting cannot change the mushaf.

### D-08 — Hadith: 8 books, 34,239 narrations

- **ID** D-08 · **Where** `data/hadith/index.json`, `data/hadith/{book}.json`,
  `js/services/hadith.js`, `js/app/hadithData.js`, `js/domain/hadithSearch.js`
- **What it does** The Ahadeeth library: book grid, book reader with chapter filter, in-book and
  cross-book search, pagination, bookmarks, notes, memorize mode, daily hadith.
- **Behaviours and states** Eight books, 34,239 narrations total:

  | Book       | Narrations |
  | ---------- | ---------- |
  | `bukhari`  | 7,580      |
  | `muslim`   | 7,360      |
  | `nasai`    | 5,679      |
  | `abudawud` | 5,272      |
  | `ibnmajah` | 4,340      |
  | `tirmidhi` | 3,926      |
  | `nawawi`   | 42         |
  | `qudsi`    | 40         |
  | **Total**  | **34,239** |

  **The six collections ship Arabic alone.** The English translation was removed, so they carry no
  hadith translation and no English search; the two forties keep their English, with a line saying
  the source of that translation is not established (`hadith.translationProvenance`, singular
  `hadith.translationProvenanceOne`). 34,157 of the 34,239 rows are in the six.

  Books load on demand (50 MB total). Text is data and is escaped before rendering. Chapter names in
  Arabic and per-hadith grades/narrators ship **only where a graded source exists**: until it does,
  the Two Sahihs badge is the only grade in the UI (D-09, L-03).

- **Data source** the eight files plus `index.json` (which carries `books[].count`, the cross-check
  for the total).
- **Strings** `hadith.*` (91), `hadith.grade.*`.
- **Native notes** 50 MB of text: store in Room or ship as compressed assets, and page it — the web
  app paginates and never renders a whole book at once.
- **Done when** the book grid, a book reader and cross-book search all work offline for a downloaded
  book, with the same 34,239 total.

### D-09 — Hadith study aids: narrators, grades and the honesty of both

- **ID** D-09 · **Where** `js/domain/hadithStudy.js`, `js/domain/hadithRef.js`,
  `js/domain/hadithClipboard.js`
- **What it does** Narrator lines, a grade guide, the hadith's own name, and what Copy/Share produce.
- **Behaviours and states** Narrator lines are **derived** from the matn/isnad wording with
  high-confidence patterns only; anything ambiguous yields null and the card shows no narrator line
  rather than a wrong one. A hadith names itself as "Bukhari 4757", never as a bare number, and the
  give-up notice names the same thing the card header shows. Copy and Share produce exactly what the
  card shows, through one predicate so they cannot drift.
- **Data source** the book documents; no separate narrator file ships.
- **Strings** `hadith.narrator*`, `hadith.grade.*`, `hadith.copy*`.
- **Native notes** This is a _derivation_, not data. If the native app cannot port the patterns
  exactly, show no narrator line; a wrong narrator is a religious error, a missing one is not.
- **Done when** no hadith renders a narrator the derivation would not produce, and no hadith renders a
  grade the data does not carry.

### D-10 — Word study: grammar, i'rab, roots and the lexicon

- **ID** D-10 · **Where** `data/quran-words/{1..114}.json`, `data/quran-word-study/` (114 + index),
  `data/quran-dict.json`, `data/quran-roots.json`, `data/quran-roots-full.json`,
  `data/quran-roots-meaning.json`, `js/domain/wordStudy.js`, `js/domain/roots.js`,
  `js/domain/lexicalProvenance.js`
- **What it does** Tap a word in either reader: lemma, root, part of speech, case/mood, verb form,
  gloss, and every other occurrence of the root.
- **Behaviours and states** Four blocks resolve from three lazy tiers, fetched once per session and
  never persisted: `wordDict` (**4,763** lemma entries), `rootsMeaning` (**1,651** root core-senses,
  AR+EN), and the per-surah grammar records. Definition order: dict → corpus gloss → root sense.
  I'rab composes only from record fields, subtype first. Root indexes: 1,651 roots, a capped popover
  index (`quran-roots.json`) and the uncapped full index (`quran-roots-full.json`). Coverage is
  contract-pinned in both directions: every corpus lemma has an entry and every entry has a lemma.
  Every lexical field resolves to a sourced list or an explicit applicability state rather than a
  fabricated synonym; an empty array renders nothing. A study that fails to load says so instead of
  showing an empty sheet: `buildWordStudyFailedPanel` (`js/views/tafsirPanel.js:568`) renders
  `wordStudy.failedTitle` ("Word Study didn't load") and `wordStudy.failedHint` ("The word, its
  grammar and its sources did not arrive. Try again, or open the tafsir for this ayah instead.") with
  a Retry button (`data-action="word-study-retry"`).
- **Data source** the six files above (65 MB for the words tier).
- **Strings** `wordStudy.*` (68), `roots.*` (19).
- **Native notes** The lexicon notes are **app-authored study notes**, not corpus data and not fatwa;
  keep the disclaimer and keep the "no entry → say nothing" behaviour.
- **Done when** tapping any word in any surah yields either sourced detail or an honest empty state,
  and the same root list appears from both readers.

### D-11 — Recitation audio: 312 catalog voices, 16 verse voices, custom servers

- **ID** D-11 · **Where** `data/reciters.json`, `data/audio-providers.json`,
  `js/core/config/quran.js` (`QURAN_RECITERS`), `js/services/audioCatalog.js`
- **What it does** Two audio systems: whole-surah files from a 312-voice catalog, and verse-by-verse
  recitation from a fixed CDN namespace of 16 voices.
- **Behaviours and states** The catalog ships **312** mushafs from mp3quran.net and quranicaudio.com,
  each `{id, nameEn, nameAr, rewaya, server, source}`, all serving `001.mp3…114.mp3`. A reader can add
  **any** server following that pattern (`settings.customReciters`), and the URL must be `https`
  (http only for localhost/LAN). The verse engine has 16 allowlisted voices (`ar.alafasy` default).
  Availability is _learned_, not probed: a 404 marks that surah unavailable for that voice instead of
  HEADing 114 files. Audition plays one fixed sample (Surah 112) once, streaming only.
- **Data source** `data/reciters.json` (312 rows); the CDN patterns in `core/config/quran.js`.
- **Strings** `audio.*` (144).
- **Native notes** These are third-party CDNs; a native app can do better with Media3/ExoPlayer and
  real background playback, which is the single biggest native win (X09). Keep the learned-availability
  behaviour: do not HEAD 114 URLs on a mobile connection.
- **Done when** a chosen voice plays a whole surah, a single ayah and a range, offline for downloaded
  surahs, and an unavailable surah says so instead of hanging.

### D-12 — Tajweed: 24 rules, 8 stages, 17 sessions, a practice pool

- **ID** D-12 · **Where** `data/tajweed-rules.json`, `data/tajweed-sites.json`,
  `data/tajweed-sources.json`, `data/tajweed-course.json`, `data/tajweed-practice.json`,
  `js/domain/tajweed.js`, `js/domain/tajweedRules.js`, `js/domain/tajweedSites.js`,
  `js/domain/tajweedCourse.js`
- **What it does** Colour-codes recitation rules on the Qur'an text, teaches them in a course, and
  drills them.
- **Behaviours and states** **24 rules** across families, classified by a deterministic classifier
  that runs against this app's own Uthmani text (a third-party annotation set drifted by surah 2, so
  alignment by character index was abandoned). Two conventions are declared: `dar-al-maarifah`
  (default) and `lpmq`. The course is **8 stages, 17 sessions**, madd-first, sequenced along the
  classical gradient; it owns order and progress, never the teaching text. The practice pool has 3
  levels and 24 rule keys, built from the same classifier so a drill can never disagree with the
  colouring. Colouring is **off by default**; underlines are on.
- **Data source** the five JSON files (2.8 MB pool) and the classifier in `js/domain/tajweed.js`
  (1,652 lines).
- **Strings** `tajweed.*` (16), `tajweedCourse.*` (27), `practice.*` (61).
- **Native notes** The classifier is the hard part and it has known false positives (L-16…L-24). Port
  it with its tests, not from its documentation, and keep the convention declaration visible: a
  declared preference is not a claim of completed verification (`views/tajweedConvention.js`).
- **Done when** the classifier's output for a fixed ayah set matches the web app's byte for byte, and
  the drill scores from that same output.

### D-13 — Prayer methods: 7 conventions, angles, and a verified flag

- **ID** D-13 · **Where** `data/prayer-methods.json`, `js/domain/prayer.js` (`METHODS`),
  `js/domain/timezone.js`
- **What it does** The calculation conventions the times engine offers.
- **Behaviours and states** Seven methods, each with `angles` and a `source` block:

  | id                      | Fajr  | Isha                                  | Region                      | `source.verified` |
  | ----------------------- | ----- | ------------------------------------- | --------------------------- | ----------------- |
  | `MWL` (default)         | 18°   | 17°                                   | Worldwide default           | false             |
  | `ISNA`                  | 15°   | 15°                                   | North America               | false             |
  | `Egyptian`              | 19.5° | 17.5°                                 | Egypt and the Levant        | false             |
  | `Karachi`               | 18°   | 18°                                   | South Asia                  | false             |
  | `UmmAlQura`             | 18.5° | 90 min after Maghrib (120 in Ramadan) | Saudi Arabia                | false             |
  | `Tehran`                | 17.7° | 14° (Maghrib angle 4.5°)              | Iran                        | false             |
  | `MoonsightingCommittee` | 18°   | 18°                                   | Wherever the method is used | **true**          |

  Six of seven are corroborated only by secondary sources; the UI renders the source line as
  "Source (unverified): {body}" so an unverified body can never read as an endorsement
  (`prayer.methodSource`). Asr is a separate choice (`Standard` default, the Shafi'i/majority rule) and
  high latitudes get a documented one-seventh-of-night fallback with `times.unreachable` flags that
  views must surface.

- **Data source** `data/prayer-methods.json` (7 rows), pinned equal to the engine and the i18n keys by
  a contracts test.
- **Strings** `prayer.method.*`, `prayer.methodNote.*`, `prayer.methodRegion.*`,
  `prayer.methodSource`.
- **Native notes** Port the engine, not a library: the web engine is golden-tested against an
  independent NOAA reference and returns day-relative hours in `[−24, 48)`. A library that returns
  wrapped clock times reintroduces the midnight-wrap bug the web app already fixed.
- **Done when** the native engine reproduces the web engine's times for a fixed city/date matrix,
  including two DST transitions and one polar latitude.

### D-14 — Calendars: the tabular Hijri calendar

- **ID** D-14 · **Where** `js/domain/calendar.js`, `data/special-days.json`
- **What it does** Gregorian ↔ Hijri conversion and the occasions that hang off it.
- **Behaviours and states** Conversion uses the **civil tabular** Islamic calendar (epoch 1 Muharram
  1 AH = 16 July 622 CE Julian). It is arithmetic and typically within **±1–2 days** of local
  moon-sighting announcements; the UI says so (`calendar.estimateNote`) and every derived date is
  labelled "estimated" (Eid, the Ramadan countdown). Special-day content: 24 items in 2 categories.
- **Data source** `domain/calendar.js`; `data/special-days.json`.
- **Strings** `calendar.*` (31), `specialDays.*`.
- **Native notes** Android's `HijriCalendar` (Umm al-Qura) will disagree with the tabular calendar by
  a day or two. Pick one and label it: two calendars inside one app is the defect this entry exists to
  prevent. The web app's open issue (L-12) is exactly this mismatch.
- **Done when** a date renders the same Hijri day on both platforms across a 10-year span, or the app
  states which calendar it used on the screen where it matters.

### D-15 — On-device content that is not a corpus

- **ID** D-15 · **Where** `data/zakat-notes.json`, `data/reflections.json`,
  `data/whats-new.json`, `data/lexical-review-queue.json`, `data/lexical-provenance-schema.json`
- **What it does** Explanatory notes, the reflections library, the in-app release notes, and the
  editorial review queue.
- **Behaviours and states** `zakat-notes.json` holds the fiqh-basis notes shown beside the calculator
  (Hanafi-majority mainstream, stated in-app). `whats-new.json` is generated from `docs/RELEASES.md`
  by `scripts/whats-new.mjs` and shows the **beginning** of each entry, marked with an ellipsis when
  cut; entries are English for now and the UI says so (`about.whatsNewEnglish`). The lexical review
  queue and the provenance schema are maintainer data, not rendered.
- **Data source** the five files.
- **Strings** `about.whatsNew*`, `zakat.note.*`.
- **Native notes** The What's-new list is a generated artefact: regenerate it from the same source or
  omit it. Do not hand-write release notes in the app.
- **Done when** every explanatory note the calculator shows is the one in `zakat-notes.json`, with its
  basis stated.

---

## 4. Screens

One entry per route, plus the surfaces that are not routes but that a person still experiences as a
screen (a full-screen mode, a sheet that owns a whole task). Order is the build order.

### S01 — Home (the Today landing)

- **ID** S01 · **Where** `js/views/home.js` (1,711 lines), route `home`, `js/domain/homePanels.js`,
  `js/domain/homeInvitations.js`, `js/domain/nudge.js`, `js/domain/quickTiles.js`,
  `js/domain/adhkarTiming.js`, `js/domain/lastPosition.js`
- **What it does** The landing screen: the next prayer as a hero card, today's status, the ways back
  into unfinished reading, three gentle invitations, and 13 content panels the reader can reorder and
  hide.
- **Behaviours and states** Fixed chrome, always rendered: the prayer hero (next prayer name, countdown
  ticking every second, label above, time beneath — the card shape is a decision, not an accident),
  the prayer ribbon, eight quick tiles (`mushaf`, `morning`, `evening`, `tasbih`, `prayer`, +4 more;
  order is usage-driven until the reader customizes it in `settings.quickOrder`), the nudge line, and
  the onboarding wizard while it is unfinished. Then 13 panels in the saved order
  (`settings.homeOrder`), each individually hideable (`settings.hiddenHome`): `ramadan`, `checklist`,
  `continue`, `progress`, `verse`, `hadith`, `hifz`, `hadithreview`, `review`, `worship`, `recent`,
  `favorites`, `collections`. The `worship` panel is today's five rows — prayers n/5, Qur'an pages,
  dhikr count, fasting, sadaqah — each row opening its own screen, and the sadaqah row carries the
  one-tap gift log and its same-day undo (S50). A fresh install shows only `continue` and `progress`
  (plus `ramadan`, which renders nothing off-season) — the density cap is deliberate. Unknown or stale
  panel ids degrade to the default position or stay visible, so a backup from a newer version can never
  blank Home. The adhkar window badge appears only inside a real window (Fajr→Dhuhr for morning,
  Asr→Isha for evening; clock fallback 4:00–12:00 and 15:00–21:00 before a location exists) and shows
  **no badge** outside both rather than a wrong one. Three below-fold invitations (Hijri date note,
  Friday Al-Kahf, Ramadan countdown) can be dismissed for the day only (`settings.dismissedInvites`).
  Empty state: a Home with every panel hidden still renders the hero, tiles and a way back in.
- **Data source** `state.library` (counts and categories), prayer times (D-13), `state.statistics`,
  `state.lastPosition`, `data/reflections.json`.
- **Strings** `home.*` (101), `nudge.*` (10), `quickTile.*`, `worship.*` (22).
- **Native notes** This screen is a scroll of independent cards; build each panel as its own composable
  with its own empty state so a missing corpus degrades one card, not the screen. The countdown must
  tick from a single ticker (the web app has one for prayer and one for Ramadan) — do not start a
  coroutine per card.
- **Done when** every panel renders, hides and reorders from settings, and the hero countdown survives
  a timezone change without a restart.

### S02 — Azkar library browser (route `library`)

- **ID** S02 · **Where** `js/views/library.js` (325 lines), `js/views/home.js` (`adhkarBrowserHTML`,
  shared component), `js/app/handlers/content.js`
- **What it does** The front door of the remembrance content: ranked tiles for every category across
  the nine libraries, a mood row, the invitations, and the banner-level management surface.
- **Behaviours and states** Reading mode renders the same browser component Home uses (one component,
  two places). Tiles rank by the reader's own usage where there is any, book order otherwise. Two
  modes on the same route: **reading** and **manage** (`content-manage-toggle`), and manage mode never
  survives navigation. In manage mode every library row exposes: reorder its sections
  (`content-move-library`), edit / hide / true-delete the library
  (`content-edit-library`, `content-hide-library`, `content-delete-library`), restore a hidden or
  deleted library (`content-restore-library`), add a section (`content-new-category`), schedule the
  library as a reminder (`content-schedule`), and set per-library field visibility
  (`library-field-toggles`). A "restore all" path exists (`confirm-content-restore-library`). Empty
  state: a fully hidden catalog renders the empty state with a route back to restore.
- **Data source** `state.library.documents` (the **lensed** documents, not `library.raw` — see X06).
- **Strings** `library.*` (13), `content.*` (49), `mood.*` (12).
- **Native notes** Manage mode is a per-surface editing gesture, not a screen: it must not survive a
  navigation, and it must not be reachable by deep link.
- **Done when** hiding a whole library in manage mode removes it from the browser and from search, and
  Restore brings it back with its reader edits intact.

### S03 — Category list and the dhikr card

- **ID** S03 · **Where** `js/views/category.js` (298 lines), `js/ui/card.js`, route `category/:id`,
  `js/app/handlers/content.js`, `js/app/handlers/items.js`
- **What it does** The working surface: a category's cards, each counting on tap, with every card
  affordance the app has.
- **Behaviours and states** Card body is a count target (`counter-tap` on the article) — counting never
  requires aiming. Controls inside the card own their taps by DOM proximity: listen
  (`play-dhikr-audio`), favorite (`toggle-favorite`), card menu (`open-card-menu`), open focus
  (`open-focus`), and the count pill. A card shows: title, Arabic matn, transliteration and
  translation (per the language rule, PL-06), virtue, reference, grade chip, and the
  unconfirmed-attribution notice where flagged. **Listen is built and unarmed**: the control renders
  only when the card carries a verified recording (`hasVerifiedDhikrAudio`, `js/core/schema.js:105`,
  which `js/ui/card.js:276` calls), and no card does. Every `audio` value in the catalog is null, so the
  button cannot appear; it stays documented because the next person to add audio should not build it
  again, and because the reason there is no audio is a scholarly question rather than an engineering
  one (L-25). Reaching the target completes the cycle, fires the
  completion micro-interaction, and (per `domain/completedCards.js`) the finished card leaves the list
  for the session so the next supplication slides up — session-only memory, deliberately not
  persisted. Manage mode per card: hide, reorder up/down, retarget (`content-target-step`), edit,
  duplicate, delete, restore, and add a card (`content-new-item`). Category header carries a back-link
  to the library (invariant I1). Empty state: a category whose items are all hidden renders the
  empty-state builder, not a blank list.
- **Data source** lensed library documents; `state.counters` for progress.
- **Strings** `category.*` (10), `card.*` (19), `count.*` (249), `content.*` (49).
- **Native notes** The whole-card tap target is the most important detail on this screen. In Compose,
  put the counter on the card's own clickable and let the inner buttons consume their own clicks —
  a tap that misses a 33px pill by 4dp is the bug this rule exists to prevent.
- **Done when** a tap anywhere on a card body increments, an inner control never increments, and the
  count survives process death.

### S04 — Focus mode

- **ID** S04 · **Where** `js/views/focus.js` (372 lines), `js/app/focusRuntime.js`,
  `js/app/focusWakeLock.js`, `js/services/focusQueue.js`, route `focus/:cat/:item`
- **What it does** One dhikr at a time, chrome-free, with the whole stage as the button.
- **Behaviours and states** The entire content stage counts (invariant I7); the dial is a progress ring
  first and a button second. Previous/next move through the rest of the category
  (`focus-adjacent`), and completion auto-advances when `settings.autoAdvanceFocus` is true (default
  true; the setting carries an explicitness marker so a pre-v5.17.82 persisted `false` is treated as
  the old default). Per-item controls: reset (`focus-reset`), undo last tap (`count-undo`, live for
  **60 seconds**), favorite, menu, listen, by-heart reveal/review, and a screen-wake toggle
  (`focus-wake-toggle`). Text size steps ±5% between 85% and 160% and writes the same
  `settings.arabicFontScale` the accessibility slider writes (one value, two controls). Exit is a ✕
  plus footer arrows; Esc/back exits to the category. Keyboard: arrows for items.
- **Data source** lensed library documents, `state.counters`, `state.byHeart`.
- **Strings** `focus.*` (22), `count.*`.
- **Native notes** `FLAG_KEEP_SCREEN_ON` replaces the wake-lock dance; the size control must write the
  same shared preference, not a focus-only value. Auto-advance must be cancellable by the reader
  mid-transition.
- **Done when** a reader can complete a whole category in focus mode with one thumb, and the screen
  never sleeps while the wake toggle is on.

### S05 — Favorites

- **ID** S05 · **Where** `js/views/favorites.js` (162 lines), route `favorites`
- **What it does** The flat list of everything hearted, sortable.
- **Behaviours and states** Three sorts: recent, alpha, most-read (`FAVORITE_SORTS`), carried in the URL
  as `?sort=` with replace-not-push history so sorting does not spam the back stack; an unknown sort
  falls back to recent and the search box preserves the sort. Per row: move to a collection
  (`open-move-picker`), unfavorite, open. "Unfavorite all" is confirmed before it runs. Empty state:
  the empty-state builder with a way to the library.
- **A favourite whose card the corpus retires disappears on restore** (v5.17.339).
  `js/core/retiredIds.js` lists 258 retired item ids and 16 retired category ids, and
  `js/core/state/restore.js:390` filters favourites through them (line 712 does the same for the
  category counts), so a bookmark to a card the library no longer holds vanishes instead of dangling as
  a row that opens nothing. This is the only thing standing between a corpus rebuild and a reader's
  saved list silently breaking: keep the filter, and keep it as data rather than a condition in the
  view.
- **Data source** `state.favorites`, filtered through `js/core/retiredIds.js` on restore.
- **Strings** `favorites.*` (10).
- **Native notes** Keep the sort in the URL so a native deep link reproduces the same view.
- **Done when** the sort survives a process restart and a deep link, and unfavorite-all requires a
  confirmation.

### S06 — Collections and a single collection

- **ID** S06 · **Where** `js/views/collections.js` (76 lines), `js/views/collection.js` (153 lines),
  routes `collections`, `collection/:id`
- **What it does** Reader-made lists of items across libraries, with sharing and bulk add.
- **Behaviours and states** Create from a name prompt or from four suggestions
  (`COLLECTION_SUGGESTIONS`: morning-routine, ramadan, travel-kit, healing). Per collection: rename,
  share as text (`buildCollectionShareText`), delete (confirmed), bulk "add all missing favorites"
  (`collection-add-favorites`), per-item up/down reorder, and move-to-collection. Reorder controls hide
  while a filter is active, because moving a filtered row would silently reorder invisible neighbours.
  Two session starts: from the beginning, or from where the reader left off. Empty state: a collection
  with no items says so and offers the bulk add.
- **Data source** `state.collections` (`[{id, name:{en,ar}, items:[ids], createdAt}]`).
- **Strings** `collections.*` (17).
- **Native notes** The share text is plain text (no image); the share-image feature is per item (X05).
- **Done when** a collection can be created, filled, reordered, shared as text and deleted, and the
  deletion is recoverable only by re-creating it (it is confirmed for that reason).

### S07 — Browse by need (mood)

- **ID** S07 · **Where** `js/views/mood.js` (139 lines), `js/domain/moods.js`,
  `js/services/moodSelection.js`, route `mood`
- **What it does** A curated cross-library list of duas and adhkar for how a person feels right now.
- **Behaviours and states** Curated moods (anxious, forgiveness, grateful, healing, protection,
  provision, decisions, patience, family, travel, sleep, heart — the ids in `domain/moods.js`), each
  matching **both** whole categories from the bundled libraries and item tags anywhere in the index, so
  a prophetic dua can surface under a mood even though it lives in another library. Cards reuse the
  category card pattern, so every affordance (count, favorite, listen, focus, menu) works unchanged.
  There is a temporary selection mode for building a collection from mood results
  (`mood-select-start` → `mood-selection-add` → `mood-selection-create` / `-destination`), which is
  session-only.
- **Data source** the item index plus `domain/moods.js` mappings.
- **Strings** `moods.*` (11), `mood.*` (12).
- **Native notes** The mood mapping is content, not code: keep it in one data structure so a scholar
  can revise it without touching the screen.
- **Done when** each mood returns the same item set the web app returns for the same catalog.

### S08 — Global search

- **ID** S08 · **Where** `js/views/search.js` (428 lines), `js/domain/search.js`,
  `js/domain/quranSearch.js`, `js/domain/hadithSearch.js`, `js/domain/tafsirSearch.js`,
  `js/domain/rootAwareSearch.js`, `js/domain/searchPagination.js`, route `search`
- **What it does** One search box over the library, the Qur'an (Arabic and translation), hadith,
  tafsir and roots.
- **Behaviours and states** Two scopes, persisted in `settings.searchScope`: `all` (whole library +
  Qur'an + tafsir corpora) and `saved` (favorites and collection items only). Arabic search is
  diacritic-insensitive (`stripQuranAnnotations` + `normalizeSearch`); hadith search requires every
  query term to appear (AND) with exact-phrase ranking on top; root-aware search bridges Latin
  transliteration to Arabic script ("sabr" finds "ṣabr"). Results are paginated explicitly as
  "Page X of Y" with Previous/Next and per-corpus counts (`searchPagination.js`) — the old
  load-more window is gone. Search history is stored (`state.search.historyList`) and clearable.
  Typing replaces history rather than pushing it. Empty state: no results renders the empty-state
  builder with the scope switch still visible, so a reader can widen the search.
- **Data source** the item index built at boot from the lensed library, plus the lazily built Qur'an,
  hadith and tafsir indexes.
- **Strings** `search.*` (30), `search.scopeAll`, `search.scopeSaved`.
- **Native notes** Build the indexes off the main thread and keep the AND semantics: an OR search that
  returns more results is a worse search, not a better one.
- **Done when** the same query returns the same result set and the same page boundaries on both
  platforms.

### S09 — Command palette

- **ID** S09 · **Where** `js/views/palette.js` (615 lines), `js/app/palette.js`,
  `js/app/paletteTyping.js`, `js/app/handlers/navigation.js` (`open-palette`)
- **What it does** A Spotlight-style overlay that reaches everything: destinations, surahs by name or
  number, ayahs, adhkar, reciters, hadith books, and a few global actions.
- **Behaviours and states** Opened from the top bar search shortcut. Results are grouped, keyboard
  navigable (↑ ↓ Enter Esc), with `<mark>` highlighting on literal matches. `parseReference` accepts
  typed references (a surah name or number, `2:255`, a hadith reference) so a reader can jump straight
  to a verse. Not a route: it is an overlay, and it never appears in history. Empty state: a query with
  no match shows the groups that do match and nothing for the rest.
- **Data source** the item index, surah meta, the hadith index, the reciter catalog.
- **Strings** `palette.*` (25).
- **Native notes** Android: an `androidx.media3`-free search overlay is fine, but wire it to the same
  reference parser so "2:255" behaves identically.
- **Done when** typing "2:255" opens Al-Baqarah 255 from any screen, and Esc closes only the palette.

### S10 — Mushaf reader (route `mushaf`)

- **ID** S10 · **Where** `js/views/mushafReader.js` (799 lines), `js/views/mushafPlayer.js`,
  `js/views/mushafJump.js`, `js/views/mushafBookmarks.js`, `js/views/mushafPageFind.js`,
  `js/views/khatma.js`, `js/app/autoFit.js`, `js/app/fullscreen.js`, `js/app/mushafSwipe.js`,
  `js/domain/mushafFit.js`, `js/domain/gestures.js`
- **What it does** The 604-page Madani mushaf rendered the way a printed book looks: a double
  illuminated frame with corner flourishes, a surah-name cartouche and juz medallion in the margins,
  in-flow surah header bands and a gilded Bismillah.
- **Behaviours and states** Page turn by tap zones, by swipe (right-to-left book order: a finger
  moving right turns to the **next** page) and by keyboard (← = next, because the book is RTL). Two-page
  spread is **one decision**, not a CSS state: `mushafSpreadActive(prefs)` requires the persisted
  `mushafPrefs.spread` **and** a ≥900px viewport, and every path (render, page turn, arrow keys, swipe,
  data fetch, ayah tap) asks the same function, so a phone can never render half a page. True
  fullscreen is a separate contract from focus: it requests the native Fullscreen API (best effort),
  holds a wake lock re-armed on visibility, and syncs on `fullscreenchange`; its control bar auto-fades
  after 3s and returns on any pointer or key, keeping an opacity floor so the exit never disappears.
  In fullscreen, `app/autoFit.js` binary-searches the largest scale in `[0.6, 2.2]` whose measured
  content height fits each wrap, committing a per-wrap scale (the tightest page governs a spread) and
  never writing prefs; the first manual zoom flips `autoFit` off. Pinch (two-finger touchmove) and
  ctrl+wheel both write `mushafPrefs.fontScale` clamped 0.6–2.2, so the slider stays the single source
  of truth; the swipe handler refuses to fire during a pinch. Ayah tap opens the ayah detail
  (`mushaf-ayah-tap`) or toggles the inline study tray. Sheet (`mushaf-more`) hosts: jump drawer
  (**204 destinations** across three scrollers: page box, 114 surahs, 30 juz, 60 hizb), bookmarks with
  folders, page find (searches only the resident page or spread), display settings (font, paper, size,
  line spacing, page-flip animation, word study, underlines, tajweed colouring, Bismillah style,
  default tafsir, translation tray, spread), khatma track, and "view in reader". Hizb positions are
  approximate and labelled as such (`mushaf.hizbApprox`). Empty/error states: a failed page fetch
  renders error + Retry, never a blank page. **In fullscreen, each line is set from the width of the
  printed line** rather than grown until the column fills the screen, and each row is as tall as its own
  type: on a phone the lines used to run past the edge with their ends cut off, and a row's marks sat on
  the letters of the row below. The foot of the page is left as paper. **Manual zoom keeps every line
  inside the page**: at the top of the zoom slider the rows used to grow past the foot, and the hand-zoom
  setting keeps its own fixed row while the automatic fit follows the page's type. A spread is **two
  printed pages** side by side, the page fits the screen it is given, and a page whose text cannot be
  filled says so instead of rendering an empty sheet; the printed page is only built when a reader opens
  it, so it costs nothing to those who never do. **A tap on a verse opens it straight away**, with word
  study, tafsir, copy and bookmark reachable from the page, and the toolbar returning by a drag from the
  top of the page or by the handle at its foot. **The page holds still under the reader's hand**: a small
  update no longer resets it and redraws it a moment later, and a drag still turns the page now that the
  tap moved onto the word itself. _Both of those are measured by hand and no spec holds them yet -
  `todo-01MB3H0SNSNVHWKHEXC9Q0MTD4`; the mark comes off when the specs land._ **A zoomed page has a way back**: a Whole page control returns it to
  the size of the screen, because the zoom is persisted and the page otherwise stays wider than the
  screen on every open. A turn settles sooner after the gesture ends and no longer drops at the end of
  it. **A link to a verse opens on that verse**, and a reader who copies a link is told it copied; a turn
  draws the page once rather than twice. **While a recitation runs the page carries its controls**, the
  book opens when the recitation ends, and the reader can see which reciter is behind what they hear. **The
  page takes a size measured on the screen it is given**, and the panel reports the measurement.
  **The pages ahead load before the reader gets there**: the next pages are fetched ahead of the turn,
  so a turn lands on a page that is already there. A timing log in Settings, under Developer options and
  off by default, reports how long a turn took and when the page appeared, and says what it measures and
  what it does not. The top of the page says where the reader is, the printed page opens in its own
  typeface rather than a fallback, and a page can be kept on the phone for offline reading. Opening the page takes the whole screen: no bar and
  nothing drawn over it, the type as large as the width allows, zoom enlarging the type rather than the
  frame, the lines running head to foot, and the surah's name and the basmala drawn on the page. A page
  counts as read once it has been read, not when it loads.
- **Data source** `data/mushaf/` + `data/mushaf-meta.json` (D-04), `settings.mushafPrefs`.
- **Switching to the classic reader, and the place it keeps** The mushaf and S11 are two surfaces
  over the same book, and the switch between them is a control in each view, not a setting:
  `quran.viewInMushaf` in the classic reader opens the same surah here through
  `mushaf-open-at-surah` (`js/app/handlers/quran.js:514`), and the home screen's continue card uses
  the same action. The place carries at **surah granularity only**: the action resolves the surah to
  its first page through `mushaf-meta.json`'s `surahFirstPage` map (S55 → page 531, S56 → page 534),
  so a reader who stops at Ar-Rahman 68 and switches lands at the start of Ar-Rahman and has to find
  their place by eye. That is the behaviour a port copies; verse granularity would be a change to the
  web app first. The two surfaces also share no fit: the auto-fit scale above belongs to this page
  box, and the classic reader reflows with no scale at all.
- **Deep-link reveal, and the watch that keeps it honest** A deep-linked verse
  (`#/mushaf?s=2&ay=255`) is marked `.mushaf-ayah--target[data-surah][data-ayah]` and revealed with
  **one** `scrollIntoView` (`renderer.js` `revealMushafTarget`, which hands the watch to
  `app/keepInView.js`). Nothing re-runs that on a re-render, so the watch covers the gap: if a
  re-render leaves the marked verse off screen, the app brings it back — **inside a 3,000 ms window
  only**. Three rules make it safe, and all three are contract-tested
  (`tests/e2e/mushaf-reveal-contract.spec.js`): the re-scroll budget is not spent on the reveal's own
  smooth animation (a slow device used to spend both re-scrolls mid-animation and then stop watching);
  a **trusted reader gesture ends the watch**, because dragging a reader back to a verse they have
  started reading is worse than the miss the watch exists to prevent (synthetic scrolls are ignored on
  purpose); and once the window closes the app does not move the reader at all. A port that re-reveals
  without the window, or with no gesture disarm, reproduces a worse bug than the one this fixes.
  **A refusal is proved, not assumed** (v5.17.336). Two identical geometry reads 200 ms apart are a
  fact about the page only if the scroll was given a chance to move it; under load the smooth scroll
  had not begun, so the watch ended for good and the verse the reader asked for stayed below the fold.
  There are three states now: the page moved and came back to the same place is a refusal; the page
  never moved and an **800 ms start window** has passed means the animation never began, so the scroll
  is re-issued as an **instant** one; and an instant scroll that leaves the geometry identical is
  proof, and the watch ends. The contract test makes the starved state permanent rather than
  load-dependent (smooth scrolls accepted and never move the page, instant ones go through). **One
  gap is open**: the mushaf reveal passes no `onGiveUp`, so a genuine give-up there is silent while
  the reader and hadith paths both say so. That is queued, not fixed, and a port should close it
  rather than copy it.
- **Strings** `mushaf.*` (113), `khatma.*` (30).
- **Native notes** Fullscreen becomes immersive mode; wake lock becomes `FLAG_KEEP_SCREEN_ON`; pinch
  becomes a `transformable` modifier writing the same shared pref. The fit is **not** the web's, and a
  port that assumes it builds the wrong mechanism. The native page divides a page box of the print's
  proportions (about 17 wide by 24 tall) into that page's lines and sizes the type from the line box,
  so what it measures is whether a line's words fit its width; `MushafFit.kt` keeps the web's 0.6–2.2
  range and its honest behaviour at both ends, and in MANUAL mode the reader's own scale is used
  without recomputation. The web bisects the page's measured height for the largest scale that fits.
  D-04 carries the line grid and where it comes from.
- **Done when** page N fits the screen at the reader's chosen size in both orientations, a swipe turns
  exactly one page (two in spread), and fullscreen always has a visible way out.

### S11 — Classic Qur'an reader (route `quran`)

- **ID** S11 · **Where** `js/views/quran.js` (769 lines), `js/domain/readerWindow.js`,
  `js/app/quranData.js`, `js/app/quranSearch.js`, `js/app/recitationFollow.js`
- **Reader view from a mushaf page opens that surah**: the page and this reader are two surfaces over one
  book, and the control takes the reader to the surah they were on rather than to the reader's hub.
- **What it does** The study reader: a searchable list of all 114 surahs, and a per-surah reader with
  Arabic, translation, per-ayah actions and hifz tools.
- **Behaviours and states** The list shows surah number, name (Arabic and transliterated), ayah count
  and revelation type; a search box filters it. The reader renders a **30-ayah window** rather than the
  whole surah (Al-Baqarah is ~1.1 MB of HTML per rebuild); the window recentres on a deep link
  (`?ay=`), slides ahead of the reciting ayah, and extends through two "show N more" sentinels — short
  surahs (median 17 ayahs) render whole and never see a sentinel. Per ayah: play, copy (what the card
  shows — see `domain/ayahClipboard.js`), share, tafsir, study, note, bookmark, hifz mark, practice
  this ayah, step to the neighbour. Immersive mode is a chrome-removing mode like mushaf fullscreen
  (glass bar: exit, prev, next, recite; auto-fades; the player bar deliberately stays visible because
  follow-along is reading, not chrome) and is cleared by navigating away. Translation compare: the
  primary edition inline, plus optional B and C editions beneath it, each excluded from the others'
  pickers.
- **Data source** `data/quran/` (D-03), `data/translations/` (D-05), `settings.quranTranslation`,
  `quranTranslationB`, `quranTranslationC`.
- **Strings** `quran.*` (36), `quran.modeList`, `quran.modeWord`.
- **Native notes** The windowing is a performance decision with a behavioural consequence (sentinels).
  In a LazyColumn you get the same effect for free, but the deep-link recentring must be ported.
- **Done when** opening `#/quran/2?ay=255` lands with 255 in view and its window loaded, and scrolling
  to either end offers more without losing position.
- **Relationship to the mushaf (S10)** The other surface over the same book is the 604-page mushaf,
  and the switch between them is a control in each view rather than a setting. The place carries at
  surah granularity only; S10's entry states the rule and its cost, and it is not repeated here.

### S12 — Ayah study: the detail sheet and the inline tray

- **ID** S12 · **Where** `js/views/ayahStudy.js` (294 lines), `js/views/studyTray.js` (290 lines),
  `js/views/studyContext.js`, `js/app/handlers/quran.js`
- **What it does** Everything about one ayah, either as a modal (from the mushaf) or inline under the
  ayah row (from the classic reader).
- **Behaviours and states** Contents: Arabic, the edition-labelled translation, play/copy/share/study
  actions, a hifz row, the tafsir tab set, and word chips. The inline tray is the newer path: tapping
  Study renders the same panel **under the tapped ayah** instead of a modal; the modal path stays
  untouched for the mushaf and for word taps with no tray. Study context is carried in the URL
  (`studyContext.js`) so a reader entering a related study surface from an exact ayah can always return
  to the text, instead of relying on history luck. One tap switches between the two readers at the same
  ayah (`mushaf-open-in-study`, `study-open-in-mushaf`).
- **Data source** the surah document plus the lazily loaded word/tafsir tiers.
- **Strings** `study.*` (18), `wordStudy.*` (68), `tafsir.*` (11).
- **Native notes** One composable, two hosts (modal sheet and inline). Do not build two panels: the web
  app had to extract this module precisely because two copies drifted.
- **Done when** the same ayah shows the same content in both hosts and the return path lands on the
  same ayah in the other reader.

### S13 — Word study popover

- **ID** S13 · **Where** `js/views/tafsirPanel.js` (`buildWordStudyPanel`, `renderAyahWords`),
  `js/domain/wordStudy.js`, `js/domain/grammarDrill.js`
- **What it does** Tap a word: lemma, root, part of speech, case/mood, verb form, gloss, and the other
  occurrences of its root.
- **Behaviours and states** Four blocks resolve from three lazy tiers (D-10); the definition renders
  dict → corpus gloss → root sense; i'rab composes only from record fields, subtype first. The
  Bismillah's words redirect by index onto the real 1:1 records. A saved-words panel collects bookmarks
  (`word-bookmark`), and a grammar-flashcard drill builds shuffled self-graded cards from the same
  morphology. Missing data renders an honest empty state per block, never a fabricated gloss.
- **Data source** `data/quran-words/`, `data/quran-word-study/`, `data/quran-dict.json`,
  `data/quran-roots*.json`.
- **Strings** `wordStudy.*` (68), `study.wordSources`.
- **Native notes** 65 MB of word data: ship it as a downloadable tier with an explicit size, or bundle
  it. The popover must not block the reader while it loads — the web app shows a loading panel.
- **Done when** any tapped word yields sourced detail or an explicit empty state, and the root list
  opens the roots browser at that root.

**The word sheet reaches its definition once.** A tap on a word opens the sheet on the definition that
belongs to it rather than repeating the headword, and a load that fails says why instead of leaving the
sheet empty.

### S14 — Tafsir panel

- **ID** S14 · **Where** `js/views/tafsirPanel.js` (`buildTafsirPanel`, 1,349 lines),
  `js/domain/tafsirSearch.js`, `js/app/tafsirSearch.js`
- **What it does** Tabbed commentary per ayah, from 16 editions, with compare and download.
- **Behaviours and states** Tabs across every bundled edition plus any downloaded on-demand edition;
  the default tab is `settings.mushafPrefs.defaultTafsir` (`muyassar`). A second (B) and third (C)
  source can be shown beneath the active tab for comparison, each excluded from the others at render
  time. An on-demand edition that is not downloaded shows a Download control and states its size;
  once downloaded it is cached forever. Tafsir search covers one bundled edition at a time, folds with
  the app-wide normaliser (modern Arabic prose, no Uthmani pipeline) and ranks with AND semantics plus
  a whole-phrase bonus. A failed fetch renders error + Retry; a source with no commentary for that ayah
  renders `missingData.tafsir-missing`. The panel fills where the reader is (v5.17.341): a source
  tapped inside it loads into the panel in front of them rather than navigating to the study screen, so
  the ayah and the commentary stay in one place.
- **Data source** `data/tafsir/` (D-06), `data/tafsir-editions.json`.
- **Strings** `tafsir.*` (11), `settings.defaultTafsir`, `settings.compareOff`.
- **Native notes** Attribution is part of the panel: name and author of the edition must be visible on
  every tab, in the edition's own language.
- **Done when** every bundled edition reads offline, the on-demand ones download explicitly, and the
  panel never shows a blank tab without saying why.

### S15 — Roots browser (route `roots`)

- **ID** S15 · **Where** `js/views/roots.js` (402 lines), `js/domain/roots.js`
- **What it does** Every occurrence of a Qur'anic root, grouped by the word-forms it takes.
- **Behaviours and states** Two indexes feed it: the capped popover index (`quran-roots.json`,
  precached) and the uncapped full index (`quran-roots-full.json`, 1,651 roots) loaded on demand.
  Tabs switch between the two views; pages paginate; a confusables page lists look-alike roots;
  `roots-jump` moves to a root, and `roots-open` opens an occurrence in the reader. A grammar drill can
  be started from the same data. Empty state: a root with no forms renders the empty state rather than
  an empty list; a failed full-index fetch renders error + Retry.
- **Data source** `data/quran-roots.json`, `data/quran-roots-full.json`,
  `data/quran-roots-meaning.json`.
- **Strings** `roots.*` (19).
- **Native notes** This is a study tool, not a reader: keep the two-tier load (small index immediate,
  full index on demand) so the screen opens instantly.
- **Done when** any root from the popover opens here with its complete occurrence list.

### S16 — Look-alike ayat drill (route `mutashabihat`)

- **ID** S16 · **Where** `js/views/mutashabihat.js` (184 lines), `js/domain/mutashabihat.js`
- **What it does** A hifz drill for verses that resemble each other.
- **Behaviours and states** Pairs are **computed** from the Qur'an text in memory, never hand-curated,
  so every pair is textually true by construction. Two modes in one view: a drill ("which surah does
  this ayah belong to?") and a pool browser. The drill offers a pick, gives immediate feedback, and
  moves next; the pool can be filtered. Empty state: before the corpus is loaded the view says so;
  a failed load renders error + Retry.
- **Data source** the Qur'an corpus (computed at runtime); no curated pair file ships.
- **Strings** `mutashabihat.*` (15).
- **Native notes** The computation is the feature. A native app that ships a hand-made list will
  eventually disagree with the text, which is the exact failure the web app avoided.
- **Done when** every pair the drill offers is verifiably similar in the loaded text, and no pair is
  stored on disk.

### S17 — Tajweed course (route `tajweed-course`)

- **ID** S17 · **Where** `js/views/tajweedCourseView.js` (262 lines), `js/domain/tajweedCourse.js`
  (451 lines), `js/domain/tajweedLessons.js`
- **What it does** A staged course over the 24 tajweed rules: 8 stages, 17 sessions.
- **Behaviours and states** Shows a stage ladder, each session's rules with the citation those rules
  already carry, and a mode switch between `guided` (walk the stages in order) and `open` (jump to any
  session). Switching modes must not touch progress (`tajweedPathMode`). A session can be marked done
  (`tajweed-course-toggle-done`) and drilled directly (`tajweed-course-drill`). A lesson is the rule's
  own scholarly definition (EN+AR) plus example ayahs drawn from the drill pool — never invented refs;
  invalid examples fall off and an empty pool yields an empty lesson.
- **Data source** `data/tajweed-course.json` (8 stages, 17 sessions), `data/tajweed-rules.json` (24
  rules), `data/tajweed-sources.json`.
- **Strings** `tajweedCourse.*` (27), `tajweed.*` (16).
- **Native notes** The course teaches from a citation per rule; keep the citation attached to the rule
  in the UI, not only in the data. Known open issue: the written teaching depth is incomplete (L-15).
- **Done when** a reader can complete the guided path offline and every rule shown carries its source.

### S18 — Tajweed practice and the classify drill

- **ID** S18 · **Where** `js/views/tajweedPracticeView.js` (467 lines), `js/app/practice.js`,
  `js/domain/tajweedPractice.js`, `js/views/tajweedSettings.js`, `js/views/tajweedConvention.js`
- **What it does** "Find the rule" drills scored against the same classifier that colours the text.
- **Behaviours and states** Three levels and 24 rule keys in the pool. A round renders fresh on every
  tap; session state is module-scoped transient and deliberately never persisted (a half-tapped round
  has no business being resumable or undoable). Scoring updates streak and accuracy in
  `tajweedPracticeStats`, and wrong answers upsert a weak-rule record (`tajweedMissRecords`, bounded)
  that the Home review digest reads. The settings panel exposes every rule with an on/off toggle (all
  ON by default), a curated colour swatch per family, a live sample line and a one-tap reset; the
  convention switcher declares `dar-al-maarifah` or `lpmq`. Empty state: a pool with no ayahs for the
  chosen rule says so instead of starting a broken round.
- **Data source** `data/tajweed-practice.json`, `data/tajweed-rules.json`, the classifier.
- **Strings** `practice.*` (61), `tajweed.*` (16).
- **Native notes** Keep the drill's scoring identical to the classifier's output; a drill that
  disagrees with the colouring teaches the wrong rule. Known false-positive classes are listed in §12.
- **Done when** a wrong answer in the drill corresponds to a real miss the classifier would colour, and
  the weak-rule record surfaces on Home the next day.

### S19 — Audio manager: reciters, downloads, playlists

- **ID** S19 · **Where** `js/views/audioManager.js` (542 lines), `js/services/audioCatalog.js`,
  `js/services/audioStore.js` (670 lines), `js/services/player.js`, `js/services/surahPlayback.js`
  (1,386 lines), `js/services/recitation.js`, `js/services/reciterAudition.js`,
  `js/services/sleepTimerController.js`, `js/domain/audioBatch.js`, `js/domain/audioQueue.js`,
  route `audio`
- **What it does** Choose a voice, download surahs for offline, build playlists, and control playback.
- **Behaviours and states** A searchable catalog of **312** mushafs plus the reader's custom reciters.
  Per-surah download grid for the selected voice with Download All, per-file delete, whole-voice wipe,
  and a storage usage bar against `settings.audio.audioCacheMB` (default 200 MiB, slider 50–500).
  Each cell carries the surah's **name under its number** in both languages (B187, v5.17.333), and the
  verse-pack grid carries it too (B193, v5.17.334). The name is hidden above 480px, where the hover
  `title` and the accessible name carry it, and shown at ≤480px, where `.view--audio .dl-grid` drops to
  **three columns**: 12 columns at desktop width, 8 at ≤900px, 6 at ≤560px, 3 at ≤480px
  (`assets/css/deslopify.css:2782–2831`), so a name fits on one line at 360px in both languages.
  Downloads go through the app layer only; a batch has a resumable queue persisted in a dedicated
  IndexedDB (`services/audioStore.js`), separate from app state so a broken audio cache can never
  corrupt the reader's data. Playlists: create, rename, delete (confirmed), reorder items, play, and
  save a verse range as a pack. Player controls: play/pause, next/prev, seek ∓, rate, repeat modes,
  sleep cycle, mute, minimise. Sleep timer fades the last 90 seconds rather than cutting mid-ayah.
  Audition plays one fixed sample once, streaming only. Custom reciter form accepts any server
  following the `001.mp3…114.mp3` pattern over https.
- **Data source** `data/reciters.json` (312), `state.playlists`, the audio IndexedDB.
- **Strings** `audio.*` (144), `playlist.*` (18).
- **Native notes** This is where native wins: Media3 with a `MediaSessionService` gives real background
  playback, lock-screen controls and gapless queues. Keep the storage budget concept and the
  separate cache, and keep the "learned availability" rule (D-11).
- **Every grid names its surahs** Both download grids — the surah grid and the **verse-pack grid**,
  which is the one a fresh visit shows — label all 114 cells with the surah name, not the number alone
  (`tests/e2e/audio-pack-names.spec.js`, B187). At 360 px the grid is three columns, every name is
  rendered and on screen, and no name is wider than its cell, in both languages. A port that ships one
  named grid and one numbered grid repeats the defect the release note claimed to have fixed.
- **Done when** a downloaded surah plays with the screen off and no network, and the sleep timer fades
  rather than cuts.

### S20 — Prayer (route `prayer`)

- **ID** S20 · **Where** `js/views/prayer.js` (854 lines), `js/domain/prayer.js` (668 lines),
  `js/domain/prayerTimeline.js`, `js/domain/prayerLog.js`, `js/domain/timezone.js`,
  `js/app/tickers.js`, `js/app/handlers/location.js`, `js/app/handlers/worship.js`
- **What it does** The next prayer, the day's six times, a full-day timeline, and the five-prayer log.
- **Behaviours and states** Location comes from GPS, a manual coordinate entry, a city from the
  directory (`CITY_PRESETS`, with `cityId` recorded so the UI can say which city), or a saved profile.
  Until an exact location exists the screen says times are approximate
  (`prayer.locationSet`, `prayer.chooseCity`). Times are computed by the bundled engine for the chosen
  method and Asr rule with per-prayer minute offsets (−60…+60); iqama waits (0–60 min per fard) are
  **display-only** and never shift the computed times or the alerts. The log strip cycles each of the
  five fard prayers through three states on tap: unset → `prayed` → `jamaah` → unset (sunrise is
  deliberately excluded). A full-day timeline shows all six times with a moving "now" indicator.
  High-latitude days where the sun does not reach the required position render the `unreachable` marks
  as best-effort estimates with an explicit note (`prayer.unreachableNote`) instead of hiding them.
  The month timetable opens as a modal with month navigation, `.ics` export and print. The "⋯" sheet
  hosts the sub-panels (S21). Empty state: no location renders the location chooser, not an error.
- **Data source** the engine (D-13), `settings.prayer.*`, `state.dailyChecklist` for the log.
- **Strings** `prayer.*` (143), `plog.*` (12), `traveler.*` (6).
- **Native notes** Use the device timezone but honour a saved city's IANA zone — the web app had a
  defect where times silently followed the phone's clock while the stored zone sat unused (fixed in
  v5.17.143). Request location once and reuse it for prayer and qibla.
- **Done when** the five times match the web engine for the same coordinates and method, and the log
  strip's three-state cycle persists across a restart.

**The card says less, and asks only while the answer is open.** The prayer card names the calculation
method once instead of repeating it in every row, and it asks for a location only while that answer is
still open: a refused permission is remembered, so the app stops asking a reader who has already said no.

### S21 — Prayer sub-panels: sunnah, qada', adhan, calculation, places

- **ID** S21 · **Where** `js/views/prayer.js` (`sunnahPanelHTML`, `qadaPanelHTML`, `adhanPanelHTML`,
  `calcPanelHTML`, `profilesPanelHTML`, `buildMonthModal`), `js/domain/sunnah.js`,
  `js/domain/qada.js`, `js/services/prayerSound.js`, `js/domain/locations.js`
- **What it does** Five panels opened from the Prayer sheet, each owning one job.
- **Behaviours and states**
  - **Sunnah**: Duha, Witr, Tahajjud, Rawatib as booleans per day in `state.sunnahLog`, kept separate
    from the fard log by design so voluntary prayers never inflate the five-prayer completion or any
    streak built on it.
  - **Qada'**: log a missed fard (`{prayer, reason, date, ts, doneAt}`), work it down one at a time,
    clear a prayer's backlog. Tone is deliberately non-shaming.
  - **Adhan**: mode `adhan` (a real call) | `tone` (synthesised) | `off`; alert sound choice; day
    volume; quiet hours (default 22:00–06:00, own lower volume, default 30) with an optional
    "quiet cancels alerts" switch; a Test sound; and import/clear of a custom adhan recording.
  - **Calculation**: method (7), Asr rule, per-prayer offsets, and the method's own source line,
    labelled unverified unless verified.
  - **Places**: save the current location as a named profile (home/work/travel), apply one, remove
    one. The active location stays in `settings.prayer.latitude/longitude`, so every consumer (times,
    qibla, alerts, khatma anchors) keeps working untouched.
- **Data source** `state.sunnahLog`, `state.qadaLog`, `state.locationProfiles`,
  `settings.prayer.*`, `js/services/prayerSound.js`.
- **Strings** `sunnah.*` (7), `qada.*` (16), `prayer.adhan*`, `prayer.quiet*`, `profiles.*` (13).
- **Native notes** The adhan recording is bundled (CC0) and a custom one is user-supplied; Android
  needs a notification channel per importance level, and quiet hours must not fight Do Not Disturb
  (respect it, do not override it silently).
- **Done when** each panel changes only its own data, and a saved place applies without touching the
  other saved places.

### S22 — Qibla (route `qibla`)

- **ID** S22 · **Where** `js/views/qibla.js` (242 lines), `js/domain/qibla.js`,
  `js/domain/compass.js`, `js/domain/wmm.js`, `js/domain/wmm-coefs.js`,
  `js/app/compassRuntime.js`
- **What it does** The direction to the Kaaba, with a numeric bearing and a live compass.
- **Behaviours and states** Two layers of accuracy, both always visible: the numeric bearing and
  distance computed purely from geometry, and the live heading from the device orientation sensor with
  smoothing. The heading is corrected for **magnetic declination** using the embedded NOAA WMM2025
  model (valid through 2030 — an explicit limitation). It reuses the Prayer screen's location and its
  request/manual-entry flow, so nobody grants location twice. Sensor permission is requested by a
  button on platforms that require it (iOS 13+), and an unsupported or denied sensor renders a clear
  state with the numeric bearing still usable. A nearby-mosque map link is offered. Empty state: no
  location renders the same chooser as Prayer.
- **Data source** `domain/qibla.js` (great-circle), `domain/wmm.js` + `wmm-coefs.js` (declination),
  `settings.prayer.latitude/longitude`.
- **Strings** `qibla.*` (34).
- **Native notes** Android's `RotationVectorSensor` plus `GeomagneticField` (or the same WMM port)
  replaces the web orientation API; the declination correction is not optional in Egypt or anywhere
  with a 3–5° declination, and the app must say the compass needs calibration when accuracy is low.
- **Done when** the bearing is within a degree of the geometric answer and the compass shows a
  declination-corrected heading with an accuracy state.

### S23 — Calendar (route `calendar`)

- **ID** S23 · **Where** `js/views/calendar.js` (324 lines), `js/ui/calendarModals.js`,
  `js/services/calendarNotes.js`, `js/domain/calendar.js`, `js/domain/fasting.js`
- **What it does** One navigable Gregorian month grid where every cell also shows its Hijri day, plus
  notes, reminders and fasting occasions.
- **Behaviours and states** Dual dating in one grid rather than two grids side by side (a Hijri month
  and a Gregorian month almost never cover the same range, so two grids lie about alignment). Month
  navigation both ways; today is marked. Tapping a day opens a sheet with: the full dual date, the
  day's notes, a new-note form, and the voluntary fast toggle. A note is
  `{title, body, startDate, recurrence, intervalDays, endDate, reminder, reminderTime}` where
  recurrence is `once` | `daily` | `weekly` | `monthly` | `yearly` | `interval`; notes can be edited
  and deleted. Fasting categories are Mondays & Thursdays, the White Days (13–15 of each Hijri month),
  Ashura (10 Muharram) and Arafah (9 Dhul-Hijjah); each can be toggled and each can carry a
  day-before reminder at a chosen time. Every date derived from the Hijri side is labelled an estimate
  (`calendar.estimateNote`).
- **Data source** `domain/calendar.js` (tabular Hijri), `state.calendarNotes`, `state.fastingPrefs`,
  `state.ramadanLog`.
- **Strings** `calendar.*` (31), `fasting.*` (23).
- **Native notes** Android has a Hijri calendar in `java.time.chrono` (Umm al-Qura) which will differ
  from the tabular one by a day or two. Choose one, label it, and do not mix (L-12).
- **Done when** a note with each recurrence kind appears on exactly the days the web app shows it, and
  every estimated date says it is estimated.

### S24 — Ramadan and fasting (route `ramadan`)

- **ID** S24 · **Where** `js/views/ramadan.js` (431 lines), `js/domain/ramadan.js`,
  `js/domain/ramadanPlanner.js`, `js/views/khatma.js` (`khatmPanel`), `js/app/tickers.js`
- **What it does** A live Suhoor–Iftar countdown from the reader's own Fajr/Maghrib, a 29/30-day fast
  tracker, the last-ten-nights indicator, and the planner logs.
- **Behaviours and states** The countdown has phases (before suhoor, until iftar, after iftar) driven
  by the same solar engine as Prayer; the ticking seconds patch the DOM directly rather than
  re-rendering the view. In Ramadan: a per-day fast toggle for a 29/30-day month, a Laylat al-Qadr
  odd-night indicator for the last ten nights, and three planner logs — taraweeh, i'tikaf, and a
  last-ten-nights checklist — each keyed `{hijriYear}-{hijriMonth}` so every Ramadan keeps its own
  record forever. Out of Ramadan: a countdown to the next Ramadan and to Eid al-Fitr, both labelled
  estimated. Ramadan alerts (suhoor before Fajr with a chosen offset from 10/15/20/30/45/60 minutes,
  iftar at Maghrib) only fire on days actually in Ramadan, checked against the Hijri calendar at fire
  time, so they can stay enabled all year harmlessly. A khatm (Qur'an completion) plan for the month
  can be created from a preset. Empty state: outside Ramadan the fasting tracker is replaced by the
  countdown and the planner stays reachable.
- **Data source** `domain/ramadan.js`, `state.ramadanLog`, `state.taraweehLog`, `state.itikafLog`,
  `state.lastTenLog`, `state.khatmaPlan`.
- **Strings** `ramadan.*` (62), `khatma.*` (30).
- **Native notes** The countdown should be a foreground notification or a widget on Android — this is
  the surface where native beats web most visibly (X08). Never let the countdown drift: compute from
  the prayer times, not from a fixed 24-hour subtraction.
- **Done when** the countdown matches the prayer times to the second and the fast log survives a year
  boundary without mixing years.

### S25 — Ambient nightstand display (route `ambient`)

- **ID** S25 · **Where** `js/views/ambient.js` (202 lines), `js/domain/ambient.js`,
  `js/domain/prayerTimeline.js`, `js/app/tickers.js`
- **What it does** A big-text, chrome-free display for a phone on a nightstand.
- **Behaviours and states** Four modes, switched in place (`settings.prayer.ambientMode`): `countdown`
  (default, live time to the next prayer), `verse` (a full-screen verse of the day), `dhikr` (a short
  dhikr that changes daily, Arabic only — a nightstand is not a reading surface), and `lamp` (warm
  low-light recitation shelf with big transport controls and a sleep chip; auto-advance stays off, no
  endless loop). Hides the top bar, bottom bar, drawer and player bar; keeps its own ✕ that returns to
  Prayer (it is the display, so no auto-fade). Holds a screen wake lock while the route is open and
  releases it on leave. Esc/back exits.
- **Data source** prayer times, `data/reflections.json`-style daily pool for the verse, the dhikr pool.
- **Strings** `ambient.*` (12).
- **Native notes** This is an Android screensaver-shaped feature: `FLAG_KEEP_SCREEN_ON`, dimmed
  brightness, and optionally `DreamService`. Keep the four modes and keep the no-auto-advance rule for
  the lamp.
- **Done when** the display runs for an hour without the screen sleeping or the countdown drifting,
  and ✕ always returns to Prayer.

### S26 — Reminders, schedules and notification settings

- **ID** S26 · **Where** `js/services/notifications.js` (595 lines), `js/services/alertTriggers.js`,
  `js/domain/reminderPresets.js`, `js/views/viewSheets.js` (`buildScheduleManagerSheet`),
  `js/app/handlers/worship.js`, `js/app/handlers/system.js`
- **What it does** Every reminder the app can fire, and the switches that arm them.
- **Behaviours and states** Reminder sources: user reminders (arbitrary time + label + target view),
  calendar notes with a reminder time, per-prayer adhan alerts computed against **today's** actual
  times (not a fixed clock), Ramadan suhoor/iftar, adhkar morning/evening window reminders (lead 0/15/
  30/60 min, default 30), the Jumu'ah preset (Friday), the daily-verse notification, Zakat al-Fitr
  (28 Ramadan, after 08:00), the zakat hawl reminder (354 days), and the voluntary-fasting day-before
  reminder. Deduplication is day-scoped and **persisted** (`nurAlDhikr:v2:notifDayFired`) so a reload
  inside the catch-up window cannot re-fire, and a cross-tab storage event drops the cache so a second
  tab does not double-fire. Quiet hours can suppress or cancel alerts. The schedules manager lists,
  adds, toggles and deletes reminders. Permission is requested by an explicit button with a priming
  explanation, never on load.
- **Data source** `state.reminders`, `state.calendarNotes`, `settings.prayer.*`,
  `settings.jumuahReminder`, `settings.dailyVerseNotification`, `settings.adhkarReminders`,
  `settings.zakatFitrReminder`, `state.zakatHistory`.
- **Strings** `reminder.*` (3), `preset.*` (8), `schedule.*` (10), `adhkar.remind*`.
- **Native notes** This is the biggest native upgrade: `AlarmManager` (exact, with
  `USE_EXACT_ALARM` where permitted) or `WorkManager` for inexact, plus one notification channel per
  class. The web app can only fire while a tab is open or via periodic sync (L-09) — do not carry that
  limitation into the native app, and do not claim reliability you have not measured (the open issue
  L-08 is exactly an unmeasured audibility claim).
- **Done when** every listed reminder fires with the app closed, at the right local time, exactly
  once, across a DST transition.

### S27 — Tasbih (route `tasbih`)

- **ID** S27 · **Where** `js/views/tasbih.js` (283 lines), `js/services/tasbih.js` (223 lines),
  `js/services/floatingCounter.js`, `js/app/tasbihWakeLock.js`, `js/domain/tasbihMeaning.js`,
  `js/app/counterReset.js`, `js/services/countUndo.js`
- **What it does** A standalone counting dial with presets, custom phrases, a target, haptics and a
  milestone ping.
- **Behaviours and states** Six presets with their canonical targets: SubhanAllah 33, Alhamdulillah 33,
  Allahu Akbar 34, Astaghfirullah 100, La hawla wa la quwwata illa billah 100, salawat 100. A reader
  can add their own phrases (`state.tasbihCustom`, capped) with a target, and remove them. The target
  stepper changes the effective target; the stored counter heals to the rendered target. Reaching the
  target increments `completedCycles` (saturating at a cap rather than growing unbounded), resets the
  count to 0, fires the cycle celebration and (if enabled) a haptic and the milestone ping
  (`settings.tasbihMilestone` ∈ {off 0, 10, 25, 33, 50, 100}). Undo rewinds the **exact** amounts the
  last tap applied, for 60 seconds, including a tap that hit a saturation cap and a tap that crossed
  midnight. A "meaning at the counter" toggle shows what the app can honestly say about the active
  phrase, resolved from the lensed library (a deleted card contributes nothing). A floating counter
  window (`floatingCounter.js`) lets the reader count while doing something else; it is feature-
  detected and unavailable where the API is. A screen-wake toggle reports seven states honestly:
  off, waiting, requesting, active, released, denied, unsupported. Reset is confirmed when it would
  discard a count in progress.
- **Data source** `state.tasbih` (active phrase), `state.tasbihCustom`, `state.counters`, the lensed
  library for meanings.
- **Strings** `tasbih.*` (37), `counterReset.*` (5), `dhikrAudio.*` (1).
- **Native notes** Haptics via `Vibrator`/`HapticFeedback`, wake lock via `FLAG_KEEP_SCREEN_ON`, and
  the floating counter becomes a real overlay (`TYPE_APPLICATION_OVERLAY`, needs permission) — this is
  a genuine native win over the web's constrained version.
- **Done when** counting survives screen-off, the cycle completes at exactly the target, and undo
  restores the previous count including across a completion.

### S28 — Daily checklist (route `checklist`)

- **ID** S28 · **Where** `js/views/checklist.js` (104 lines), `js/services/checklist.js`,
  `js/core/config/app.js` (`CHECKLIST_ITEMS`)
- **What it does** A private, local daily tracker of eight habits.
- **Behaviours and states** Eight items in two groups: the five prayers (`fajr`, `dhuhr`, `asr`,
  `maghrib`, `isha`) and three remembrance items (`morningAdhkar`, `eveningAdhkar`, `quran`). Tapping
  toggles today's entry; a week strip shows the last seven days at a glance; the day can be reset
  (`checklist-reset-day`). It deliberately does **not** feed, and is not fed by, the recitation-based
  streak in Statistics — the two are separate on purpose, and the screen says it is a gentle reminder,
  not a substitute for praying on time. A traveller badge appears when `settings.prayer.travelerMode`
  is on (informational Qasr/Jam' guidance; it never changes the log or the times).
- **Data source** `state.dailyChecklist` (also read by the Prayer log, S20, in its tri-state form).
- **Strings** `checklist.*` (19), `traveler.*` (6).
- **Native notes** The prayer keys are shared with the Prayer log: one source of truth, two
  presentations. Do not create a second table.
- **Done when** checking a prayer on the Checklist shows as prayed on the Prayer strip and vice versa,
  and the week strip is computed, not stored.

### S29 — Statistics (route `statistics`)

- **ID** S29 · **Where** `js/views/statistics.js` (591 lines), `js/domain/statistics.js`,
  `js/core/state/streak.js`, `js/domain/milestones.js`, `js/domain/review.js`, `js/domain/hifz.js`,
  `js/services/gapTelemetry.js`, `js/app/readingTimer.js`
- **What it does** Streaks, a heatmap, reading pace, memorization badges, khatma projection, a
  review-due row and the worship year in review.
- **Behaviours and states** Current and longest streak, active days, total recitations, average per
  day, a month heatmap with navigation and CSV export, week totals, most-read items, top surahs,
  reading time today, memorization panel (juz' and surah badges from `domain/milestones.js`), khatma
  progress and projection, and a review-due row from `domain/hifz.js` (`stats.reviewDue`,
  `stats.reviewDueLine`, `stats.reviewDueEmpty`: due surahs and ayahs, silent when nothing is due).
  The three-way digest of hifz lapses, quiz misses and tajweed weak rules is Home's `review` panel
  (S01), not this screen.
  **The year-in-review panel comes first on the screen** (`domain/review.js`, `review.*` 22 keys):
  three windows — last 90 days, the current Hijri year, all time — each a six-card grid (pages,
  recitations, prayers, jamaah, fasts, sadaqah), then three streak cards (longest dhikr run, longest
  reading run, current reading run) and three all-time cards (ayah bookmarks, khatmas, mushaf pages),
  under a "since {date} · {n} days active" line. Every metric counts what happened, never a day
  missed; an empty review renders an empty state whose action is the Names quiz.
  **Streak rules are explicit**: a day counts when recitations ≥ `settings.dailyGoal` **or** the day
  carries Qur'an activity (pages or reading seconds); mere presence of an entry never counts; today is
  pending (an idle today neither breaks nor inflates the run); and one isolated missed day per run is
  absorbed by a streak freeze that adds no length. A second gap, or two misses in a row, ends the run.
  Gap telemetry is opt-in, local-only, and measures the main-thread delay between an audio advance and
  the on-screen follow, with a clear/off control. The tone rule is part of the feature: badges
  celebrate what is, never count down what is not, and nothing shames a missed day.
- **Data source** `state.statistics.dailyHistory` (`{recitations, sessions, itemIds, readingSec, pages,
pagesVisited}` per local day), totals, `state.hifzRecords`, `state.mushafPagesRead`,
  `state.quizMissRecords`, `state.tajweedMissRecords`, and for the year-in-review panel
  `state.dailyChecklist`, `state.ramadanLog`, `state.sadaqahLog`, `state.ayahBookmarks` and
  `state.khatmaHistory`.
- **Strings** `stats.*` (60), `review.*` (22), `certificate.*` (16).
- **Native notes** The streak walk compares **calendar days**, not millisecond differences: the web
  app had a DST bug that reset earned streaks at the two transitions a year. Use `LocalDate` and the
  bug cannot exist.
- **Done when** a run across a DST change and a single missed day computes the same longest/current
  streak the web app computes.

### S30 — The Garden (route `garden`)

- **ID** S30 · **Where** `js/views/garden.js` (256 lines), `js/domain/garden.js`
- **What it does** A growth visualisation of a lifetime of counted dhikr.
- **Behaviours and states** Every counted recitation anywhere in the app (cards, focus, tasbih) is a
  seed; the plant grows through six fixed lifetime stages: seed 0, sprout 100, sapling 500, youngTree
  2,000, tree 8,000, grove 25,000. The view shows the current stage, progress toward the next, and how
  many remain; a "how it works" sheet explains the rule. The art is layered organic SVG with a gentle
  sway and drifting pollen, and the sway respects reduced motion. Empty state: zero recitations shows
  the seed stage with the explanation, never a broken or empty canvas.
- **Data source** `state.statistics.totalRecitations`.
- **Strings** `garden.*` (21), `you.growth`.
- **Native notes** Animated SVG translates to `AnimatedVectorDrawable` or a Compose canvas; the
  thresholds are the feature and must match exactly, or a reader loses a stage they earned.
- **Done when** the stage shown equals the stage the thresholds imply for the same lifetime count.

### S31 — Memorization certificate (route `certificate`)

- **ID** S31 · **Where** `js/views/certificate.js` (115 lines), `js/domain/milestones.js`,
  `assets/css/cards.css` (`@media print`)
- **What it does** A printable certificate of what has been memorized and read.
- **Behaviours and states** Rendered from the **same** milestone computation as the badges, so paper
  and progress can never disagree. The name printed comes from `settings.profileName` (60-char cap);
  an empty name renders the certificate without a name rather than with a placeholder. Print CSS hides
  the app chrome and the browser's own "Save as PDF" does the export; there is no server-side PDF.
  Empty state: nothing earned yet renders the empty-state builder with the path to start.
- **Data source** `domain/milestones.js` over `state.hifzRecords` and `state.mushafPagesRead`.
- **Strings** `certificate.*` (16).
- **Native notes** Android: generate a PDF with `PdfDocument` or print via `PrintManager`; keep the
  same data source as the badges.
- **Done when** the certificate lists exactly the badges the Statistics screen shows as earned.

### S32 — Journal: duas and reflections (route `journal`)

- **ID** S32 · **Where** `js/views/journal.js` (262 lines), `js/domain/duaJournal.js`,
  `js/domain/reflections.js`, `js/domain/writingExport.js`
- **What it does** The reader's own duas, in their own words, plus weekly reflections.
- **Behaviours and states** Two tabs. **Duas**: write, edit, delete, and mark answered (with the
  answered timestamp). **Reflections**: a weekly prompt, shown at the top on Fridays, with write/edit/
  delete. The prompt and every saved reflection show a **date a reader reads**, not a key: the week's
  span ("21–27 December", or "28 December – 3 January" when the week crosses a month or a year, the
  month written once when both ends share it) and each reflection's own day ("Friday 25 December"),
  falling back to the week span for an older record with no `ts` (v5.17.337). The ISO week key stays
  what it is, the rotation unit, the storage key and the search filter, and is never printed. Both are device-local, capped, and paginated (`JOURNAL_PAGE_SIZE`). Export hands the reader a
  plain-text file they own; a wider "export my writing" gathers journal duas, reflections, ayah notes
  and hadith notes into one text file. The journal search is ephemeral and deliberately **not** put in
  the URL, because a search over private notes can carry sensitive text and must not reach history,
  storage, a backup or a share. Empty state: no entries renders the empty state with the write action.
- **Data source** `state.duaJournal` (`{id, ts, date, text, answered, answeredTs}`),
  `state.reflections` (`{id, ts, week, promptId, text}`).
- **Strings** `journal.*` (34), `writing.*` (3).
- **Native notes** Local-only, no sync, no analytics. If the native app ever adds cloud backup, this
  slice needs an explicit opt-in: it is the most private data the app holds.
- **Done when** entries survive a restart, export produces one readable text file, and no journal text
  ever appears in a URL, a share, or a log.

### S33 — Zakat calculator (route `zakat`)

- **ID** S33 · **Where** `js/views/zakat.js` (297 lines), `js/domain/zakat.js` (201 lines),
  `data/zakat-notes.json`, `js/app/handlers/zakat.js`
- **What it does** Nisab, seven asset lines, liabilities, a live 2.5% result, Zakat al-Fitr, and saved
  snapshots with a hawl reminder.
- **Behaviours and states** Nisab basis is the reader's choice: gold **85 g** or silver **595 g**, each
  multiplied by the price per gram the reader enters, in the reader's own currency. **Seven asset
  inputs**: cash, gold grams, silver grams, investments, business goods, receivables, other assets;
  liabilities are deducted. The due amount is 2.5% of net wealth, **rounded up** to the smallest whole
  currency unit (never down). No price entered means the threshold is **null**, not zero — the screen
  shows a "price required" chip instead of a threshold that looks computed. Zakat al-Fitr is a separate
  per-person × household-size calculation. A snapshot saves the inputs, result and currency to
  `state.zakatHistory`; each snapshot carries a hawl countdown of **354 days** and its own reminder
  toggle, and a reminder can fire at the hawl. Fiqh notes are shown beside the inputs from
  `zakat-notes.json` (Hanafi-majority mainstream, stated in-app).
- **Data source** `domain/zakat.js`, `state.zakat`, `state.zakatHistory`.
- **Strings** `zakat.*` (72).
- **Native notes** Money screen: never format a currency you were not given, never round down, and
  keep the "no price → no threshold" behaviour. This is the app's only place where a silent default
  costs a person money.
- **Done when** a snapshot from the web app imports with the same figures and the same hawl date.

### S34 — The 99 Names quiz (route `quiz`)

- **ID** S34 · **Where** `js/views/quiz.js` (207 lines), `js/domain/quiz.js`,
  `js/app/quizDeck.js`, `js/core/config/app.js` (`QUIZ_LENGTH`, `QUIZ_CHOICE_COUNT`,
  `QUIZ_LIBRARY_ID`)
- **What it does** A short multiple-choice quiz for memorising al-Asma al-Husna.
- **Behaviours and states** Ten rounds per session, four options each, every question and answer drawn
  **verbatim** from `asma.json` — the view only selects, shuffles and scores, it never invents or
  alters content. A direction switch flips the question (name → meaning or meaning → name). A wrong
  answer upserts `quizMissRecords` (`{m: misses, l: last-miss day}`, bounded 200); a later correct
  answer clears it. "Review mistakes" and "practise weak" build decks from those records. A session is
  ephemeral: a reload restarts the round instead of resuming a stale question. The score badge sits
  on one line beside the correct count at every width (v5.17.340); it used to break in two and drop its
  icon above the number.
- **Data source** `data/asma.json` (99 items).
- **Strings** `quiz.*` (22).
- **Native notes** The deck builder is pure and seeded where it needs to be reproducible for tests;
  keep the "content comes from the library" rule so a corrected name fixes the quiz too.
- **Done when** every quiz option is traceable to an item in `asma.json`, and the miss records feed the
  Home review digest.

### S35 — Onboarding (the first-run wizard)

- **ID** S35 · **Where** `js/views/onboardingPanel.js` (152 lines), `js/domain/onboarding.js`,
  `js/views/installRow.js`, `js/app/handlers/worship.js`
- **What it does** Three decisions, then done.
- **Behaviours and states** The wizard asks language, then location (or a manual offset), then reciter,
  and finishes. It is skippable at any point ("instant skip"), and it rides collapsed inside a
  `<details>` behind one summary line ("N of 3 · current step · dismiss") rather than covering Home.
  Everything the old eight-step wizard asked (comfort, notifications, calculation method, daily goal,
  install, first reading) is deferred to passive doors in Settings, so nothing is asked before the
  reader has a reason to answer. Progress is recomputed from what is already set, so a reload restarts
  at the first genuinely incomplete step. It can be replayed from Settings
  (`onboarding-reshow`, `#/settings/onboarding`).
- **Data source** `state.onboarding`, `settings.language`, `settings.prayer.*`, `settings.reciter`.
- **Strings** `onboarding.*` (35).
- **Native notes** Android: this is the first-run screen plus a permissions story. Do not ask for
  location on launch; ask when the reader chooses "use my location" in the wizard or opens Prayer.
- **Done when** a first-run reader can reach Home without answering anything, and every answer they
  give lands in the same setting the Settings screen edits.

### S36 — Hadith library grid (route `hadith`)

- **ID** S36 · **Where** `js/views/hadith.js` (688 lines), `js/views/hadithCard.js`,
  `js/services/hadith.js`, `js/app/hadithData.js`
- **What it does** The front door of the Ahadeeth library: one card per book, plus the daily hadith.
- **Behaviours and states** One module, two faces: no `params.id` renders the book grid; `params.id`
  renders the book reader (S37). Each book card shows name, author, blurb and narration count. The
  daily hadith card is deterministic per day and can be shuffled (`hadith-daily-shuffle`). The grid
  can be switched between card and list (`hadith-grid`), and per-book management hides, reorders,
  true-deletes and restores a book (`hadith-hide-book`, `hadith-book-move`, `hadith-delete-book`,
  `hadith-restore-book`), with a restore-all. A book can be downloaded for offline from the grid
  (`offline-download-book`, `offline-remove-book`, `offline-stop`). Failure states are explicit and
  layered: index failure (`hadith-retry-index`), book failure (`hadith-retry`), and a recovery list
  when some books fail (`hadith-recovery-more`).
- **Data source** `data/hadith/index.json` + book files (D-08).
- **Strings** `hadith.*` (91).
- **Native notes** The grid must render with the index alone (a few KB), and a book must load only
  when opened — 50 MB of text cannot be eager.
- **Done when** the grid renders offline from the index, and a failed book shows Retry rather than an
  empty reader.

### S37 — Hadith book reader

- **ID** S37 · **Where** `js/views/hadith.js` (reader half), `js/domain/hadithSearch.js`,
  `js/domain/hadithRef.js`, `js/views/hadithCard.js`
- **What it does** Read one book: chapters, search, pagination, and a per-hadith action set.
- **Behaviours and states** Chapter filter (`hadith-section`), in-book search, pagination
  (`hadith-page-prev`/`-next`), and deep-linkable highlight: `#/hadith/bukhari?n=7544` opens the book
  at that narration with it highlighted. Per hadith: bookmark (`hadith-bookmark`), copy
  (`hadith-copy`), share (`hadith-share`), speak (`hadith-speak`), note (`hadith-note-open`), memorize
  (`hadith-memorize`, with reveal/review), hide this narration (`hadith-hide-item`). Arabic text is
  togglable (`settings.showHadithArabic`, default on) independently of the translation
  (`settings.showTranslation`). Cross-book search (`domain/hadithSearch.js`) indexes every **loaded**
  book, requires all query terms (AND), and ranks exact phrase first. A hadith names itself as
  "Book Number" everywhere.
- **Data source** the loaded book document; `state.hadithBookmarks`, `state.hadithNotes`,
  `state.hadithMemRecords`.
- **Strings** `hadith.*`, `hadith.grade.*`.
- **Native notes** Pagination, not infinite scroll, is the web contract; keep it so a reader can
  return to a page. The deep-link highlight is the shareable unit and must survive a cold start.
- **Done when** `#/hadith/bukhari?n=7544` opens on that narration, highlighted, from a cold start
  offline.

### S38 — Hadith study: daily, memorize, notes, bookmarks

- **ID** S38 · **Where** `js/views/hadithCard.js`, `js/domain/hadithStudy.js`,
  `js/app/handlers/items.js`, `js/views/myNotes.js` (hadith notes half)
- **What it does** The study layer over the hadith corpus.
- **Behaviours and states** Daily hadith (deterministic per day, shuffleable). Memorize mode hides the
  text behind reveal taps and records the attempt in `state.hadithMemRecords`, which the Home
  `hadithreview` panel and the review digest read through the same SRS ladder as hifz. Notes are
  private, per narration, listed in My notes (S40) and included in the writing export. Bookmarks are
  per narration and survive a reinstall only through a backup. Narrator lines and grade chips appear
  only where the data or the derivation supports them (D-09).
- **Data source** `state.hadithMemRecords`, `state.hadithNotes`, `state.hadithBookmarks`.
- **Strings** `hadith.mem*`, `hadith.note*`, `notes.*` (19).
- **Native notes** Memorize is a reveal-and-grade loop, not a quiz; keep the four-grade ladder
  (`again`, `hard`, `good`, `easy`) shared with hifz so one review digest covers both.
- **Done when** a narration marked "again" returns tomorrow and one marked "easy" returns in 120 days.

### S39 — Hifz (memorization) SRS

- **ID** S39 · **Where** `js/domain/hifz.js` (525 lines), `js/views/quran.js` (`hifzToolbarHTML`,
  `hifzHeatmapHTML`), `js/app/handlers/hifz.js`, `js/views/tafsirPanel.js` (`buildMushafHifzRow`)
- **What it does** A lightweight spaced-repetition scheduler over surahs and individual ayahs.
- **Behaviours and states** Intervals are fixed: **1, 3, 7, 14, 30, 60, 120 days**. A surah is marked
  memorized once, then resurfaces on a growing interval; "recalled well" climbs the ladder, "struggled"
  drops back to one day. Four grades (`again`, `hard`, `good`, `easy`) and two levels (`word`, `ayah`).
  Two tests: `firstword` (give the first word) and `mcq`. Ayah-level records live in
  `state.hifzAyahRecords`; surah-level in `state.hifzRecords`; a separate hifz profile store allows
  more than one memorization identity on a shared device (`state.hifzProfileStore`,
  `state.hifzActiveProfile`). A heatmap shows due load; the mushaf carries a hifz row and bar so the
  reader can mark from the page.
- **Data source** `domain/hifz.js`, the state slices above.
- **Strings** `hifz.*` (29), `review.*` (22).
- **Native notes** A `WorkManager` daily job can surface due reviews as a notification — something the
  web app cannot do reliably (L-09). The interval ladder is the contract; do not replace it with
  SM-2 without a decision, because the review digest counts on these intervals.
- **Done when** the due list for a fixed record set matches the web app's, day for day.

### S40 — My notes (route `my-notes`)

- **ID** S40 · **Where** `js/views/myNotes.js` (237 lines), `js/domain/writingExport.js`
- **What it does** Every private note the reader has written, in corpus order, each linking back to
  its source.
- **Behaviours and states** Lists per-ayah notes and hadith notes together, in corpus order, each row
  naming its source (surah name + ayah, or book + number) and opening the reader at that spot. Search
  filters the list; the query is ephemeral and deliberately not in the URL (a search over private
  notes must not reach history, storage, backup or a share). Empty state: no notes renders the empty
  state explaining where notes come from. Notes are local only, and the C23 contract is that they never
  leave the device except in the reader's own backup or writing export.
- **Data source** `state.ayahNotes`, `state.hadithNotes`.
- **Strings** `notes.*` (19).
- **Native notes** If the native app adds share for a note, it shares only the note text the reader
  selected, never the whole store.
- **Done when** a note written in the reader appears here and opens back at the same ayah, offline.

### S41 — Khatma (Qur'an completion) tracker

- **ID** S41 · **Where** `js/views/khatma.js` (179 lines), `js/domain/khatma.js` (275 lines),
  `js/app/handlers/quran.js`, `js/views/mushafReader.js` (`buildMushafTrack`)
- **What it does** Plan a full Qur'an reading, track pages read, and celebrate juz' completions.
- **Behaviours and states** A plan is `{startDate, targetDate | null, dailyTarget | null}` — at least
  one of the two targets is required. Progress is computed from pages actually read
  (`state.mushafPagesRead`), not from a self-report. Juz' completion stamps `khatmaJuzDone`
  idempotently, recomputed from the full maps, and blooms a fresh stamp once (1500ms celebration).
  History keeps past khatmas (`state.khatmaHistory`). A Ramadan preset creates a month-shaped plan.
  The plan can be edited and cleared. Empty state: no plan renders the plan form, not a broken
  progress bar.
- **Data source** `domain/khatma.js`, `state.khatmaPlan`, `state.mushafPagesRead`,
  `state.khatmaHistory`, `state.khatmaJuzDone`.
- **Strings** `khatma.*` (30).
- **Native notes** Progress comes from the reading, so page visits must be recorded by the reader
  itself — not by a manual "I read today" button.
- **Done when** reading page 42 in the mushaf moves the khatma progress and, at a juz' boundary,
  stamps it once.

### S42 — Kids mode (route `kids`)

- **ID** S42 · **Where** `js/views/kids.js` (145 lines), `js/domain/kids.js`,
  `js/core/config/views.js` (`KIDS_ALLOWED_VIEWS`, `resolveKidsView`),
  `js/app/handlers/navigation.js`
- **What it does** A calm, smaller world for a child: big tiles, short surahs, a plain count.
- **Behaviours and states** Scope is enforced in two places: the chrome offers only Kids and Tasbih,
  and the reducer **reroutes every other route** to Kids, so a deep link cannot escape the mode; a
  blocked tap explains itself with a toast. The surah list is Al-Fatiha plus the short closing surahs
  (1, 93–114 = 23 surahs). Listening keeps a plain finished count — no points, stars, levels or week
  charts (degamified by decision). A surah-name memory quiz offers four options per round. Exit is a
  **2-second hold** followed by a parent gate question; a wrong answer stays put with a warm message
  rather than a scolding. Leaving turns the mode off and returns Home.
- **Data source** the Qur'an corpus for the 23 surahs, `state.kidsHeard`, `state.kidsQuiz`.
- **Strings** `kids.*` (25).
- **Native notes** The hold-to-exit plus gate is the safety feature; keep both. There is no age gate
  (L-14) — that is a known gap, not an invitation to invent one.
- **Done when** no tap, link or back gesture inside kids mode can reach a non-kids screen without the
  hold and the gate.

### S43 — About, What's new and the feature guide

- **ID** S43 · **Where** `js/views/about.js` (240 lines), `js/domain/whatsNew.js`,
  `data/whats-new.json`, `js/app/updatePrompt.js`
- **What it does** Answers what a person actually asks when they open About: what is this, what can it
  do for me, does it respect me, where does the content come from, how do I keep it.
- **Behaviours and states** Sections: what it is; what you can do here (Qur'an, prayer, adhkar, manage,
  schedules, progress); What's new (tap to open, shows the beginning of each entry with an ellipsis
  when cut, and states that the notes are English for now); a feature guide whose rows open the
  feature where it lives; offline and backup; privacy ("nothing you do leaves your device"); a sources
  page; a verify note ("this app is a companion, not a scholar"); the version; and "built with vanilla
  HTML, CSS and JavaScript". The sources page is a full section, not a disclosure
  (`section.about-sources`): an intro (`about.attribIntro`), nine attribution rows
  (`about.attribRow1`-`9` - the Qur'an and its mushaf line division, translations, tafsir, hadith,
  du'as and adhkar, grammar and morphology, tajweed, and the type), then `about.attribFilesTitle`/`about.attribFilesBody` with
  the reader's own files listed under it, then the hadith scope (`about.scopeSunni`: Sunni canonical
  collections, Shia out of scope) and the verify note. What's new can fail to load and says so
  (`about.whatsNewUnavailable`) rather than showing a blank.
- **Data source** `data/whats-new.json` (generated from `docs/RELEASES.md`), `APP_VERSION`.
- **Strings** `about.*` (52).
- **Native notes** Keep every disclosure sentence: privacy, sources, verify note, hadith scope. They
  are the app's trust surface, and a native rewrite that shortens them to "Made with ❤" removes the
  reason a careful reader trusts it.
- **Done when** every claim on the About screen is true of the native app too, or is removed.

**Where the content comes from** (About): the screen carries a sources section that lists the
collections the corpus is built from and the files that hold them, and it states exactly what was
compared and against what, so a reader can check the claim rather than take it. A source that cannot be
checked says so.

### S44 — Settings (route `settings`)

- **ID** S44 · **Where** `js/views/settings.js` (916 lines), `js/app/handlers/system.js`,
  `js/app/inputs.js`, `js/domain/onboarding.js` (`DEFERRED_STEPS`)
- **What it does** Thirteen accordion sections, one per intent, each with an icon and a one-line
  explanation; every control writes through one pipeline.
- **Behaviours and states** Sections in render order: **language**, **appearance**, **content**,
  **card fields**, **reciter**, **translation**, **compare**, **feedback**, **spoken voice**,
  **notifications**, **accessibility**, **profiles**, **data**. The open section is persisted
  (`settings.settingsSection`) and a `#/settings/<slug>` deep link overrides it for the visit; unknown
  slugs fall back to the default section rather than a broken pin. A search box filters sections and
  opens matches. Every control goes through `set-setting` / `toggle-setting` → one
  `updateSettings({key: value})` dispatch, then the sanitizer. Deferred first-run doors live here
  (comfort, notifications, prayer setup, daily goal, install, first reading) so the wizard stays short.
  Destructive actions are confirmed: reset all data is a two-step flow, and a stale-tab discard is
  confirmed. The data section hosts the health check (storage footprint, days since backup, backup
  staleness), the dry-run verdict, backup/restore, the schedules manager link, and the restore-defaults
  path for content.
- **Data source** `DEFAULT_SETTINGS`, `sanitizeSettings`, `PALETTES`, `SHAPES`, `THEME_MODES`,
  `CLOCK_FORMATS`, `SPEECH_RATES`, `ARABIC_TEXT_FONTS`, `TRANSLATION_EDITIONS`.
- **Strings** `settings.*` (151), `backup.*` (12), `a11y.*` (8).
- **Native notes** The accordion is one long screen with sections, not 13 screens: a reader who wants
  "the sound setting" scrolls and searches. Keep the deep link per section, it is how support answers
  "where is that switch".
- **Done when** every control in §10 is reachable, persists, and survives a backup round trip.

### S45 — Content editor (route `editor`)

- **ID** S45 · **Where** `js/views/editor.js` (234 lines), `js/services/editor.js`,
  `js/app/handlers/editor.js`, `js/app/forms.js`
- **What it does** Create and edit the reader's own libraries, categories and items.
- **Behaviours and states** Browse, create, edit and delete custom libraries, categories and items.
  Creation happens in a modal form (`buildItemForm`, `buildCategoryForm`, `buildLibraryForm`) so the
  editor screen stays a list. Items are normalized to the same shape as the bundled ones, so the
  renderer, search index and share features treat them identically. Deletes are confirmed
  (`confirm-delete-item`, `confirm-delete-category`) and items can be duplicated. An undo/redo stack
  exists in `state.editor` for the session. The route is **deep-link only** — it left the navigation
  rail in v4.6 and is reached from the Library's ⋯ sheet and from manage mode. Empty state: no custom
  content renders the empty state with the create action.
- **Data source** `state.customContent` (`{libraryId: normalizedDocument}`), `state.editor`.
- **Strings** `editor.*` (48).
- **Native notes** Validate on the same rules as `core/schema.js`; a custom item that violates the
  shape must be rejected at save, not rendered and fixed later.
- **Done when** a custom library with a category and an item behaves identically to a bundled one in
  the browser, in search, in focus mode and in a share image.

### S46 — Manage mode and the content lens (the four-level authority)

- **ID** S46 · **Where** `js/domain/contentLens.js` (296 lines), `js/services/contentPrefs.js` (410
  lines), `js/app/handlers/content.js` (712 lines), `js/views/viewSheets.js`
  (`buildFieldTogglesSheet`)
- **What it does** The reader's edits layered over immutable bundled data: card, section, banner and
  tab, each with edit, hide, delete, reorder, restore and schedule.
- **Behaviours and states** The bundled files are **never modified**. Everything lives in
  `settings.contentPrefs` and is applied by the lens at exactly two choke points: the reducer
  re-derives `library.documents` from `library.raw` whenever `contentPrefs` changes, and the derived
  item index and search index follow through the subscriber. "Restore to default" is always just
  deleting override keys, never data surgery. The pref keys are: `hiddenItems`, `hiddenCategories`,
  `hiddenLibraries`, `targetOverrides`, `orderOverrides`, `categoryOrderOverrides`,
  `libraryOrderOverrides`, `deletedItems`, `deletedCategories`, `deletedLibraries`, `itemOverrides`,
  `categoryOverrides`, `libraryOverrides`, `addedItems`, `addedCategories`, `libraryFieldToggles`, and
  the hadith branch `hadithPrefs` (`hiddenBooks`, `deletedBooks`, `orderBooks`, `hiddenHadiths`).
  Manage mode is a per-surface gesture that never survives navigation, and it is a layer, never a
  route. Scheduling a section or book (`content-schedule`) creates a recurring reminder.
- **Data source** `settings.contentPrefs`; `library.raw` is the immutable source, `library.documents`
  the lensed output.
- **Strings** `content.*` (49), `editor.*` (48).
- **Native notes** This is the most dangerous feature to port because it rewrites what every other
  screen reads. Keep the two-choke-point design: one function derives the lensed list, everything
  downstream reads only that. Anything that reads `raw` for display will show a deleted card.
- **Done when** deleting an item removes it from the browser, search, focus mode and the daily pools,
  and Restore brings it back byte-identical to the bundled file.

### S47 — Offline library (route `offline`)

- **ID** S47 · **Where** `js/views/offline.js` (243 lines), `js/domain/offline.js`,
  `js/app/offlineJobs.js`, `js/app/handlers/offline.js`, `js/services/dataHealth.js`
- **What it does** One-tap bulk download of every on-demand text corpus, with per-group status.
- **Behaviours and states** Six groups with honest size estimates: `quran` (3 MB / 1 MB gz),
  `translations` (6 / 2), `mushaf` (3 / 1), `hadith` (50 / 12), `tafsir` (51 / 7), `words` (65 / 7).
  Each group downloads file by file through the same fetch path the app uses, so the service worker
  caches it; state is never loaded, so a 50 MB book costs bandwidth and disk, not memory. Per-group
  completion is persisted in `settings.offline` as `{done, total, at}`; a single hadith book gets its
  own row (`hadith:<bookId>`) so one book can neither complete nor fail the group. There is a stop
  control, a storage meter, a "remove downloaded study data" action (confirmed), a persistent-storage
  request (one time, stamped before asking so it never asks twice), and a compression toggle
  (`settings.compressedDownloads`, **default off** since v5.17.297 because the `.gz` siblings are not
  in the repo and every fetch paid a 404 first).
- **Data source** `domain/offline.js` URL builders; the service worker's data cache.
- **Strings** `offline.*` (65), `storage.*` (1).
- **Native notes** In a native app this screen becomes "download packs" over your own asset host or
  the same public sources; keep the per-group sizes and the per-group status, because a reader on
  metered data needs to know that "tafsir" is 51 MB.
- **Done when** a reader can see exactly what is downloaded, download the rest, and read all of it in
  airplane mode.

### S48 — Profiles (family sharing one device)

- **ID** S48 · **Where** `js/views/settings.js` (profiles section), `js/app/handlers/system.js`
  (`profile-create`, `profile-switch`, `profile-delete`), `state.profiles`, `state.profileStore`
- **What it does** Named progress identities on one device, so a household can share a phone without
  sharing a streak.
- **Behaviours and states** Only the **progress** slices travel per profile (favorites, counters,
  statistics, history); settings stay device-global, exactly like the hifz-only multi-profile pattern.
  `main` is implicit — its data lives in the top-level slices. Create, switch and delete are explicit
  actions; deletion is confirmed. The active profile is persisted (`state.activeProfile`) so a restart
  returns to the same person. There is a separate hifz profile store for memorization identity
  (`state.hifzProfileStore`, `state.hifzActiveProfile`).
- **Data source** `state.profiles`, `state.profileStore`, `state.activeProfile`.
- **Strings** `profiles.*` (13).
- **Native notes** Android users expect real multi-user support, but this app's model is one install
  with several progress identities. Port the model, do not silently create Android work profiles.
- **Done when** switching profile swaps counters and favorites and leaves settings untouched.

### S49 — Accessibility and comfort modes

- **ID** S49 · **Where** `js/views/settings.js` (accessibility section),
  `assets/css/accessibility.css`, `js/core/theme.js`
- **What it does** The reader-facing comfort switches, each with a real effect.
- **Behaviours and states** `reduceMotion` (kills all animation globally), `highContrast`, `dyslexia`
  (`dyslexiaFriendly`: legible stack + wider spacing), `roomySpacing` (WCAG 1.4.12 rhythm on long
  text), `elderMode` (XL type + 52px targets; enabling bumps the two font scales once, then the
  sliders stay the source of truth), the type scale slider (0.85–2, clamped), the Arabic scale
  (0.85–1.6), and the Arabic text typeface. A clock-format switch (device / 12h / 24h) is
  display-only: alert scheduling still compares raw `HH:MM`.
- **Data source** `DEFAULT_SETTINGS`; `sanitizeSettings` clamps.
- **Strings** `settings.reduceMotion`, `settings.highContrast`, `settings.dyslexiaFriendly`,
  `settings.roomySpacing`, `settings.elder*`, `settings.clockFormat.*`, `a11y.*` (8).
- **Native notes** Map to Android's own accessibility settings where they exist (font scale, remove
  animations) and keep the app's own where they do not (elder mode, dyslexia stack, roomy spacing).
- **Done when** 200% text causes no clipped control on any screen, measured, not eyeballed.

### S50 — Sadaqah log (the gift the worship row records)

- **ID** S50 · **Where** `js/views/home.js` (`worshipTodayCardHTML`, `sadaqahHistoryHTML`,
  `buildSadaqahEditor`), `js/app/handlers/worship.js` (`sadaqah-log`, `sadaqah-open-editor`,
  `sadaqah-history-more`, `sadaqah-remove`), `js/app/forms.js` (`sadaqah-entry`),
  `js/domain/worship.js` (`worshipTodayRows`), `js/domain/review.js` (its counts)
- **What it does** The one gift a reader gave today, recorded in one tap, and the list of every gift
  before it. It is a row inside Home's worship panel (S01) plus a modal sheet, not a route.
- **Behaviours and states** The row reads "Given today" once anything is logged today and "not yet"
  before that. Two controls, and which one is shown depends on today: **Log sadaqah**
  (`sadaqah-log`) dispatches an entry with an empty note and a 10ms haptic when
  `settings.hapticsEnabled`, and once there is an entry today the chip is replaced by an undo button
  (`sadaqah-remove`) carrying the id of the **newest of today's** entries only — so undo is one level
  and same-day, and it is disabled when there is nothing to undo. The second control opens the sheet
  (`sadaqah-open-editor`, `buildSadaqahEditor`). The sheet's form (`sadaqah-entry`) takes an optional
  **amount** (`type=number`, `min=0`, `step=any`, `dir=ltr`) and an optional **note** (≤200 chars).
  Its **Save starts disabled and follows the two fields** (v5.17.335): the handler that opens the
  sheet wires `input` and `reset` to a sync that enables Save as soon as either field holds a trimmed
  value, and a successful save resets the form and disables it again, which is what stops a second
  press from logging the same gift twice. The submit handler also returns early on an empty form, so
  the disabled button and the guard agree. On save the entry is dispatched, the history list is
  re-rendered in place and `worship.sadaqahLogged` is toasted; the sheet stays open. If that re-render
  throws, the save still happened, so the field resets, the sheet stays with the history on screen and
  the toast is `worship.sadaqahSavedListStale` ("Saved. This gift is not in the list yet.", assertive)
  — never an error over a gift that was saved, because that invites a second press and a second entry
  (v5.17.334). History shows 20 rows, `sadaqah-history-more` adds 20 and restores the sheet's scroll
  position, a filter box (`list.filterGifts`) matches the note, the amount and the formatted day (AND
  across terms, through the app's normalizer), and each row carries a delete (`sadaqah-remove`) that
  rebuilds the sheet in place. The count line is `list.shown` and `list.total`. Empty states: no gifts
  ever renders `worship.sadaqahEmpty`, a filter with no matches renders `list.noMatches`, never a blank
  list. The entries are counted in Statistics' year-in-review panel (S29) and the About screen's zakat
  row claims the log by name.
- **Data source** `state.sadaqahLog` (`[{id, ts, note, amount?}]`; `amount` is null when blank or
  unparseable, never 0), persisted (PL-07) and therefore inside the backup. The reducer caps the log at
  **500 entries** and cuts a note to 200 characters there as well as in the field, so the oldest gifts
  fall off silently past 500. `SADAQAH_UPDATE` exists in the reducer with no control that dispatches
  it: the shipped UI creates and deletes, and never edits an entry.
- **Strings** `worship.*` (11 sadaqah keys: the nine `worship.sadaqah*` plus `worship.row.sadaqah`
  and `worship.logSadaqah`), `list.*` (7), `common.delete`.
- **Native notes** The note is free text the reader typed, so it is journal-grade private data: local
  only, never in a URL, a share, a log or an analytics call. Keep the one-tap log and its same-day
  single undo — the empty-state copy promises a second, and a form-first native flow breaks that
  promise. Keep the disabled Save too: a control that does nothing and says nothing is the defect
  v5.17.335 removed. The amount is a bare number with no currency attached anywhere: do not format it
  as money you were not given (the rule S33 states).
- **Done when** one tap logs a gift, the undo removes only the newest of today's entries, Save is
  unavailable until a field has content, the note survives a backup round trip, and nothing about it
  leaves the device.

---

## 5. Cross-cutting features (X)

Engines that several screens share. A native app that builds them per screen will have two behaviours
for one idea, which is how the web app's worst bugs started.

### X01 — The counting engine

- **ID** X01 · **Where** `js/services/tasbih.js`, `js/app/counterReset.js`,
  `js/services/countUndo.js`, `js/domain/celebrate.js`, `js/domain/completedCards.js`,
  `js/domain/reflections.js`
- **What it does** One implementation of "a tap on a dhikr", used by cards, focus mode and the tasbih
  dial.
- **Behaviours and states** A tap increments by a step (normally 1), merges the counter record, and
  dispatches the statistics record in a **single batch** so one tap is one render (a v3.7 fix: three
  synchronous re-renders per tap). Reaching the effective target increments `completedCycles` up to a
  saturation cap, resets the count, marks the cycle complete and stamps the **day** on the record so
  "done today" reads the day stamp, never the lifetime cycles. A tap is refused while the counter-reset
  confirmation is open. Undo holds a one-level ticket with the exact applied amounts (a tap that hit a
  cap rewinds only what it added) and the day key, live for **60 seconds**, on the view where the tap
  happened. Completion fires a celebration registered in a transient in-memory registry (so a re-render
  cannot replay it), plus haptics, the optional tick sound and the tap ripple per settings. A completed
  card leaves the list for the session only. Milestone pings are limited to the allowlist
  {10, 25, 33, 50, 100}.
- **Data source** `state.counters` (`{itemId: {count, target, completedCycles, lastUpdated}}`),
  `state.statistics`.
- **Strings** `count.*` (249 — every plural and unit form), `counterReset.*` (5), `tasbih.milestone*`.
- **Native notes** Keep the batching idea: one tap should invalidate one state, not three. The undo
  ticket is user-visible and must survive a rotation (hold it in a ViewModel, not in a composable).
- **Done when** one tap changes the count, the day stamp and the statistics exactly once, and undo
  within 60 seconds restores all three.

### X02 — Recitation and playback engine

- **ID** X02 · **Where** `js/services/surahPlayback.js` (1,386 lines), `js/services/player.js` (521),
  `js/services/recitation.js` (713), `js/app/audioEngine.js`, `js/app/recitationFollow.js`,
  `js/domain/audioQueue.js`, `js/domain/sleepTimer.js`, `js/services/sleepTimerController.js`
- **What it does** Two playback modes behind one set of controls.
- **Behaviours and states** **Surah mode** (default, `settings.reciteMode: 'surah'`) plays one
  continuous file per surah: one request, zero handoffs, works with all 312 voices. **Ayah mode**
  (`'ayah'`) plays verse by verse with follow-along, repeat, compare and echo, and is mandatory for
  study actions (recite-from-here, ranges, drills) because they cannot work on a file. Follow-along
  keeps the view synced: highlight + auto-scroll in the classic reader, page flips in the mushaf.
  Repeat modes (`off`/`all`/`one`) and ayah repeat ∈ {1, 3, 5, 10, −1} (infinite); compare plays the
  same ayah with voice A then voice B; echo pauses a configurable 3/8/15 s (`echoPauseMs`, default 8000) for repetition practice. Sleep timer runs a wall-clock deadline shared by all adapters, fades
  the last 90 seconds, then stops hard. Playback rate is per-engine (file rate and verse rate are
  separate). Track resolution order: offline copy in the audio IndexedDB first, then the server URL.
  Nothing plays without an explicit tap; nothing is proxied.
- **Data source** `settings.audio.*`, the reciter catalog (D-11), the audio IndexedDB.
- **Strings** `audio.*` (144), `recite.*`, `sleep.*`.
- **Native notes** Media3/ExoPlayer with a `MediaSessionService` replaces this whole layer and is the
  strongest argument for native: real background playback, gapless queues, lock-screen art. Keep the
  two modes and the follow-along contract; the "study actions require ayah mode" rule is why the mode
  exists.
- **Done when** a surah plays with the screen off, follow-along stays within one ayah of the audio,
  and the sleep timer fades rather than cutting.

### X03 — Alert scheduling engine

- **ID** X03 · **Where** `js/services/alertTriggers.js` (213 lines), `js/services/notifications.js`,
  `js/app/triggers.js`, `sw.js` (`periodicsync`, `notificationclick`)
- **What it does** Pre-resolves the next 24 hours of prayer alerts into a plain plan and hands it to
  the service worker, so a briefly closed tab does not silently skip a prayer.
- **Behaviours and states** The plan is a list of `{timestamp, title, body, …}` resolved once from
  today's computed times; the in-tab scheduler re-arms on each check; the service worker can fire and
  route a notification click back into the app. Every source shares one day-scoped dedup that is
  persisted and cross-tab invalidated (S26). Quiet hours can suppress or cancel. The known ceiling is
  stated in the README: audio alerts need an open tab and one prior tap (autoplay policy), and
  background alerts depend on platform support. The app does not promise wake-ups on iOS.
- **Data source** the prayer engine, `settings.prayer.alerts`, the reminder list.
- **Strings** `prayer.alert*`, `notifications.*`.
- **Native notes** This engine exists because browsers cannot schedule reliably. On Android it is
  replaced by `AlarmManager`/`WorkManager`; do not port the 24-hour plan, port the **intent** (a prayer
  alert at the computed time, exactly once, surviving reboot via `BOOT_COMPLETED`).
- **Done when** the app fires the same alert set the web plan computes, with the app closed, exactly
  once each.

### X04 — Search and index architecture

- **ID** X04 · **Where** `js/domain/search.js` (211), `js/domain/quranSearch.js` (245),
  `js/domain/hadithSearch.js` (141), `js/domain/tafsirSearch.js` (97),
  `js/domain/rootAwareSearch.js` (360), `js/domain/searchPagination.js` (69),
  `js/app/quranSearch.js`, `js/app/tafsirSearch.js`
- **What it does** Five indexes over five corpora, one result surface.
- **Behaviours and states** The library index is precomputed at boot from the lensed documents
  (`state.library.itemIndex`) and answers in well under 50 ms for several thousand items. The Qur'an
  index is built lazily over the Uthmani text with annotation stripping plus the English translation.
  The hadith index covers every **loaded** book and pre-normalizes haystacks once per book (a WeakMap
  on the document, so a restore that swaps the document cannot leave a stale cache). Tafsir search
  covers one bundled edition. Root-aware search bridges transliteration to script. Ranking is
  consistent: all terms must appear (AND), exact phrase ranks first, then translation-style weight.
  Pagination is explicit page numbers with per-corpus counts.
- **Data source** the lensed library, the corpora, the root indexes.
- **Strings** `search.*` (30).
- **Native notes** Build with Room FTS4/FTS5 for hadith and tafsir, but keep the Arabic normalisation
  (diacritics, alef/hamza forms, tatweel) or the search will miss what the web app finds. Keep AND
  semantics.
- **Done when** a fixed query set returns identical hit sets and identical ordering on both platforms.

### X05 — Share, copy and share-image cards

- **ID** X05 · **Where** `js/services/shareCard.js` (678 lines), `js/app/shared.js`,
  `js/domain/ayahClipboard.js`, `js/domain/hadithClipboard.js`, `js/views/collection.js`
  (`buildCollectionShareText`)
- **What it does** Three outputs from one item: an image card, plain text, and a link.
- **Behaviours and states** The **image** is rendered on a canvas at **1080 px** wide with 72 px
  margins, a cream "paper" ground (`#FAF9F5`), the reader's palette for accents, a double-rule frame
  with the app's Khatim dividers, Amiri for Arabic and the system face for Latin. Height is computed
  from the measured text so nothing is ever truncated — the Word is never cut to fit. The card carries
  the grade chip, the reference and, where present, the unconfirmed-attribution warning. **Copy**
  produces exactly what the card shows, decided by one predicate so the render and the copy cannot
  drift (two buttons disagreed with their own screens until v5.17.257). **Link** copies a deep link to
  the item or ayah. Collections share as plain text.
- **Data source** the item, `settings.palette`, the language rules in `domain/localeContent.js`.
- **Strings** `share.*` (1), `common.copy*`, `content.reviewPending`.
- **Native notes** Android: draw the same bitmap and hand it to `ACTION_SEND` with a `FileProvider`
  URI; also offer the text-only share. Never truncate the Arabic to fit a fixed card.
- **Done when** a shared card shows the same text, grade, reference and warning as the card in the app,
  with no ellipsis anywhere.

### X06 — Listen (text-to-speech)

- **ID** X06 · **Where** `js/services/speech.js` (312 lines), `js/app/handlers/speech.js`
- **What it does** Reads a card aloud when the platform can, and says so honestly when it cannot.
- **Behaviours and states** Uses the platform speech synthesis with an Arabic voice when one exists and
  **falls back to reading the transliteration** when it does not; the fallback is no longer silent —
  `speakItem` reports which mode it used. A voice picker lists the live voices with a saved
  `settings.voiceURI` validated against the live list at use time, so an uninstalled voice falls back
  instead of leaving Listen dead. Speed is one of four rungs (`0.75, 0.85, 1, 1.15`, default 0.85) and
  the saved value is allowlisted. Unsupported platforms render a disabled control with the reason.
- **Data source** `window.speechSynthesis` voices; `settings.voiceURI`, `settings.voiceRate`.
- **Strings** `speech.*` (2), `hadith.speechUnsupported`, `settings.voiceRow*`.
- **Native notes** Android TTS is stronger: pick an Arabic engine explicitly and expose the same
  voice/speed picker. Keep the transliteration fallback and the "tell the reader which mode ran" rule.
- **Done when** Listen either speaks Arabic with a chosen voice or says which fallback it used.

### X07 — Exports (data the reader keeps)

- **ID** X07 · **Where** `js/domain/prayerExport.js`, `js/domain/planExport.js`,
  `js/domain/writingExport.js`, `js/app/handlers/viewMenus.js` (`statistics-export-csv`,
  `prayer-export-ics`, `prayer-month-ics`), `js/app/handlers/journal.js` (`journal-export`)
- **What it does** Five ways to take your own data out, all plain files.
- **Behaviours and states** **Backup JSON** (PL-08). **Prayer times .ics** for a day or a whole month,
  built from the engine's day-relative hours through `decimalHoursToDate` so high-latitude wrap stays
  correct. **Statistics CSV** for the heatmap and the week, shareable as a file. **Plan JSON** exports
  khatma schedule, checklist targets and tasbih targets so another device can import the plan on top of
  its own data — the zero-account sharing primitive. **Writing export** is one plain-text file with
  journal duas (with the answered mark), weekly reflections, ayah notes and hadith notes.
- **Data source** the state slices each export reads; no server.
- **Strings** `backup.*`, `stats.heatmapExport`, `prayer.monthIcs`, `writing.*` (3), `plan.*` (5).
- **Native notes** Android: `ACTION_CREATE_DOCUMENT` for each. The plan import is the only cross-device
  path that is not a full backup, so it must keep its own format version.
- **Done when** each export opens in the app that owns the format (calendar, spreadsheet, text editor).

### X08 — Platform integrations the web app already uses

- **ID** X08 · **Where** `js/services/mediaSession.js`, `js/services/appBadge.js`,
  `js/services/floatingCounter.js`, `js/app/fullscreen.js`, `js/app/tasbihWakeLock.js`,
  `js/app/focusWakeLock.js`
- **What it does** Five browser APIs the app leans on, each feature-detected and each degrading to
  nothing rather than to an error.
- **Behaviours and states** **Media Session**: lock-screen, headset and notification-shade controls
  for recitation, with metadata built by pure helpers. **App badge**: a local count on the installed
  icon (`navigator.setAppBadge`), cleared when the count clears. **Floating counter**: a small always-
  on-top counting window where the Document Picture-in-Picture API exists; elsewhere the control is
  absent, not broken. **Fullscreen + wake lock**: mushaf fullscreen requests the native fullscreen API,
  holds a screen wake lock and re-arms it on visibility change; ambient and focus hold their own
  locks and release on leave.
- **Data source** the browser APIs; `settings` for which of these the reader has on.
- **Strings** `audio.*`, `tasbih.wake.*`, `a11y.*`.
- **Native notes** Each of these is a weaker version of something Android does properly: Media Session
  → `MediaSessionService`; badge → notification badge count; floating counter → overlay window;
  wake lock → `FLAG_KEEP_SCREEN_ON`. Keep the feature-detection **habit**: a control that cannot work
  is absent or disabled with a reason, never silently dead.
- **Done when** every one of these integrations either works or is visibly absent, on every device
  tier the app supports.

### X09 — Background audio and lock screen (native-only capability)

- **ID** X09 · **Where** mirrors X02 on the web (`services/player.js`, `services/mediaSession.js`)
- **What it does** Plays recitation with the screen off, controlled from the lock screen, a headset and
  the notification shade.
- **Behaviours and states** The web app can do this only partially: an open tab is required for
  reliable playback, the Media Session API gives controls but not survival, and the README says so.
  Android can do the whole thing.
- **Data source** the same catalog and offline audio store.
- **Strings** `audio.*` (144).
- **Native notes** `MediaSessionService` + `ExoPlayer`, a foreground service with a media
  notification, audio focus handling (duck for a call, pause for a competing player), and
  `setWakeMode`. This is the feature that most justifies the native app; do it in Phase 7 but design
  the audio layer for it in Phase 2.
- **Done when** a surah plays for 30 minutes with the screen off, survives a headset unplug (pause),
  and resumes from the lock screen.

### X10 — Widget and the always-visible countdown (native-only capability)

- **ID** X10 · **Where** no web equivalent; the web app's closest surfaces are the ambient display
  (S25) and the Home hero (S01)
- **What it does** The next prayer and the tasbih count, on the home screen, without opening the app.
- **Behaviours and states** Not established on the web: there is no widget API in the shipped app. What
  the web app does define is the **content** the widget must show: next prayer name, its clock time,
  the countdown, the Hijri date, and the tasbih count with its target. Those come from the same
  engine and the same state as S01 and S27, so the widget cannot disagree with the app.
- **Data source** the prayer engine, `state.counters`, `settings.prayer`.
- **Strings** `prayer.*`, `tasbih.*`, `widget.*` (does not exist yet — a native string namespace).
- **Native notes** `AppWidgetProvider` + `RemoteViews`, refreshed on `ACTION_TIME_TICK` (or
  `AlarmManager` for minute accuracy) and on a settings change. Do not compute prayer times in the
  widget process with a second implementation: read the values the app wrote.
- **Done when** the widget's countdown matches the app's countdown to the minute, and tapping it opens
  the same screen the app opens.
- **The ongoing countdown notification, and why it is in this entry rather than S01** S01's countdown
  is in-app: it stops when the app is not in front of the reader. The category now treats a countdown
  that is visible without opening the app as table stakes (Pray Watch's Lock Screen activity and
  Dynamic Island, Subh's Lock Screen widgets, Sajideen's watch tap), and on Android the form that is
  reachable from a native app is an **ongoing notification** with a live countdown - not a Lock Screen
  concept ported across, because Android has no Dynamic Island and its Lock Screen shows notifications
  rather than app-composed surfaces. So the surface is one notification, ongoing while a prayer is
  next, showing the prayer name, its clock time and a countdown the system advances itself rather than
  one the app rewrites every second; it must survive the app being closed, and it is refreshed by the
  same alarm and time-tick path as the widget, reading the values the app wrote. Permission-denied is
  an absent surface with a reason, never a dead one. Verify the current promoted-notification behaviour
  against the target SDK before building it rather than assuming it from this line.

### X11 — Launch intents: deep links, share target, file import, protocol

- **ID** X11 · **Where** `js/domain/launchIntents.js` (81 lines), `js/app/boot.js`,
  `manifest.json` (`share_target`, `file_handlers`, `protocol_handlers`, `shortcuts`),
  `js/app/fileImports.js`
- **What it does** Ways into the app that are not the icon.
- **Behaviours and states** **Deep links**: every route is a hash URL (PL-02). **Share target**: a
  share from another app arrives as GET params `title`, `text`, `url` and is parsed into an intent
  (a shared text containing a reference can open it). **File handlers**: `application/json` files open
  the app as an import candidate — which is how a backup arrives from a file manager. **Protocol
  handler**: `web+nurdhikr:` URLs map to `?proto=%s`. **Shortcuts**: four launcher shortcuts (Read
  Qur'an, Morning Adhkar, Evening Adhkar, Tasbih). Launch intents are parsed by a pure function so the
  routing decisions are unit-tested; the side effects live in boot.
- **Data source** the manifest and the parsed intent.
- **Strings** `install.*`, `backup.*`.
- **Native notes** Android equivalents: `intent-filter` with `VIEW` for `https://<host>/…` (App Links)
  plus the same route table; `ACTION_SEND` with `text/plain`; `ACTION_VIEW` for `application/json` →
  the backup import screen; a custom scheme if needed; `shortcuts.xml` for the four shortcuts.
- **Done when** sharing a verse from another app, opening a backup file, and tapping a launcher
  shortcut all land on the intended screen with the intended state.

### X12 — Install, update, stale tab and What's new

- **ID** X12 · **Where** `js/app/installPrompt.js`, `js/domain/install.js`, `js/views/installRow.js`,
  `js/app/updatePrompt.js`, `js/app/staleTab.js`, `js/ui/staleBanner.js`, `js/domain/whatsNew.js`
- **What it does** Keeps the installed app honest about its own state.
- **Behaviours and states** Install: one shared row with an honest per-platform status and the action
  the platform actually has; deferrals remembered (`settings.installDeferral`); re-offer after a
  cooldown, with an explicit "install later" that is respected. Update: a new service-worker version
  prompts; the app never swaps code under a running session silently. Stale tab: if another tab wrote
  the state, a banner appears with the choice to reload or discard, and discarding is confirmed
  (a stale tab that overwrites is how counts get lost). What's new: shown from About, generated from
  the release notes, honest about language.
- **Data source** `settings.installDeferral`, `sw.js` version, `data/whats-new.json`.
- **Strings** `install.*`, `update.*` (3), `stale.*` (21), `about.whatsNew*`.
- **Native notes** Android: Play In-App Updates replace the update prompt; the stale-tab problem
  becomes a multi-window/process problem, and the same rule applies (never let two writers silently
  clobber each other's counts).
- **Done when** an update never loses an in-flight count, and a second window cannot silently
  overwrite the first.

**An update is one version, not two**: a reader who takes an update is told one new version, and the
banner and the What's new entry agree on which.

### X13 — Reading-time and activity tracking

- **ID** X13 · **Where** `js/app/readingTimer.js`, `js/domain/statistics.js`,
  `js/core/state/streak.js`
- **What it does** Records what actually happened, per local day, and nothing else.
- **Behaviours and states** Three write paths into `state.statistics.dailyHistory`:
  `STATISTICS_RECORD` (recitations, sessions, item ids), `READING_ADD_SECONDS` (reading seconds), and
  `MUSHAF_PAGE_VISITED` (pages and a per-day page dedup set). Reading time accrues only while the
  reader is actually on a reading surface, and a read-only day counts as active for streaks while mere
  presence (`{recitations: 0}`) never does. Nothing is uploaded; there is no session id, no device id.
- **Data source** `state.statistics`.
- **Strings** `stats.*` (60).
- **Native notes** Android: foreground detection instead of visibility, same three write paths. Do not
  add analytics — the privacy claim on About depends on there being none.
- **Done when** a minute of reading on the mushaf shows as a minute in Statistics and counts as an
  active day, and nothing about the session leaves the device.

### X14 — Print

- **ID** X14 · **Where** `assets/css/cards.css` (`@media print`), `js/views/certificate.js`,
  `js/views/prayer.js` (`prayer-month-print`)
- **What it does** Two surfaces print: the certificate and the month timetable.
- **Behaviours and states** Print CSS hides the app chrome (top bar, nav, player bar, sheets) and
  prints the content on a plain ground, so "Save as PDF" produces a clean page with no server
  involved. The certificate prints the same computed milestones as the badges; the month timetable
  prints the month's calculated times with the same caveat line the screen carries
  (`prayer.month.caveat`: "Calculated estimates. Verify these times with your local mosque or
  authority.").
- **Data source** the same data as the screens.
- **Strings** `certificate.*`, `prayer.month.*`.
- **Native notes** Android `PrintManager` + a print stylesheet equivalent; keep the caveat on the
  printed page, because a printed timetable outlives the screen that explained it.
- **Done when** both surfaces print without chrome and the timetable keeps its caveat.

---

## 6. Settings reference (SET)

Every control writes through one pipeline: `set-setting` / `toggle-setting` → one
`updateSettings({key: value})` dispatch → `sanitizeSettings` → persist. There is no second path. A
native settings screen must therefore be a **view over one settings object**, not a set of
independent preferences, or the two will drift.

### SET-01 — The thirteen sections

| #   | Section id                   | Title key                | What lives there                                                           |
| --- | ---------------------------- | ------------------------ | -------------------------------------------------------------------------- |
| 1   | `settings-sec-language`      | `settings.language`      | UI language (EN/AR)                                                        |
| 2   | `settings-sec-appearance`    | `settings.appearance`    | Theme mode, palette, shape, clock format, Arabic typeface, type scales     |
| 3   | `settings-sec-content`       | `settings.content`       | Translation editions, daily verse theme, content restore, manage entry     |
| 4   | `settings-sec-cardfields`    | `settings.cardFields`    | Which fields a dhikr card shows by default                                 |
| 5   | `settings-sec-reciter`       | `settings.reciter`       | Reciter A, reciter B, compare mode, playback mode                          |
| 6   | `settings-sec-translation`   | `settings.translation`   | Primary Qur'an translation                                                 |
| 7   | `settings-sec-compare`       | `settings.compare`       | Second and third compare editions                                          |
| 8   | `settings-sec-feedback`      | `settings.feedback`      | Vibration, tick sound, tap ripple, page-turn sound, khatma chime           |
| 9   | `settings-sec-voice`         | `settings.spokenVoice`   | Listen voice and speed                                                     |
| 10  | `settings-sec-notifications` | `settings.notifications` | Reminders, presets, adhkar/verse/Jumu'ah/Fitr toggles, permission          |
| 11  | `settings-sec-accessibility` | `settings.accessibility` | Reduced motion, high contrast, dyslexia, roomy spacing, elder mode, scales |
| 12  | `settings-sec-profiles`      | `settings.profiles`      | Family profiles, hifz profile                                              |
| 13  | `settings-sec-data`          | `settings.data`          | Health check, backup/restore, schedules manager, offline, reset            |

The open section is persisted (`settings.settingsSection`) and `#/settings/<slug>` overrides it for the
visit. Slugs are `language`, `appearance`, `content`, `cardfields`, `reciter`, `translation`,
`compare`, `feedback`, `voice`, `notifications`, `accessibility`, `profiles`, `data` (plus
`onboarding` for the wizard replay). Unknown slugs fall back to the first section.

### SET-02 — Every setting, its default, and its clamp

148 leaves under `DEFAULT_SETTINGS`, counted by walking the object and counting a nested plain object's
keys, with an array counted as one leaf (a flatten that does not descend into arrays gives 122, and the
live `initialState().settings` object, which carries keys the defaults do not, gives 157). The command is
in §13. "Clamp" is what `sanitizeSettings` actually does; a value that fails the clamp is replaced by the
default, never kept as typed.

**Root**

| Key                        | Default           | Options / clamp                                                                                                            |
| -------------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `language`                 | `en`              | `en` \| `ar` (anything else → `en`)                                                                                        |
| `themeMode`                | `light`           | `light` \| `dark` \| `auto`                                                                                                |
| `clockFormat`              | `device`          | `device` \| `12h` \| `24h`; display only, alerts compare raw `HH:MM`                                                       |
| `palette`                  | `emerald`         | the 11 palette ids                                                                                                         |
| `shape`                    | `rounded`         | the 8 shape ids                                                                                                            |
| `fontScale`                | `1`               | number 0.85–2 (WCAG 200%)                                                                                                  |
| `arabicFontScale`          | `1`               | number 0.85–1.6                                                                                                            |
| `arabicFont`               | `amiri`           | `amiri` \| `amiriQuran` \| `scheherazade` \| `system`                                                                      |
| `searchScope`              | `all`             | `all` \| `saved`                                                                                                           |
| `reduceMotion`             | `false`           | bool                                                                                                                       |
| `highContrast`             | `false`           | bool                                                                                                                       |
| `dyslexiaFriendly`         | `false`           | bool                                                                                                                       |
| `roomySpacing`             | `false`           | bool                                                                                                                       |
| `elderMode`                | `false`           | bool; enabling also raises both font scales once                                                                           |
| `gapTelemetry`             | `false`           | bool; opt-in, local only                                                                                                   |
| `kidsMode`                 | `false`           | bool; see S42                                                                                                              |
| `homeOrder`                | `null`            | array of the 13 home panel ids, deduped, unknown dropped; `null` = book order                                              |
| `hiddenHome`               | `{}`              | map of the 13 home panel ids → true                                                                                        |
| `dismissedInvites`         | `{}`              | `{inviteId: 'YYYY-MM-DD'}`, pruned to today                                                                                |
| `persistAsked`             | `false`           | bool; stamped before asking so it never asks twice                                                                         |
| `quickOrder`               | `null`            | array of the 8 quick tile ids; `null` = usage order                                                                        |
| `hiddenQuick`              | `{}`              | map of the 8 quick tile ids → true                                                                                         |
| `offline`                  | `{}`              | `{groupId \| 'hadith:<bookId>': {done, total, at}}`                                                                        |
| `compressedDownloads`      | `false`           | bool; default flipped off in v5.17.297 (see S47)                                                                           |
| `offlineEssentialsAuto`    | `true`            | bool; Qur'an + mushaf download once by default                                                                             |
| `installDeferral.at`       | `null`            | ISO stamp or null                                                                                                          |
| `installDeferral.count`    | `0`               | integer                                                                                                                    |
| `soundEnabled`             | `true`            | bool                                                                                                                       |
| `hapticsEnabled`           | `true`            | bool                                                                                                                       |
| `voiceURI`                 | `""`              | string ≤200 chars, validated against live voices at use time                                                               |
| `voiceRate`                | `0.85`            | one of 0.75, 0.85, 1, 1.15                                                                                                 |
| `pageTurnSound`            | `false`           | bool (soft paper sweep)                                                                                                    |
| `khatmaChimeSound`         | `false`           | bool                                                                                                                       |
| `showTransliteration`      | `true`            | bool; English UI only (Arabic UI never shows transliteration)                                                              |
| `showTranslation`          | `true`            | bool; English UI only                                                                                                      |
| `showHadithArabic`         | `true`            | bool                                                                                                                       |
| `tajweedPrefs`             | `{}`              | per-rule on/off and per-family colour, ids allowlisted                                                                     |
| `tajweedConvention`        | `dar-al-maarifah` | `dar-al-maarifah` \| `lpmq`                                                                                                |
| `tajweedPathMode`          | `guided`          | `guided` \| `open`; switching must not touch progress                                                                      |
| `quranTranslation`         | `en-sahih`        | the 5 edition ids                                                                                                          |
| `quranTranslationB`        | `null`            | edition id (not inline) or null                                                                                            |
| `quranTranslationC`        | `null`            | edition id (not inline) or null                                                                                            |
| `tafsirCompareB`           | `null`            | edition id, ≤40 chars, validated against the catalog at render                                                             |
| `tafsirCompareC`           | `null`            | edition id, ≤40 chars                                                                                                      |
| `tasbihMilestone`          | `0`               | one of 0, 10, 25, 33, 50, 100 (0 = off)                                                                                    |
| `dailyAyahTheme`           | `any`             | the six theme ids from `domain/dailyAyah.js`                                                                               |
| `profileName`              | `""`              | string ≤60 chars (printed on the certificate)                                                                              |
| `autoAdvanceFocus`         | `true`            | bool                                                                                                                       |
| `autoAdvanceFocusExplicit` | `false`           | hidden marker: a persisted `false` without it is treated as the pre-v5.17.82 default                                       |
| `dailyGoal`                | `100`             | integer 1–10000 (streak threshold)                                                                                         |
| `settingsSection`          | `null`            | one of the 13 slugs, else null                                                                                             |
| `reciter`                  | `ar.alafasy`      | one of the 16 verse-voice ids                                                                                              |
| `reciteMode`               | `surah`           | `surah` \| `ayah` (anything else → `surah`)                                                                                |
| `reciterB`                 | `null`            | voice id or null                                                                                                           |
| `reciterCompare`           | `false`           | bool (strict `=== true`)                                                                                                   |
| `navCollapsed`             | `false`           | bool (desktop rail icon-only)                                                                                              |
| `tapRipple`                | `true`            | bool                                                                                                                       |
| `customReciters`           | `[]`              | `[{id, nameEn, nameAr, rewaya, server}]`; server must be https, http only for localhost/LAN; a row with no name is dropped |

**Card fields** (`cardFields.*`, all default `true`): `transliteration`, `translation`, `virtues`,
`reference`, `grade`, `notes`. Per-library banner toggles in `contentPrefs.libraryFieldToggles`
override these.

**Content authority** (`contentPrefs.*`) — all default empty, `libraryOrderOverrides` default `null`:
`hiddenItems`, `hiddenCategories`, `hiddenLibraries`, `targetOverrides`, `orderOverrides`,
`categoryOrderOverrides`, `libraryOrderOverrides`, `deletedItems`, `deletedCategories`,
`deletedLibraries`, `itemOverrides`, `categoryOverrides`, `libraryOverrides`, `addedItems`,
`addedCategories`, `libraryFieldToggles`, and `hadithPrefs.{hiddenBooks, deletedBooks, orderBooks,
hiddenHadiths}`. Every map is keyed by a sanitized id; every value is shape-checked. This is S46.

**Audio** (`audio.*`)

| Key            | Default | Clamp                                                   |
| -------------- | ------- | ------------------------------------------------------- |
| `moshafId`     | `null`  | string ≤80 or null (validated live against the catalog) |
| `rate`         | `1`     | 0.5–2                                                   |
| `repeat`       | `off`   | `off` \| `all` \| `one`                                 |
| `ayahFollow`   | `true`  | bool                                                    |
| `ayahRepeat`   | `1`     | one of 1, 3, 5, 10, −1 (infinite)                       |
| `verseRate`    | `1`     | 0.5–2                                                   |
| `echoPauseMs`  | `8000`  | one of 3000, 8000, 15000                                |
| `fileVolume`   | `1`     | 0–1                                                     |
| `verseVolume`  | `1`     | 0–1 (the sleep fade multiplies on top)                  |
| `audioCacheMB` | `200`   | integer 50–500                                          |

**Prayer** (`prayer.*`)

| Key                                            | Default           | Clamp                                                    |
| ---------------------------------------------- | ----------------- | -------------------------------------------------------- |
| `method`                                       | `MWL`             | short string ≤24, validated against the 7 methods at use |
| `asr`                                          | `Standard`        | short string ≤24                                         |
| `latitude` / `longitude`                       | `null`            | coordinate, lat clamped ±90                              |
| `timezone`                                     | `null`            | IANA name ≤64                                            |
| `locationName`                                 | `""`              | ≤80                                                      |
| `locationAccuracy`                             | `null`            | integer 0–100000 metres                                  |
| `cityId`                                       | `null`            | ≤64, inert if unknown                                    |
| `alerts.{fajr,sunrise,dhuhr,asr,maghrib,isha}` | all `false`       | bool each                                                |
| `alertSound`                                   | `chime`           | ≤24                                                      |
| `adhanMode`                                    | `adhan`           | `adhan` \| `tone` \| `off`                               |
| `adhanVolume`                                  | `80`              | integer 0–100                                            |
| `quietEnabled`                                 | `false`           | bool                                                     |
| `quietStart` / `quietEnd`                      | `22:00` / `06:00` | must match `HH:MM`, else reset                           |
| `quietVolume`                                  | `30`              | integer 0–100                                            |
| `quietCancels`                                 | `false`           | bool; cancel rather than soften                          |
| `ambientMode`                                  | `countdown`       | `countdown` \| `verse` \| `dhikr` \| `lamp`              |
| `offsets`                                      | `{}`              | per-prayer integer −60…+60, zeros dropped                |
| `iqama`                                        | `{}`              | per-fard integer 0…60, zeros dropped, display only       |
| `ramadanAlerts.suhoor` / `.iftar`              | `false`           | bool each                                                |
| `ramadanAlerts.suhoorOffset`                   | `30`              | number 5–120 minutes                                     |
| `travelerMode`                                 | `false`           | bool; annotates, never changes the log                   |

**Reminders**

| Key                                    | Default | Options                             |
| -------------------------------------- | ------- | ----------------------------------- |
| `jumuahReminder.enabled`               | `false` | bool                                |
| `jumuahReminder.time`                  | `09:00` | `HH:MM`                             |
| `dailyVerseNotification.enabled`       | `false` | bool                                |
| `dailyVerseNotification.time`          | `08:00` | `HH:MM`                             |
| `zakatFitrReminder`                    | `false` | bool (fires 28 Ramadan after 08:00) |
| `adhkarReminders.morning` / `.evening` | `false` | bool each                           |
| `adhkarReminders.lead`                 | `30`    | one of 0, 15, 30, 60 minutes        |

**Mushaf** (`mushafPrefs.*`)

| Key                 | Default      | Clamp                                                                                               |
| ------------------- | ------------ | --------------------------------------------------------------------------------------------------- |
| `font`              | `amiriQuran` | 4 typeface ids                                                                                      |
| `paper`             | `ivory`      | 11 paper ids                                                                                        |
| `fontScale`         | `1`          | 0.6–2.2                                                                                             |
| `autoFit`           | `true`       | bool (first manual zoom flips it off)                                                               |
| `lineSpacing`       | `1`          | 0.85–1.3                                                                                            |
| `pageFlipAnimation` | `true`       | bool                                                                                                |
| `wordByWordStudy`   | `true`       | bool                                                                                                |
| `wordUnderline`     | `false`      | bool                                                                                                |
| `tajweedColoring`   | `false`      | bool (off by default for first-time readers)                                                        |
| `tajweedUnderlines` | `true`       | bool                                                                                                |
| `bismillahStyle`    | `auto`       | `auto` \| `gold` \| `accent` (no "hidden" — omitting the Bismillah would normalise a textless page) |
| `defaultTafsir`     | `muyassar`   | a bundled edition id                                                                                |
| `translationPanel`  | `false`      | bool (the tray under the mushaf page)                                                               |
| `spread`            | `true`       | bool, and only takes effect at ≥900px                                                               |

### SET-03 — Settings that exist in state but have no control

Not every persisted key is exposed. These are written by features, not by the reader:
`installDeferral`, `persistAsked`, `offline`, `dismissedInvites`, `autoAdvanceFocusExplicit`,
`settingsSection`, `homeOrder`/`quickOrder` (reorder controls, not a settings list), `contentPrefs`,
`gapTelemetry` (exposed in Statistics, not Settings), `kidsMode` (exposed as a Settings toggle) and the
hifz profile keys. A native settings screen should expose exactly the ones with controls; the rest are
app bookkeeping and belong in the same store, not in the UI.

---

## 7. Every count the app shows a reader (audit)

A number in the UI is a promise. This is every reader-facing count claim in the shipped strings,
checked against the data it describes. "Data" is the file named in §3, counted by the rules in §0.3.
Arabic values were checked too: a translated count that drifts from the English one is the same defect
in the other language.

| String key                               | What it claims                                  | Claimed            | Data holds                                            | Agree                 |
| ---------------------------------------- | ----------------------------------------------- | ------------------ | ----------------------------------------------------- | --------------------- |
| `audio.subtitle`                         | full mushafs in the catalog                     | 312                | 312 (`data/reciters.json`)                            | yes                   |
| `settings.audioManager`                  | reciters                                        | 312                | 312                                                   | yes                   |
| `audio.verseVoicesHint`                  | verse voices in the reader                      | 16                 | 16 (`QURAN_RECITERS`)                                 | yes                   |
| `mushaf.title`                           | pages in the book reader                        | 604                | 604 (`mushaf-meta.pageCount`)                         | yes                   |
| `about.gd.mushaf`                        | Madani pages                                    | 604                | 604                                                   | yes                   |
| `mushaf.pageLabel`, `mushaf.jumpInvalid` | page bounds                                     | 1–604              | 604 pages                                             | yes                   |
| `about.gd.hadith`                        | books and narrations                            | eight / 34,239     | 8 / 34,239                                            | yes                   |
| `about.attribRow5`                       | the hadith row: six books, Arabic alone, 34,157 | 8 books, 34,239    | 8 / 34,239                                            | yes                   |
| `hadith.sourceNote`                      | six canonical + two forties                     | 8 books            | 8                                                     | yes                   |
| `title.quiz`, `quiz.title`               | the Names                                       | 99                 | 99 (`asma.json`)                                      | yes                   |
| `quiz.intro`                             | rounds drawn from the 99                        | {n} = 10 of 99     | `QUIZ_LENGTH` 10, 99 items                            | yes                   |
| `search.emptyHint`                       | the Names                                       | 99                 | 99                                                    | yes                   |
| `about.gd.library`                       | dua categories                                  | {n} = 53           | **53**, computed from the data (`DUA_CATEGORY_COUNT`) | yes, computed: BUG-09 |
| `zakat.silverStandard`                   | silver nisab                                    | 595 g              | `NISAB_SILVER_GRAMS` 595                              | yes                   |
| `zakat.hawlNote`                         | the hawl                                        | ~354 days          | `HAWL_DAYS` 354                                       | yes                   |
| `prayer.methodNote.UmmAlQura`            | Isha interval                                   | 90, 120 in Ramadan | `ishaMinutesAfterMaghrib` 90 / 120                    | yes                   |
| `qibla.declinationModel`                 | WMM validity                                    | through 2030       | WMM2025 epoch 2025–2030                               | yes                   |
| `mutashabihat.partial`                   | surahs in the corpus                            | of 114             | 114                                                   | yes                   |
| `calendar.whiteDays`                     | White Days                                      | 13–15              | 13/14/15 in `domain/fasting.js`                       | yes                   |
| `tajweedCourse.intro`                    | course stages                                   | eight              | 8 (`tajweed-course.json`)                             | yes                   |
| `audio.customHint`                       | file pattern                                    | 001…114            | 114 surahs                                            | yes                   |
| `mushaf.hizb`, jump drawer               | hizb halves                                     | 60                 | 30 juz × 2                                            | yes                   |

**Estimates, not counts** (labelled as estimates in the copy, so they cannot be "wrong"):
`offline` group sizes (3 / 6 / 3 / 50 / 51 / 65 MB) against measured raw sizes of 2.5 / 5.1 / 1.7 /
50 / 51 / ~62 MB — rounded by design, and the screen says "about"; `offline.audioBody` "about 1–2 GB"
for a whole mushaf of audio, which varies per voice and cannot be established without downloading one.

**Counts computed at render** cannot disagree with the data by construction, because they are derived
from it: library and category item counts, "N of M downloaded", "N of 114 surahs loaded", streak and
total counters, the certificate's badge list, "Page X of Y" in search. A native app must keep them
computed, not cached as literals.

**Where a number did disagree.** Two did, both now fixed and both kept here as the record: the About
dialog's du'a-category count, which is computed from the data now (BUG-09), and the README's total
(BUG-05). What remains is documentation:

- `README.md` said "1,069 Adhkar and Duas across seven libraries" while the catalog shipped nine
  libraries and 1,192 items. **Defect BUG-05, fixed:** the README now states the catalogue total, which
  after the v5.17.339 du'a dedup is 995 across nine libraries. The old 1,069 was
  `scripts/measure.mjs`'s seven-library sum, which now stands at 873 (170+329+59+75+69+103+68).
- Three code comments disagree with their own data (BUG-03, BUG-04, BUG-06).

---

## 8. The strings contract

Every word the reader sees comes from a dictionary. There is no second source of copy, and a native app
should generate its string resources from these files rather than retyping anything.

### 8.1 The dictionary

- **Files**: `js/core/i18n/en.js` and `js/core/i18n/ar.js`, loaded by `js/core/i18n.js`.
- **Size**: **2,649 keys each**, exactly. Parity of key sets **and** placeholder sets is a build gate
  (`tests/contracts.test.js`), so a key added in one language and not the other fails the release.
- **Lookup**: `t(key, lang, params)` is synchronous, because both dictionaries load before first paint;
  a language switch therefore never flashes an untranslated frame. A missing key renders the key
  itself (visible, not silent) — a native port should fail loudly in tests instead.
- **Direction**: `isRTL(lang)` drives `dir="rtl"` on the document. Layout mirrors; Latin content inside
  an Arabic paragraph must be isolated (BUG-02).
- **Numerals**: `digits(n, lang)` renders Arabic-Indic numerals in Arabic. Any number the reader sees
  goes through it, including counts in plural forms.
- **Plurals**: `js/core/i18n/plural.js` supplies the grammatical cases the copy needs (`one`, `two`,
  `few`, `many`, `other`); the `count.*` namespace carries 249 keys for exactly this reason — a count is
  never assembled by concatenating a number and a noun.

### 8.2 The 85 namespaces, with key counts

`count` 249 · `settings` 151 · `audio` 144 · `prayer` 143 · `mushaf` 113 · `home` 101 · `hadith` 91 ·
`zakat` 72 · `wordStudy` 68 · `offline` 65 · `ramadan` 62 · `practice` 61 · `stats` 60 · `content` 49 ·
`editor` 48 · `about` 52 · `tasbih` 37 · `quran` 36 · `onboarding` 35 · `qibla` 34 · `journal` 34 ·
`title` 33 · `calendar` 31 · `search` 30 · `khatma` 30 · `hifz` 29 · `nav` 28 · `tajweedCourse` 27 ·
`palette` 25 · `common` 25 · `kids` 25 · `fasting` 23 · `focus` 22 · `review` 22 · `quiz` 22 ·
`worship` 22 · `garden` 21 · `viewMenu` 21 · `stale` 21 · `card` 19 · `checklist` 19 · `roots` 19 ·
`notes` 19 ·
`study` 18 · `playlist` 18 · `collections` 17 · `qada` 16 · `certificate` 16 · `tajweed` 16 ·
`mutashabihat` 15 · `library` 13 · `profiles` 13 · `grammar` 13 · `backup` 12 · `plog` 12 · `mood` 12 ·
`ambient` 12 · `tafsir` 11 · `moods` 11 · `favorites` 10 · `category` 10 · `schedule` 10 · `nudge` 10 ·
`a11y` 8 · `preset` 8 · `list` 7 · `sunnah` 7 · `units` 6 · `missingData` 6 · `traveler` 6 ·
`counterReset` 5 · `plan` 5 · `error` 4 · `reminder` 3 · `adhkar` 3 · `update` 3 · `writing` 3 ·
`app` 2 · `you` 2 · `sw` 2 · `speech` 2 · `share` 1 · `dhikrAudio` 1 · `storage` 1 · `byheart` 1.

Every entry in §4 and §5 names the namespace(s) it reads, so a native developer can find the copy for a
screen without opening the web code. `worship` gained one key in v5.17.334,
`worship.sadaqahSavedListStale` ("Saved. This gift is not in the list yet."), which is the sadaqah log
telling the reader the save landed before the list re-renders.

### 8.3 The three rules a translator or a native port gets wrong

1. **Content is not chrome.** A dhikr's Arabic, transliteration, translation, virtue, reference and
   grade are **data**, not strings. They come from `data/` and are never translated by the UI
   dictionary.
2. **Arabic UI shows Arabic only.** In `ar`, a dhikr renders the Arabic matn; transliteration and
   translation are never shown, and virtue/source/grade labels read from the Arabic side with no English
   fallback (`domain/localeContent.js`). English-only metadata is suppressed rather than leaked. In
   `en`: matn, then transliteration, then translation.
3. **Keys are pointers, not copies.** This document deliberately does not reproduce the copy. Where it
   names a key, the dictionary is the source. A native `strings.xml` should be **generated** from
   `en.js`/`ar.js` with the key path as the resource name (`settings_themeMode_dark`), so the two cannot
   drift; a hand-typed translation is a second source of truth and will drift.

### 8.4 Retired keys

Keys are kept when a noun retires, because deep links and old backups still carry them: `nav.library`
retired with the Library noun (the section is Azkar; `title.library` remains the document title),
`nav.group.*` retired with the read/worship/tools/mine taxonomy, `nav.roots` absorbed into the Mushaf
door. A native app can omit retired keys, but must not reuse their names for something else.

---

## 9. Limitations, disclosures and confidence states

These are **features**. The web app states them where they matter, and a native port that drops them is
less honest than the thing it copies. Every row below exists in the product or in the repository's own
ledger (`docs/OPEN-ISSUES.md`, counted 2026-10-09: 109 rows — 30 RESOLVED, 54 OPEN, 7 BLOCKED:scholar,
5 PROPOSED, 5 BLOCKED:device, 4 DECIDED-NO, 2 STANDING CONSTRAINT, 2 DEFERRED).

### 9.1 In-app disclosures (shipped copy)

| ID   | Where it appears                     | What it says                                                                                                                                                                                                         |
| ---- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| L-01 | About, every card, every share image | "Verify anything you rely on religiously with a qualified teacher" (`about.verifyNote`); the app is a companion, not a scholar                                                                                       |
| L-02 | About → sources                      | Sunni canonical collections; Shia collections are out of scope for v5.x (`about.scopeSunni`)                                                                                                                         |
| L-03 | Hadith reader                        | Grades differ by book and narration; the Two Sahihs are Sahih by consensus, the four Sunans contain Hasan and Daif (`hadith.standingNote`)                                                                           |
| L-04 | Ayah study                           | AI assistance prepared parts of translations, notes and metadata and is not religious certification; unconfirmed attributions are labelled (`content.reviewPendingLong`)                                             |
| L-05 | Tafsir panel                         | An on-demand edition is not downloaded until you ask; the text comes from one public host                                                                                                                            |
| L-06 | Prayer                               | Calculated estimates — verify with your local mosque or authority (`prayer.month.caveat`); a method's source is labelled "unverified" unless verified (`prayer.methodSource`)                                        |
| L-07 | Prayer, high latitude                | At your latitude the sun does not reach the position that defines these times; the marked times are best-effort estimates (`prayer.unreachableNote`)                                                                 |
| L-08 | Calendar, Ramadan, Eid               | Estimates from the tabular calendar; may differ by a day from local moon-sighting (`calendar.estimateNote`)                                                                                                          |
| L-09 | Mushaf                               | Hizb positions are approximate, estimated from the page span (`mushaf.hizbApprox`)                                                                                                                                   |
| L-10 | Qibla                                | Declination model WMM2025, valid through 2030 (`qibla.declinationModel`)                                                                                                                                             |
| L-11 | Tajweed                              | A declared convention is not a claim of completed verification (`views/tajweedConvention.js`, `tajweed.conventionPending`); the LPMQ palette is not complete and one disputed site is excluded (`tajweed.lpmqLevel`) |
| L-12 | Word study                           | Lexicon notes are app-authored study notes, not corpus data and not fatwa; uncovered roots render an honest empty state                                                                                              |
| L-13 | About → offline                      | Install to keep it working offline; keep a recent backup regardless, because browser storage can be evicted                                                                                                          |
| L-14 | Adhan settings                       | Sound plays only after the reader has interacted with the page at least once (autoplay policy)                                                                                                                       |
| L-15 | Statistics                           | Badges celebrate what is; nothing counts down what is not. Gap telemetry is opt-in and local only                                                                                                                    |

### 9.2 Limitations the product carries (status from the ledger)

| ID   | Limitation                                                                                                                                                                                                                                                                                                                                                                                                                   | Status                                                                           | Why it matters to a native port                                                                                        |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| L-16 | Background alerts need an open tab or periodic sync; iOS cannot be relied on for prayer-time wake-ups                                                                                                                                                                                                                                                                                                                        | OPEN (rows 26)                                                                   | The native app can fix this. Do not inherit the limitation, and do not promise what you have not measured              |
| L-17 | Haptics, adhan audibility and wake-lock re-arm are unverified on real devices                                                                                                                                                                                                                                                                                                                                                | BLOCKED:device (row 39)                                                          | The web app cannot certify these. Android can, and should                                                              |
| L-18 | Pinch-zoom vs swipe arbitration and edge tap zones in true fullscreen are unverified                                                                                                                                                                                                                                                                                                                                         | BLOCKED:device (row 40)                                                          | Port the decision table, then test it on a device                                                                      |
| L-19 | No screen-reader pass (TalkBack/VoiceOver) has been done                                                                                                                                                                                                                                                                                                                                                                     | BLOCKED:device (row 41)                                                          | A native app starts from a better baseline but must still do the pass                                                  |
| L-20 | Audible ayah-to-ayah gap is unmeasured                                                                                                                                                                                                                                                                                                                                                                                       | BLOCKED:device (row 42)                                                          | Relevant if you port the verse engine                                                                                  |
| L-21 | 3G install time and long-term storage growth on a low-end phone are unmeasured                                                                                                                                                                                                                                                                                                                                               | BLOCKED:device (row 43)                                                          | Sizes in §3 are the input; the measurement is still owed                                                               |
| L-22 | The seven-door mobile chrome is dense and its active underline is misaligned                                                                                                                                                                                                                                                                                                                                                 | OPEN / STANDING CONSTRAINT (rows 58, 75)                                         | The Android bottom bar has the same constraint with a lower ceiling; expect to move two doors                          |
| L-23 | Desktop Home balance is uncaptured after recent changes                                                                                                                                                                                                                                                                                                                                                                      | OPEN/BLOCKED:device (rows 59)                                                    | Not a phone problem; do not port a layout nobody has looked at                                                         |
| L-24 | Core adhkar/dua depth is below the historical 1,000+ ambition (499 in the two core libraries)                                                                                                                                                                                                                                                                                                                                | BLOCKED:scholar (row 55)                                                         | Content, not code. Do not fill it with generated material                                                              |
| L-25 | 30 Qur'anic items are in simplified orthography; whether to advise wudu before recitation; whether the Bismillah may be interactive; the Qalqalah colour convention; whether per-reciter adhkar audio is permissible; corpus-scope wording                                                                                                                                                                                   | BLOCKED:scholar (rows 33–38)                                                     | Six open scholarly questions the app has chosen **not** to answer unilaterally. Do not answer them in a native rewrite |
| L-26 | The Ramadan flag uses the app's tabular Hijri calendar, which can differ from the announced Umm al-Qura calendar                                                                                                                                                                                                                                                                                                             | OPEN (row 100)                                                                   | D-14: pick one calendar and label it                                                                                   |
| L-27 | Hadith translation provenance and redistribution wording; word-by-word data licence; the mutable tafsir upstream (`main` branch)                                                                                                                                                                                                                                                                                             | OPEN (rows 52–54)                                                                | Legal/provenance risk that travels with the data, not the platform                                                     |
| L-28 | The Tajweed classifier has known false positives: Qalqalah at assimilation boundaries and on Muqaṭṭaʿāt openings, Madd ʿĀriḍ over-classification, Madd Badal locator and generic U+0653 handling, Madd Silah over-classification, Lam Shamsiyyah after a lām prefix, Lafẓ al-Jalālah weight, tokenizer treating ornaments as letters, same-unit overlaps, and the mushaf colouring disagreeing with the reader in ~110 ayahs | OPEN, mostly with source fixes awaiting native/browser verification (rows 79–99) | If you port the classifier, port these as known-open with the tests, and keep colouring off by default                 |
| L-29 | The verse engine has no within-ayah seek and no volume slider; the speed cycle is forward-only                                                                                                                                                                                                                                                                                                                               | PROPOSED / OPEN (rows 9, 16, 21)                                                 | Small gaps the native player can close                                                                                 |
| L-30 | No age gate for kids mode                                                                                                                                                                                                                                                                                                                                                                                                    | PROPOSED (row 18)                                                                | The hold-to-exit plus parent gate is the current safeguard, not an age gate                                            |
| L-31 | The renderer's static-view budget is at its cap; the deployment story is a static host                                                                                                                                                                                                                                                                                                                                       | STANDING CONSTRAINT (rows 24, 27)                                                | Irrelevant to Android except as a reminder that laziness was deliberate                                                |
| L-32 | An AI tajweed scorer is unreachable; a runtime plugin model and community/social features are decided **no**; UI chrome in Turkish/French/Urdu/Indonesian is deferred to v6                                                                                                                                                                                                                                                  | DEFERRED / DECIDED-NO (rows 28–31)                                               | Do not add social features "because native"                                                                            |
| L-33 | Rules the app only knows in code (notation versus text, first of a set); the what's-new audit checks the cut, not the visible text; the reveal watch shares one 15 s deadline so a slower phone gets a shorter watch                                                                                                                                                                                                         | OPEN (rows 101–103)                                                              | Behaviour that lives in code and not in a document is exactly what this file exists to end                             |

---

## 10. Defects observed

Everything here is a thing the code does that looks wrong. It is **not** documented as intended
behaviour anywhere above, and a native app must not copy it. Each has file and line, why it is a trap
rather than a typo, and who owns the fix.

### BUG-01 — The palette picker previews a colour the page will not use

- **Where** `js/views/settings.js:469` (the swatch template paints `--sw-color:${p.primary}`), against
  the dark-mode overrides in `assets/css/deslopify.css:729–771`.
- **What happens** In dark mode the eleven palette swatches still paint the **light** primary value.
  A reader choosing between eleven options is shown eleven colours the page will not use.
- **Why it is a trap** The picker is the only place a reader learns what a palette looks like. It
  reports a state that is not true at the exact moment the reader is deciding, which is the same class
  of defect as a count that disagrees with its data.
- **Fix owner** whoever owns the theme pipeline. It needs the dark value available to the view (today
  the dark values live only in CSS), so the real fix is to derive both values from one source.

### BUG-01b — Three tajweed records cite a page in an edition nobody named

- **Where** `data/tajweed-rules.json` and `data/tajweed-sites.json`, the `locator` field:
  "Bab II A.a, printed p.6 (PDF p.15)".
- **What happens** The page number is given without the edition it belongs to, and the editions of
  that book are differently paginated, so the reference cannot be followed by a reader who has
  another printing.
- **Why it is a trap** It looks like a citation and behaves like a guess. The same rule now applies to
  the du'a library, where a page reference without its edition was recorded as a defect when the
  waqf licence was narrowed (5.17.362).
- **Fix owner** the content track, with the three records named rather than searched for.

### BUG-02 — Latin runs are unisolated inside Arabic paragraphs

- **Where** every surface that renders Latin data inside an Arabic paragraph: prayer method names
  (`prayer.methodSource` with "Egyptian General Authority of Survey"), evidence and limit sentences in
  the confidence blocks, hadith references, "DST" in method notes.
- **What happens** Punctuation lands at the wrong end of the line and a Latin run drags the paragraph
  direction with it, so an Arabic reader sees `.DST transitions` and a method name that reads as part
  of the Arabic sentence.
- **Why it is a trap** It looks like a translation problem, so it gets reported to a translator, who
  cannot fix it. It is a bidi isolation bug and it recurs wherever data crosses scripts.
- **Fix owner** the renderer/typography layer: wrap every Latin run that lands in RTL text in an
  isolated span (or use `dir="auto"` per run), and find every instance rather than the two visible ones.

### BUG-03 — A comment claims 144 Unknown grades where the data holds 13

- **Where** `js/domain/grades.js:5` — "144 adhkar/dua records are explicitly `Unknown`". Measured
  across the nine-library catalog: **13**.
- **Why it is a trap** A number in a comment is trusted precisely because it is written down next to
  the code that implements the rule. The next person uses it in a test, a release note or a UI claim,
  and the false number propagates. The comment also says "hundreds more carry no grading value at
  all", while every one of the 995 items carries a `grade` field.
- **Fix owner** whoever touches `grades.js` next: replace the number with a computed one, or delete it.

### BUG-04 — A comment says five verse voices above a list of sixteen

- **Where** `js/core/config/quran.js:252` — "the CDN namespace only serves these five ids" above
  `QURAN_RECITERS`, which holds **sixteen** (the comment itself records the v5.10.8 expansion that
  added six more, in the list it is describing).
- **Why it is a trap** This comment describes the _allowlist boundary_, the thing that decides which
  voice ids are valid. Someone reading it concludes the app supports five voices and either builds a
  picker that hides eleven or "fixes" the allowlist to match the comment.
- **Fix owner** whoever touches `quran.js` next.

### BUG-05 — The README understated the catalogue (fixed)

- **Where** `README.md:21` — used to read "1,069 Adhkar and Duas across seven libraries".
- **What happened** The catalog shipped **nine** libraries and 1,192 items when the sentence was
  written; 1,069 was `scripts/measure.mjs`'s seven-library sum, which excludes `asma` (99) and
  `special-days` (24). The sentence was true of a subset and read as the total, and it was the number a
  competitor comparison used.
- **Why it is a trap** It is the first sentence about the product's main content, and it is the number
  everyone repeats. An understated number is still a wrong number.
- **Fixed** the README now states the catalogue total. After the v5.17.339 du'a dedup that total is
  **995 across nine libraries**; the seven-library figure is 873 and is named as such where it is
  used.

### BUG-06 — The architecture map's own counts drifted

- **Where** `ARCHITECTURE.md:163` — "45 pure string-template views"; the tree holds **54** modules in
  `js/views/`. `ARCHITECTURE.md:165` — "9 files, strict load order" for `assets/css/`; the tree holds
  **11** stylesheets (the list omits `tajweed-course.css` and `deslopify.css`, the second of which the
  same file relies on for dark-mode values).
- **Why it is a trap** This is the map a new contributor reads before touching anything. A wrong count
  there means the layer map and the tree disagree on day one, and the missing stylesheet is exactly the
  one that holds the dark palettes (see BUG-01).
- **Fix owner** whoever touches `ARCHITECTURE.md` next; both numbers are one command each to check.

### BUG-07 — The amoled accent is declared in two places and renders from the second

- **Where** `js/core/config/views.js:330` declares `accent: '#D4BD77'` for `amoled`;
  `assets/css/deslopify.css:60,731,771` sets `--color-accent-raw: #d5b65f`.
- **What happens** The declared accent never renders in dark mode; the stylesheet's value does.
- **Why it is a trap** Two sources for one fact, and the one a native app would read (the config) is
  the wrong one. Any native mirror built from the config gets a colour the web app does not show.
- **Fix owner** the theme pipeline: one value, derived.

### BUG-08 — The Arabic typeface and palette settings still need visual polish

- **Where** the appearance section (`js/views/settings.js`), noted in the ledger as
  `OPEN—evidencerequired` (row 72).
- **What happens** Not established as a specific wrong behaviour in this pass; the repository records it
  as needing visual verification in Arabic and in the palette picker.
- **Why it is listed** Because a native app copying "the look" needs to know which surfaces the project
  itself considers unverified, and this is one.

### BUG-09 — About told the reader a count its own data contradicted (fixed)

- **Where** `js/core/i18n/en.js` and `js/core/i18n/ar.js`, the `about.gd.library` sentence. It read
  "41 dua categories" in English and "٤١ بابًا من الأدعية" in Arabic, and `data/duas.json` holds 25.
- **What happened** The About dialog stated a false number to the reader, in both languages, in the
  paragraph that describes the library, and it was the only place in the app where a count the reader
  can check disagreed with the data.
- **Why it is a trap** A hardcoded count inside a translated string is the same defect as a hardcoded
  count in a document, one layer further in: nothing recomputes it when the corpus moves, and no test
  compares it to the data. §7's audit row for `about.gd.library` compared the string to a data value
  and marked it "agree: yes", so this document certified the claim while it was already wrong. The fix
  is to **compute** the number from the loaded catalog and interpolate it, or to drop the count from
  the sentence; writing "25" into the string only resets the same trap for the next rebuild.
- **Fixed** as the entry said it had to be: computed, not retyped. `scripts/catalog-counts.mjs` derives
  the number from the data and writes `js/core/config/counts.js`, which exports `DUA_CATEGORY_COUNT`;
  both sentences carry `{n}` and render it in the reader's own numerals, and no figure is typed
  anywhere. A dua category is defined where the number is produced: a category of a catalogue library
  whose declared English name contains "Dua", which is five libraries at 5.17.346 (Duas 25, Quranic
  Duas 1, Duas of the Prophets 12, Duas from Islamic Literature 6, Reflections & Duas 9) and **53** in
  total. `tests/catalog-counts.test.js` recomputes the figure with its own loop rather than importing
  the generator, so a data change with a stale counts file reddens instead of agreeing with itself.
- **Found** 2026-12-25 while re-counting the catalog after v5.17.339 rebuilt the du'a library; fixed
  2026-12-26.

---

## 11. Web-only by nature, and what the phone can do that the web cannot

Two lists. The first is what a native port **replaces** (the mechanism, not the behaviour). The second
is what it can **add**, and it is the reason the app is worth building natively at all.

### 11.1 Replaced mechanisms (the behaviour must survive, the mechanism need not)

| Web mechanism                                          | What it does today                                    | Android replacement                                      | Behaviour that must not change                                                  |
| ------------------------------------------------------ | ----------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Service worker precache + SWR data cache               | Shell cached on install; data cached forever per file | Bundled assets + a download store                        | Offline reading of everything marked downloaded; honest "not downloaded" states |
| Hash router                                            | 35 routes, deep links, history                        | Navigation graph + App Links                             | The same 35 destinations and the same deep-link shapes                          |
| `localStorage` state blob (60 slices) + schema stamp   | Persistence, refusal of future payloads               | Room + DataStore                                         | The slice names, the allowlist, the future-stamp refusal, backup compatibility  |
| IndexedDB (app state + separate audio DB)              | Local state; audio blobs                              | Room; audio files on disk                                | A broken audio cache must never corrupt reader data (keep them separate)        |
| `beforeinstallprompt` + install row                    | Install path with per-platform honesty                | Play Store / sideload                                    | Never claim offline readiness the app does not have                             |
| Notification API + `setTimeout` chains + periodic sync | Reminders while a tab is open                         | `AlarmManager` / `WorkManager` + channels                | The same reminder set, exactly once, surviving reboot                           |
| Media Session + one `<audio>` element                  | Playback, lock-screen controls                        | Media3 `MediaSessionService`                             | Two playback modes, follow-along, sleep fade                                    |
| Screen Wake Lock API                                   | Keeps the screen on in focus/ambient/fullscreen       | `FLAG_KEEP_SCREEN_ON`                                    | Same surfaces, released on leave                                                |
| Fullscreen API                                         | True fullscreen mushaf                                | Immersive mode                                           | Auto-fading control bar with a visible exit                                     |
| `navigator.setAppBadge`                                | Count on the icon                                     | Notification badge                                       | Same count, cleared the same way                                                |
| Document Picture-in-Picture                            | Floating counter                                      | Overlay window (permission)                              | Counting without leaving the app                                                |
| `speechSynthesis`                                      | Listen                                                | Android TTS                                              | Transliteration fallback, honest "which mode ran"                               |
| Canvas share image                                     | 1080 px card, palette accents                         | Bitmap + `ACTION_SEND`                                   | No truncation, grade, reference, warning on the card                            |
| `share_target` / `file_handlers` / `protocol_handlers` | Share-in, backup file open, custom scheme             | `ACTION_SEND`, `ACTION_VIEW`, App Links, `shortcuts.xml` | The same four shortcuts and the same import target                              |
| Print CSS                                              | Certificate and month timetable                       | `PrintManager` / `PdfDocument`                           | Chrome-free page; the timetable keeps its caveat                                |

### 11.2 Added by the phone (web cannot, or cannot reliably)

| ID   | Capability                                                                     | Why the web cannot                                    | What it must read from                                  |
| ---- | ------------------------------------------------------------------------------ | ----------------------------------------------------- | ------------------------------------------------------- |
| N-01 | Home-screen widget: next prayer, countdown, Hijri date, tasbih count           | No widget API for a PWA on Android                    | the app's own written values, not a second engine (X10) |
| N-02 | Alerts that fire with the app closed, exactly once, after reboot               | No reliable background scheduling; the README says so | the same reminder set and the same prayer times (X03)   |
| N-03 | Lock-screen and notification-shade playback that survives the screen going off | An open tab is required for reliability               | the same catalog, offline store, two modes (X09)        |
| N-04 | A real floating counter over other apps                                        | Picture-in-Picture only, and only where supported     | `state.counters` (S27)                                  |
| N-05 | Share sheet as a first-class target for text and images                        | `share_target` is partial and platform-dependent      | the same share-image rules (X05)                        |
| N-06 | A persistent foreground service for recitation downloads                       | Downloads stop when the tab closes                    | the same resumable batch queue (S19)                    |
| N-07 | Exact-type prayer countdown on the lock screen / always-on display             | No such surface                                       | the same ticker and times (S01, S20)                    |

**The rule that keeps these honest:** every native-only addition reads state the app already owns. The
moment a widget or a notification computes its own prayer time, the app has two answers to one
question, and the one on the home screen will be the one the reader believes.

---

## 12. What could not be established

Written down so that a native implementer knows which claims in this document are thin, and where to
look instead of guessing.

1. **Per-component visual detail.** §14 now carries the token layer (type scale, spacing scale,
   radii, shadows, z-order, the dimensions that matter, the honest answer about breakpoints, the RTL
   layout rules and the colours that survive a palette change), and §15 indexes the reference
   stills by screen, state, language, theme and viewport. What is still **not** here: per-component
   padding and sizes beyond the named ones, and any screen for which no still exists (twenty-two
   surfaces, listed in §15.3). For those the reference is the running app, not this file.
2. **Which of the 466 data-actions each screen actually fires in every state.** The actions are
   enumerated per area in §4/§5 and the handler modules are named, but a per-state map was not built.
   The authoritative source is `js/app/handlers/*.js` plus the view that emits each `data-action`.
3. **The precise typography scale** (font sizes, line heights per component). `assets/css/variables.css`
   holds the tokens; this document only records the floors (12 px minimum, 44 px targets, 200% text).
4. **Whether every lazy-loaded view's skeleton matches its final layout.** The pattern is documented
   (PL-09); the per-view pixel match was not measured.
5. **The full text of every string.** Deliberate: the dictionary is the source (PL-06, §8). Where this
   document quotes copy, it quotes a short fragment as evidence of tone, not as the canonical text.
6. **Whether the Tajweed classifier's current output matches its documentation.** The ledger lists open
   false-positive classes (L-28); the classifier was not re-run in this pass.
7. **The real device behaviour of haptics, adhan audibility, wake-lock re-arm, pinch/swipe arbitration
   and screen readers.** The project itself records these as BLOCKED:device (L-17…L-20). Nothing in
   this document should be read as certification of them.
8. **Audio file sizes per reciter**, so "about 1–2 GB" in `offline.audioBody` could not be checked
   (see §7, estimates).
9. **The exact contents of `evidence/` and `qa/`** (82 MB of screenshots and test artefacts). They were
   listed, not read; they are the project's own visual record and are the right place to look for the
   pixel-level questions in item 1.
10. **Anything about the Android app.** Out of scope by instruction: this document describes the web
    app only.

---

## 13. How every number in this document is reproduced

Run from the repository root. Each command prints the number quoted in §3, §6 or §7.

```bash
# Version and identity
node -e "console.log(require('./package.json').version)"
grep -n "APP_VERSION\|SCHEMA_VERSION\|STORAGE_KEY" js/core/config/app.js | head -5

# Routes, persisted slices, settings leaves, string keys
node -e "import('./js/core/config/views.js').then(m=>console.log(Object.keys(m.VIEWS).length))"           # 35
node -e "import('./js/core/state/initial.js').then(m=>console.log(m.PERSISTED_KEYS.length))"              # 60
node -e "import('./js/core/config/views.js').then(m=>{let n=0;const w=o=>{for(const k of Object.keys(o)){const v=o[k];if(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length)w(v);else n++}};w(m.DEFAULT_SETTINGS);console.log(n)})"  # 145
node -e "import('./js/core/i18n/en.js').then(async m=>{const a=(await import('./js/core/i18n/ar.js')).ar;console.log(Object.keys(m.en).length, Object.keys(a).length)})"  # 2558 2558

# Library catalog: categories and items per library, and the totals
python3 - <<'PY'
import json
c=json.load(open('data/catalog.json'))
tc=ti=0
for lib in c['libraries']:
    d=json.load(open(lib['file']))
    cats=d['categories']; items=sum(len(x.get('items',[])) for x in cats)
    tc+=len(cats); ti+=items
    print(lib['id'], len(cats), items)
print('TOTAL', tc, ti)
PY

# The seven-library figure (measure.mjs's set), which the README no longer quotes: 873 after v5.17.339
node scripts/measure.mjs

# Grade distribution across all nine libraries
python3 - <<'PY'
import json, collections
c=json.load(open('data/catalog.json')); g=collections.Counter()
for lib in c['libraries']:
    for cat in json.load(open(lib['file']))['categories']:
        for it in cat.get('items',[]): g[it.get('grade')]+=1
print(g.most_common())
PY

# Qur'an ayahs, mushaf pages, hadith totals
node -e "const m=require('./data/quran-meta.json');console.log(m.surahs.reduce((a,s)=>a+s.ayahCount,0))"     # 6236
node -e "console.log(require('./data/mushaf-meta.json').pageCount)"                                            # 604
python3 -c "
import json,glob
t=0
for f in sorted(glob.glob('data/hadith/*.json')):
    d=json.load(open(f)); n=len(d.get('hadiths',[])); t+=n; print(f,n)
print('TOTAL',t)"

# Corpora sizes that appear in §3
python3 -c "
import json
print('lemmas', len(json.load(open('data/quran-dict.json'))['entries']))
print('roots', len(json.load(open('data/quran-roots.json'))))
print('root meanings', len(json.load(open('data/quran-roots-meaning.json'))['entries']))
print('reciters', len(json.load(open('data/reciters.json'))['reciters']))
print('tafsir editions', len(json.load(open('data/tafsir-editions.json'))['editions']))
print('prayer methods', len(json.load(open('data/prayer-methods.json'))['methods']))
print('tajweed rules', len(json.load(open('data/tajweed-rules.json'))['rules']))
c=json.load(open('data/tajweed-course.json')); print('stages', len(c['stages']), 'sessions', sum(len(s.get('sessions',[])) for s in c['stages']))"

# Module and action counts
ls js/views/*.js | wc -l            # 63 view modules
ls js/domain/*.js | wc -l           # 95 domain modules
ls js/services/*.js | wc -l         # 32 services
ls assets/css/*.css | wc -l         # 11 stylesheets: mushaf-composite.css was removed with the facsimile
node -e "import('./js/core/config/views.js').then(m=>{let n=0;const w=o=>{for(const k of Object.keys(o)){const v=o[k];if(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length)w(v);else n++}};w(m.DEFAULT_SETTINGS);console.log(n)})"   # 147 setting leaves
cat assets/css/*.css | wc -l        # 23,564 lines of CSS
grep -c "^\s*--[a-z-]*:" assets/css/variables.css   # 240 custom-property declarations (161 distinct names)
grep -o "^\s\{2\}'[a-z0-9-]*':" js/app/handlers/*.js | wc -l   # 466 handler actions
ls tests/*.test.js | wc -l          # 502 at this commit: what `npm test` runs (node --test tests/*.test.js)
                                    # a count of files moves when one is added, so a different head is not drift
```

If any of these prints a different number from the one in this document, the document is stale and
§0.1 is the procedure. That is the point of writing the commands down.
---

## 14. Design tokens and layout (the look, from the CSS)

§4 specifies behaviour. This section is the visual contract, read out of `assets/css/` (11 files,
23,564 lines). The token layer is `assets/css/variables.css` (570 lines): it declares the custom
properties the app reads and re-declares the ones that change per theme, so a count of them depends on
whether a re-declaration counts, and this document states no number it cannot reproduce. The 257 that
stood here had no definition and no command behind it: the tree holds 240 declarations and 161 distinct
names (`grep -c '^\s*--[a-z-]*:' assets/css/variables.css` for the declarations; the same pattern with
`-o`, leading space trimmed, through `sort -u` for the names), so the sentence names the token file and
leaves the number to whoever writes the definition. Components use
tokens where they can and one-off pixel values where they have not been normalised — that distinction
is stated below for each axis, because a native port needs to know which parts are a system and which
are history.

### 14.1 Type scale

| Token                   | Value                                      | Use                                                                |
| ----------------------- | ------------------------------------------ | ------------------------------------------------------------------ |
| `--fs-caption`          | `max(12px, 0.75rem × --font-scale)`        | captions, meta, the 12px floor                                     |
| `--fs-sm`               | `max(12px, 0.875rem × --font-scale)`       | secondary text                                                     |
| `--fs-base`             | `1rem × --font-scale`                      | body                                                               |
| `--fs-md`               | `1.125rem × --font-scale`                  | emphasised body, row titles                                        |
| `--fs-lg`               | `1.375rem × --font-scale`                  | section headings                                                   |
| `--fs-xl`               | `1.75rem × --font-scale`                   | page headings                                                      |
| `--fs-2xl`              | `2.25rem × --font-scale`                   | hero numbers                                                       |
| `--fs-arabic-card`      | `1.75rem × --arabic-font-scale`            | the Arabic matn on a card                                          |
| `--fs-arabic-focus`     | `2.5rem × --arabic-font-scale`             | the Arabic matn in focus mode                                      |
| `--fs-arabic-card-list` | `1.75rem × min(--arabic-font-scale, 1.25)` | Arabic in dense lists, capped so a long matn cannot overflow a row |

Two independent scale multipliers: `--font-scale` (UI, clamped 0.85–2) and `--arabic-font-scale`
(Arabic, clamped 0.85–1.6). Every size is a `calc()` against one of them, which is why the type-scale
slider reaches 200% without a second stylesheet. Line heights: `--lh-tight` 1.25, `--lh-normal` 1.55,
`--lh-arabic` 2.05 (Arabic needs the air). **Not a system:** components also carry local line heights of
1.2, 1.35, 1.5, 1.6, 1.65 and 1.7. Treat those as one-offs; do not build a scale out of them.

### 14.2 Spacing scale

`--space-1` … `--space-10` = **4, 8, 12, 16, 20, 24, 32, 40, 56, 72 px**. This is a real scale on a
4px base, with the top end stretching for page-level rhythm. It is also not the only source: component
padding and gaps contain one-off values, and control heights are their own numbers (below). A native
port should adopt the 4px scale and the named control heights, and re-derive anything else rather than
hunting every literal.

### 14.3 Radii, borders, shadows

| Token            | Value                 | Note                       |
| ---------------- | --------------------- | -------------------------- |
| `--radius-card`  | `22px`                | **the single base radius** |
| `--radius-xs`    | `4px`                 | chips, marks               |
| `--radius-sm`    | `0.4 × --radius-card` |                            |
| `--radius-md`    | `0.7 × --radius-card` |                            |
| `--radius-lg`    | `= --radius-card`     |                            |
| `--radius-pill`  | `999px`               |                            |
| `--radius-badge` | `= --radius-md`       |                            |

Everything rounds from **one** number, which is exactly how the 8 shape options work: a shape sets
`--radius-card` (soft 12, rounded 20, pill 9999, square 0, material 8, elegant 16, compact 6,
comfortable 18) and every derived radius follows. A native port should copy that indirection — one
radius token per shape, not eight hand-tuned component radii.

Shadows: `--shadow-sm` (1–2px contact + 10px ambient), `--shadow-md`, `--shadow-lg`, `--shadow-hero`
(the prayer hero's deep emerald glow), `--shadow-focus` (a 3px focus ring built from
`--color-primary-text` at 40%). Dark mode redefines the three general shadows at higher opacity; the
hero shadow stays. Borders are 1px `--color-border` throughout, with a 1px hairline used as a divider
inside cards and a 3px progress bar.

### 14.4 Dimensions that matter

| Thing                     | Value                                                                           |
| ------------------------- | ------------------------------------------------------------------------------- |
| Top bar height            | `--topbar-height: 64px`                                                         |
| Bottom nav height         | `--bottomnav-height: 68px`                                                      |
| Reading/content max width | `--content-max-width: 760px`                                                    |
| Minimum touch target      | `--touch-target: 44px`                                                          |
| Card control heights      | 46px (secondary row control), 52px (primary row control / tap row)              |
| Chip height               | 32px (dense inline chips expand their hit area with `::after`)                  |
| Counter dial              | sized by the view, not a token                                                  |
| Sheet                     | bottom sheet with a rounded top and a drag handle; radius follows `--radius-lg` |
| Player bar                | docked above the bottom nav, `--z-player: 39`                                   |

### 14.5 Stacking

`--z-raised: 1` · `--z-player: 39` · `--z-nav: 40` · `--z-drawer-overlay: 50` · `--z-drawer: 51` ·
`--z-modal: 200` · `--z-toast: 300` · `--z-toast-urgent: 1000`. A test forbids raw z-index values
outside this scale. On Android these become a small set of elevation/ordering constants; the invariant
is the order (a toast can appear over a modal, a modal over the drawer, the drawer over the nav).

### 14.6 Breakpoints — and the honest answer about them

**They are one-offs, not a scale.** 16 distinct widths are in use: 960 and 900 are the only structural
ones (960 = side rail replaces the bottom bar; 900 = mushaf spread allowed); 1200 widens the desktop
grid; and 760, 720, 700, 640, 620, 600, 560, 520, 480, 420, 380 are per-component fine-tuning. There
is no `--bp-*` token and no documented ladder.

A native port should **not** copy 16 breakpoints. It needs three window-size classes (compact, medium,
expanded) and the two rules that actually change layout: the rail at ≥960 and the spread at ≥900.
Everything below those is component-level adjustment that a Compose/Fragment layout handles with
weights and `BoxWithConstraints`, not with a breakpoint table.

### 14.7 RTL rules that are layout, not text

**34 `[dir='rtl']` rules across 7 stylesheets** (`deslopify` 16, `components` 7, `cards` 6, `quran` 2,
`base` 1, `accessibility` 1, `tajweed-course` 1). What mirrors:

- Scroll-edge fade masks (`mask-image` gradient flips direction).
- Select/dropdown arrows and the switch knob's travel direction.
- Progress-bar fill origin.
- Back-link and topbar-back chevrons (the icon itself flips).
- Horizontal chip rails (scroll direction and padding).

What does **not** mirror: the Arabic text itself (it is already RTL), numerals, the mushaf page frame
(a printed page does not mirror), and any element with an explicit `dir="ltr"` — which is applied to
numeric inputs, currency amounts, page numbers and the reciter/translation rows whose secondary line
carries Latin text. Those forced directions are the places the app has had to override the document
direction, and a native port needs the same overrides for the same fields.

The known defect class is Latin _runs_ inside Arabic paragraphs (BUG-02): the layout mirrors correctly,
the run does not get isolated, and punctuation lands at the wrong end.

### 14.8 Colours beyond the eleven palettes

Fixed brand colours that survive every palette: `--color-gold #b8912a`, `--color-gold-soft #e6cf7e`,
`--fs-bar-gold #d4bd77` (the fullscreen control bar's gold), plus the hero's deep-emerald-and-soft-gold
gradient. The mushaf page's illumination is a fourth fixed colour and it is **scoped to the paper**,
not to the palette: `--mushaf-gold` is `#a8823a` on the light papers, `#d4bd77` on
`night`/`amoled`/`royal-black`, `#1e7a5a` on `madinah` (the printed Madinah edition rules its margins
in green) and `#8f6b1d` on `cream` (the Indo-Pak print), each with a matching `--mushaf-gold-soft` at
22–26% alpha (`assets/css/quran.css:707–734`). The frame, the corner flourishes, the margin medallions
and the surah cartouche all read it, so a port that uses one gold gives a gold-framed Madinah page.
Then two tokenised systems that are **not** palette-driven and have dark-mode variants:
`--cat-*` (category colours, e.g. `--cat-gold #a16207` with `--cat-gold-text #facc15` in dark) and
`--tw-*` (tajweed family colours). Grade chips have their own fixed colours (`Quran #0F766E`,
`Sahih #15803D`, …) mirrored between CSS and `services/shareCard.js`.

Foreground/background discipline: tokens come in raw + `-text` pairs; foregrounds use the `-text`
variant, fills use the raw token. That rule is what keeps contrast at AA across 11 palettes × 2 modes,
and it is recomputed by `tests/cssDesign.test.js`.

---

## 15. The stills: one reference set, dated to one commit

**752 frames captured, 47 committed as an index.** They are the project's visual record, and until v5.17.341 they
were 1,082 frames across seven folders, captured on seven different days, covering 25 screens and unevenly
distributed across the four viewports. That set is superseded: it is still in the tree, and §15.1 says so
next to each folder, because history is worth keeping and a reference set is worth dating.

The set that supersedes it is `evidence/STILLS-v5.17.341-2c6d828d/`: **47 surface-states × 4 viewports × 2
languages × 2 themes, which is 752 frames**, and all 752 were captured at that commit with no failure: every
frame went through the loading and fingerprint checks, 188 at each viewport and 376 in each language. What the
repository carries is **47 of those frames, one per surface-state at 1440×900 in English and light**, as a
browsable index. The full set is reproducible rather than stored: `scripts/stills-capture.mjs` regenerates it
from the commit into a folder named for the commit, and committing 55 MB per release for images nothing in the
build reads was a decision not to take. `capture-report.json` beside the PNGs is the index run's report, not
the full set's. Every one of the 35 routes in
`evidence/overhaul-e2e/route-census.json` has a still, and so do the four surfaces that only exist as a state
inside another screen: the ayah detail modal (S12), the mushaf hifz toolbar (S39), the command palette (S09),
and the study tray's tafsir panel (S14).

The naming convention is the index:
`<screen>__<state>__<lang>__<theme>__<width>x<height>.png`. A `BEFORE__` prefix in the older folders marks a
pre-fix capture for a before/after pair.

The set is **reproducible, not hand-curated**: `scripts/stills-capture.mjs` regenerates it from that commit in
one run, and refuses to write a frame that is a flat colour, that landed on a different view than the one
asked for, that logged a console error, or that still has a loading placeholder on it (`.sk`, `.sk-block`,
`.sk-tile`, `.word-study--loading`, `.tafsir-panel__loading`, `[aria-busy="true"]`). The harness seeds a
returning reader's own persisted state before the app boots, so each frame shows the screen with content
rather than its empty half, and it hides only the toast root. `capture-report.json` beside the PNGs carries,
per frame, the landed route, the text length, the mean luminance and the failure checks.

### 15.1 Where they are

**One surface changed shape since these were captured.** Pages 537 and 538 of the mushaf were drawn as
pictures of the printed page until 5.17.362; they are drawn like every other page now, and the printed
page survives as the `facsimilePages` setting. A still of those two pages from before that release
shows the mode, not the default.

| `evidence/STILLS-v5.17.341-2c6d828d/` | 47 | **The live set's committed index.** 47 of the 752 frames captured at 5.17.341 (`2c6d828d`), one per surface-state at 1440×900 English light; the full 752 is reproducible with `scripts/stills-capture.mjs`. `capture-report.json` and `README.md` sit beside the PNGs |

## 16. Parity: the web and the phone, feature by feature

Ahmed's rule, in his words: "if a feature in one it has to exist in the other." This section audits that
rule. A **feature** is something a reader can do or see, named in a reader's words; a module, a file and
an implementation are not features. The two lists compared are the web's screens (§4) and its
reader-facing engines (§5) against the Android app's own surfaces — the screens it ships, its manifest
and the assets it bundles — and every row was checked in the code to see whether a reader can actually
reach it.

**The phone on 2027-01-01, at `109f2f00`.** Six surfaces, 43 Kotlin files in the app and 34 in its
tests. **Home** shows the next prayer with a live countdown, the day's six times, the calculation method
with the country authority behind it and how confident that attribution is, and a way into Occasions.
**Adhkar** reads the 170-item adhkar library one dhikr at a time, with a tap counter that advances at the
target, today's progress and a streak. **Occasions** lists the calendar's observances. **Settings** holds
the theme mode and the prayer-alert section. **Reading** is a placeholder page that proves the WebView
plumbing. The **mushaf reader** is built, drawn on the print's line grid, with page bookmarks, a saved
position and surah jump, and it is **built and not reachable**: it sits behind `BuildConfig.DEBUG` at
`MainActivity:148`, which is compiled out of release builds, so no reader can open it until that flag
comes off. **Prayer alerts are built**: exact alarms, notification channels, a receiver for boot and
time-zone changes, and the permission flow for `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM` and
`RECEIVE_BOOT_COMPLETED`, so an alert fires with the app closed. The two asks a reader meets are their own
screens, `ui/PermissionAsk.kt` for notifications and exact alarms and `ui/LocationAsk.kt` for the prayer
location, so a permission is requested where its reason is rather than from a settings list. There is no
widget, no audio, no share target and no deep link: the manifest declares one launcher activity and one
receiver.

### 16.1 One side only, and it is a gap

**The web has it, the phone does not.** This is the defect the rule is about.

_Reading the Qur'an_

- Read a surah with translation and the per-ayah actions: play, copy, share, tafsir, study, note,
  bookmark, hifz, practise (S11).
- Read the 604-page mushaf with page turn, the two-page spread, jump to a page, surah, juz' or hizb,
  bookmarks with folders, page find and the display settings (S10).
- Study one ayah: tafsir from 16 editions with two compare sources, then word-by-word grammar and the
  roots (S12–S15).
- Drill the verses that look alike (S16).
- Take the tajweed course and its classify drills, and colour the rules on the text (S17, S18).
- Listen to a reciter, download surahs for offline, build playlists and follow the verse being recited
  (S19, X02).
- Mark a surah or an ayah for memorisation and review what is due (S39).
- Track a khatma and stamp each juz' as it is finished (S41).

_Adhkar, counting and practice_

- Browse all nine libraries, 979 items in 65 categories, not the adhkar library alone (S02, S03).
- Count one dhikr at a time in focus mode, with undo, by-heart reveal and a wake toggle (S04).
- Favourites, collections and browse by need (S05–S07).
- Search everything, and jump anywhere from the palette (S08, S09).
- Count with the tasbih's six presets, custom phrases, milestone ping and floating counter (S27).
- Tick the daily checklist of eight habits (S28).
- See statistics, streaks, the heatmap, the garden and the certificate (S29–S31).
- Write duas and reflections in the journal (S32).
- Calculate zakat from the nisab, seven asset lines and a saved snapshot with a hawl reminder (S33).
- Take the 99 Names quiz (S34).
- Log a gift in the sadaqah log (S50).

_The worship clock_

- The prayer screen's five-prayer log, full-day timeline, iqama waits, per-prayer offsets and month
  timetable (S20).
- Log sunnah and qada', set the adhan and its quiet hours, and keep saved places (S21).
- Find the qibla with a declination-corrected compass (S22).
- Read the dual calendar with notes, recurrence and fasting occasions (S23).
- Follow the Ramadan countdown, fast log, last-ten nights and planner (S24).
- Leave the phone on the nightstand as an ambient display (S25).
- Set reminders and adhan alerts (S26).

_Hadith and notes_

- Browse eight books, read a narration with chapter filter and search, bookmark it, note it, memorise
  it (S36–S38).
- See every note in one list, each opening back at its source (S40).

_Trust, data and the shell_

- Change anything beyond the theme: 145 settings across 13 sections (S44, S49).
- Be walked through the first run (S35).
- Back up and restore, with a health check (PL-08).
- Download the corpora with per-group sizes, and see what is downloaded (S47).
- Keep several progress profiles on a shared phone (S48).
- Hand the phone to a child in kids mode (S42).
- Edit and manage content: hide, reorder, retarget, add (S45, S46).
- Read About, What's new and the feature guide (S43).
- Share a card as an image, copy it, or copy a link (X05).
- Hear a card read aloud (X06).
- Take data out: prayer `.ics`, statistics CSV, plan JSON, writing text (X07).
- Print the certificate and the month timetable (X14).
- Open the app from a link, or share into it (X11).
- Keep counts in the store a backup crosses: the phone keeps its adhkar counts in its own preferences,
  so a web backup cannot carry them and the phone cannot restore one (PL-07, PL-08).

**The phone has it, the web does not.**

- See what a country's prayer authority actually publishes — parameters, a timetable, or nothing — with
  a confidence per country: 28 rows, 4 sourced parameters, 2 validated by reproduction, 7 sourced times,
  7 convention, 8 unknown. The web has seven methods and one verified flag (D-13).

### 16.2 Cannot exist on the other side yet

**Blocked on data.** One side holds the data and the other does not, so the work is a copy rather than
a rebuild. The first row is the exception: it exists on neither side as something a reader can
open. On the phone it is built and unreachable; on the web it is not built at all.

| Feature                                      | Has it                           | Missing from                         | What closes it                                                                                                                                                                                                                                                              | Size                                                                                                                                                                                      |
| -------------------------------------------- | -------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A mushaf page drawn on the print's line grid | neither, built but not reachable | both, as a surface a reader can open | on the phone, take `BuildConfig.DEBUG` off `MainActivity:148` and finish turning, last position, surah jump and page bookmarks on a device; on the web, build it from the same spec, which means carrying `lines.json` (453 KB) and the grid layout across with their tests | a week for the web half; on the phone it is a flag and a device pass. The phone has the page, the fit, eleven papers, the line grid, bookmarks and a screenshot test; the web has nothing |

**That row is conditional, and nothing goes red when the condition changes.** The phone's way in is
`BuildConfig.DEBUG` at `MainActivity:148`, which is compiled out of release builds. If a release ever turns
it on, the row becomes "both" the moment the flag flips and no test or count will say so: re-read the flag
when the debug gate changes, and move the row in the same commit that flips it.
| The authority behind a country's prayer times | phone | web | copy `prayer-countries.json` and render the row on the calculation panel | a day or two |
| Word study, tafsir, hadith and the four translation overlays on the phone | web | phone | bundle or download 65 MB, 51 MB, 50 MB and 5 MB | the packaging is days; the size is the reader's choice |

**Blocked on the platform.** The web cannot do these at all. On the phone they are possible and unbuilt,
which makes them a gap rather than a difference.

| Feature                                     | What closes it on the phone                                                 | Size                     |
| ------------------------------------------- | --------------------------------------------------------------------------- | ------------------------ |
| A home-screen widget                        | `AppWidgetProvider` reading the values the app wrote, never a second engine | days                     |
| An ongoing countdown notification           | one promoted notification the system advances itself                        | a day                    |
| Lock-screen and background playback         | Media3 `MediaSessionService`, audio focus, a foreground service             | weeks                    |
| A counter over other apps                   | an overlay window and its permission                                        | days                     |
| Downloads that continue with the app closed | a foreground service around the batch queue                                 | days, after audio exists |

**Built on the phone, and it cannot exist on the web.** Prayer alerts that fire with the app closed
used to sit in the table above as an unbuilt gap. They are built: exact alarms, notification channels, a
receiver for boot and time-zone changes, and the permission flow that asks for all three. A browser tab
cannot fire an alarm while it is closed, so the web will not have this, and the row is not a gap to
close: it is the asymmetry worth naming, because it is the one place where the phone can do something
the web cannot and a reader can feel the difference.

### 16.3 Deliberate differences

Parity here would be wrong. These are listed so nobody later "fixes" them.

| Difference                                                | Why parity would be wrong                                                                                                                                                                  |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The seven-door chrome becomes fewer doors in a bottom bar | a phone cannot hold seven labelled items at the 12px floor; PL-01 already says the deviation gets recorded rather than faked                                                               |
| No desktop rail, no ≥960px layout, no window to resize    | a phone does not widen; §14.6's breakpoints are a desktop ladder and the two that change layout are the rail and the mushaf spread                                                         |
| No install row, no update prompt, no stale-tab banner     | Play owns install and update, and a phone runs one instance per app (X12)                                                                                                                  |
| Accessibility maps to the platform first                  | Android's own font scale, remove-animations and high-contrast settings take precedence; elder mode, the dyslexia stack and roomy spacing stay because the platform has no equivalent (S49) |

A feature is a gap until it appears here with a reason, and a feature that reaches the other side leaves
§16.1 and §16.2. A row nobody moved is how a gap becomes a surprise (§0.1 step 7).
