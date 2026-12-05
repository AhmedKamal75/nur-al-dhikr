/**
 * app/updatePrompt.js — (v5.17.224, C40) the "new version is ready" toast.
 *
 * Extracted from triggers.js so the real offer is testable. The waiting
 * worker is asked which version it carries (it answers on a MessageChannel,
 * entirely on-device); the toast then names that version and points at the
 * What's new section in About. No reply in time (an older worker that does
 * not answer) falls back to the plain sentence. It is the only proactive
 * touch: a toast the reader can ignore, never a modal.
 */
import { t } from '../core/i18n.js';

const VERSION_WAIT_MS = 1500;

/** 'nur-al-dhikr-v5.17.224' -> '5.17.224' (null for anything else). */
export function versionFromCacheName(name) {
  const m = /-v(\d+\.\d+\.\d+)$/.exec(String(name || ''));
  return m ? m[1] : null;
}

/** Ask a worker for its version; resolves null on no/odd reply or timeout. */
export function askWorkerVersion(
  worker,
  { timeoutMs = VERSION_WAIT_MS, createChannel = () => new MessageChannel() } = {}
) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(v);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    try {
      const channel = createChannel();
      channel.port1.onmessage = (event) => finish(versionFromCacheName(event.data?.version));
      worker.postMessage({ type: 'GET_VERSION' }, [channel.port2]);
    } catch {
      finish(null);
    }
  });
}

/** The toast sentence: names the version when known, else the plain line. */
export function updatePromptText(version, lang) {
  return version ? t('update.availableVersion', lang, { v: version }) : t('update.available', lang);
}

/**
 * Offer the refresh. `deps` are injected for tests: showToast, getLang,
 * reload, win (for the controllerchange listener), setTimer.
 */
export async function offerUpdate(worker, deps) {
  const { showToast, getLang, reload, win, setTimer = setTimeout } = deps;
  const version = await askWorkerVersion(worker);
  showToast(updatePromptText(version, getLang()), {
    duration: 0, // no auto-dismiss: an update notice should stay tappable
    actionLabel: t('update.refresh', getLang()),
    onAction: () => {
      win.addEventListener('controllerchange', () => reload(), { once: true });
      worker.postMessage('SKIP_WAITING');
      // Belt-and-braces: if controllerchange never fires, still reload.
      setTimer(() => reload(), 4000);
    },
  });
}
