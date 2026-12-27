#!/usr/bin/env bash
# scripts/push-green.sh — push only if the suite is green.
#
# (2026-12-27) A chain that runs the tests and then pushes regardless is not a
# gate: on 8d387aa3 the suite printed a failing contract test and the push went
# out anyway, because the two commands were joined in a way that let the second
# run whatever the first said. A habit is not a gate, so the wrong outcome is now
# impossible rather than unlikely: this script exits non-zero before it reaches
# the push if the suite fails, and `set -e` makes any step that fails stop it.
set -euo pipefail
cd "$(dirname "$0")/.."
npm test
npm run format:check
git push origin HEAD:main

# (2026-12-27) The post-condition, because a habit is not a check. Two commits
# were reported pushed tonight while origin/main had not moved: the suite was
# red, this script refused, and the refusal was swallowed by `| tail -2` in the
# calling shell, so its exit status was never read. A push that exits zero when
# the branch did not move cannot be fooled that way, by a pipe, a subshell or a
# person in a hurry. The push is only done when the remote says so.
local_head="$(git rev-parse HEAD)"
git fetch -q origin main
remote_head="$(git rev-parse origin/main)"
if [ "$local_head" != "$remote_head" ]; then
  echo "push-green: THE PUSH DID NOT LAND." >&2
  echo "  HEAD        $local_head" >&2
  echo "  origin/main $remote_head" >&2
  echo "  Nothing you reported as pushed is live. Fix the cause and run this again." >&2
  exit 1
fi
echo "push-green: origin/main is $remote_head — the push landed."
