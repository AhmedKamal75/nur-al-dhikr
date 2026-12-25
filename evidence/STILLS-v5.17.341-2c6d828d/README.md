# Reference stills, 5.17.341 (`2c6d828d`)

The project's reference still set. One folder, one commit, every surface the web app has.

- **752 PNGs**: 47 surface-states x 4 viewports x 2 languages x 2 themes.
- **Even by construction**: 188 frames at each viewport, 376 in each language, 376 in each theme. No surface carries more frames at one width than another, which the inherited 1,082-frame set did.
- **Captured from** `2c6d828dc4167a0b2afb5033b5cf35085dcaaa8c` (package.json 5.17.341), not from a branch and not from an earlier release.
- **Coverage**: all 35 routes in `evidence/overhaul-e2e/route-census.json`, plus the four surfaces that only exist inside another screen: the ayah detail modal (`mushaf__ayah-detail`), the hifz toolbar (`mushaf__hifz-word`), the command palette (`palette__open`), and the study tray's tafsir panel (`mushaf__ayah-study-tray`).

## Naming

`<screen>__<state>__<lang>__<theme>__<width>x<height>.png`

Viewports: `1440x900`, `1024x768`, `393x852`, `360x800`. Languages: `en`, `ar`. Themes: `light`, `dark`.

## How to regenerate

From the repository root at the commit above:

```sh
npm ci
npx playwright install chromium
python3 -m http.server 8099 &
node scripts/stills-capture.mjs --out evidence/STILLS-v5.17.341-2c6d828d
```

The harness skips a frame whose PNG already exists, so an interrupted run resumes where it stopped; pass `--force` to rewrite. `--viewport`, `--lang`, `--theme` and `--only <screen>` narrow a run.

## What a frame has to pass

`scripts/stills-capture.mjs` refuses to write a frame that is a flat colour, that landed on a different route than the one asked for, that logged a console error, or that still carries a loading placeholder (`.sk`, `.sk-block`, `.sk-tile`, `.word-study--loading`, `.tafsir-panel__loading`, `[aria-busy="true"]`). Each frame is seeded with a returning reader's own persisted state first, so it shows the screen with content rather than its empty half, and only the toast root is hidden. `capture-report.json` records, per frame, the landed route, the text length, the mean luminance and the check results: 752 rows, 0 failed, 0 not-ok.

## Which reference HOME uses

`home__landing__en__light__1440x900.png` and `home__landing__ar__dark__1440x900.png` from this folder. HOME is in this set at all four viewports, both languages and both themes, so the older folders are no longer needed for it.

## First release with a fillable tray

5.17.341. Before it, tapping an ayah on the reading surface opened a study tray whose Tafsir & grammar sources section painted a loading skeleton and never filled; the tray opened with `tafsirTab: null` so no edition text was requested, and tapping the tab escalated to the study modal instead of filling the panel in place. That is why `mushaf__ayah-study-tray` exists here and could not exist in any earlier set.

## Known defect recorded by this set, not hidden by it

At `393x852` and `360x800` the filled tafsir panel inside the study tray is wider than the tray that holds it: the Arabic commentary is clipped at the right edge and the second edition tab is cut mid-label. Desktop frames sit inside the tray correctly. Captured as-is; a fix belongs in a later release, and the frames for it would be re-cut at that release's commit rather than edited here.

## What this folder does not cover

- A Ramadan actually in progress: the set is captured before it, so `ramadan__countdown` is the countdown variant. The recapture belongs at the start of Ramadan 1448.
- A collection inside a Focus session.
- Anything below the fold: every frame is one viewport tall, not a full-page capture. Read the set as what a reader sees on arrival at four widths.

## What is committed here, and what is not

The 47 PNGs in this folder are the committed index: one frame per surface-state,
all at `1440x900`, `en`, `light`. The other 705 of the 752 are reproducible from
`2c6d828dc4167a0b2afb5033b5cf35085dcaaa8c` with the command above and are not
stored, because a set is regenerated every release and 55 MB per release for
images nothing in the build reads is a repository that grows for ever.

A reference set nobody can look at is not a reference, which is why the index is
here. Open any of the 47 and you are looking at the surface at that commit.
`capture-report.json` beside them records each frame's landed route, text length,
mean luminance and check results; the frames that were already present when the
run resumed are marked `skipped: true`, and all 47 are `ok: true`.
