# RUNBOOK.md — releasing, and what to do when something breaks

Operational procedures. If a procedure here is wrong, fix it in the same change
that taught you it was wrong.

---

## 1. Cutting a release

Preconditions: `npm run check` green, `npm run e2e -- --project=chromium` green,
working tree state understood (`git status --short`).

```bash
# 1. Bump all five markers, together
#    package.json · js/core/config.js (APP_VERSION) · sw.js (VERSION)
#    manifest.json (version + version_name) · docs/RELEASES.md (new ## vX heading)

# 2. Re-stamp the cache-first bytes and the data manifest
npm run snapshot-shell
npm run manifest:generate

# 3. If anything under data/ changed
npm run compress-data

# 4. Gate
npm run check
npm run e2e -- --project=chromium
```

`npm run snapshot-shell -- --check` exits non-zero on drift and is safe to run
in CI.

**The rule is that the bump is the LAST commit of a release; the endpoint check
is only the habit that catches a skipped stamp.** `tests/contracts.test.js`
compares the committed snapshot with the current bytes at the version the tree
says it is on, so it passes whenever the two agree - including the case where
something shipped after the bump and before the merge, where a reader keeps the
older bytes and the check still passes. It is the checked thing, not the rule.
The rule is the order: bump, stamp, and nothing that touches a cache-first byte
after it. (2026-12-28, after three faults in one day where the checked thing and
the rule were not the same thing - a selector that was never the matched thing,
a cmap that was never the rendered thing, an at-rule that was never the rule.) A release where step 2 is skipped ships an app whose service worker
serves stale code to returning readers — the single most confusing failure this
project can have.

**You commit; the owner owns what reaches the remote.** `git commit` is
authorised (owner ruling, 2026-09-27) and expected. Local only: never
`git push`, never `--amend`, never `--force`, never rewrite published
history. One logical change per commit, a message that says what changed and
why, and both gates green before you commit — a red commit is worse than a
dirty tree because it launders a broken state into history.

**When the owner directs a push, the push goes through the full local check.**
`npm run hooks:install` once per clone copies `scripts/pre-push.sh` into
`.git/hooks/pre-push`, which runs `npm run check:prepush` (lint, format, manifest,
whats-new, the full unit suite, then e2e) and refuses the push if any of it
fails. This is not ceremony: on 2026-12-26 two commits went to a dispatched gate
on a targeted run, and the gate came back red on a stale agent map and on a spec
that hardcoded a control the change had correctly removed - two things an
85-second check would have caught, bought for 42 minutes of runner time.
`SKIP_PREPUSH=1 git push` exists so a broken tool cannot trap the work, and it
prints that the gate will run the check afterwards.

### How a report states a claim

Written after 2026-12-26, when a commit message described an esc-order spec fix
whose diff contained only the other spec, and the green that followed was for a
file nobody had touched. A wrong verdict is an over-read of evidence; that was a
report with no artifact behind it at all. The shape below makes that look wrong
when it is written rather than hours later:

a claim about a file cites the file and the line
a claim about a run cites the command, or the run id and the sha
"fixed" / "green" comes from reading the diff and the output, not from
having intended the change
a number comes from the run that produced it, never from an
earlier run of a different tree

If the artifact cannot be produced, the sentence says so: "not verified",
"could not reproduce", "claimed but the diff does not contain it". An honest
gap costs one follow-up; a claim without an artifact costs a gate cycle and the
reader's trust in every other line of the report.

### Release notes

Write them in plain language, newest first, under `## vX.Y.Z — a short title`.
Lead with what a reader will notice, not with file names. State honestly what was
deferred.

---

## 2. The failure modes you will actually hit

| Symptom                                 | Cause                                              | Fix                                         |
| --------------------------------------- | -------------------------------------------------- | ------------------------------------------- |
| Returning readers get old code          | snapshot not re-stamped, or version not bumped     | bump all five, `npm run snapshot-shell`     |
| `contracts.test.js` fails on lockstep   | one of the five markers missed                     | find the odd one out; they must be equal    |
| A new `js/` file 404s offline           | not in `sw.js` `APP_SHELL`                         | add it, re-stamp                            |
| A setting silently resets on reload     | key missing from `sanitize.js`                     | add the key                                 |
| A string renders as `home.panel.review` | missing i18n key in one language                   | add it to both                              |
| A CSS `var(--x)` gate fails             | custom property never defined                      | define it or use an existing token          |
| A `data-action` does nothing            | no handler, or not in the `mushaf-reorg` allowlist | add both                                    |
| 8 tests fail with ENOENT on data        | a seed bundle omitted a data directory             | bundle the data, or use the seed-mode guard |

---

## 3. Data corruption

If scripture data is ever found to contain replacement characters (`�`) or
stray control characters:

```bash
node scripts/repair-scripted-text.mjs            # Mushaf pages (self-contained)
node scripts/repair-scripted-text.mjs <dir>      # + Hadeeth, given a verified recovery dir
npm run compress-data && npm run manifest:generate
node --test tests/scripture-text-integrity.test.js
```

**Never invent the replacement text.** The script refuses to touch a token that
is not actually corrupted, and it throws rather than guess when a verified
source is missing. If you cannot find a source, leave the item flagged and open
a scholarly question in `docs/OPEN-ISSUES.md`.

---

## 4. Rollback

There is no server, so rollback is a git operation plus a version:

1. Revert the offending change.
2. Bump the patch version **again** (do not reuse a number — a service worker
   only reinstalls when the version string changes).
3. `npm run snapshot-shell && npm run manifest:generate && npm run check`.

Reader data is local and version-gated: a future-schema snapshot on disk is
left untouched and ignored rather than mangled, so a downgrade cannot destroy
someone's memorization history.

---

## 5. Reset and wipe paths

| Path                      | What it clears                                      | Where                       |
| ------------------------- | --------------------------------------------------- | --------------------------- |
| Settings → reset all data | state slices **and** IndexedDB, via the shared wipe | `js/app/handlers/system.js` |
| Error screen recovery     | the full wipe, including orphaned keys              | `js/ui/drawer.js`           |
| Clear one audio cache     | that cache only                                     | `js/services/audioStore.js` |

The user-facing reset must call the same full wipe as the error screen. A reset
that leaves audio or custom libraries behind is a false promise — it has been
called out in audit, and it is wired.

---

## 6. Incident notes

When something breaks in the field, record it in `docs/RELEASES.md` under the
fix, with: what the reader saw, the root cause, and the pin that would have
caught it. An incident without a new pin is an incident that can recur.

## A release is read before it ships (v5.17.372)

`npm run hooks:install` installs `scripts/pre-push.sh`, which now does two
things. It runs the full local check, as before, and it refuses any push to
`main` whose head has no review marker.

A marker is `.review/<full head sha>`, written by

    node scripts/review-marker.mjs --verdict "what the reviewer said"

and only after that verdict has been relayed. Writing one on your own judgement
that the diff looks fine is what shipped 5.17.368, 5.17.370 and 5.17.371
unread. The directory is gitignored: a committed marker would need a reviewed
push to land, so the gate could never open the first time.

`SKIP_PREPUSH=1` skips the local check and does not open the review gate. The
only bypass of the gate is git's own `git push --no-verify`, for an emergency
you can name, with the reason in the first line of the message that reports it.

### What the push path needs, learned on 2026-12-27 (v5.17.373)

- **A head is not reviewable until it is reachable.** Push it to
  `review/<version>` first: a sha in a message is not a transport, and the
  reviewer's clone answered "Not a valid object name" for a head that existed
  only in the agent's worktree.
- **Hooks have never run in this clone.** The environment sets
  `GIT_CONFIG_PARAMETERS` with `core.hookspath=/dev/null`, so no git hook has
  fired here - not the review gate and not the 5.17.347 local check. The path
  that can refuse is `npm run push:reviewed`, which checks the marker and hands
  git a hooks path that exists.
- **Every push report names the exact command.** `npm run push:reviewed` if it
  was that; `git push`, and why, if it was that. A push whose command is not
  named is treated as unreviewed whatever the marker says.
- **The fast leg is inside `push:reviewed`, and it blocks.** (5.17.385) That
  script runs lint, format and the unit suite on the head it is about to push,
  after the verdict gate and before the push, and refuses on failure. e2e stays
  in CI: an hour before every push is why the local check was skipped, and a
  partial gate that runs beats a complete one that is routed around. The
  per-piece proofs of v5.17.373 were removed in the same change - they were
  never produced on the path that pushes, and a second path that is aspirational
  is how the real one stopped being run. The override is
  `--skip-fast-leg --reason "<why>"`; a reason is required and is printed.
- **A test that runs git asserts its toplevel before its first write.** Use
  `tests/helpers/git-fixture.mjs`; it checks both `--show-toplevel` and
  `--absolute-git-dir`, because `GIT_DIR` makes the first answer look right
  while the commits go to another repository.
