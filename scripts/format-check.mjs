#!/usr/bin/env node
/**
 * scripts/format-check.mjs — prettier, over exactly the files git tracks.
 *
 * (2026-12-31, Main) THE GATE'S TWO HALVES JUDGED DIFFERENT TREES. Preflight looked at
 * `git ls-files`; the format piece ran prettier over a glob, so it also looked at files git does
 * not track. They only differ after an interrupted run - which is exactly when someone is running
 * the gate. Proven end to end: a `verify:all` killed at 115 seconds left tests/.tmp-fast-leg-broken.js
 * behind (release-fast-leg.test.js removes it in a `finally` a killed process never reaches), and
 * the next run stopped at "verify: format FAILED" naming that file, advising `--write`, which would
 * have committed the mess instead of deleting it. The committed bytes were identical to a green run.
 *
 * The fix is here rather than in .prettierignore: adding `tests/.tmp*` would hide that instance and
 * leave the disagreement, and the next tool with a glob would reintroduce it. Everything verify:all
 * judges is now the same tree, and the tree is what git tracks.
 *
 * The glob form stays available as `npm run format:check:glob` for anyone who wants it; this is what
 * the gate and the by-hand command both run.
 */
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getFileInfo } from 'prettier';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXTENSIONS = /\.(js|mjs|cjs|css|html|json|md)$/;
const CHUNK = 400;

/**
 * (2026-12-31, Main) THE FAST LEG DOES NOT NEED 1244 FILES TO KNOW A PUSH CHANGED FOUR OF THEM.
 * `--changed` scopes the check to what this branch changes against origin/main - same resolver, same
 * ignore rules, smaller input - because the fast leg's budget is the thing that decides whether a
 * release goes out at three in the morning or waits. The full set stays in `npm run verify:all`,
 * which is where a whole-tree claim belongs. Measured: the full set is ~35s, the changed set is
 * under 3s on a release commit.
 */
/**
 * The name prettier actually looks for: `prettier.config.<ext>`, not any `config.<ext>`.
 * (2026-12-31, Main, after the cost was measured) THE WIDER SHAPE FIRED ON EVERY RELEASE. A release
 * commit bumps APP_VERSION in js/core/config.js, that name matched `config.<ext>`, and the escalation
 * it triggered ran the full tree - 46s where the scoped path takes 3s, on every single release. A
 * gate whose expensive path fires every time is a gate that gets worked around. The reviewer made the
 * same point from the other side: `foo.config.js` is wider than prettier needs. A dotfile at any
 * level is still caught by the shape of the name alone, and that covers .editorconfig,
 * .prettierignore, .prettierrc and its extensions, and .npmrc without naming any of them.
 */
export const CONFIG_SHAPE = /(^|\/)prettier\.config\.(js|mjs|cjs|ts|json|ya?ml|toml)$/i;
export const isConfigLike = (path) =>
  path.split('/').some((part) => part.startsWith('.')) || CONFIG_SHAPE.test(path);

/**
 * The safe list, computed rather than enumerated: a changed file may skip the full run only when it
 * cannot be a configuration file. package.json and package-lock.json are the one pair whose danger is
 * in the diff rather than the name - a prettier bump changes what the rules do, a version bump does
 * not.
 */
/**
 * (2026-12-31, the reviewer's NO on a5306a75) THE PAIR IS MATCHED BY ITS BASENAME, NOT BY ITS ROOT
 * PATH. `path === 'package.json'` named exactly the two files at the root, so a nested
 * `web/package.json` carrying a "prettier" key would have skipped the full run - the same
 * name-named-the-danger fault this file has now had to fix three times. The repo has two package.json
 * files, both at the root, so it is not a hole tonight; the predicate no longer depends on that
 * staying true.
 */
export const isPackageFile = (path) => {
  const base = path.split('/').pop();
  return base === 'package.json' || base === 'package-lock.json';
};
export const canSkipPath = (path, prettierTouched) => {
  if (isPackageFile(path)) return !prettierTouched;
  return !isConfigLike(path);
};

async function main() {
  const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter((path) => path && EXTENSIONS.test(path));

  const CHANGED_ONLY = process.argv.includes('--changed');
  let scope = tracked;
  if (CHANGED_ONLY) {
    let base = '';
    try {
      base = execFileSync('git', ['merge-base', 'origin/main', 'HEAD'], {
        cwd: ROOT,
        encoding: 'utf8',
      }).trim();
    } catch {
      // (2026-12-31, Main) A CHECKOUT WITHOUT origin/main STOPS THE PUSH. Falling back to HEAD^
      // checked one commit's files and reported green with no message, which is a green that means
      // "I could not see the branch" rather than "the branch is formatted".
      console.error('format-check: no merge-base with origin/main, so the changed set is unknown.');
      console.error('format-check: fetch origin/main, or run the full `npm run format:check`.');
      process.exit(1);
    }
    const changed = new Set(
      // The working tree as well as the branch: `git diff --name-only <base>` compares base to what is
      // on disk, so a file recorded with `git add -N` - which is how the fast-leg red proof plants a
      // broken file without committing one - is in the set, and so is anything a person changed and
      // has not committed yet. Stricter than the push strictly needs, and it is the set a person
      // running the check by hand expects.
      execFileSync('git', ['diff', '--name-only', base || 'HEAD^'], {
        cwd: ROOT,
        encoding: 'utf8',
      })
        .split('\n')
        .filter(Boolean)
    );
    // (2026-12-31, the reviewer proved it on main) A CHANGE THAT ALTERS THE RULE IS INVISIBLE TO A
    // CHANGE-SCOPED CHECK. Delete a line from .prettierignore and the files that newly need formatting
    // are exactly the files the change does not touch, so the fast leg printed "this branch changes no
    // formattable file" and exited 0 while the full check was red. Any change to the rules themselves
    // runs the whole check instead.
    const RULE_FILES = ['.prettierignore', '.prettierrc', '.prettierrc.json', '.prettierrc.js'];
    /**
     * (2026-12-31, the reviewer's .editorconfig) ESCALATE BY DEFAULT, AND LET THE SKIP LIST BE THE
     * EXCEPTION. Three enumerations were broken in one night - the twelve release paths, this check's
     * own scope, and then the rule-file list that a `.editorconfig` walked through: `indent_size 2` to
     * `4` makes the whole tree unformatted and this check said "this branch changes no formattable
     * file" and exited 0. Every one of those failed the same way: the list named what was dangerous,
     * and anything the list had not thought of was treated as safe.
     *
     * So the safe list is now COMPUTED FROM THE SHAPE OF THE NAME and everything else escalates. A
     * changed file is skipped only when it cannot be a configuration file:
     *   - it is not a dotfile at any level (`.editorconfig`, `.prettierrc`, `.prettierignore`, ...);
     *   - its name is not `prettier.config.<js|mjs|cjs|ts|json|yaml|yml|toml>` - the name prettier
     *     looks for, not any `config.<ext>`: js/core/config.js is a source file that happens to be
     *     called config, and a release commit bumps APP_VERSION in it, so the wider shape made every
     *     release pay the full run (46s against 3s, measured);
     *   - if it is package.json or package-lock.json, its diff does not mention prettier.
     * A name nobody has thought of yet is a dotfile or it is not; if it is, it escalates without anyone
     * editing a list. tests/format-escalation.test.js pins the documented prettier config names against
     * this predicate so a change here has to face them.
     */
    // (2026-12-31, the reviewer's NO on a5306a75) THE DIFF IS READ FOR EVERY PACKAGE FILE THE CHANGE
    // TOUCHES, not only the two at the root: the predicate matches the basename, so the diff it
    // consults has to cover the same files, or a nested package.json would skip on a diff nobody read.
    const packagePaths = [...changed].filter(isPackageFile);
    let prettierTouched = false;
    if (packagePaths.length) {
      try {
        const diff = execFileSync('git', ['diff', '-U0', base || 'HEAD^', '--', ...packagePaths], {
          cwd: ROOT,
          encoding: 'utf8',
        });
        prettierTouched = /prettier/i.test(diff);
      } catch {
        prettierTouched = true;
      }
    }
    const escalating = [...changed].filter((path) => !canSkipPath(path, prettierTouched));
    if (escalating.length) {
      console.log(
        `format-check: ${escalating.join(', ')} could be a configuration file, so the whole tree is checked rather than the changed files`
      );
      scope = tracked;
    } else {
      scope = tracked.filter((path) => changed.has(path));
    }

    if (scope.length === 0) {
      console.log('format-check: this branch changes no formattable file against origin/main');
      process.exit(0);
    }
  }

  /**
   * (2026-12-31, the reviewer measured it) THE COUNT WAS NOT WHAT WAS CHECKED. `.prettierignore`
   * excludes 3021 of the files this script handed to prettier, and prettier SILENTLY SKIPS an ignored
   * file even when it is passed by name - so the green line "N tracked files are formatted" described
   * a third of N. Proven three ways on 807b75c7: a four-space-indented data/manifest.json still
   * printed "All matched files use Prettier code style!", the same for docs/BACKLOG.md, and the count
   * of listed files outside the ignored prefixes was 1242 against 4263 printed.
   *
   * The list is now filtered through PRETTIER'S OWN RESOLVER rather than a copy of the ignore rules,
   * because a copy is the same disagreement one layer down. What is counted here is what is checked.
   */
  const checked = [];
  for (const path of scope) {
    const info = await getFileInfo(join(ROOT, path), { ignorePath: join(ROOT, '.prettierignore') });
    if (!info.ignored) checked.push(path);
  }

  if (checked.length === 0) {
    console.error(
      'format-check: no tracked file survived the ignore rules; refusing to pass blind'
    );
    process.exit(1);
  }

  let failed = 0;
  for (let i = 0; i < checked.length; i += CHUNK) {
    const batch = checked.slice(i, i + CHUNK);
    try {
      execFileSync('npx', ['prettier', '--check', ...batch], { cwd: ROOT, stdio: 'inherit' });
    } catch {
      failed += 1;
    }
  }

  if (failed) {
    console.error(
      `format-check: ${failed} batch(es) of the ${checked.length} tracked files prettier checks are not formatted. Run \`npm run format\` on the files named above.`
    );
    process.exit(1);
  }
  console.log(
    CHANGED_ONLY
      ? `format-check: ${checked.length} changed files are formatted (the fast leg checks what this push changes; npm run verify:all checks all ${tracked.length})`
      : `format-check: ${checked.length} tracked files are formatted (${tracked.length} tracked files match the extensions, ${tracked.length - checked.length} are in .prettierignore and are not checked by anyone)`
  );
}

// (2026-12-31, the reviewer's NO on a5306a75) THE CLI HALF RUNS ONLY WHEN THIS FILE IS RUN. It used
// to run at import: tests/format-escalation.test.js paid 47.0s for three pure assertions, and on a
// tree with one unformatted file the process.exit(1) inside it killed the test file before a single
// assertion ran - a formatting fault reported as a crashed test, and the tests that exist to protect
// the escalation predicate never executed. Same shape as scripts/verdict-gate.mjs.
if (process.argv[1] && process.argv[1].endsWith('format-check.mjs')) await main();
