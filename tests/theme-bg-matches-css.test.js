/**
 * theme-bg-matches-css.test.js — (5.17.385, permanent)
 *
 * `applyTheme` used to learn the reader's surface colour by calling
 * `getComputedStyle(documentElement)`, and a computed-style read flushes every
 * pending style change in the document. applyTheme runs on every store
 * notification, so every tap and page turn restyled the whole page to read one
 * colour - the reader's "it hangs constantly".
 *
 * The colour is now a pure function of state (`themeBg`). This test is what keeps
 * that honest: it parses the CSS that decides `--color-bg` and asserts the JS
 * table carries the same values, so a theme change in one place cannot leave the
 * browser chrome a shade behind the page.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { themeBg } from '../js/core/theme.js';

const css = readFileSync(new URL('../assets/css/variables.css', import.meta.url), 'utf8');

/** The last --color-bg declared inside a selector block. */
function bgFor(selector) {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start !== -1, `variables.css carries ${selector}`);
  const block = css.slice(start, css.indexOf('}', start));
  const m = /--color-bg:\s*(#[0-9a-fA-F]{3,8})/.exec(block);
  assert.ok(m, `${selector} declares --color-bg`);
  return m[1].toLowerCase();
}

const settings = (over = {}) => ({
  palette: 'default',
  themeMode: 'light',
  highContrast: false,
  ...over,
});

test('the base light surface matches the CSS', () => {
  assert.equal(themeBg(settings(), 'light'), bgFor(':root'));
});

test('the dark surface matches the CSS', () => {
  assert.equal(themeBg(settings({ themeMode: 'dark' }), 'dark'), bgFor("[data-theme='dark']"));
});

test('high contrast light and dark match the CSS', () => {
  assert.equal(
    themeBg(settings({ highContrast: true }), 'light'),
    bgFor("[data-high-contrast='true'][data-theme='light']")
  );
  assert.equal(
    themeBg(settings({ highContrast: true }), 'dark'),
    bgFor("[data-high-contrast='true'][data-theme='dark']")
  );
});

test('the True Black palette owns the surface whatever the mode says', () => {
  const amoled = bgFor("[data-palette='amoled']");
  assert.equal(themeBg(settings({ palette: 'amoled' }), 'dark'), amoled);
  assert.equal(themeBg(settings({ palette: 'amoled', highContrast: true }), 'dark'), amoled);
});

test('applyTheme no longer reads the document to find that colour', () => {
  const src = readFileSync(new URL('../js/core/theme.js', import.meta.url), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(
    code,
    /getComputedStyle/,
    'the theme is in state; reading it back from the document flushes the whole page on every dispatch'
  );
});
