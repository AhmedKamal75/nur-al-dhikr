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
let bound = false;

/** Bind once, from the same early boot step as the click delegation. */
export function bindOverlayPressTracking() {
  if (bound) return;
  bound = true;
  document.addEventListener(
    'pointerdown',
    (e) => {
      lastPress = e.target instanceof Element ? e.target : null;
    },
    { capture: true, passive: true }
  );
}

/** True when this click on `overlay` should dismiss it. Clears the press. */
export function isBackdropDismissal(overlay) {
  const pressed = lastPress;
  lastPress = null;
  if (!pressed) return true;
  return pressed === overlay;
}
