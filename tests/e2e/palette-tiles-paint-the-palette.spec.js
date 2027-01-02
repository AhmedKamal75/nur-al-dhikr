import { test, expect } from './fixtures.js';
import { PALETTES } from '../../js/core/config/views.js';

/**
 * palette-tiles-paint-the-palette.spec.js — (2 Jan 2027, Main) the tile shows
 * the palette, measured on the painted pixel rather than on the string that
 * asks for it.
 *
 * The unit test in settings-deslopification-127 asserts that swatchStyle(p)
 * produces the right declarations, and the reviewer proved what that cannot
 * see: restore the old `.view--settings .swatch { background: var(--sw-color,
 * var(--color-primary)) }` rule and the unit test stays green, because the
 * string it checks is unchanged - while the selector, two classes deep, beats
 * `.swatch` and paints all eleven tiles the same colour. Nothing in the repo
 * has ever read a painted tile; that is why the string test felt sufficient.
 *
 * This reads getComputedStyle on the eleven tiles in both modes. The cascade
 * is what is being tested: eleven distinct backgrounds, each the palette's own
 * primary for the mode being read (True Black's is the surface it is named
 * for). The mutation that proves it discriminates is the one above.
 */

const KEY = 'nurAlDhikr:v2:state';

const hexToRgb = (hex) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

/** The field a palette's tile must paint, for the mode being read. */
const fieldFor = (p, mode) =>
  p.id === 'amoled' ? '#000000' : mode === 'dark' ? p.primaryDark || p.primary : p.primary;

test('the palette tiles paint their own palette, not the current one @geometry', async ({
  page,
}) => {
  // A phone, because that is the width the tiles were measured at and the
  // width where the grid wraps: eleven tiles in four rows, all on screen.
  await page.setViewportSize({ width: 390, height: 844 });
  for (const mode of ['light', 'dark']) {
    await page.goto('#/settings');
    await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });
    await page.evaluate(
      ([key, m]) => {
        const state = JSON.parse(window.localStorage.getItem(key) || '{}');
        state.settings = { ...(state.settings || {}), themeMode: m };
        window.localStorage.setItem(key, JSON.stringify(state));
      },
      [KEY, mode]
    );
    await page.reload();
    await expect(page.locator('html[data-booted="true"]')).toHaveCount(1, { timeout: 20000 });

    const tiles = await page.evaluate(() => {
      // A closed details panel is not rendered, so open every one inside the
      // appearance section before measuring: the tile's colour is only real
      // when the reader can see it.
      document
        .querySelectorAll('#settings-sec-appearance details')
        .forEach((d) => d.setAttribute('open', ''));
      return [...document.querySelectorAll('.view--settings .swatch')].map((el) => ({
        id: el.getAttribute('data-value'),
        bg: getComputedStyle(el).backgroundColor,
      }));
    });

    expect(tiles.length, `${mode}: eleven palette tiles`).toBe(PALETTES.length);
    const painted = new Set(tiles.map((t) => t.bg));
    expect(painted.size, `${mode}: every tile paints a different colour`).toBe(PALETTES.length);
    for (const tile of tiles) {
      const palette = PALETTES.find((p) => p.id === tile.id);
      expect(palette, `${mode}: ${tile.id} is a palette`).toBeTruthy();
      expect(tile.bg, `${mode}: ${tile.id} paints its own field`).toBe(
        hexToRgb(fieldFor(palette, mode))
      );
    }
  }
});
