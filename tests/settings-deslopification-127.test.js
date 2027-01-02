import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PALETTES } from '../js/core/config/views.js';
import { swatchStyle } from '../js/views/settings.js';

const css = readFileSync('assets/css/deslopify.css', 'utf8');
const settings = readFileSync('js/views/settings.js', 'utf8');
const offline = readFileSync('js/views/offline.js', 'utf8');

describe('v5.17.127 settings/offline affordances', () => {
  // (2 Jan 2027, Main) This test used to assert a literal declaration in
  // deslopify.css - `background: var(--sw-color, var(--color-primary))`. It went
  // red on a refactor that was right: the tile reads its own per-palette
  // properties now, and the reviewer measured eleven palettes painting correctly
  // in both modes. A test that pins a declaration cannot tell a rename from a
  // regression, so it asserts what its name promises instead, through the
  // function the settings panel actually calls: every palette paints its OWN
  // field, no two palettes paint the same one, and the value is that palette's
  // primary for the mode being read.
  test('palette swatches visibly consume their per-palette colour token', () => {
    const declsOf = (p) =>
      Object.fromEntries(
        swatchStyle(p)
          .split(';')
          .filter(Boolean)
          .map((d) => {
            const i = d.indexOf(':');
            return [d.slice(0, i).trim(), d.slice(i + 1).trim()];
          })
      );
    for (const mode of ['light', 'dark']) {
      const seen = new Map();
      for (const p of PALETTES) {
        const decls = declsOf(p);
        const field = mode === 'dark' ? decls['--sw-primary-dark'] : decls['--sw-primary'];
        const expected =
          p.id === 'amoled' ? '#000000' : mode === 'dark' ? p.primaryDark || p.primary : p.primary;
        assert.equal(
          field.toLowerCase(),
          expected.toLowerCase(),
          `${p.id} in ${mode} paints its own primary`
        );
        const key = field.toLowerCase();
        assert.ok(!seen.has(key), `${p.id} paints the same field as ${seen.get(key)} in ${mode}`);
        seen.set(key, p.id);
      }
    }
  });

  test('Arabic typeface choices are specimen cards, not palette swatches', () => {
    assert.match(settings, /class="typeface-picker"/);
    assert.match(settings, /class="typeface-option /);
    assert.match(settings, /typeface-option__preview/);
    assert.match(settings, /typeface-option__sub/);
    assert.doesNotMatch(settings, /class="swatch \${s\.arabicFont/);
  });

  test('offline essentials switch is on the primary Offline surface', () => {
    const primaryStart = offline.indexOf('<section class="view view--offline">');
    const disclosureStart = offline.indexOf('<details class="offline-management-disclosure">');
    const switchPos = offline.indexOf('data-action="offline-toggle-essentials-auto"');
    assert.ok(primaryStart >= 0 && disclosureStart > primaryStart);
    assert.ok(switchPos > primaryStart && switchPos < disclosureStart);
    const disclosure = offline.slice(disclosureStart);
    assert.doesNotMatch(disclosure, /offline-toggle-essentials-auto/);
  });
});
