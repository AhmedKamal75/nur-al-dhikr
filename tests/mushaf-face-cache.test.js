/**
 * tests/mushaf-face-cache.test.js - the mushaf's face is fetched when the mushaf
 * opens, not when the app installs.
 *
 * The face is 291KB and only the mushaf page draws with it. Precaching it would
 * put that on every reader at install, on a build that already opens slowly on a
 * poor connection. Not caching it would give an offline reader the fallback hand
 * on every line. So: not in APP_SHELL, and the service worker's default path is
 * cacheFirst - the first mushaf open fetches it once, and it stays.
 *
 * Both halves are asserted here, because a rule with only one half is how the
 * font ends up either in the install or in nobody's cache.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const FACE = 'assets/fonts/kfgqpc-hafs-uthmanic-v22.ttf';

test('the mushaf face is NOT precached', () => {
  const shell = /const APP_SHELL = \[([\s\S]*?)\];/.exec(read('sw.js'))?.[1] || '';
  assert.equal(
    shell.includes(FACE),
    false,
    `${FACE} must not be in APP_SHELL - it is 291KB at install for a face only the mushaf draws with`
  );
  assert.equal(
    shell.includes('kfgqpc-hafs'),
    false,
    'no path variant of the face may hide in APP_SHELL under a different spelling'
  );
});

test('and it is cached the first time the mushaf asks for it', () => {
  const sw = read('sw.js');
  // The default branch of the fetch handler: same-origin, not data, not the
  // adhan, not a navigation -> cacheFirst. The font takes that path.
  assert.match(
    sw,
    /event\.respondWith\(cacheFirst\(request\)\);/,
    'the default same-origin path must be cacheFirst, or the face is re-fetched every open'
  );
  // And the page only asks for it when the mushaf is on screen: the @font-face
  // lives in the mushaf stylesheet and nothing on the boot path uses the family.
  const css = read('assets/css/quran.css');
  assert.match(css, /font-family:\s*'KFGQPC Hafs'/, 'the face is declared for the mushaf');
  const boot = read('index.html');
  assert.equal(
    /kfgqpc-hafs/i.test(boot),
    false,
    'the boot document must not reference the face - it is fetched on mushaf open, not on launch'
  );
});
