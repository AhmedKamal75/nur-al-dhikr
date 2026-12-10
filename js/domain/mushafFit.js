/**
 * domain/mushafFit.js - the last committed fullscreen mushaf fit. (v5.17.257, B160)
 *
 * Why this exists at all: the fullscreen page wrap's `style` attribute belongs
 * to the TEMPLATE (it carries the paper colours), and patchElement rewrites a
 * live attribute whenever it differs from the template's string. So a
 * --mushaf-fit-scale the auto-fit engine wrote on the node is wiped by the next
 * render, and the sheet draws at the fallback size until the engine's next pass
 * commits a frame later. Measured on a phone page turn: one frame without a
 * scale, 149ms wide, on the surface where text size is the whole point.
 *
 * Rendering the committed value back into the template is what keeps the sheet
 * scaled across the patch: the old scale stays on screen until the engine's
 * next pass measures the new page and overwrites it, which is the behaviour a
 * page turn needs. There is deliberately no page key - a value remembered for
 * the page you just left is a better scale to draw for one frame than no scale
 * at all, and it is replaced before the frame is committed to.
 */

let lastScale = '';

/** Called by the auto-fit engine on every commit. */
export function rememberMushafFit(scale) {
  lastScale = scale == null || scale === '' ? '' : String(scale);
}

/** The last committed scale, or '' when the engine has never committed one. */
export function committedFitScale() {
  return lastScale;
}

/** The style fragment a fullscreen wrap renders so a patch cannot drop it. */
export function committedFitStyle() {
  return lastScale ? `--mushaf-fit-scale:${lastScale};` : '';
}

/** Test hook: forget the remembered fit. */
export function resetMushafFit() {
  lastScale = '';
}
