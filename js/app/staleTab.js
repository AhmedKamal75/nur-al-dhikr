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
    onReload: () => window.location.reload(),
    // Hiding the full line must not hide the fact that nothing is being
    // saved to the shared data: the compact line keeps saying it.
    onHide:
      view.mode === 'stale'
        ? () => {
            view = { mode: 'compact' };
            paint();
          }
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
  view = { mode: store.isPersistFailed() ? 'failed' : 'stale' };
  paint();
}

/** Storage is full: even the recovery copy is not landing. */
export function showStaleSaveFailed() {
  if (view && view.mode === 'recovery') return;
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
