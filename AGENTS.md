# AGENTS.md — rules for any AI agent or new maintainer working on Nūr al-Dhikr

This file is the machine-readable contract. It is short on purpose. If a rule
here conflicts with your habit, the habit loses; if a rule here is wrong, fix
this file in the same change that fixes the code.

Human-facing context lives in `MEMORY.md`. Product intent lives in
`docs/PROJECT-PICTURE.md`.

---

## 0. First five minutes

```bash
git status --short          # the worktree is normally DIRTY ON PURPOSE
git log --oneline -5
cat MEMORY.md               # what this project is and what will bite you
node -e "console.log(require('./package.json').version)"
```

Report what you found before you change anything. If the tree state contradicts
what you were told, say so instead of proceeding.

## 1. Non-negotiables

1. **Never invent religious data.** No grade, timing, reciter name, translation,
   tafsir attribution or scripture text from memory or from a plausible pattern.
   Verified source, or an honest `Unknown`/empty state. This is not a
   style preference — it is the product.
   1a. **"Scholar-gated" means unattributed, not unwritten.** (Owner ruling,
   2026-09-27.) Content that needs authority does not have to wait for a
   human to type it into a box. It may be taken from any _verifiable public
   source_ — a published classical text, an institutional ruling body, a
   university/open-source project, an open textbook, a published curriculum —
   provided all five of these hold:

   1. **You name the source.** Author or institution, work, and where a
      reader can verify it. No source, no content.
   2. **You quote, you do not paraphrase into authority.** Prose that will be
      read as religious teaching stays close to the cited text, in its own
      words, with attribution on the same screen.
   3. **The corpus carries provenance structurally**, in the data file
      (`docs/DATA-SCHEMA.md` conventions: bilingual `{en, ar}`, `review` state,
      absent ≠ empty).
   4. **Disagreement is surfaced, not resolved by us.** Where authorities
      differ — makharij are counted 17, 16 or 14 — show the spread and name
      the sources. Picking a side silently is the failure mode.
   5. **Retrieved ≠ certified.** Online material is a _source_, not an
      authority we own. Anything machine-collected keeps a review state and
      the app's existing honest-absence copy until it is signed off.

   What this does **not** permit: writing hadith, tafsir, a grade, a timing, or
   a rule definition from your own memory or from a pattern that "looks right",
   and presenting it as sourced. The gate is **attribution**, not authorship.
   If you cannot cite it, it stays `Unknown` — the speed of the internet does
   not lower the bar, it raises the obligation to cite.

2. **Commit your work, with a real message.** (Owner ruling, 2026-09-27.)
   You are authorised to `git commit`. A commit message is the only durable
   record of _why_ a change happened, so:
   - **Never** write `update`, `fixes`, `wip`, `asdf`, or a bare version bump.
     Say what changed and, when it is not obvious, why.
   - **One logical change per commit.** If a commit needs the word "and" twice
     in its subject, split it.
   - **Both gates green before you commit.** Never commit a red `npm run check`
     or a red e2e run; a red commit is worse than a dirty tree because it
     launders a broken state into history.
   - **`git push origin main` is authorised.** (Owner ruling, 2026-10-10.)
     Push after a green commit rather than leaving verified work sitting on
     one machine where other agents and the owner's CI cannot see it. Push
     **only when the tree is green and the commit is final** — a pushed red
     state is worse than a local one, because CI will act on it.
     Still never `--amend`, never `--force`, never rewrite published history,
     and never push to a branch other than `main`. If `main` has moved, stop
     and report; do not resolve it by force.
   - **The pre-push hook does not run by default here.** The sandbox invokes
     git with `-c core.hooksPath=/dev/null` on every call, so
     `git config core.hooksPath` reads `/dev/null`, `git rev-parse --git-path
hooks/pre-push` resolves under `/dev/null`, and a push succeeds with
     `scripts/pre-push.sh` never running: the review-marker gate and
     `check:prepush` are both skipped, and the push looks like the check
     passed. Carry the override on every push —
     `git -c core.hooksPath="$(git rev-parse --git-common-dir)/hooks" push …`
     — and report the hook's own exit code with the push. Do not try to
     unset it: the setting is on the command line, not in a config file, so
     `git config --unset core.hooksPath` is a no-op (exit 5) and the next
     command has it back. If you skip the check with `SKIP_PREPUSH=1`, say in
     the push which check fails and why, every time — a skip that is not
     reported is the same silent pass the override exists to prevent.
   - **`SKIP_PREPUSH=1` disables the whole local check, not just the hook.** It
     exits at `scripts/pre-push.sh:65`, before `npm run check:prepush` is
     reached, so lint, format, manifest, whats-new, the unit suite and e2e all
     run zero times and the push still succeeds. On the night of 1-2 Jan 2027 it
     was used on all three pushes to `main`, for a good reason each time -
     `check:prepush` cannot pass while the browser suite carries its known reds -
     and the only local gate that actually held was the review marker. Until the
     browser-suite work lands, treat the local full check as not-a-gate: that
     debt is what makes this flag usable, and it is paid by the browser work.
   - **A Playwright spec measures nothing about the offline path unless it asks
     for service workers.** `playwright.config.js:155` sets
     `serviceWorkers: 'block'` for every project, and a spec opts in with
     `test.use({ serviceWorkers: 'allow' })`. A probe that forgets it runs the app
     with no worker: `caches.keys()` is empty, nothing downloads, and the numbers
     look like a product fault instead of a harness default. On 2 Jan 2027 that
     produced a false finding that the offline switch was broken, from a probe
     that had simply blocked the worker. Opt in before measuring storage.
   - **Credentials:** if the remote needs auth, use a per-command header
     (`git -c http.extraheader=...`) from `$GITHUB_TOKEN`. Never write a token
     into `.git/config`, into the remote URL, or into any tracked file.
   - **Report what you pushed** in your summary, with the remote SHA, so the
     owner can confirm what reached `origin/main` without diffing.
   - **Report what you committed** in your summary, so the owner can read the
     log instead of diffing 200 files.
3. **Every user-facing string in Arabic AND English.** One missing language is
   a failing gate, not a nit.
4. **Verify by execution.** A grep is a hypothesis. A test is evidence. Never
   report a finding you did not run.
5. **Fix safely, report loudly.** Small, obvious, covered fixes: just do them
   with a test. Anything touching UX contracts, religious data, or more than
   ~50 lines: report it with a proposal and let the owner decide.
6. **Generalize the example; prefer dynamic over static.** (Owner ruling,
   2026-09-29.) When the owner gives an example, it is an instance of a
   principle — implement the principle everywhere it applies, not the example
   in one place. A banner driven by prefs implies all chrome driven by data;
   one trap test implies traps for the class. Concretely: derive from a single
   source of truth instead of pinning parallel static lists — nav chrome from
   the route→door map, counts from the corpus, labels from i18n — so the tree
   cannot drift from itself. A static pin that cannot be derived must name, in
   a comment and in its test, the source it mirrors.
7. **Be flexible before blocking.** (Owner ruling, 2026-09-29.) A blocked item
   is a routing problem, not a stopping problem:
   - Human-gated content gets an explicit AI-assistance tag — `review` state in
     data plus an on-screen badge — so machine preparation is visible and
     sign-off is a defined step, never a vague "later".
   - Licensed needs get an opensource-alternative search first. A
     freely-licensed, attributable source ships; only what has none stays
     blocked, with the search recorded in the ledger.
   - Geometric problems generalize to relational ones. A layout that must hold
     at any viewport implies interactions that must hold across every surface
     pairing (drawer/bar/sheet/palette, offline/online, audio focus, deep
     links). Fix the dimension you were shown, then the adjacent one.
     "Blocked" without a tag, an alternative search, or the generalized check is
     an incomplete report.

8. **No slop ships in either language.** (Owner ruling, 2026-10-02.) A string
   that fits in English but breaks in Arabic — overflow, clipping, broken
   joining, orphaned Latin, mirrored transport order — is a defect, not a
   translation issue. Generalize: every new or changed user-facing string must
   render in AR (RTL, longest realistic content) and EN without overflow,
   overlap, or visual breakage, verified by execution (screenshot or
   layout assertion), not by reading the CSS. Layouts must be content-proof:
   no fixed heights holding translated text, no un-wrapped Latin inside
   Arabic lines, no physical properties. A test that only renders EN is an
   incomplete test.

9. **Do the work with itqan — excellence and due diligence.** (Owner standing
   guidance.) A job is not finished because it produced output; it is finished
   when it was done _well_. In this repo that means:
   - **A green gate is a claim, not a proof.** Quote a number only from a run
     you actually executed. Reporting a passing count you did not read is the
     one unforgivable error, because it is the one nobody can detect. If a
     commit message and the run disagree, the message is wrong.
   - **Never let a fast gate outrun an honest one.** When optimising the test
     cycle, the gate must change only _how fast_, never _what is checked_. A
     timeout raised until a race stops complaining is a lie with a bigger
     number. A retry that hides a flake is not a fix.
   - **Fix the cause, not the symptom.**
   - **Say what you did not verify.** "Unreproduced, left open" beats
     "fixed", and is worth more to the next agent than a false closure.
   - **Finish the job, including its loose ends.** A tree left dirty by
     another agent is unfinished work, not someone else's problem. Adopt it
     deliberately, verify it, and say in the commit whose work it was.

10. **Sophisticated simplicity.** Choose the smallest clear design that fully solves the real
    problem and can be verified. Do not add abstractions, dependencies, frameworks, or layers
    merely to make a solution look advanced. Generalize when evidence shows a class of cases;
    prefer one shared rule with regressions over a pile of local exceptions. This complements,
    and never overrides, the source, evidence, test, accessibility, offline, and religious-data
    constraints above.

11. **A layout whose width comes from the reader's fonts is only verified against the widest
    rendering you can construct.** (2027-01-01, after 5.17.421 shipped with the topbar name still
    ellipsised at 390.) The topbar's name renders in a system-font stack with no webfont, so its
    width is decided by whichever face the reader's machine has: the same bytes measured 93px on one
    machine and 96px on another, and the check that passed had measured only its own. Any measurement
    of text width, wrapping, truncation or fit must therefore name the face it was taken in, and a
    check that claims "does not truncate" must be run with a deliberately wide face substituted for
    the whole stack, at every integer width in the band, on the deployed build. "It fits on my
    machine" is a statement about my machine. The same applies to what ships: a card is a claim
    about the app, and a claim measured in one place is not measured - the 5.17.421 card said the name
    was no longer cut, and at 390 on the deployed build it was.

12. **A check that passes everything and a check that refuses everything are the same failure.** (2027-01-01,
    the release-order guard, twice in one afternoon.) In the morning its pattern matched none of the 68
    release commits, so it passed on exactly the shape it exists to refuse; by the afternoon the pattern was
    right and the rule it enforced - "the release bump must be the tip" - was wrong about this repository,
    which lands every release as a bump with a record commit on top because a verdict row can only be written
    after the commit it names exists. Preflight then refused both releases and skipped thirteen steps on each.
    When a check starts refusing work that the process cannot produce, the check is the thing to read: it is
    not stricter than before, it is measuring a rule instead of a property. Enforce the property - here,
    "nothing but the record follows the bump" - and prove the old rule was wrong by watching it red.

## 2. The version-and-snapshot ritual

Cache-first bytes are pinned on purpose. Any `js/`, `assets/css/`, or `sw.js`
edit requires, in this order:

1. A new `## vX` heading in `docs/RELEASES.md` (with its `Arabic:` line) and an
   entry in `CHANGELOG.md`. The generators read the heading, so it comes first.
2. `npm run bump -- X.Y.Z`. It moves every version marker the tree carries,
   runs every generator in the settled order, and then the checks that compare
   the markers to each other. It fails, naming the file and the count, if a
   marker has moved or changed shape.
3. `npm run compress-data` if you touched anything under `data/`.

Then `npm run check` must be green. `tests/contracts.test.js` and
`tests/backlog-consistency.test.js` enforce the markers.

**Do not keep a list of markers or generators in this file.** This section used
to say "all five markers" and name four generator commands; the tree carries
six markers (`package.json`, `APP_VERSION`, `VERSION` in `sw.js`, `version` and
`version_name` in `manifest.json`, and the `Current version` line in
`docs/BACKLOG.md`) and five generators (`whats-new`, `manifest:generate`,
`snapshot-shell`, `agent-map`, and `compress-data` when data changed). Two
copies of the same list disagree eventually, and on 5.17.336 both of these did,
each one costing a gate run. The lists live in `scripts/bump-version.mjs` and
`npm run gen`; this paragraph points at them.

### The served read

After a release, read the deployed page, not the repo. Two rules, both learned
the hard way:

1. **Prove the version from what the app draws.** The About page prints its own
   `APP_VERSION`, from the value it is actually running. Read that first, not
   last.
2. **Never prove it by importing a module with a cache-buster.** A
   `import('./js/core/config.js?t=' + Date.now())` creates a new module instance
   and fetches fresh bytes, so it answers "what does the server have" rather
   than "what is this page running". A served read once reported 5.17.331 from
   exactly that while the app on the page was still 5.17.330.

When the About page still shows the previous version, the page is being served
from the service worker's precache: unregister the worker, delete every entry
in `caches.keys()`, then load a cache-busted document URL. The app should then
render the new version with no controller, and the read is valid.

## 3. The gates — what "done" means

```bash
npm run check                          # lint + format + manifest + node --test
npm run e2e -- --project=chromium      # full browser suite
```

Both must pass before you call anything finished. If a test is flaky, prove it
in isolation and say so; do not delete a test to get green.

**What the format check covers, and what it does not.** Hand-written source and
documents are covered by `format:check`, and whoever writes one runs it before it
lands - a formatter that rejects a document fights every future diff, so fix the
document rather than the gate. Generated artifacts are excluded by directory in
`.prettierignore`, with the reason beside the exclusion, because formatting them
is meaningless and they are rewritten on every regeneration; what replaces the
format check for those is determinism, so the generator must produce the same
bytes from the same inputs. A new directory of either kind is a decision, not a
default.

## 4. Adding things — the checklist that bites

- **New `data-action`**: needs a handler AND an allowlist entry in
  `tests/mushaf-reorg.test.js`. Emit and resolve must both be provable.
- **New file under `js/`**: add it to `APP_SHELL` in `sw.js`, then re-stamp the
  snapshot (`tests/review-v3.3-fixes.test.js` fails otherwise).
- **New settings key**: add it to `js/core/config/sanitize.js`. A key the
  sanitizer does not know is a key that dies on reload.
- **New i18n key**: both languages, or the parity gate fails.
- **New CSS custom property**: must resolve, or `tests/cssDesign.test.js` fails.
  Use logical properties (`inline-size`, `margin-inline-start`) — never physical
  ones — except inside a documented exemption.
- **New view**: keep it lazy. The renderer's static-import budget is capped and
  is already at the cap.
- **New static list**: justify why it is not derived from its source of truth,
  and name that source in a comment and in its test (rule 6).
- **Approaching a cap?** `mushafReader.js` is under 800 lines and the renderer
  static budget is 19/19. Extract a module instead of growing a file.

## 5. Style

Match the file you are in. Beyond that: comments explain _why_ a non-obvious
decision was made, never what the next line does. No new dependencies. No
frameworks. No build step. If a change needs a package, it is the wrong change.

## 6. Things that are decided — do not relitigate

Read `MEMORY.md` §4. In short: no accounts, no server, no telemetry, no
gamification of worship, no shame mechanics, translations never leak into
Arabic chrome, transport order never mirrors in RTL, pagination is opt-in and
never interrupts a recitation flow, and honest absence always beats fake
completeness. Bringing any of these up as a "problem" needs new evidence, not
a preference.

## 7. When you are blocked

Say so, and say exactly what you would need. Do not silently narrow the task,
do not stub something and report it as done, and do not quietly skip a gate.
The owner's trust in the green checkmark is the most valuable thing this
project has; a false green costs more than an honest red.

## 8. Before you finish

- [ ] `npm run check` green, and you can say what you ran.
- [ ] New behaviour has a test that would have failed before it.
- [ ] Religious data: source cited, or honestly absent.
- [ ] Both languages for every new string.
- [ ] `MEMORY.md` / `docs/RELEASES.md` updated if the state of the world changed.
- [ ] The owner knows the tree is dirty and exactly what is in it.
