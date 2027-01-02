# Folding an android branch into main

This repository holds two apps. The native app lives under `android/`, the web app lives
everywhere else, and `main` ships both. A branch that touches only `android/` cannot
change the web app; a branch that touches anything else can, and the web app has its own
gates that an `android/*` branch never runs by itself.

## The snapshot is the one that bites

`tests/app-shell-hashes.json` holds a hash of every shell file, stamped at a version. Any
change to a shell file - `js/`, `sw.js`, the root HTML and JSON - makes it drift, and the
web gate refuses the head with:

    shell snapshot drift at v<branch version>:
      js/core/config/views.js (changed)

The branch's stamp is taken at the branch's version, which is behind `main`. So on a fold
this file WILL conflict, and it must be resolved by running the command, not by choosing a
side:

    node scripts/snapshot-shell.mjs        # then commit tests/app-shell-hashes.json

Taking `main`'s side silently drops the branch's shell change from the hashes. Taking the
branch's side stamps the branch's version into a release that has moved on. Both resolve
cleanly and both are wrong; the command is the answer, and it is two seconds.

## What this branch carries outside `android/`

`android/palette` carries one deliberate web change: `js/core/config/views.js`, sapphire's
Arabic name from ياقوتي to ياقوتي أزرق, so both apps name the same colour the same thing.
It is an accessibility label, not visible text, and the Kotlin comment beside it says the
two apps agreed - which is only true once the web change lands with it. If the fold drops
the web file and keeps the comment, the comment becomes a claim the tree does not support.

Because a push to an `android/*` branch triggers no web check, the web half of this fold is
proven by a dispatched `check` run on the branch:

    gh workflow run check.yml --ref android/palette

Nothing else watches a web file on an `android/*` branch. A workflow that would -
`.github/workflows/web-surface.yml`, the cheap half of the web gate, on any branch that
touches a web surface - exists on `ci/web-surface-check` and has run green on its own push,
but it is NOT on main and it is not in this fold, so as of this writing it catches nothing.
The dispatch above is a person remembering, not a guard.

## Order

`android/palette` sits on `android/permission-ask`, which sits on the merged permission
work. Fold in dependency order and re-run `node scripts/snapshot-shell.mjs` after the last
one, then let the gates run on the folded head rather than on the branches.
