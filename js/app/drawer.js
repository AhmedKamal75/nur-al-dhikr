/**
 * app/drawer.js — the mobile "More" drawer: open/close with focus
 * management and Tab containment.
 */

import { rt } from './rt.js';
import { t } from '../core/i18n.js';
import { closeLiveDatabases } from '../core/idb/openDB.js';
import { closeAudioStoreForReset } from '../services/audioStore.js';

/** The state storage key (mirrors core/storage.js — read directly here
 * because this path runs precisely when the rest of the app may not). */
const STATE_KEY = 'nurAlDhikr:v2:state';

/** Best-effort language for the last-resort screen: read the persisted
 * setting directly; English if nothing readable exists. */
function errorScreenLang() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return JSON.parse(raw)?.settings?.language === 'ar' ? 'ar' : 'en';
  } catch {
    /* unreadable state — English fallback */
  }
  return 'en';
}

/* ------------------------------------------------------------------ */

function syncNavTrigger(open) {
  const button = document.querySelector('.topbar__menu');
  if (button) button.setAttribute('aria-expanded', open ? 'true' : 'false');
}

/* (v5.17.311) Close instrument.

   Three reds have now ended the same way: the drawer was open, the test asserted
   it, and a moment later the sheet was gone. None of them could say who closed
   it - the failing assertion reads `hidden` seconds later and the trace shows no
   input in between.

   `closeNavDrawer` is the only writer of the body class, so every real close is
   recorded here with its caller and a timestamp, and the drawer's e2e spec
   asserts the buffer is still empty at the point it asserts the drawer is open.
   A red then names the caller instead of the symptom.

   It answers the other half too: if the drawer is ever hidden with an empty
   buffer, the class was never removed and something else is doing the hiding,
   which is a different bug and worth knowing. */
function recordDrawerClose(reason) {
  try {
    // Resolved on every call, not captured once: a test that clears the log
    // replaces or empties the array, and a captured reference would then be
    // writing somewhere nobody reads.
    const log = (globalThis.__drawerCloses = Array.isArray(globalThis.__drawerCloses)
      ? globalThis.__drawerCloses
      : []);
    const stack = String(new Error().stack || '')
      .split('\n')
      .slice(2, 5)
      .map((line) => line.trim())
      .join(' <- ');
    log.push({ at: Math.round(performance.now()), reason, stack });
    if (log.length > 20) log.shift();
  } catch {
    /* an instrument must never be the thing that breaks the drawer */
  }
}

export function openNavDrawer() {
  const active = document.activeElement;
  rt.navDrawerOpener = active && typeof active.focus === 'function' ? active : null;
  document.body.classList.add('nav-drawer-open');
  syncNavTrigger(true);
  // Move focus into the sheet so keyboard/SR users land inside it, not on
  // the covered page behind the overlay.
  requestAnimationFrame(() => {
    const closeBtn = document.querySelector('.nav-drawer [data-action="nav-drawer-close"]');
    closeBtn?.focus();
  });
}

export function closeNavDrawer() {
  if (!document.body.classList.contains('nav-drawer-open')) return;
  recordDrawerClose('closeNavDrawer');
  document.body.classList.remove('nav-drawer-open');
  syncNavTrigger(false);
  rt.navDrawerOpener?.focus();
  rt.navDrawerOpener = null;
}

/**
 * Renders directly to #main, bypassing renderer.js/views entirely, since
 * those are exactly what might be throwing. This is the last line of
 * defense: whatever broke, the user always gets a legible message and a
 * working way out, never a silent blank screen.
 */
export function renderErrorScreen(err) {
  console.error('[app] Unrecoverable render error:', err);
  // Headless (node) callers have no DOM — the log above is the whole
  // signal; never let this last-resort handler itself throw.
  if (typeof document === 'undefined') return;
  const lang = errorScreenLang();
  const main = document.getElementById('main') || document.body;
  main.innerHTML = `
    <div class="error-screen" lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
      <p class="error-screen__icon" aria-hidden="true">\u26A0\uFE0F</p>
      <h1 class="error-screen__title">${t('error.screen.title', lang)}</h1>
      <p class="error-screen__body">${t('error.screen.body', lang)}</p>
      <div class="error-screen__actions">
        <button id="error-reload-btn" class="error-screen__button error-screen__button--primary" type="button">${t('error.screen.reload', lang)}</button>
        <button id="error-reset-btn" class="error-screen__button error-screen__button--danger" type="button">${t('error.screen.reset', lang)}</button>
      </div>
    </div>`;
  document
    .getElementById('error-reload-btn')
    ?.addEventListener('click', () => window.location.reload());
  document.getElementById('error-reset-btn')?.addEventListener('click', async () => {
    await wipeAppDataForReset();
    window.location.hash = '';
    window.location.reload();
  });
}

/**
 * (v5.2.75, BUG-11) the error screen's last-resort reset matches its
 * label: app state, the rolling auto-backup, the notification day-dedup
 * keys, and the app's custom-content, audio-cache, and backup-handle IDB
 * databases — not just the state key.
 * Best-effort everywhere (this runs when the rest of the app may be
 * broken); the reload afterwards is the guarantee. Keys are mirrored as
 * literals — see core/storage.js, services/backup.js, services/
 * notifications.js — so this path never depends on the modules that may
 * be throwing. Exported for tests; resolves { localRemoved, idbDeleted }.
 */
export async function wipeAppDataForReset() {
  const localRemoved = [];
  for (const key of [
    STATE_KEY, // core/storage.js STORAGE_KEY
    // (2027-01-02) THE READER-FACING ASSURANCE RESTS ON THIS LINE. The reset
    // confirmation says "ولا توجد نسخة أخرى يمكن الرجوع إليها بعد المحو" -
    // no other copy exists to come back to. This key is the rolling auto-backup,
    // and it is what makes that sentence true. If the wipe ever stops removing
    // it, the sentence becomes a false promise to someone who has just lost
    // everything: change the string in the same commit, or keep the removal.
    'nur-al-dhikr-auto-backup', // services/backup.js AUTO_BACKUP_KEY
    'nurAlDhikr:v2:notifDayFired', // services/notifications.js day-dedup
    'nur.gapTelemetry.v1',
    'nur-moshaf-availability-v1',
  ]) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(key);
        localRemoved.push(key);
      }
    } catch {
      /* storage already broken — the reload still lands clean */
    }
  }
  const idbDeleted = [];
  const idbBlocked = [];
  // (v5.17.226, C41) recovery copies are per tab (`<key>:recovery:<id>` plus
  // an index). A reset means reset: none may survive to be offered back on
  // the next boot as "work from another tab".
  try {
    if (typeof localStorage !== 'undefined') {
      const stale = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        // (v5.17.239, B127) the fault slot holds the exact bytes this build
        // could not read. A reset means reset: it goes with the rest, which is
        // why the future state's confirmation names what it destroys.
        if (
          key &&
          (key.startsWith(`${STATE_KEY}:recovery`) || key.startsWith(`${STATE_KEY}:future`))
        )
          stale.push(key);
      }
      for (const key of stale) {
        localStorage.removeItem(key);
        localRemoved.push(key);
      }
    }
  } catch {
    /* the reload below is still the guarantee */
  }
  try {
    await closeLiveDatabases();
    await closeAudioStoreForReset();
  } catch {
    /* an unavailable connection must not prevent the deletion attempt */
  }
  try {
    if (typeof indexedDB !== 'undefined' && typeof indexedDB.deleteDatabase === 'function') {
      const names = ['nurAlDhikrDB', 'nurAlDhikrAudio', 'nur-al-dhikr', 'nur-alerts'];
      const results = await Promise.all(
        names.map(
          (name) =>
            new Promise((resolve) => {
              let done = false;
              let blocked = false;
              let timer = null;
              const finish = (status) => {
                if (done) return;
                done = true;
                if (timer) clearTimeout(timer);
                resolve({ name, status });
              };
              try {
                const req = indexedDB.deleteDatabase(name);
                req.onsuccess = () => finish('deleted');
                req.onerror = () => finish('failed');
                req.onblocked = () => {
                  blocked = true;
                };
                timer = setTimeout(() => finish(blocked ? 'blocked' : 'timeout'), 1500);
              } catch {
                finish('failed');
              }
            })
        )
      );
      idbDeleted.push(...results.filter((r) => r.status === 'deleted').map((r) => r.name));
      idbBlocked.push(...results.filter((r) => r.status === 'blocked').map((r) => r.name));
    }
  } catch {
    /* IDB already broken — nothing to wipe */
  }
  const cacheStore = globalThis.caches;
  const cacheDeleted = [];
  if (cacheStore?.keys && cacheStore?.delete) {
    try {
      const names = await cacheStore.keys();
      await Promise.all(
        names
          .filter((name) => name.endsWith('-data'))
          .map(async (name) => {
            if (await cacheStore.delete(name)) cacheDeleted.push(name);
          })
      );
    } catch {
      /* Cache storage already broken — state reset still stands */
    }
  }
  const result = { localRemoved, idbDeleted };
  if (idbBlocked.length) result.idbBlocked = idbBlocked;
  if (cacheDeleted.length) result.cacheDeleted = cacheDeleted;
  return result;
}
