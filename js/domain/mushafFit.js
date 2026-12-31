/**
 * domain/mushafFit.js - the last committed fullscreen mushaf fit. (v5.17.258, B160)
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

let last = { scale: '', key: '' };
/**
 * The fit measured for a page, under a surface key. The single slot above answers
 * "what was the last fit on this surface", which is right for a forward turn -
 * the prepared stage measures the page about to be shown - and wrong for a
 * backward one, where the last fit belongs to the page the reader is leaving.
 * Measured: prev painted page 2 at 1.493 while the same page in the same box was
 * 1.828 from the forward pass, because 1.493 was page 4's prepared scale.
 */
const byPage = new Map();
const PAGE_MEMORY_MAX = 64;

/** The decision a fit was measured under. A page turn and a viewport change are
 *  neighbours of the right answer, so a held scale is a better frame than none;
 *  the size slider is a DECISION, and a scale measured at another setting is a
 *  fact about a different thing. The key is what makes that distinction
 *  enforceable: a held value is only rendered for the setting it was measured
 *  under, so changing the slider drops it and the rebuild shows the fallback
 *  size for one frame rather than a scale computed for the old setting. */
export function mushafFitKey(prefs, box) {
  const p = prefs || {};
  const w = Math.round(Number(box?.w) || 0);
  const h = Math.round(Number(box?.h) || 0);
  return `${p.autoFit === false ? 'manual' : 'auto'}:${p.fontScale ?? ''}:${w}x${h}`;
}

/** The key for the surface on screen right now, read from the wrap itself.
 *  The wrap's box, not window.innerWidth/innerHeight: the fit is computed
 *  against the wrap, so its dimensions are the identity that matters, and a
 *  window number can move for reasons the reader did not cause. The fullscreen
 *  surface is sized in dvh (quran.css, `.view--mushaf-fullscreen`), so a mobile
 *  toolbar collapse really does change this box - and then re-measuring is the
 *  correct answer, not a flicker to live with. */
export function surfaceFitKey(prefs, selector = '') {
  if (typeof document === 'undefined') return mushafFitKey(prefs, null);
  // The fullscreen surface wins when it is on screen, otherwise the windowed
  // reader's wrap. A combined selector returns whichever is first in the
  // document, and during the switch to fullscreen a stale windowed wrap can come
  // first.
  const el =
    document.querySelector(selector || '[data-mushaf-fs] .mushaf-page-wrap') ||
    (selector ? null : document.querySelector('.view--mushaf .mushaf-page-wrap'));
  return mushafFitKey(prefs, el ? { w: el.clientWidth, h: el.clientHeight } : null);
}

/** Called by the auto-fit engine on every commit. */
export function rememberMushafFit(scale, key = '', page = '') {
  const k = String(key);
  // (2026-12-31) AN UNKEYED COMMIT IS NOT A CLAIM ABOUT THE SURFACE ON SCREEN.
  // The prepared stage's fit runs with no key, and it used to overwrite the
  // remembered key with '' - so the very next render of the live wrap found no
  // committed fit for its own key and painted the page at BASE type: measured on
  // a page turn, 12.558px against the page's own 22.956px, held for 2.6s because
  // nothing re-fits a page that has already been shown. The prepared measurement
  // is real, but it is about a stage, and a stage does not get to erase what the
  // surface renders from.
  if (!k && last.key) return;
  const s = scale == null || scale === '' ? '' : String(scale);
  last = { scale: s, key: k };
  const pg = String(page ?? '');
  if (pg && s) {
    byPage.set(`${k}#${pg}`, s);
    if (byPage.size > PAGE_MEMORY_MAX) byPage.delete(byPage.keys().next().value);
  }
}

/** The last committed scale for this setting, or '' when there is none. */
export function committedFitScale(key = '', page = '') {
  const k = String(key);
  const pg = String(page ?? '');
  if (pg) {
    const exact = byPage.get(`${k}#${pg}`);
    if (exact) return exact;
  }
  if (last.scale && last.key === k) return last.scale;
  // (2026-12-31) A BOX CHANGE KEEPS THE SCALE; A SETTINGS CHANGE DOES NOT. The
  // key is `auto|manual:fontScale:WxH`, so entering or leaving fullscreen changes
  // only the box and used to render nothing at all - measured: pressing the
  // fullscreen button from the windowed reader left the page at base type,
  // 12.558px, at 150ms and still at 3s, because no fit had ever been committed
  // for the new box. The setting is what the key was built to guard; the box is
  // a frame the fit corrects a frame later.
  const sameSetting = (a, b) => String(a).split(':').slice(0, 2).join(':') === String(b).split(':').slice(0, 2).join(':');
  if (last.scale && sameSetting(last.key, k)) return last.scale;
  return '';
}

/** The style fragment a fullscreen wrap renders so a patch cannot drop it. */
export function committedFitStyle(key = '', page = '') {
  const scale = committedFitScale(key, page);
  return scale ? `--mushaf-fit-scale:${scale};` : '';
}

/** Test hook: forget the remembered fit. */
export function resetMushafFit() {
  last = { scale: '', key: '' };
}
