import { isBackdropDismissal } from './overlayPress.js';

/**
 * editorDiscardGuard.js — a modal that holds something the reader typed does not
 * throw it away on a dismissal.
 *
 * (v5.17.337, C123) This guard used to install itself only on the three editor
 * forms, and only when the form carried `data-editor-discard-guard`, which the
 * builders wrote only for `scope === 'custom'`. So a reader editing a BUNDLED
 * item - the content most readers touch - got a fully editable form with no
 * guard at all: a backdrop click, the Cancel button or Escape threw the typing
 * away silently, which is the exact defect 5.17.334 and 5.17.335 fixed on the
 * custom path two days apart.
 *
 * The install condition is now the thing that actually matters: does this modal
 * contain a text field? A scope flag is a list someone has to keep up to date,
 * and the next editor form will not know about it. The opt-out is one
 * enumerated list below, each entry a modal that was looked at, with the reason
 * it closes silently.
 *
 * The other half is the programmatic door. `closeModal()` is called from a dozen
 * handlers, and it used to empty the modal root without asking. It now asks
 * when the guard is dirty, and a caller that must close regardless says so.
 */

/**
 * Anything a reader can TYPE into, as a positive list rather than a set of
 * exclusions.
 *
 * (2026-12-25, C114) This was `input:not(hidden):not(checkbox):not(radio)` joined
 * with `input:not(button):not(submit):not(reset)`, and a selector union does not
 * intersect: `input[type=range]` matched the first line, so every settings sheet
 * with a slider counted as an editor. Moving the mushaf text-size slider and
 * closing the sheet then asked "Discard your unsaved changes?", and in
 * mushaf-zoom.spec.js the prompt outlived the sheet and blocked the next control
 * — three engine-runs red on 5.17.338. A slider and a checkbox apply and persist
 * immediately; there is nothing typed in them to lose. Only a field with text in
 * it can hold unsaved work, so only those install the guard.
 */
const TEXT_INPUT_TYPES = [
  'text',
  'search',
  'email',
  'url',
  'tel',
  'password',
  'number',
  'date',
  'time',
  'datetime-local',
  'month',
  'week',
];

const TEXT_FIELD_SELECTOR = [
  ...TEXT_INPUT_TYPES.map((type) => `input[type="${type}"]`),
  'input:not([type])',
  'textarea',
  '[contenteditable=""]',
  '[contenteditable="true"]',
].join(', ');

/**
 * Modals that carry a text field and must still close silently.
 *
 * One entry per modal, named by the marker it renders, with the reason. A class
 * of modal is not an entry: "single-line prompts" would have covered the rename
 * dialog and the new-collection dialog, which are not the same thing. Anything
 * added here has been opened and looked at.
 */
export const SILENT_CLOSE_MODALS = [
  {
    marker: 'form.prompt-dialog',
    // The one-line prompt (buildTextPrompt): a name or a number in a single
    // field, opened from a menu the reader is already inside, and dismissed
    // with Cancel. Asking "discard changes?" for a half-typed name is friction
    // on the app's most-cancelled dialog, and re-typing one short word is
    // cheaper than the extra press every time.
    reason: 'single-field prompt: one short value, cancelled more often than submitted',
  },
  {
    marker: '.palette',
    // The quick-search palette. Its field holds a query, not content: there is
    // nothing in it a reader could lose, and it is opened and dismissed many
    // times a session, so a discard prompt there is friction with no saved work
    // behind it.
    reason: 'quick-search palette: the field holds a transient query, not content',
  },
];

/**
 * The typed values in this unit, and nothing else. Reverting edits returns to
 * the clean state.
 *
 * Read from the fields rather than from FormData: FormData carries every control
 * in the form, including the sliders and checkboxes that persist as soon as they
 * move. Snapshotting those made a settings sheet look edited, which is the same
 * defect one layer down from the selector.
 */
export function editorFormSnapshot(unit) {
  return JSON.stringify(
    [...unit.querySelectorAll(TEXT_FIELD_SELECTOR)].map((el) => [
      el.id || el.name || el.type,
      el.value ?? el.textContent ?? '',
    ])
  );
}

/** True when this modal must close without asking, by name rather than by class. */
export function closesSilently(root) {
  return SILENT_CLOSE_MODALS.some(({ marker }) => {
    try {
      return Boolean(root.querySelector(marker));
    } catch {
      return false;
    }
  });
}

/**
 * The element the guard watches: the modal body, so a form-less panel with a
 * text field is covered too. Returns null when there is nothing to type into.
 */
function guardUnit(root) {
  const body = root.querySelector('.modal__body') || root;
  if (!body.querySelector(TEXT_FIELD_SELECTOR)) return null;
  return body;
}

/**
 * @returns {{ dispose: () => void, isDirty: () => boolean, requestClose: () => void }}
 */
export function installEditorDiscardGuard(root, { close, text }) {
  const unit = guardUnit(root);
  if (!unit || closesSilently(root)) {
    return { dispose: () => {}, isDirty: () => false, requestClose: () => close() };
  }
  const form = unit.querySelector('form') || unit;
  const initial = editorFormSnapshot(form);
  const panel = root.querySelector('[data-modal-panel]');
  const closeButton = root.querySelector('.modal__close');
  const originalLabel = panel?.getAttribute('aria-labelledby');
  let prompt = null;
  let focus = unit.querySelector('input,textarea,select');
  let scroll = 0;
  let selection = null;
  function remember(e) {
    if (unit.contains(e.target) && e.target.matches('input,textarea,select')) focus = e.target;
  }
  function keep() {
    if (!prompt) return;
    prompt.remove();
    prompt = null;
    form.hidden = false;
    if (closeButton) closeButton.hidden = false;
    if (originalLabel) panel?.setAttribute('aria-labelledby', originalLabel);
    else panel?.removeAttribute('aria-labelledby');
    focus?.focus({ preventScroll: true });
    if (selection && typeof focus?.setSelectionRange === 'function') {
      try {
        focus.setSelectionRange(...selection);
      } catch {
        /* non-text input */
      }
    }
    body().scrollTop = scroll;
  }
  const body = () => root.querySelector('.modal__body') || root;
  function ask() {
    if (prompt) return;
    scroll = body().scrollTop;
    selection =
      typeof focus?.selectionStart === 'number'
        ? [focus.selectionStart, focus.selectionEnd, focus.selectionDirection]
        : null;
    prompt = document.createElement('div');
    prompt.className = 'editor-discard';
    const message = document.createElement('h2');
    message.id = 'editor-discard-message';
    message.textContent = text.message;
    const buttons = document.createElement('div');
    buttons.className = 'editor-form__actions';
    const keepButton = document.createElement('button');
    keepButton.type = 'button';
    keepButton.className = 'btn btn--primary';
    keepButton.textContent = text.keep;
    const discardButton = document.createElement('button');
    discardButton.type = 'button';
    discardButton.className = 'btn btn--secondary';
    discardButton.textContent = text.discard;
    keepButton.addEventListener('click', keep);
    discardButton.addEventListener('click', close);
    buttons.append(keepButton, discardButton);
    prompt.append(message, buttons);
    form.hidden = true;
    if (closeButton) closeButton.hidden = true;
    body().append(prompt);
    panel?.setAttribute('aria-labelledby', message.id);
    keepButton.focus({ preventScroll: true });
    body().scrollTop = 0;
  }
  /**
   * Anything the reader typed that has not been committed.
   *
   * (v5.17.337, C123) This is the form against its opening snapshot, and nothing
   * else. An earlier draft also went quiet the moment a submit fired, so the
   * save handlers would not be asked about the thing they had just saved - but a
   * submit that FAILS is not a commit, and a handler that closes after a failed
   * save would then discard the text through the door built to protect it. The
   * caller that knows the save succeeded says so, with closeModal({ force: true }).
   */
  function isDirty() {
    return editorFormSnapshot(form) !== initial;
  }
  function click(e) {
    // Same rule as the app's click delegation, from one place: a backdrop click
    // only dismisses when the press started on the backdrop, or when no press
    // was seen at all, which is how assistive-technology activation arrives.
    const backdrop = e.target.matches('.modal-overlay') && isBackdropDismissal(e.target);
    if ((!backdrop && !e.target.closest('[data-action="modal-close"]')) || !root.contains(e.target))
      return;
    if (backdrop && prompt) {
      e.preventDefault();
      e.stopImmediatePropagation();
      keep();
      return;
    }
    if (!isDirty()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    ask();
  }
  function key(e) {
    if (e.key !== 'Escape' || !root.classList.contains('is-open')) return;
    if (!prompt && !isDirty()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (prompt) keep();
    else ask();
  }
  root.addEventListener('focusin', remember);
  root.addEventListener('click', click, true);
  document.addEventListener('keydown', key, true);
  return {
    dispose: () => {
      root.removeEventListener('focusin', remember);
      root.removeEventListener('click', click, true);
      document.removeEventListener('keydown', key, true);
    },
    isDirty,
    requestClose: () => {
      if (prompt) return keep();
      if (isDirty()) return ask();
      close();
    },
  };
}
