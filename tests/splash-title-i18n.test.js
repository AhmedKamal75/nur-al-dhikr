/**
 * The splash title is the app's name, and the app's name lives in the strings
 * tables. (v5.17.386)
 *
 * index.html carries the Arabic name as static markup so it paints with the
 * first paint, before any module runs - that is the whole point of the splash.
 * app/boot.js then rewrites it into the reader's language a moment later.
 *
 * Two copies of one string with nothing comparing them is how the splash ends
 * up showing a name the app no longer uses, for the entire wait this release
 * exists to cover. This test is the comparison: rename `app.name` in ar.js and
 * the markup has to follow, or this fails.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { ar } from '../js/core/i18n/ar.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

test('the static splash title is the Arabic app name, verbatim', () => {
  const html = read('index.html');
  const name = ar['app.name'];
  assert.ok(name, 'ar.js carries app.name');

  const el = html.match(/<p class="boot-skeleton__title"[^>]*>([^<]*)<\/p>/);
  assert.ok(el, 'index.html carries the splash title element');
  assert.equal(
    el[1],
    name,
    'the splash title must be app.name from ar.js, character for character'
  );
  assert.match(
    el[0],
    /lang="ar"/,
    'the static title is Arabic, so it says so while the module graph is still loading'
  );
  assert.match(el[0], /dir="rtl"/);
});

test('boot.js rewrites the splash title from the strings table, not from a copy', () => {
  const boot = read('js/app/boot.js');
  assert.match(
    boot,
    /title\.textContent = t\('app\.name', lang\)/,
    'the reader-language title must come from t(app.name, lang)'
  );
  assert.match(boot, /title\.lang = lang === 'ar' \? 'ar' : 'en'/);
  assert.match(boot, /title\.dir = lang === 'ar' \? 'rtl' : 'ltr'/);
});
