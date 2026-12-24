/** Where the press behind this click started, for every rule that dismisses an
 *  overlay.
 *
 *  (5.17.335) Two places close a sheet when the backdrop is clicked: the app's
 *  click delegation (`app/events.js`) and the editor discard guard
 *  (`ui/editorDiscardGuard.js`). Both used to ask only "was the CLICK's target
 *  the overlay?", which is the wrong question: a press that begins on a control
 *  inside the sheet and finishes on the backdrop is a mis-aimed tap on that
 *  control, and under load the sheet can be replaced under the pointer between
 *  press and release. Closing there threw away a note the reader had typed.
 *
 *  The answer is tri-state, and absence of evidence falls back to the old
 *  behaviour:
 *    - the press started on the overlay      -> dismiss
 *    - the press started inside the sheet    -> do not dismiss
 *    - no press behind this click at all     -> dismiss (unknown)
 *
 *  The third case is not a corner: assistive-technology activation, a synthetic
 *  click, and a click after pointercancel all arrive with no pointerdown, and
 *  treating those as "not a dismissal" would leave a screen-reader user with a
 *  sheet they cannot close.
 *
 *  The press is tied to the click it produced, not to a timer. A press is
 *  recorded on pointerdown, and EVERY click consumes it - not just the ones
 *  that reach an overlay, which is how a press from typing in a field was once
 *  inherited by a later backdrop click. A gesture may take as long as it takes:
 *  a reader who presses in a field and drags out to the backdrop over two
 *  seconds is still a mis-aim, and still must not lose their note.
 */

let pressTarget = null;
// A press only counts for a click once the gesture that produced it ENDED with a
// release we saw. A gesture that ends in pointercancel, or a drag that starts in
// a field and releases outside the window, produces no click - and without this
// flag its press would sit pending until the next click's capture listener took
// it, which is how a stale press would answer a click it never produced.
let pressReleased = false;
let clickPressTarget = null;
let bound = false;

function onPointerDown(e) {
  pressTarget = e.target instanceof Element ? e.target : null;
  pressReleased = false;
  clickPressTarget = null;
}

function onPointerUp() {
  if (pressTarget) pressReleased = true;
}

function onPointerCancel() {
  pressTarget = null;
  pressReleased = false;
}

function onClickCapture() {
  // Every click takes the press with it, whether or not an overlay cares about
  // this one, and only a press whose gesture we saw complete can answer it.
  clickPressTarget = pressReleased ? pressTarget : null;
  pressTarget = null;
  pressReleased = false;
}

/** Bind once, from the same early boot step as the click delegation. */
export function bindOverlayPressTracking() {
  if (bound) return;
  bound = true;
  document.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
  document.addEventListener('pointerup', onPointerUp, { capture: true, passive: true });
  document.addEventListener('pointercancel', onPointerCancel, { capture: true, passive: true });
  document.addEventListener('click', onClickCapture, { capture: true, passive: true });
}

/** True when this click on `overlay` should dismiss it.
 *
 *  (5.17.335) READING IS NOT CONSUMING. This used to clear the press when it
 *  answered, and that made one click have two different answers: the discard
 *  guard's capture listener reads first, concludes "the press started inside the
 *  sheet" and declines, and its decline path does not stop propagation - then the
 *  app's click delegation reads the same click, finds the press gone, and the
 *  tri-state fallback reads "no evidence" as "dismiss". One click, two readers,
 *  and the first reader destroyed the evidence for the second. On the item,
 *  category and library editors that closed a sheet with the reader's typing in
 *  it, which is the exact defect the guard exists to prevent.
 *
 *  The press is per click without any clearing here: `onClickCapture` snapshots
 *  it onto `clickPressTarget` at the start of EVERY click and clears the pending
 *  press at the same moment, so the next click - including a synthetic one with
 *  no pointerdown - starts from nothing. Every reader of one click therefore sees
 *  the same evidence, and no reader can take it away from another.
 */
export function isBackdropDismissal(overlay) {
  const pressed = clickPressTarget;
  if (!pressed) return true;
  return pressed === overlay;
}
