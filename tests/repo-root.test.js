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
 * (v5.17.373) Dot directories the gate creates at run time, so they exist on a
 * machine that has pushed or been reviewed and do not exist in a fresh clone or
 * in CI. `.review` holds reviewer verdicts, one file per reviewed head, written
 * by scripts/review-marker.mjs; `.prepush` holds proof that each piece of the
 * full check passed for a head, written by scripts/prepush-proof.mjs. Both are
 * gitignored: a marker committed to the repo would need a reviewed push to land,
 * so the gate could never open the first time. They are allowed at the root and
 * they are the one exception to "an allowlisted name must exist", because
 * requiring them to exist would fail every clone that has never pushed.
 */
const RUNTIME_DOT_ENTRIES = new Set(['.review', '.prepush']);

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
        (isDotEntry(name) && !ALLOWED_DOT_ENTRIES.has(name) && !RUNTIME_DOT_ENTRIES.has(name)) ||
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
      (name) => name !== '.git' && !RUNTIME_DOT_ENTRIES.has(name) && !entries.has(name)
    );
    assert.deepEqual(stale, [], `Allowlist names that no longer exist: ${stale.join(', ')}`);
  });
});
