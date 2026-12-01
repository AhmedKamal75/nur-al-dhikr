/**
 * app/persistRequest.js — (v5.17.207, C30 B) the one quiet persistent-storage
 * request. Everything this reader saves lives in the browser, and a browser
 * under storage pressure may evict best-effort origins. Asking
 * `navigator.storage.persist()` is the only lever the platform gives us.
 *
 * Rules (the user's, not ours to bend):
 *   - ask ONCE per device, ever: the settings flag `persistAsked` is stamped
 *     BEFORE the request, so a crash, a refusal or a reload never asks twice;
 *   - only after the reader has real content to lose (same floor and same
 *     count as the Home backup invitation);
 *   - silent on a grant and when the browser already persists; a toast only
 *     when the request is declined or the browser has no such request;
 *   - no server, no account, no notification, nothing touching Qur'an bytes.
 *
 * Lazy-imported from boot, deferred past first paint and the essentials batch.
 */
import { store, actions } from '../core/state.js';
import { t } from '../core/i18n.js';
import { showToast } from '../ui/toast.js';
import { backupContentCount } from '../views/backupSummary.js';
import { BACKUP_INVITE_MIN_ITEMS } from '../domain/homeInvitations.js';

/** Defer past first paint, the essentials batch and the reader's first tap. */
export const PERSIST_DEFER_MS = 20000;

/**
 * Decide and (maybe) ask. Returns what happened, for tests:
 * 'asked-before' | 'no-content' | 'unsupported' | 'already' | 'granted' | 'declined'.
 * Dependencies are injectable so the unit test drives every branch.
 */
export async function requestPersistenceOnce(deps = {}) {
  const getState = deps.getState || (() => store.getState());
  const storage = 'storage' in deps ? deps.storage : globalThis.navigator?.storage;
  const stamp =
    deps.stamp || (() => store.dispatch(actions.updateSettings({ persistAsked: true })));
  const notify = deps.notify || ((key, lang) => showToast(t(key, lang), { duration: 6000 }));

  const state = getState();
  if (state.settings?.persistAsked === true) return 'asked-before';
  if (backupContentCount(state) < BACKUP_INVITE_MIN_ITEMS) return 'no-content';

  const lang = state.settings?.language || 'en';
  // Stamp first: whatever happens next, this device is never asked again.
  stamp();
  try {
    if (!storage?.persist || !storage?.persisted) {
      notify('offline.persistenceUnsupported', lang);
      return 'unsupported';
    }
    if (await storage.persisted()) return 'already';
    if (await storage.persist()) return 'granted';
    notify('offline.persistenceDeclined', lang);
    return 'declined';
  } catch (err) {
    console.warn('[persist] request failed', err);
    notify('offline.persistenceDeclined', lang);
    return 'declined';
  }
}

/** Boot hook: wait for idle, then ask at most once. */
export function schedulePersistenceRequest() {
  if (store.getState().settings?.persistAsked === true) return 'asked-before';
  const idle = globalThis.requestIdleCallback;
  const go = () => void requestPersistenceOnce();
  setTimeout(() => {
    if (typeof idle === 'function') idle(go, { timeout: 5000 });
    else go();
  }, PERSIST_DEFER_MS);
  return 'scheduled';
}
