/**
 * services/reciterAudition.js — (v5.17.191, C21) audition a reciter
 * before choosing: one fixed short sample (Surah 112 from the reciter's
 * own server, via the catalog's surahUrl) played once, streaming-only.
 *
 * Deliberately NOT the full-surah session (services/player.js,
 * app/audioEngine.js startAudioPlay): no queue, no repeat, no docked
 * player-bar state, no lock-screen metadata, NO IndexedDB caching —
 * the sample streams (`preload = 'none'`) and is never stored, never
 * marks a download, never touches settings.reciter, never writes
 * history or statistics. One shared element: starting a second sample
 * stops the first (one at a time), and the one-voice arbiter
 * (audioEngine.claimSpeaker) owns every cross-engine stop — the
 * 'audition' voice is registered there, so any other playback silences
 * the sample exactly like it silences a dhikr clip.
 *
 * Same host-independence as services/dhikrAudio.js: AudioImpl is
 * injectable so node tests can drive the driver with a fake.
 */

let el = null;
let currentId = null;
let endHandler = null;
let errorHandler = null;

function detach(element) {
  if (endHandler) element.removeEventListener('ended', endHandler);
  if (errorHandler) element.removeEventListener('error', errorHandler);
  endHandler = null;
  errorHandler = null;
}

/**
 * Play one sample once. Returns 'started' or 'unsupported' (no Audio in
 * this host — the caller renders "sample unavailable" either way it
 * cannot start). onEnd fires with the finished id on natural completion;
 * onError fires with an Error on load/play failure (dead server, offline,
 * CORS-blocked — the media element gives no finer distinction, and the
 * honest label is the same for all of them).
 */
export function playAudition(
  { id, url },
  { AudioImpl = typeof Audio !== 'undefined' ? Audio : null, onEnd, onError } = {}
) {
  if (!AudioImpl) {
    onError?.(new Error('audio-unsupported'));
    return 'unsupported';
  }
  stopAudition();

  const element = new AudioImpl();
  // Streaming-only: never preload, never hand the bytes to audioStore.
  try {
    element.preload = 'none';
  } catch {
    /* a minimal fake may not take props — harmless */
  }
  currentId = id != null ? String(id) : null;
  endHandler = () => {
    const finished = currentId;
    stopAudition();
    if (finished != null) onEnd?.(finished);
  };
  errorHandler = () => {
    const failed = currentId;
    stopAudition();
    if (failed != null) onError?.(new Error('audio-error'));
  };
  element.addEventListener('ended', endHandler);
  element.addEventListener('error', errorHandler);
  try {
    element.src = url;
  } catch {
    /* setting src on a fake must not throw past us */
  }
  el = element;
  let played = null;
  try {
    played = element.play();
  } catch {
    played = null;
  }
  // Autoplay rejection (or any synchronous play failure) is a failure,
  // not a hang: report it so the caller marks the sample unavailable.
  if (played && typeof played.catch === 'function') {
    played.catch(() => {
      // Only this generation's failure: a second play() in between
      // already detached our listeners via stopAudition.
      if (el === element) {
        const failed = currentId;
        stopAudition();
        if (failed != null) onError?.(new Error('play-rejected'));
      }
    });
  }
  return 'started';
}

/** Stop any in-flight sample and clear its identity. Idempotent. */
export function stopAudition() {
  if (el) {
    detach(el);
    try {
      el.pause();
    } catch {
      /* already stopped / fake — harmless */
    }
    try {
      el.removeAttribute('src');
    } catch {
      /* minimal fakes may lack attributes — harmless */
    }
    el = null;
  }
  currentId = null;
}

/** The moshaf id whose sample is in flight, or null. */
export function auditioningId() {
  return currentId;
}

/** Test seam: drop the element between files that share the process. */
export function resetAuditionForTests() {
  stopAudition();
}
