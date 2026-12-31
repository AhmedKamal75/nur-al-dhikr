/**
 * tests/format-escalation.test.js — the format check escalates by default, and here is the list it
 * may skip.
 *
 * (2026-12-31) Three enumerations were broken in one night: the twelve release paths, the
 * change-scoped format check, and then the rule-file list, which a `.editorconfig` walked straight
 * through - `indent_size 2` to `4` makes the whole tree unformatted while the fast leg printed "this
 * branch changes no formattable file" and exited 0. So the safe list is computed from the shape of
 * the name and everything else escalates. This file pins the names that must never be on it, so a
 * change to the predicate has to face them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { canSkipPath } from '../scripts/format-check.mjs';

const CHECKER = new URL('../scripts/format-check.mjs', import.meta.url).href;

// Everything prettier documents as configuration, plus the file that broke it tonight.
const CONFIG_NAMES = [
  '.prettierignore',
  '.prettierrc',
  '.prettierrc.json',
  '.prettierrc.js',
  '.prettierrc.mjs',
  '.prettierrc.cjs',
  '.prettierrc.yaml',
  '.prettierrc.yml',
  '.prettierrc.toml',
  '.prettierrc.json5',
  '.editorconfig',
  'prettier.config.js',
  'prettier.config.mjs',
  'prettier.config.cjs',
  'prettier.config.ts',
  'docs/.prettierrc.json',
];

test('every configuration name escalates instead of skipping the full run', () => {
  for (const name of CONFIG_NAMES) {
    assert.equal(canSkipPath(name, false), false, `${name} must escalate`);
  }
});

test('ordinary files may skip the full run, which is what keeps the leg inside its budget', () => {
  for (const name of ['js/app/renderer.js', 'docs/RELEASES.md', 'CHANGELOG.md', 'sw.js']) {
    assert.equal(canSkipPath(name, false), true, `${name} is not a configuration file`);
  }
});

// (2026-12-31, Main) DO NOT "FIX" THESE BACK INTO THE ESCALATING SET. The shape used to be any
// `config.<ext>`, which caught js/core/config.js - a source file that happens to be called config, and
// the one a release commit bumps APP_VERSION in - so every release ran the full tree: 46s where the
// scoped path takes 3s. `foo.config.js` is the same false positive under another name. Prettier reads
// `prettier.config.<ext>`, so that is the name that escalates, and these two are the price of the
// wider shape.
test('a source file called config, or a config name prettier does not read, skips', () => {
  assert.equal(
    canSkipPath('js/core/config.js', false),
    true,
    'a release bumps APP_VERSION here; escalating on it makes every release pay 46s instead of 3s'
  );
  assert.equal(
    canSkipPath('src/foo.config.js', false),
    true,
    'prettier reads prettier.config.<ext>, not any config.<ext>'
  );
});

test('package.json escalates only when its diff mentions prettier', () => {
  assert.equal(canSkipPath('package.json', true), false, 'a prettier bump is a rule change');
  assert.equal(
    canSkipPath('package-lock.json', true),
    false,
    'and so is the lockfile that carries it'
  );
  assert.equal(canSkipPath('package.json', false), true, 'a version bump is not');
});

// (2026-12-31, the reviewer's NO on a5306a75) IMPORTING THE CHECKER RAN THE CHECKER. This file paid
// 47.0s for three pure assertions, and on a tree with one unformatted file the module's
// process.exit(1) fired during the import and killed the file before a single test ran - "not ok 1",
// pass 0. So the module prints nothing of its own when it is imported: the CLI half runs only when
// the file is run. Asserted from a child process, because what is being checked is the import itself.
test('importing the checker does not run the check', () => {
  const out = execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `await import(${JSON.stringify(CHECKER)}); process.stdout.write('imported')`,
    ],
    { encoding: 'utf8', cwd: new URL('.', import.meta.url).pathname }
  );
  assert.equal(out, 'imported', 'importing the module must print nothing of its own');
});

// (2026-12-31, the reviewer's NO on a5306a75) THE PAIR WAS MATCHED BY ITS ROOT PATH. A nested
// package.json carrying a "prettier" key would have skipped the full run. Both files are at the root
// today, so this is a latent hole closed rather than a fault found.
test('a package file escalates wherever it sits, not only at the root', () => {
  assert.equal(
    canSkipPath('web/package.json', true),
    false,
    'a nested prettier bump is a rule change'
  );
  assert.equal(
    canSkipPath('packages/app/package-lock.json', true),
    false,
    'and so is the lockfile that carries it'
  );
  assert.equal(canSkipPath('web/package.json', false), true, 'a nested version bump is not');
});
