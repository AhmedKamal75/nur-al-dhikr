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
