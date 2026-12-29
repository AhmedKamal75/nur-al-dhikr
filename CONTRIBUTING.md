# Contributing to Nūr al-Dhikr

Thanks for your interest. This project is deliberately small in process:
vanilla code, executable documentation, and gates that run everywhere.

## Before a design decision

No design or behaviour decision ships without two inputs behind it: the council's independent read, and what the best competing app does. Both are recorded in the change that carries the decision. A decision with neither is not ready for review, however small it looks. This applies to every agent working on this repository, not only to the one who took the request.

## Setup

```bash
python3 -m http.server 8080   # serve (file:// won't work: ES modules + SW)
# open http://localhost:8080

npm install        # dev-only: eslint + prettier (+ playwright for e2e)
npm run check      # lint + format:check + unit tests — must be green
npm run e2e        # browser smoke + race specs (needs: npx playwright install chromium)
npm run check:prepush  # everything above, in one go — run this before a push, not after
npm run push:green     # suite + format:check, then push, then PROVE it landed
```

### Pushing

Push only through `npm run push:green`. It runs the suite and `format:check`
under `set -euo pipefail`, pushes, and then checks that `HEAD` equals
`origin/main`. If the branch did not move it exits non-zero and prints both
hashes, so a refused push can never be mistaken for a landed one — including
when the caller pipes its output somewhere and the exit status is lost.

Never pipe it. If you do, read `${PIPESTATUS[0]}`, not the pipe's status.

Any change to `data/mushaf` requires `npm run compress-data` before the suite: a
stale `.gz` twin fails the parity test, whose diff of two ~450KB strings is large
enough to kill the test runner, and it presents as a memory fault in the machine
rather than as a data file out of date.

The repo root **is** the deployable site (GitHub Pages). `node_modules/`
never ships; `data/` and `assets/icons/` are git-ignored build/packaging
inputs — don't commit them.

## Rules that matter

1. **Read [ARCHITECTURE.md](ARCHITECTURE.md) first.** Layer rules
   (`app → core/domain/services/ui/views`), one-directional data flow,
   and the non-negotiables (nothing leaves the device; sacred texts are
   never retyped, paraphrased, or truncated; bilingual EN+AR parity).
   If you change an architectural rule, update that file in the same commit.
2. **Every user-facing string ships EN + AR** with correct `dir`, or the
   feature doesn't ship.
3. **New modules need unit tests; new data needs integrity tests.**
   Tests live in `tests/*.test.js` and run with `node --test` — they must
   never statically import outside the shipped tree (`tests/helpers/` is
   the exception). Browser-behavior coverage goes in `tests/e2e/*.spec.js`
   (Playwright, `.spec.js` so the unit runner ignores it).
4. **Never claim a test/audit ran unless you ran it in this session.**
   Numbers you quote (test counts, file counts) must come from actual
   runs — docs numbers are regenerated from counts, never typed.
5. **Version bumps are lockstep — and a version isn't real until it's
   committed**: `package.json`, `APP_VERSION` in
   `js/core/config.js`, `VERSION` in `sw.js`, `version` + `version_name`
   in `manifest.json`, a `docs/RELEASES.md` entry (with an `Arabic:` one-line
   summary and a `Date:` line under the note) — then `npm run whats-new` and
   `npm run snapshot-shell` (the contract gate enforces all of it). The
   `data/*.json.gz` files are gitignored build artifacts: run
   `npm run compress-data` before checking What's new in a browser locally,
   or a stale `.gz` shows the previous release's text. Run it again after
   switching branches that touch `data/`: the ignored `.gz` twins survive the
   switch while their JSON does not, and the unit suite then fails on a tree
   that is clean ("generated scripture gzip twins match their plain JSON
   bytes").
   The bump rides in its release commit, made in the same session that
   produced it, with the version first in the message (`v5.17.2 …`).
   File edits alone are not a release: v5.13–v5.17 once lived only as
   uncommitted edits while the files claimed v5.17.2 and the history
   still said v5.12.1. Agents: commit while you are working.

6. **Anything that touches the Qur'an's layout carries its proof in the
   commit.** A change to page data, line boundaries, pagination or a verse's
   words is not a normal data change: a wrong one moves scripture, and nothing
   on screen would show it. Before it lands, the change must show, over all 604
   pages rather than a sample: the same words in the same order, none dropped,
   doubled, or moved between verses; the same 6,236 verses and the same surah
   boundaries; every token of every verse still reaching the page exactly once,
   counted through the reader's own slicing function rather than by eye; and one
   check that does not share the code being changed, such as a column of the
   source data the build never reads. State what was checked and what was not.
   `tests/mushaf-line-division.test.js` is the pattern: it rebuilds the grid
   from the print's division and fails if the file on disk has drifted from it.

7. **If a generator's output is checked by `format:check`, the generator owns
   the format.** A generated file is committed like any other, so prettier checks
   it - and a generator that emits `JSON.stringify` output (double quotes, a
   single-line array) writes a file that fails the check on every run that
   regenerates it. That is not hypothetical: 5.17.384's release regenerated
   `js/core/config/counts.js` and `js/domain/mushafBismillah.js` with the old
   generators, reverted them to un-prettified form, and the gate went red on the
   shipped head - green at the previous head, red at the new one, for a
   formatting difference nobody had looked at. Both generators now format their
   own output with the repo's prettier config (resolved with
   `prettier.resolveConfig`, because `prettier.format` alone uses the defaults
   and changes nothing), so regenerating is idempotent.
   `tests/generated-files-prettier-clean.test.js` fails naming the generator to
   re-run, rather than leaving a bare diff. **Never hand-edit a generated file to
   fix this**: the hand edit fixes today and loses the guarantee that the file is
   reproducible from its generator, which is the only reason it is generated.

## Pull requests

- Keep them small and single-purpose; one feature or fix per PR.
- `npm run check` green is required. Add regression tests that fail on
  the old code for every bug fix.
- Update the affected docs in the same PR (`ARCHITECTURE.md`,
  `docs/RELEASES.md`, usage docs if behavior changed).
- Be kind in review. This app serves people in worship — correctness
  and honesty outrank cleverness.

## Reporting bugs

Open a GitHub issue with: what you tapped, what you expected, what
happened, device/browser, and whether it happens offline. Screenshots
of the exact screen help enormously. See [SECURITY.md](SECURITY.md) for
security-sensitive reports.
