/**
 * app/staleTab.js — (v5.17.226, C41) controller for the cross-tab strip.
 *
 * Holds the one current view of the strip (which shape, which recovery copy)
 * so it can be repainted when the reader switches language, and so the
 * discard dialog's confirm step acts on the copy the banner was showing
 * rather than on "whatever is newest" at click time.
 *
 * The strip itself is ui/staleBanner.js (pure markup + a mount point); this
 * module owns the store calls and the words shown afterwards.
 */
import { rt } from './rt.js';
import { store } from '../core/state.js';
import { t } from '../core/i18n.js';
import { buildConfirm } from '../ui/menus.js';
import { closeModal, openModal } from '../ui/modal.js';
import { mountStaleBanner, removeStaleBanner } from '../ui/staleBanner.js';
import { showToast } from '../ui/toast.js';

/** null | { mode: 'stale'|'compact'|'failed'|'future' } | { mode: 'recovery', id } */
let view = null;

const lang = () => store.getState().settings.language;

function paint() {
  if (!view) {
    removeStaleBanner();
    return;
  }
  const l = lang();
  if (view.mode === 'recovery') {
    const copies = store.recoveryCopies();
    const copy = copies.find((c) => c.id === view.id) || copies[0];
    if (!copy) {
      view = null;
      removeStaleBanner();
      return;
    }
    view = { mode: 'recovery', id: copy.id };
    mountStaleBanner({
      mode: 'recovery',
      lang: l,
      more: Math.max(0, copies.length - 1),
      onRestore: () => restoreCopy(copy.id),
      onDiscard: () => askDiscard(copy.id),
    });
    return;
  }
  mountStaleBanner({
    mode: view.mode,
    lang: l,
    copyKept: store.storageFault?.copyKept !== false,
    // (v5.17.239, B127) the future line's only action is to get the newer
    // build onto this device, so it goes through the update path; a plain
    // reload lands on the same strip, which makes the button a gesture.
    onReload: view.mode === 'future' ? () => reloadIntoUpdate() : () => window.location.reload(),
    // Hiding the full line must not hide the fact that nothing is being
    // saved to the shared data: the compact line keeps saying it. The parse
    // line is the exception: it is dismissible outright, because it describes
    // something that already happened.
    onHide:
      view.mode === 'stale'
        ? () => {
            view = { mode: 'compact' };
            paint();
          }
        : view.mode === 'parse'
          ? () => hideStaleBanner()
          : null,
  });
}

function restoreCopy(id) {
  const { restored, replaced, saved, reason } = store.restoreRecovery(id);
  const lang = store.getState().settings.language;
  let key = 'stale.restored';
  if (!restored) key = reason === 'keep-failed' ? 'stale.restoreBlocked' : 'stale.restoreFailed';
  else if (saved === false) key = 'stale.restoredNotSaved';
  else if (replaced) key = 'stale.restoredReplaced';
  showToast(t(key, lang), { duration: 6000, assertive: !restored });
  nextRecoveryNotice();
}

/**
 * This tab is behind another tab's write. If writes are failing, the honest
 * shape is 'failed' (nothing is saved anywhere), not the line that promises
 * a separate copy — the failure can arrive before this call, and vice versa.
 */
export function showStale() {
  // (v5.17.239, B127) the future line outranks every other shape, so a stale
  // notice arriving after it must not replace it: "another tab wrote" is a
  // smaller fact than "this build cannot read what is on disk".
  if (view && view.mode === 'future') return;
  view = { mode: store.isPersistFailed() ? 'failed' : 'stale' };
  paint();
}

/** Storage is full: even the recovery copy is not landing. */
export function showStaleSaveFailed() {
  if (view && (view.mode === 'recovery' || view.mode === 'future')) return;
  view = { mode: 'failed' };
  paint();
}

/**
 * (v5.17.239, B127) the disk holds a snapshot from a newer version of the app,
 * so this tab is read-only.
 *
 * Outranks every other shape: a stale tab's copy, a full disk and a recovery
 * offer all describe problems this tab can act on, and this one it cannot.
 * Called once at boot, after hydrate has recorded the fault.
 */
export function showStorageFault() {
  view = { mode: 'future' };
  paint();
}

/**
 * (v5.17.239, B127) the saved bytes would not parse, so the app started fresh
 * with a copy kept. Dismissible and persistent rather than a toast: the reader
 * has just lost what the app was showing him, and a line that disappears on its
 * own is not a way to tell him that.
 */
export function showStorageParseNotice() {
  view = { mode: 'parse' };
  paint();
}

/** Take the strip down for good (a reset means there is nothing left to explain). */
export function hideStaleBanner() {
  view = null;
  removeStaleBanner();
}

/**
 * (v5.17.239, B127) the future line's Reload: get the newer build onto this
 * device, then reload into it. A worker already waiting takes control at once;
 * otherwise ask the registration to look, and if nothing is waiting say so
 * rather than reload into the same strip.
 */
const UPDATE_WAIT_MS = 4000;

async function reloadIntoUpdate() {
  const l = lang();
  const reg = rt.swRegistration;
  const skipInto = (worker) => {
    try {
      // sw.js listens for the BARE STRING (`event.data === 'SKIP_WAITING'`);
      // an object falls through every branch of that listener, so the worker
      // never skips and this button becomes a plain reload, four seconds late.
      // updatePrompt.js posts the string for the same reason.
      worker.postMessage('SKIP_WAITING');
    } catch {
      window.location.reload();
      return;
    }
    let handedOver = false;
    try {
      navigator.serviceWorker.addEventListener(
        'controllerchange',
        () => {
          handedOver = true;
          window.location.reload();
        },
        { once: true }
      );
    } catch {
      /* no controller events here: the timeout below says so instead */
    }
    // No blind reload: if the worker is slow, reloading into the old controller
    // lands on this same strip and explains nothing. Say it instead.
    setTimeout(() => {
      if (!handedOver) showToast(t('stale.futureUpdatePending', l), { duration: 8000 });
    }, UPDATE_WAIT_MS);
  };
  if (reg?.waiting) {
    skipInto(reg.waiting);
    return;
  }
  try {
    await reg?.update?.();
  } catch {
    /* offline or no registration: the honest answer is the one below */
  }
  if (reg?.waiting) {
    skipInto(reg.waiting);
    return;
  }
  showToast(t('stale.futureNoUpdate', l), { duration: 8000 });
}

/**
 * Offer the newest copy first, one at a time.
 *
 * A stale, compact or failed line outranks a recovery offer: those say that
 * work here is not being saved, and that warning must not be replaced by a
 * "restore them?" prompt. Boot calls this right after wiring the cross-tab
 * listener, and a foreign write that landed during boot has already put the
 * stale line up — clearing it there was how a stale tab could end up with no
 * strip at all.
 */
export function nextRecoveryNotice() {
  if (view && view.mode !== 'recovery') return;
  const copies = store.recoveryCopies();
  if (!copies.length) {
    view = null;
    removeStaleBanner();
    return;
  }
  view = { mode: 'recovery', id: copies[0].id };
  paint();
}

/** Repaint in the reader's current language (the strip can outlive a switch). */
export function refreshStaleBanner() {
  if (view) paint();
}

/** Ask before deleting the only copy of the reader's work. */
export function askDiscard(id) {
  openModal(
    buildConfirm({
      message: t('stale.discardConfirm', lang()),
      confirmAction: 'stale-discard-confirmed',
      confirmData: { id },
      lang: lang(),
    })
  );
}

/** The confirmed discard (wired from the app's delegated click handler). */
export function discardConfirmed(id) {
  closeModal();
  store.discardRecovery(id);
  showToast(t('stale.discarded', store.getState().settings.language));
  nextRecoveryNotice();
}
