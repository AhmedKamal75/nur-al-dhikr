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
