/**
 * tests/generated-files-prettier-clean.test.js — (5.17.385, permanent)
 *
 * Two files in this tree are generated and committed: core/config/counts.js by
 * scripts/catalog-counts.mjs and domain/mushafBismillah.js by
 * scripts/mushaf-bismillah.mjs. Both templates used JSON.stringify, so the
 * output carried double quotes and a single-line array, and prettier wanted
 * single quotes and one id per line. `format:check` therefore failed on every
 * run of the gate - three CI runs today were red for this and nothing else, on
 * the release path where the local check is skipped.
 *
 * The generators now run their own output through prettier (with the repo's
 * config resolved - prettier.format() alone uses the defaults and changes
 * nothing). This test is the wire that keeps it that way: it names the
 * generator to re-run instead of leaving a bare formatting diff.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const GENERATED = [
  ['js/core/config/counts.js', 'node scripts/catalog-counts.mjs --write'],
  ['js/domain/mushafBismillah.js', 'node scripts/mushaf-bismillah.mjs --write'],
];

describe('generated files are committed the way the tree wants them', () => {
  for (const [file, command] of GENERATED) {
    test(`GPC ${file} is prettier-clean`, async () => {
      const prettier = await import('prettier');
      const path = join(ROOT, file);
      const src = readFileSync(path, 'utf8');
      const options = (await prettier.resolveConfig(path)) || {};
      const formatted = await prettier.format(src, { ...options, filepath: path });
      assert.equal(
        formatted,
        src,
        `${file} is not prettier-clean. Do not hand-edit it: fix the generator and run \`${command}\`.`
      );
    });
  }
});
