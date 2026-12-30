// (2026-12-30) A MODULE IN THE SHELL IS ONLY OFFLINE IF EVERYTHING IT IMPORTS IS
// IN THE SHELL TOO. js/views/mushafReader.js began importing
// ../domain/surahNamesFace.js, and the file was in neither sw.js APP_SHELL nor
// the hash stamp: an installed reader opening the mushaf offline would import a
// module the worker never precached. Every guard passed, because the only check
// of this kind asserted its own file was listed - a check that exists looks
// exactly like a rule that holds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const shell = readFileSync(join(ROOT, 'sw.js'), 'utf8');
const APP_SHELL = [...shell.matchAll(/'([^']+\.(?:js|css|html|json|webmanifest))'/g)]
  .map((m) => m[1])
  .filter((p) => p.startsWith('js/'));
const listed = new Set(APP_SHELL);

test('every module a shell module imports is itself in APP_SHELL', () => {
  const missing = [];
  for (const file of APP_SHELL) {
    const source = readFileSync(join(ROOT, file), 'utf8');
    for (const m of source.matchAll(/from\s+'(\.[^']+)'/g)) {
      const target = relative(ROOT, join(dirname(join(ROOT, file)), m[1])).replace(/\\/g, '/');
      if (target.startsWith('js/') && !listed.has(target)) missing.push(`${file} -> ${target}`);
    }
  }
  assert.deepEqual(
    missing,
    [],
    `imported by a shell module but not in APP_SHELL:\n${missing.join('\n')}`
  );
});
