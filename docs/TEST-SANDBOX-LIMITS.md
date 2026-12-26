# Tests that die in a constrained sandbox

Two test files in this tree are killed rather than failed on a machine with a
small memory cgroup. Neither is green here, and neither may be recorded as
green on the strength of a run in this sandbox: a check that silently never
runs is a check that does not exist.

Written down on 2026-12-26, after both were hit in one afternoon and both had
to be reported as unverified rather than passing.

## tests/scripture-text-integrity.test.js

- **How it dies here:** `SIGKILL` after 4-20 seconds, no assertion output.
- **What it needs:** it reads every JSON file in `data/quran/`, `data/mushaf/`
  and `data/hadith/`, then compares each against its `.gz` twin. With the gzip
  siblings present the process exceeds the sandbox's memory limit.
- **Confirmed environmental, not data:** with the `.gz` files moved aside the
  same file passes 2/2 in this sandbox. That proves the kill is the gzip
  comparison's memory, not the corpus.
- **What a real runner must show:** `pass 2, fail 0`, with the `.gz` twins
  present (run `npm run compress-data` first). If it is skipped, that is not a
  pass.

## tests/android-assets-parity.test.js

- **How it dies here:** `SIGKILL` at about 2 seconds, no assertion output.
- **What it needs:** it parses every JSON in `data/mushaf/` twice - the source
  and the Android bundle's copy - and deep-compares them.
- **Confirmed environmental, not data:** it passed in this sandbox earlier the
  same day, and it stays killed with the newest data file (`lines.json`) moved
  aside, so the kill is not one file's size.
- **What a real runner must show:** `pass 2, fail 0`, with
  `android/app/src/main/assets/mushaf/` carrying a copy of every
  `data/mushaf/*.json` including `division.json`, `pagination.json` and
  `lines.json`.

## The measurement that replaces them here, and its limits

The 604-page fit and census were run in this sandbox through Chrome directly
(`/workspace/shot/census604.mjs`, `/workspace/shot/fit604.mjs`) rather than
through `tests/e2e/mushaf-page-fit.spec.js`, because `@playwright/test` is not
installed here. The two agree on viewport (390x844), on the font wait
(`document.fonts.ready`), and on the definition of "below the page edge" (any
descendant whose `getBoundingClientRect().bottom` exceeds the page's own by
more than 1px). They differ in device pixel ratio: the runner's `phone` project
uses `devices['Pixel 5']`, whose DPR is 2.75, while the harness defaults to 1.
Re-running the whole 604-page walk at DPR 2.75 gives the same result (0 pages
below their edge, 0 pages above 1.45), so the difference does not change the
measurement - but the spec is still the one that must run in the gate, because
it is the one that ships.
