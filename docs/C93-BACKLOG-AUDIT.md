# C93 — the open rows read against the tree (2026-12-20)

Every row in §4 with status `open` was read against the tree at `dc268027`
(v5.17.316 plus the B169 branch). The rule for this pass was the one C93 was
set: a row closes only when a file:line or a commit proves it, and the proof
goes in the row. A row that is still open keeps its status and gains what it
would take, so the next reader starts at the work rather than at the row.

**Closed in this pass, with proof:**

| Row  | Proof                                                                                                                                                                                                                                                                                                                                       |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B121 | `js/app/renderer.js:979` adds the `scroll` listener `onWatchScroll`; `stop()` at `:914` removes it in the same lifecycle. Commit `58ba9c1d` ("fix(mushaf): a slow reveal animation cannot spend the re-scroll budget (B166)") — fixed inside a release about something else, which is why the row survived.                                 |
| B155 | The question the row carried ("which state paid for the extra ten minutes") is answered in the row itself: nothing did, the swing is the runner. The instrument that answered it is permanent now: the matrix step writes the Playwright JSON reporter to `test-results/durations.json` and uploads it (`.github/workflows/check.yml:226`). |

**Still open, with what it would take.** Grouped by what kind of work closes
each, because that is what decides who picks it up.

_One-line code changes, no contract to change first:_

- **B114** — delete the argument: `ensureHadithIndex(true)` at `js/app/handlers/items.js:769`, against a function that takes none (`js/app/hadithData.js:125`).
- **B120** — rename `MAX_REVEAL_RESCRolls` (`js/app/renderer.js:858`, used at `:944`) and update the contract test that pins the name (`tests/contracts.test.js:448`).
- **B132** — the update toast's fallback reload (`js/app/updatePrompt.js:62`) fires after 4s whether or not the controller changed; it needs to check `navigator.serviceWorker.controller` before reloading, or to reload only on `controllerchange`.

_Counts that have moved and must be re-derived before the row is used:_

- **B123** — the row says 42 specs use `not.toBeEmpty`; it is 47 today.
- **B129** — the row says 38 specs read a rect without waiting; `boundingBox()` appears in 9 specs, and `settleEntrance` (`tests/e2e/_geometry.js`) is applied in `mushaf-location-header.spec.js` alone. The row is true in kind, wrong in number.

_Needs a contract decision, not a cleanup:_

- **B113** and **B118** — the tier cooldowns and the four latches cleared unconditionally in `resetStaleFetchGuards` (`js/app/stateSub.js:164-174`). `tests/lazy-resource-parity.test.js:229` pins the current rule, so changing either is a decision about that contract first.

_Needs a capture or a measurement before it can be fixed:_

- **B107** — the Arabic "ص" wrap at 390px/1.35 needs one capture at that tier to confirm it still happens on this tree.
- **B135** — the duplicated `export-backup` in the settings data section: count the action in the rendered section with a stale export before touching it.
- **B137** — the reader's CLS (0.38 at 1024, 0.31 at 1440): re-measure on this tree before sizing the skeleton.
- **B142** — the two landing paths put different card edges on screen: re-run the four-runs-per-setting capture at 390x844 on this tree.

_Instrument work:_

- **B148** — write the run id into the baseline header beside the sha, so a baseline resolves to one run from the repository alone.
- **B149** — add interaction states (the palette, the sheets) to the route census the sweep walks; until then a change confined to a modal cannot move a fingerprint.
- **B153** — read the four viewport names from the census instead of spelling them out at `.github/workflows/check.yml:408` and `:443`.
- **B154** — a degenerate but decodable capture passes every check; the guard needs a pixel-variance floor, not only a decodability test.
- **B151** — split the "no verse" case into three, one per guard in `js/services/shareCard.js`, so a deleted guard reddens a named test.

_Design or process, recorded on purpose:_

- **B106**, **B116** — the release-note guard cannot judge whether a note says what changed; that stays a human job. No code closes these.
- **B108** — the suite blocks service-worker registration by design; exercising the PWA-update path needs its own project, not a change to this one.
- **B109** — a tap during boot is dropped; the fix is an input queue with replay, which is a boot-lifecycle change.
- **B115** — the 59s tajweed stall is an unexplained observation with an artifact reference; it needs a reproduction with a profiler attached, and it has not reproduced in six runs.
- **B117** — a grep list of geometry candidates, each left alone until it goes red with a real failure in hand.
- **B119**, **B138**, **B140** — the reveal's window, its attempt budget and its settled marker: three rows on one mechanism, and each names the sharper shape (key the window off the fit commit, count refusals rather than ticks, write down the NAVIGATE invariant).
- **B131** — the instrument lesson (three measurements against the wrong clock). It stays as a record; its content belongs in the C93 write-up, not in code.
- **B136**, **B141**, **B144** — runner variance, the head-workflow rule for `pull_request` runs, and two states that move between captures: all observations about the harness rather than the app.
- **B143** — the reference parser takes English words only (`js/views/palette.js:192`); accepting Arabic needs the Arabic word forms, which is a copy decision as much as a parser one.
- **B147** — a dropped selection says nothing; the fix is a line of copy plus the identity check.
- **B156** — a shared image's link is the receiving app's choice; nothing in this repo can close it.
- **B170** — the sweep cannot see a surface that renders only with data. The instance (the review block) is fixed; the mechanism (an unmeasured-surfaces pass) is the open half.
