/**
 * app/persistRequest.js — (v5.17.207, C30 B) the one quiet persistent-storage
 * request. Everything a reader saves lives in the browser, and a browser under
 * storage pressure may evict best-effort origins. navigator.storage.persist()
 * is the only lever the platform gives us, so the app pulls it exactly once.
 *
 * Design:
 *   - once per device: the settings flag `persistAsked` is stamped BEFORE the
 *     request, so a crash, a refusal or a reload can never ask a second time;
 *   - only when there is real content to lose (same count and floor as the
 *     Home backup invitation);
 *   - silent on a grant and when the browser already persists; a toast only
 *     when the request is declined or the browser has no such request;
 *   - no server, no account, no notification, nothing touching Qur'an bytes.
 *
 * boot.js imports this module lazily, at fire time, after a 20s idle wait.
 */
import { store, actions } from '../core/state.js';
import { t } from '../core/i18n.js';
import { showToast } from '../ui/toast.js';
import { backupContentCount } from '../views/backupSummary.js';
import { BACKUP_INVITE_MIN_ITEMS } from '../domain/homeInvitations.js';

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
