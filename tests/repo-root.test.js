/**
 * tests/repo-root.test.js — the root of the repository is a surface no other
 * gate can see.
 *
 * Twice now a blanket `git add -A` during a rebase has swept a scratch file
 * onto a release head: `.measure-reveal.mjs`, and then `.sweep.mjs` — 127 lines
 * of harness that no CI step, npm script, doc or import mentioned. Both were
 * caught by a reviewer reading the diff, not by a gate.
 *
 * The reason no gate saw them is worth stating, because it is why this rule is
 * a shape rule and not a list of the two names we happen to know:
 *
 *  - `format:check` runs `prettier --check "**\/*.{js,css,html,json,md}"`, and
 *    prettier's own ignore handling means a root dotfile is not matched.
 *  - `eslint .` uses the flat config's `files` globs; a root `.mjs` outside
 *    them is simply not linted.
 *
 * So the rule here is: at the repository root, a dotfile or a JavaScript file
 * must be on the allowlist below, or the suite fails. Anything else — a
 * directory, a document, an image — is not this test's business, which keeps
 * the rule narrow enough to survive new documentation without churn.
 *
 * To add a legitimate root dotfile or script, add it to the allowlist in the
 * same commit and say what owns it. A new name should be a decision, not an
 * accident.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

/** Root dotfiles and dot-directories that are part of the project's own setup. */
const ALLOWED_DOT_ENTRIES = new Set([
  '.editorconfig',
  '.git',
  '.github',
  '.gitignore',
  '.prettierignore',
  '.prettierrc.json',
]);

/**
 * (v5.17.373) A gitignored path is not an entry at all, so it needs no place on
 * the allowlist and must never be a required one. `.review` (reviewer verdicts)
 * and `.prepush` (proof that each piece of the full check passed) are created at
 * run time and gitignored by design; requiring them to exist is how this test
 * went red in CI on 56423098 while passing on the machine that had them.
 *
 * The general rule: what git ignores, this test ignores. A check that passes only
 * where the author's state lives is not a check.
 */
const isGitIgnored = (name) => {
  try {
    execFileSync('git', ['check-ignore', '-q', name], { cwd: ROOT, stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
};

/**
 * Root-level JavaScript that legitimately lives at the root: the service worker
 * (APP_SHELL) and the two tool configs that their tools require to be found
 * there. Everything else that is JavaScript lives under js/ or scripts/.
 */
const ALLOWED_ROOT_SCRIPTS = new Set(['sw.js', 'eslint.config.js', 'playwright.config.js']);

const isDotEntry = (name) => name.startsWith('.');
const isRootScript = (name) => /\.(mjs|cjs|js)$/i.test(name);

describe('repository root', () => {
  test('carries no dotfile or script outside the allowlist', () => {
    const entries = readdirSync(ROOT).sort();
    const offenders = entries.filter(
      (name) =>
        (isDotEntry(name) && !ALLOWED_DOT_ENTRIES.has(name) && !isGitIgnored(name)) ||
        (isRootScript(name) && !ALLOWED_ROOT_SCRIPTS.has(name))
    );
    assert.deepEqual(
      offenders,
      [],
      `Unexpected file(s) at the repository root: ${offenders.join(', ')}. ` +
        'A dotfile or a .js/.mjs/.cjs at the root is invisible to format:check ' +
        'and to eslint, so it needs to be either moved under scripts/ or js/ ' +
        'or added to the allowlist in tests/repo-root.test.js with a note ' +
        'saying what owns it. A root directory is not a safe place either: ' +
        'qa/ already exists at the root, so "move it into a folder" is a ' +
        'bypass that looks like housekeeping. The rule is deliberately narrow ' +
        '(see the header): it does not police .ts, .jsx, .sh, extensionless ' +
        'files or anything inside a root directory, and widening the ' +
        'extension list is not the fix for that.'
    );
  });

  test('the allowlist names only entries that exist', () => {
    const entries = new Set(readdirSync(ROOT));
    // `.git` belongs to the checkout, not to the repository: a source tarball
    // or an export has no .git and must not fail this test.
    const stale = [...ALLOWED_DOT_ENTRIES, ...ALLOWED_ROOT_SCRIPTS].filter(
      (name) => name !== '.git' && !entries.has(name)
    );
    assert.deepEqual(stale, [], `Allowlist names that no longer exist: ${stale.join(', ')}`);
  });
});
