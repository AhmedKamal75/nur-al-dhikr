/**
 * app/listeningStamp.js — stamps where verse-by-verse listening stopped
 * (v5.17.220, C37).
 *
 * One bounded record in state.lastPosition.listening, written on pause, on
 * an ayah/track change, and when the page hides (visibilitychange to hidden
 * or pagehide). The ayah-change stamp is throttled (the engine advances every
 * few seconds); pause and hide always stamp, then flush the debounced persist
 * the same way the app's pagehide net does, because localStorage writes
 * finish reliably there. Local-only: nothing is sent anywhere. It never
 * starts, resumes or touches playback.
 *
 * Extracted from boot.js so unit tests drive the REAL wiring against the
 * fake audio driver.
 */

export const STAMP_THROTTLE_MS = 5000;

export function wireListeningStamp({
  surahPlayback,
  store,
  actions,
  doc = typeof document !== 'undefined' ? document : null,
  win = typeof window !== 'undefined' ? window : null,
  now = () => Date.now(),
}) {
  let lastStampAt = 0;
  let lastSurah = null;
  let wasPaused = false;
  let lastKey = '';

  const stamp = (force) => {
    const snap = surahPlayback.snapshot();
    if (!snap.active || snap.ayah == null || snap.surah == null) return false;
    const t = now();
    const key = `${snap.surah}:${snap.ayah}`;
    // A new ayah inside the throttle window waits for the next change; a
    // new surah, a pause and a hide are never delayed.
    if (!force && key !== lastKey && t - lastStampAt < STAMP_THROTTLE_MS) return false;
    store.dispatch(
      actions.setListeningPosition({
        surah: snap.surah,
        from: Math.min(snap.from || 1, snap.ayah),
        ayah: snap.ayah,
        positionSec: surahPlayback.positionSec(),
        updatedAt: t,
      })
    );
    lastStampAt = t;
    lastKey = key;
    return true;
  };

  const flush = () => {
    try {
      store.flushPersist();
    } catch {
      /* a failed flush must never break the rest of the pagehide chain */
    }
  };

  /** Called by the surahPlayback mirror on every ayah change (and pause/resume). */
  const ayahChanged = (surah, ayah) => {
    if (ayah == null) return; // session over: the last stamp stands
    const snap = surahPlayback.snapshot();
    const paused = snap.paused === true;
    const pauseEdge = paused && !wasPaused;
    const surahEdge = surah !== lastSurah;
    wasPaused = paused;
    lastSurah = surah;
    stamp(pauseEdge || surahEdge);
  };

  const hide = () => {
    if (stamp(true)) flush();
  };
  doc?.addEventListener('visibilitychange', () => {
    if (doc.visibilityState === 'hidden') hide();
  });
  win?.addEventListener('pagehide', hide);
  return { stamp, hide, ayahChanged };
}
