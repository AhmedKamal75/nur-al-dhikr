#!/bin/sh
# (v5.17.347) A push that skips the full local check buys a 42-minute gate run
# to learn what 85 seconds would have said. That happened twice on the same
# evening: two commits went to a gate on a targeted run and the gate came back
# red on a stale agent map and a spec that hardcoded a removed control.
#
# Resolving to be more careful fails at 17:35 on a Saturday. This does not
# resolve anything: it puts check:prepush in the path to a push, so the path to
# a gate goes through it. Enable once per clone: npm run hooks:install.
#
# The override exists because a broken tool must not be able to trap the work,
# and it is loud and named so that a skipped check is a recorded decision
# rather than a habit: SKIP_PREPUSH=1 git push
#
# (v5.17.372) A RELEASE IS READ BEFORE IT SHIPS.
# 5.17.368, 5.17.370 and 5.17.371 each went to main before Main had relayed the
# reviewer's verdict on the head being pushed, and the last one went out twenty
# minutes after the rule was written in plain words. Each time the fix was a
# sentence in a message; a sentence does not survive a run ending. This does: a
# push to main needs a review marker for the exact commit being pushed,
# .review/<full-head-sha>, written by scripts/review-marker.mjs only after the
# verdict arrives. No marker, no push.
#
# The marker is local and gitignored on purpose. A marker committed to the repo
# would itself need a reviewed push to land, so the gate could never open the
# first time.
#
# The one bypass is git's own: `git push --no-verify` skips this hook entirely.
# Use it only for an emergency you can name, and put the reason in the first
# line of the message that reports it. A bypass that is not reported is worse
# than a late release.

# The refs git is about to push arrive on stdin - "<local ref> <local sha>
# <remote ref> <remote sha>", one per line - and must be read before anything
# else can consume them.
refs=$(cat)

blocked=0
while read -r local_ref local_sha remote_ref remote_sha; do
  [ -n "$local_sha" ] || continue
  [ "$remote_ref" = "refs/heads/main" ] || continue
  case "$local_sha" in
    0000000000000000000000000000000000000000) continue ;;
  esac
  missing=""
  for piece in gate unit e2e-1 e2e-2 e2e-3 e2e-4; do
    proof=".prepush/$local_sha/$piece"
    # A proof is a record about this head, not an empty file that exists.
    if [ ! -s "$proof" ] || ! grep -qx "head: $local_sha" "$proof" || ! grep -qx "exit: 0" "$proof"; then
      missing="$missing $piece"
    fi
  done
  if [ -n "$missing" ]; then
    echo "pre-push: BLOCKED. Nothing was pushed: $local_sha has no proof for:$missing" >&2
    echo "pre-push: the full check is split so each piece fits in one command. Run each:" >&2
    echo "pre-push:   node scripts/prepush-proof.mjs --piece gate|unit|e2e" >&2
    blocked=1
  fi
  if [ ! -s ".review/$local_sha" ]; then
    echo "pre-push: BLOCKED. Nothing was pushed: $local_sha has no review marker." >&2
    echo "pre-push: a push to main needs .review/$local_sha, written by scripts/review-marker.mjs" >&2
    echo "pre-push: once the reviewer's verdict on this exact head has been relayed." >&2
    blocked=1
  else
    echo "pre-push: reviewed - $(sed -n '2p' ".review/$local_sha")" >&2
  fi
done <<REFS
$refs
REFS

if [ "$blocked" -ne 0 ]; then
  echo "pre-push: SKIP_PREPUSH does not open the review gate; only a marker does." >&2
  exit 1
fi

if [ -n "$SKIP_PREPUSH" ]; then
  echo "pre-push: SKIPPING the full local check because SKIP_PREPUSH is set." >&2
  echo "pre-push: the gate will run it for you, 42 minutes later, after the push." >&2
  exit 0
fi

echo "pre-push: running the full local check (lint, format, manifest, whats-new, unit, e2e)..." >&2
if ! npm run --silent check:prepush; then
  echo "pre-push: BLOCKED. The full local check failed, so nothing was pushed." >&2
  echo "pre-push: fix it, or push with SKIP_PREPUSH=1 if the failure is the tool's and not the tree's." >&2
  exit 1
fi
echo "pre-push: full local check passed; pushing." >&2
