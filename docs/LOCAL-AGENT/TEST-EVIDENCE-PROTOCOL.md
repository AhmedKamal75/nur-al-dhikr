# TEST + EVIDENCE PROTOCOL

The local machine exists to provide what the remote environment could not: real browser evidence.

## Gate A — static/Node

```bash
npm run check
```

Record the exact exit status and final summary.

## Gate B — Chromium

```bash
npm run e2e -- --project=chromium
```

Do not shorten the suite unless the shortened command is explicitly labelled a targeted run.

## Gate C — manual visual matrix

At minimum:

| Mode     | Viewports                            |
| -------- | ------------------------------------ |
| EN light | 360×800, 393×852, 1024×768, 1440×900 |
| EN dark  | 360×800, 393×852, 1024×768, 1440×900 |
| AR light | 360×800, 393×852, 1024×768, 1440×900 |
| AR dark  | 360×800, 393×852, 1024×768, 1440×900 |

## Gate D — feature interactions

At minimum verify:

- nav to/from each top-level door
- search open/close
- focus mode enter/exit/count/next
- player play/pause/seek/close
- settings open/change/restore
- language switch
- theme switch
- Mushaf page/jump/open secondary tools
- Tajweed course selection/progress
- Tajweed practice start/answer/next
- prayer/Qibla interactions
- offline/install/update status where supported

## Gate E — hostile geometry

Check:

- no horizontal scroll unless explicitly intended
- no clipped labels
- no fixed-height translated text containers
- no overflow from Arabic numbers/slashes
- no orphaned Latin fragments
- touch targets remain usable
- sticky controls do not cover content
- focus rings remain visible

## Screenshot naming

Use:

```text
<feature>__<state>__<lang>__<theme>__<width>x<height>.png
```

Example:

```text
focus-mode__reading__ar__dark__393x852.png
```

## Before/after discipline

For any visual fix, capture:

1. before
2. after
3. same state
4. same viewport
5. same language/theme

Do not compare different states and call it an improvement.

## False green (FG)

A false green is a gate that reports pass for a run that failed, or a check whose
result does not mean what its name says. Both are worse than a red, because a red
gets read. Every form below has happened in this repository:

- **Retries absorbing the failure.** A first-attempt failure that is retried and
  then passes reports the job as green. The gate runs with `PW_RETRIES=0` for
  this reason; a flake gets diagnosed, not retried.
- **A check that asserts nothing.** The 4-viewport evidence job writes traces and
  screenshots. It is an evidence producer, not a gate, and it is cancelled
  whenever the next push supersedes its run - 11 of its last 18 occurrences. Do
  not read its green as a test result, and do not make it a required check.
- **A job with no timeout.** "In progress" and "hung" are the same status until
  something bounds the job. Every job in `.github/workflows/check.yml` now
  carries `timeout-minutes` for this reason.
- **A job a push never reaches.** `qa-baseline` is guarded by
  `github.event_name == 'workflow_dispatch' && inputs.write_baseline`, so its
  green or skipped state on a push says nothing about it. Read the `if:` before
  reading the tick.
- **A tolerance wider than the defect.** An assertion that allows 1px of slack
  cannot catch a 2px regression. When tightening a geometry check, prove the
  check still has teeth by mutating the value it guards (the +2 mutant) and
  confirming it goes red.
- **A wall-clock delay standing in for a frame budget.** A test that reproduces a
  frame budget by holding something for N seconds is a coin flip on how starved
  the thread happens to be. Two observations, obtained under different
  conditions and therefore not a controlled pair: 40 frames took 791ms on the
  planner's box on a warm tree with the route held open, while a real cold load
  on the implementation box spent the same 40 frames across about 3.4s with the
  page document arriving late. Same budget, an order of magnitude apart, and the
  same 3s delay was red in the first case and green in the second. That is the
  point: the number is a property of the machine and the load, not of the code.
  If the budget is counted in frames, expire it by counting frames (45 of them,
  then release); a delay measures the machine, not the defect.
- **An instrument that measures a quantity the defect does not move.** A
  gesture-cancel probe asserted "the verse is not in view" and failed, because a
  reader who has scrolled 240px has brought the verse into view themselves:
  `inView` cannot tell a reveal from a reader, while the scroll position can. Ask
  what else moves the number before trusting it to move only for the defect.
- **A harness that is wrong instead of the code.** See below.

- **A probe that reads zero because it never attached.** An instrument that
  reports "0 removals", "0 failures" or "0 scroll commits" is reporting two very
  different things: nothing happened, or the probe was never listening. Three of
  these in one session: the flake-triage parser's numbered-block branch never
  incremented on a failure, so a log full of numbered blocks parsed as a
  confident zero; a probe attached its `MutationObserver` to
  `document.documentElement` at init-script time, when that is still `null`, so
  `observe()` threw, the removals channel was dead, and only the scroll listener
  registered before it kept working. Before trusting a zero, make the probe
  record a non-zero on a case known to produce one - one run of a spec that
  definitely disturbs the node, one log with a known failure in it - and read
  that number before reading any of its zeros.

- **A file edited by script and pushed unformatted.** On 2026-12-06 a push whose
  content was green spent a whole CI cycle on two red lint legs: `format:check`
  named exactly the two spec files a python string-surgery edit had touched, and
  nothing else. `eslint` was clean; prettier was not. After any scripted edit to
  a source or test file, run `npm run format:check` and `npx eslint <files>`
  before the push. It is a five-second command against a ten-minute run.

The rule that covers all eight: name the mechanism, not the colour.

## Running the suite in a worktree

The app fetches `data/**.json.gz` first when `settings.compressedDownloads` is on,
which it is by default (`js/core/config/views.js`), and `js/app/net.js` falls back
to the plain file only on a 404. Those `.gz` files are gitignored and built by
`npm run compress-data`, so a fresh worktree without that step answers every data
request with a 404 first.

Two specs notice: any spec that asserts an empty console-error list
(`about-whats-new.spec.js:35`, `esc-order.spec.js:19`) fails on the 404s, and
`export-writing.spec.js:106`, which counts requests, sees two GETs where it
expects one. The code is fine; the harness is not.

So a worktree used for a suite needs `npm run compress-data` before the run, or
the `.gz` files carried in. CI does this in both the smoke and evidence jobs, which
is why the same commit can be green there and red locally.

## Evidence hierarchy

A screenshot without a reproducible state is weak evidence.
A test without the screenshot for a visual defect is incomplete evidence.
A claim without either is not evidence.
