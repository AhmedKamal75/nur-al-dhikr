/**
 * components/modal.js
 * A single reusable modal/dialog host mounted once in index.html (#modal-root).
 * Views call openModal(html) to show contextual UI (card menu, collection
 * picker, confirmation dialogs, the editor form) without each owning its own
 * overlay/focus-trap logic.
 */

import { installEditorDiscardGuard } from './editorDiscardGuard.js';
import { t } from '../core/i18n.js';
import { store } from '../core/state.js';
import { icon } from '../core/icons.js';
import { showToast } from './toast.js';

let lastFocused = null;
let returnFocusSelector = null;
let trapHandler = null;
// (v5.2.75, UX-05) pending exit-teardown timer (animated close only).
let closeTimer = null;
let generation = 0;
let disposeContent = null;
let editorGuard = null;
const CLOSE_MS = 120;

const FOCUSABLE_SELECTOR =
  'input, button, select, textarea, a[href], [tabindex]:not([tabindex="-1"])';

/** Reduced motion via the in-app toggle or the OS setting. */
function reducedMotion() {
  try {
    if (document.documentElement?.getAttribute('data-reduce-motion') === 'true') return true;
    if (typeof window !== 'undefined' && window.matchMedia) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    }
  } catch {
    /* DOM unavailable — treat as instant */
  }
  return false;
}

export function openModal(
  innerHTML,
  { labelledBy = null, focusSelector = null, returnSelector = null, onDispose = null } = {}
) {
  editorGuard?.dispose();
  editorGuard = null;
  disposeContent?.();
  disposeContent = onDispose;
  returnFocusSelector = returnSelector;
  generation += 1;
  const root = document.getElementById('modal-root');
  // A re-open during the animated exit's ghost window cancels its
  // teardown — otherwise the timer below wipes the fresh content.
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
  const reopening = root.classList.contains('is-open');
  // (v4.2) two lifecycle fixes for modal-on-modal re-opens (settings panels
  // re-rendered from inside themselves, tajweed drills re-opening on every
  // word tap, bookmark folder switches…):
  //  1. Detach the previous trap BEFORE overwriting the reference — each
  //     re-open used to orphan a capture-phase keydown listener (and the
  //     whole detached modal subtree it closed over) on document, forever.
  //  2. Keep the ORIGINAL opener as the focus-restore target: capturing
  //     activeElement again mid-session grabbed an element about to be
  //     destroyed by the re-render, so the final Esc dumped keyboard/SR
  //     users on <body> instead of the button that opened the flow.
  if (trapHandler) {
    document.removeEventListener('keydown', trapHandler, true);
    trapHandler = null;
  }
  if (!reopening || !lastFocused || !document.contains(lastFocused)) {
    lastFocused = document.activeElement;
  }
  // Auto-label: when the caller doesn't pass labelledBy, fall back to the
  // first <h2 id> inside the body — the confirm/prompt builders always
  // render one. Dialogs used to open UNNAMED, so a screen reader announced
  // "dialog" and focused "Cancel" with no clue what was being confirmed.
  let label = labelledBy;
  if (!label) {
    const m = /<h2[^>]*\bid="([^"]+)"/.exec(innerHTML);
    if (m) label = m[1];
  }
  root.innerHTML = `
    <div class="modal-overlay" data-action="modal-close-overlay">
      <div class="modal" role="dialog" aria-modal="true" ${label ? `aria-labelledby="${label}"` : ''} data-modal-panel tabindex="-1">
        <button type="button" class="modal__close icon-btn" data-action="modal-close" aria-label="${t('common.close', store.getState().settings.language)}">${icon('close', { size: 18 })}</button>
        <div class="modal__body">${innerHTML}</div>
      </div>
    </div>`;
  root.classList.add('is-open');
  // Lock background scroll: on iOS a swipe on the overlay used to scroll
  // the page behind the sheet (.modal__body's overscroll-behavior only
  // contains scrolls that START inside the body).
  document.body.classList.add('modal-open');

  const panel = root.querySelector('[data-modal-panel]');
  // Prefer the first focusable element *inside the body* (the actual form/menu
  // content) over the close button, which sits outside .modal__body precisely
  // so it's never the default focus target.
  // (v5.2.75, UX-03) focusSelector overrides: re-opened surfaces (tafsir
  // tabs) keep focus on the activating control instead of snapping it off.
  let explicitTarget = null;
  if (focusSelector) {
    try {
      explicitTarget = root.querySelector(focusSelector);
    } catch {
      explicitTarget = null;
    }
  }
  const body = root.querySelector('.modal__body');
  const preferredTarget = explicitTarget || body?.querySelector(FOCUSABLE_SELECTOR);
  (preferredTarget || panel)?.focus({ preventScroll: true });

  const lang = store.getState().settings.language;
  editorGuard = installEditorDiscardGuard(root, {
    // The reader pressed Discard in the guard's own prompt: that is the one
    // close that must not ask again.
    close: () => closeModal({ force: true }),
    text: {
      message: t('editor.unsavedMessage', lang),
      keep: t('editor.keepEditing', lang),
      discard: t('editor.discardChanges', lang),
    },
  });

  document.addEventListener('keydown', onModalKeydown);
  trapHandler = (e) => trapFocus(e, panel);
  document.addEventListener('keydown', trapHandler, true);
}

/**
 * (v5.17.337, C123) Close the modal - unless something was typed and has not
 * been committed, in which case the guard asks first.
 *
 * Every handler that closes after a successful save is already quiet: the guard
 * treats a submit as the reader asking to commit. A caller that must close
 * regardless passes `{ force: true }` and says why, because a guard the code can
 * walk around is a guard that will be walked around.
 */
export function closeModal({ force = false } = {}) {
  if (editorGuard && !force && editorGuard.isDirty()) {
    editorGuard.requestClose();
    return;
  }
  editorGuard?.dispose();
  editorGuard = null;
  disposeContent?.();
  disposeContent = null;
  generation += 1;
  const root = document.getElementById('modal-root');
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
  // Restore the opener FIRST: focus must never wait on the exit ghost
  // below (and the leaving subtree is about to become inert anyway).
  document.body.classList.remove('modal-open');
  document.removeEventListener('keydown', onModalKeydown);
  if (trapHandler) {
    document.removeEventListener('keydown', trapHandler, true);
    trapHandler = null;
  }
  if (lastFocused && document.contains(lastFocused)) lastFocused.focus({ preventScroll: true });
  else if (returnFocusSelector)
    document.querySelector(returnFocusSelector)?.focus({ preventScroll: true });
  returnFocusSelector = null;
  const overlay = root.querySelector('.modal-overlay');
  if (!overlay || reducedMotion()) {
    root.classList.remove('is-open');
    root.innerHTML = '';
    return;
  }
  // (v5.2.75, UX-05) animated exit: the ghost fades/slides out over
  // CLOSE_MS while the app underneath is already interactive. A re-open
  // inside the window cancels this timer (see openModal).
  overlay.classList.add('is-leaving');
  closeTimer = setTimeout(() => {
    closeTimer = null;
    root.classList.remove('is-open');
    root.innerHTML = '';
  }, CLOSE_MS);
}

function onModalKeydown(e) {
  if (e.key === 'Escape') closeModal();
}

/**
 * Shared Tab/Shift+Tab cycling math for overlay containers (F-015).
 * The modal trap and the nav-drawer containment in app/events.js ran
 * two hand-rolled copies of these exact three branches; both now call
 * here with their own focusable lists (the modal filters invisible
 * elements, the drawer is a flat always-visible list — list-building
 * stays with the caller, cycling lives here exactly once).
 * Pure apart from the focus() calls: the active element arrives as a
 * parameter, so it is unit-testable without a DOM. Returns true when
 * the key was consumed.
 */
export function cycleTabFocus(e, container, focusables, active) {
  if (e.key !== 'Tab' || !container) return false;
  const items = Array.from(focusables || []);
  if (!items.length) return false;
  const first = items[0];
  const last = items[items.length - 1];
  if (e.shiftKey && active === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  } else if (!container.contains(active)) {
    // Focus somehow left the container (e.g. programmatic blur) — pull in.
    e.preventDefault();
    first.focus();
  } else {
    return false;
  }
  return true;
}

/** Keep Tab/Shift+Tab cycling within the modal panel while it's open. */
function trapFocus(e, panel) {
  if (e.key !== 'Tab' || !panel) return;
  const focusables = Array.from(panel.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null
  );
  cycleTabFocus(e, panel, focusables, document.activeElement);
}

export function isModalOpen() {
  return document.getElementById('modal-root')?.classList.contains('is-open');
}

export function getModalGeneration() {
  return generation;
}

/**
 * (v5.2.19) Open a modal whose content chunk loads on demand. Two gaps
 * it closes, both found in the v5.2.18 lazy wave's own wake:
 *  1. fire-and-forget `import().then(openModal)` chains (forms, the
 *     long-press quick sheet) had no rejection path — a failed chunk
 *     was an unhandled rejection and the tap silently did nothing, the
 *     exact class the events.js boundary was built to kill. Failures
 *     now toast through the same generic error copy.
 *  2. timer-deferred sheets (the 550ms long-press) could outlive their
 *     view: press, navigate away within the window, and the sheet for
 *     the abandoned surah opened over the new view (the v4.2
 *     search-debounce lesson). `viewGuard` drops those stale opens.
 * Resolves true when the modal opened, false otherwise. Never throws.
 */
export function openLazyModal(load, { labelledBy = null, viewGuard = null } = {}) {
  return Promise.resolve()
    .then(load)
    .then((html) => {
      if (typeof html !== 'string' || !html) return false;
      if (viewGuard && store.getState().activeView !== viewGuard) return false;
      openModal(html, { labelledBy });
      return true;
    })
    .catch((err) => {
      console.error('[modal] lazy sheet failed to load', err);
      try {
        const lang = store.getState().settings.language;
        showToast(t('common.error', lang), {
          assertive: true,
          actionLabel: t('common.retry', lang),
          onAction: () => {
            void openLazyModal(load, { labelledBy, viewGuard });
          },
        });
      } catch {
        /* toast needs a DOM — logging above is the floor */
      }
      return false;
    });
}
