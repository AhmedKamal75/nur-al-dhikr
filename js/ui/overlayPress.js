/** Where the last press landed, for every rule that dismisses an overlay.
 *
 *  (5.17.335) Two places close a sheet when the backdrop is clicked: the app's
 *  click delegation (`app/events.js`) and the editor discard guard
 *  (`ui/editorDiscardGuard.js`). Both used to ask only "was the CLICK's target
 *  the overlay?", which is the wrong question: a press that begins on a control
 *  inside the sheet and finishes on the backdrop is a mis-aimed tap on that
 *  control, and under load the sheet can be replaced under the pointer between
 *  press and release. Closing there threw away a note the reader had typed.
 *
 *  So the answer is a tri-state, and absence of evidence falls back to the old
 *  behaviour:
 *    - the press started on the overlay      -> dismiss
 *    - the press started inside the sheet    -> do not dismiss
 *    - no press was seen at all              -> dismiss (unknown)
 *
 *  The third case is not a corner: assistive-technology activation, a synthetic
 *  click, and a click after pointercancel all produce a click with no
 *  pointerdown. Treating those as "not a dismissal" would leave a screen-reader
 *  user with a sheet they cannot close, which is a worse failure than the one
 *  this rule fixes.
 */

let lastPress = null;
let lastPressAt = 0;
let bound = false;

/** How long a press stays evidence about the next click. A synthetic click or
 *  an assistive-technology activation arrives with no pointerdown of its own,
 *  and the press it would otherwise inherit belongs to an earlier gesture -
 *  a click on the backdrop ten seconds after typing in a field is not a
 *  mis-aimed tap on that field. Past this window the press is not evidence,
 *  which is the "unknown" case, and unknown dismisses. */
const PRESS_WINDOW_MS = 1000;

/** Bind once, from the same early boot step as the click delegation. */
export function bindOverlayPressTracking() {
  if (bound) return;
  bound = true;
  document.addEventListener(
    'pointerdown',
    (e) => {
      lastPress = e.target instanceof Element ? e.target : null;
      lastPressAt = e.timeStamp || performance.now();
    },
    { capture: true, passive: true }
  );
}

/** True when this click on `overlay` should dismiss it. Clears the press. */
export function isBackdropDismissal(overlay) {
  const pressed = lastPress;
  const at = lastPressAt;
  lastPress = null;
  lastPressAt = 0;
  const fresh = pressed && event_stamp() - at <= PRESS_WINDOW_MS;
  if (!fresh) return true;
  return pressed === overlay;
}

function event_stamp() {
  return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
}
