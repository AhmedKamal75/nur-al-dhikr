import { createTickets } from '../domain/tickets.js';
/**
 * player.js
 * The full-surah audio engine behind the persistent player bar.
 *
 * One <audio> element for the whole app. Resolution order for a track:
 *   1. offline copy in the audio IndexedDB (works with zero network),
 *   2. the moshaf server URL (streaming).
 * The engine owns ALL audio-element events and patches the player bar's DOM
 * directly (time, seek range, buffering) via a registered patch callback —
 * never through the store, so a playing track never triggers view re-renders
 * or localStorage writes. Only coarse state changes (track, play/pause,
 * error) go through dispatched actions.
 */

import { getAudio as defaultGetAudio } from './audioStore.js';
import {
  registerSleepAdapter,
  armSleepFor,
  clearSleepFor,
  sleepSnapshotFor,
  sleepVolumeFor,
  tickSleepForTests,
} from './sleepTimerController.js';

let audioEl = null;
// (v5.12.0) element mute (M key / mute chip): the `muted` property, not
// volume — the sleep timer owns volume while armed and must never fight
// the mute. Re-applied in el() so track swaps keep it.
let mutedFlag = false;
let patchFn = null; // (info) => void — DOM patch callback
let endedHandler = null; // configured by app.js for repeat/autoplay logic
let errorFn = null; // notified when the element itself errors mid-stream
let stateFn = null; // notified on real play/pause/ended transitions
let restartFn = null; // the engine's restart, for a dead element (see toggle)
let currentObjectUrl = null;
let switching = false; // suppresses element→store sync while the CURRENT swap runs
let intendPlay = false; // we WANT playback — covers stalled loads where the
// element sits paused-but-loading with play() still pending
const playTickets = createTickets();
const resumeTickets = createTickets();
let audioFetcher = defaultGetAudio; // test seam (see setAudioFetcher)

function el() {
  if (!audioEl) {
    audioEl = new Audio();
    audioEl.preload = 'auto';
    try {
      audioEl.muted = mutedFlag;
    } catch {
      /* element defaults stand */
    }
  }
  return audioEl;
}

function releaseObjectUrl() {
  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
    currentObjectUrl = null;
  }
}

/* Next-track prefetch — gapless-lite (v5.2.67, item 23): one bounded slot.
 * The app warms the NEXT track's offline lookup while the current one
 * plays; play() consumes the slot on an exact key match and skips its own
 * IDB lookup, so ended→start loses the lookup latency. Streaming tracks
 * (no stored blob) resolve to nothing — play() assigns src directly, so
 * there is nothing to warm and the slot goes unconsumed. Prefetch URLs
 * are revoked on replace/stop/reset, never while live: a consumed URL
 * transfers to currentObjectUrl and rides the existing release path. */
let prefetchSlot = null; // { key, url, objectUrl } | null

function dropPrefetch() {
  if (prefetchSlot?.objectUrl) {
    try {
      URL.revokeObjectURL(prefetchSlot.objectUrl);
    } catch {
      /* accounting unavailable — the URL dies with the document */
    }
  }
  prefetchSlot = null;
}

/**
 * Warm the offline lookup for a track that will likely play next. Bounded
 * to one slot (a long surah blob is MBs — never a whole queue) and never
 * throws: a failed warm simply falls back to a fresh lookup at play().
 */
export function prefetchTrack(moshafId, surahNumber, url) {
  dropPrefetch();
  const s = Math.floor(Number(surahNumber));
  if (!moshafId || !Number.isFinite(s) || s < 1 || s > 114) return;
  const slot = (prefetchSlot = {
    key: `${moshafId}:${s}`,
    url: String(url || ''),
    objectUrl: null,
  });
  audioFetcher(moshafId, s).then(
    (blob) => {
      if (prefetchSlot !== slot || !blob) return;
      try {
        slot.objectUrl = URL.createObjectURL(blob);
      } catch {
        /* fall back to a fresh lookup at play() time */
      }
    },
    () => {}
  );
}

export function onPlayerPatch(fn) {
  patchFn = fn;
}
export function onTrackEnded(fn) {
  endedHandler = fn;
}
/** Called when the <audio> element itself errors (dead URL, mid-stream drop). */
export function onPlayerError(fn) {
  errorFn = fn;
}
/** Restart a track from the top through the engine. Registered by
 *  app/audioEngine.js, because a service cannot import app/ (that would
 *  cycle) and only the engine knows the moshaf + surah to restart. */
export function onRestartNeeded(fn) {
  restartFn = fn;
}
/** Called on real playing-state transitions of the element (not while
 *  switching tracks), so the store can never claim "playing" while the
 *  element is actually paused by the OS, headphones, a tab suspension… */
export function onPlayingStateChange(fn) {
  stateFn = fn;
}

function notifyState() {
  if (!stateFn || switching) return;
  const a = el();
  // (v5.17.225) An errored element is not playing. After a load or decode
  // failure the element keeps paused === false, so this used to report
  // "playing" right after the error handler had reverted the store and shown
  // "Playback failed": play()'s own unwind calls notifyState() once the
  // rejected play() settles, and flipped the store back to playing.
  stateFn(!a.paused && !a.ended && !a.error);
}

function emit() {
  if (!patchFn) return;
  const a = el();
  patchFn({
    // (v5.17.227) NOT the playing truth the store uses: notifyState() also
    // requires !a.error, and this does not. Today's only consumer (the bar's
    // time/buffer patch) ignores this field; do not read it as "playing".
    playing: !a.paused && !a.ended,
    currentTime: a.currentTime || 0,
    duration: Number.isFinite(a.duration) ? a.duration : 0,
    buffered: a.buffered?.length ? a.buffered.end(a.buffered.length - 1) : 0,
    rate: a.playbackRate,
    // Buffering = we intend to play but there is no future data yet — true
    // both while playing with an empty buffer AND while a stalled load
    // leaves the element paused with play() still pending.
    buffering: intendPlay && !a.ended && a.readyState < 3,
  });
}

function wireEventsOnce() {
  const a = el();
  if (a.__nurWired) return;
  a.__nurWired = true;
  if (a.__nurSeq == null) a.__nurSeq = playTickets.current();
  a.addEventListener('timeupdate', emit);
  a.addEventListener('durationchange', emit);
  a.addEventListener('progress', emit);
  a.addEventListener('play', () => {
    emit();
    notifyState();
  });
  a.addEventListener('pause', () => {
    emit();
    notifyState();
  });
  a.addEventListener('playing', emit);
  a.addEventListener('waiting', emit);
  a.addEventListener('canplay', emit);
  a.addEventListener('ended', () => {
    // Stale 'ended' from a superseded track must not trigger autoplay chains.
    if (!playTickets.isCurrent(a.__nurSeq)) return;
    intendPlay = false;
    emit();
    notifyState();
    endedHandler?.();
  });
  a.addEventListener('error', () => {
    console.error('[player] audio error', a.error?.code);
    if (!playTickets.isCurrent(a.__nurSeq)) return;
    intendPlay = false;
    emit();
    errorFn?.();
  });
}

/** Test seam: swap the offline-blob fetcher (mirrors surahPlayback's configureDriver). */
export function setAudioFetcher(fn) {
  if (fn) audioFetcher = fn;
}

/** Test-only: drop the singleton element + sequence so cases isolate. */
export function resetPlayerForTests() {
  try {
    audioEl?.pause?.();
  } catch {
    /* ignore */
  }
  releaseObjectUrl();
  dropPrefetch();
  audioEl = null;
  playTickets.mint();
  resumeTickets.mint();
  switching = false;
  intendPlay = false;
  mutedFlag = false;
  baseVolume = 1;
  audioFetcher = defaultGetAudio;
}

/**
 * Load and play a surah for a moshaf.
 * url: the network URL (string) — used only if no offline copy exists.
 * Resolves { offline, error } — error is true when playback could not
 * start (autoplay rejection / dead URL), so the caller can revert the
 * optimistic playing state and tell the person what happened instead of
 * showing a player bar that mimes playing forever.
 */
export async function play(moshafId, surahNumber, url) {
  wireEventsOnce();
  // (B1) single-flight guard: every entry invalidates pending predecessors.
  const ticket = playTickets.mint();
  resumeTickets.mint();
  releaseObjectUrl();
  // (v5.2.67) consume a prefetched next track on exact key match — its
  // IDB lookup already ran while the previous track played.
  const preKey = `${moshafId}:${Math.floor(Number(surahNumber))}`;
  const pre = prefetchSlot && prefetchSlot.key === preKey ? prefetchSlot : null;
  prefetchSlot = null;
  // Suppress element→store sync for THIS swap only; a stale exit must not
  // clear a newer swap's suppression (the old finally { switching = false } did).
  switching = true;
  const a = el();
  try {
    a.pause();
  } catch {
    /* element already paused */
  }
  // (F-001) declare play intent BEFORE the first await: a user pause()
  // during the offline lookup flips intendPlay back to false, and every
  // post-await checkpoint below honors it — the pause wins, silently.
  intendPlay = true;

  // Post-await unwind for a superseded or user-paused call: no src swap,
  // no blob URL, no ghost error. Clears THIS swap's suppression so the
  // pause propagates to the store exactly once.
  const unwindSilent = (offline) => {
    if (playTickets.isCurrent(ticket)) {
      switching = false;
      notifyState();
    }
    return { offline, error: false };
  };

  let offline = false;
  try {
    if (pre?.objectUrl) {
      // Warmed blob: no lookup, no new URL. The guard below cannot fail
      // (no await ran since entry) — the revoke is airtightness only.
      if (!playTickets.isCurrent(ticket) || !intendPlay) {
        try {
          URL.revokeObjectURL(pre.objectUrl);
        } catch {
          /* ignore */
        }
        return unwindSilent(false);
      }
      currentObjectUrl = pre.objectUrl;
      a.src = currentObjectUrl;
      offline = true;
    } else {
      const blob = await audioFetcher(moshafId, surahNumber);
      // Loser unwinds silently: no src swap, no blob URL, no ghost error.
      if (!playTickets.isCurrent(ticket) || !intendPlay) return unwindSilent(false);
      if (blob) {
        const objectUrl = URL.createObjectURL(blob);
        // Re-check after the sync URL creation: a swap may have landed while
        // we built the URL — revoke ours instead of leaking it (B1 leak).
        if (!playTickets.isCurrent(ticket) || !intendPlay) {
          URL.revokeObjectURL(objectUrl);
          return unwindSilent(false);
        }
        currentObjectUrl = objectUrl;
        a.src = currentObjectUrl;
        offline = true;
      } else {
        a.src = url;
      }
    }
    a.__nurSeq = ticket;
    a.playbackRate = a.playbackRate || 1;
    // An armed sleep timer survives track changes: enter at the curve
    // volume instead of blipping full-loud for a second.
    a.volume = sleepSnapshot().enabled ? sleepVolumeFor('player') : baseVolume;
    emit();
    try {
      await a.play();
    } catch (err) {
      // A superseded call's abort — or the user's own pause aborting a
      // pending play() — is expected, never a user-facing failure.
      if (!playTickets.isCurrent(ticket) || !intendPlay) return unwindSilent(offline);
      console.error('[player] play() rejected', err);
      intendPlay = false;
      emit();
      if (playTickets.isCurrent(ticket)) {
        switching = false;
        notifyState();
      }
      return { offline, error: true };
    }
    // Late-resolving winner check: B's IDB read beat A's, A's src swap
    // must not clobber B's newer track (B1 wrong-track) — and a pause
    // that landed while play() resolved must not be papered over.
    if (!playTickets.isCurrent(ticket) || !intendPlay) return unwindSilent(offline);
    if (playTickets.isCurrent(ticket)) {
      switching = false;
      notifyState();
    }
    return { offline, error: false };
  } catch (err) {
    // e.g. IndexedDB blew up mid-lookup — surface it, never swallow it,
    // unless we already lost the race (then stay silent for the winner).
    if (!playTickets.isCurrent(ticket)) return { offline: false, error: false };
    console.error('[player] track load failed', err);
    intendPlay = false;
    emit();
    if (playTickets.isCurrent(ticket)) {
      switching = false;
      notifyState();
    }
    return { offline, error: true };
  }
}

export function toggle() {
  const a = el();
  // (v5.17.227) A failed load leaves a DEAD element: error is set, no new src
  // is coming, so play() rejects for as long as that holds and pause() is a
  // no-op. The bar honestly reads stopped, the reader taps Play, and nothing
  // happened at all. Restart the track through the engine instead of poking
  // the dead element. Registered by audioEngine (a service cannot import app/).
  if (a.error && restartFn) {
    intendPlay = false;
    restartFn();
    return Promise.resolve(false);
  }
  if (a.paused) {
    intendPlay = true;
    const sourceTicket = playTickets.current();
    const resumeTicket = resumeTickets.mint();
    const current = () =>
      playTickets.isCurrent(sourceTicket) && resumeTickets.isCurrent(resumeTicket) && intendPlay;
    // (v5.12.0 hostile review) the handler used to dispatch playing:true
    // optimistically with no way to know a blocked play() failed — return
    // the outcome so the store reverts promptly instead of blipping a
    // false pause-icon until a later correction pass notices.
    return a.play().then(
      () => {
        if (!current()) return false;
        emit();
        notifyState();
        return true;
      },
      () => {
        if (!current()) return false;
        intendPlay = false;
        emit();
        notifyState();
        return false;
      }
    );
  }
  intendPlay = false;
  resumeTickets.mint();
  a.pause();
  emit();
  return Promise.resolve(false);
}

export function pause() {
  resumeTickets.mint();
  intendPlay = false;
  el().pause();
  emit();
}

export function seek(seconds) {
  const a = el();
  if (Number.isFinite(seconds)) {
    a.currentTime = Math.max(0, Math.min(seconds, a.duration || seconds));
  }
  emit();
}

/**
 * (v5.12.0) relative seek for the arrow keys: clamped into [0, duration]
 * (unknown duration clamps at 0 only — never NaN). Hostile deltas no-op.
 */
export function seekBy(delta) {
  const d = Number(delta);
  if (!Number.isFinite(d) || d === 0) return;
  const a = el();
  const cur = Number.isFinite(a.currentTime) ? a.currentTime : 0;
  const dur = a.duration;
  const next = cur + d;
  a.currentTime =
    Number.isFinite(dur) && dur > 0 ? Math.max(0, Math.min(next, dur)) : Math.max(0, next);
  emit();
}

/** Mute switch (element.muted — see the flag above for why not volume). */
export function setMuted(on) {
  mutedFlag = on === true;
  if (audioEl) {
    try {
      audioEl.muted = mutedFlag;
    } catch {
      /* element defaults stand */
    }
  }
  return mutedFlag;
}

export function isMuted() {
  return mutedFlag;
}

export function setRate(r) {
  const a = el();
  a.playbackRate = r;
  emit();
}

/** User loudness (0..1, default full) — the sleep timer owns the element
 *  while armed, so track starts and sleep clears fall back to this. */
let baseVolume = 1;

/** Direct volume (0..1) — the sleep timer owns it while armed. */
export function setVolume(v) {
  const a = el();
  baseVolume = Math.max(0, Math.min(1, Number(v) || 0));
  a.volume = baseVolume;
}

/** User loudness the engine falls back to (track starts, sleep clears). */
export function userVolume() {
  return baseVolume;
}

/** File playback keeps its existing absolute fade behavior. */
let sleepTickFn = null;
registerSleepAdapter('player', {
  apply: (v) => {
    el().volume = v;
  },
  restore: () => {
    el().volume = baseVolume;
  },
  expire: () => pause(),
  tick: () => sleepTickFn?.(),
});
export function armSleepTimer(minutes) {
  return armSleepFor('player', minutes);
}
export function clearSleepTimer() {
  const result = clearSleepFor('player');
  el().volume = baseVolume;
  return result;
}
export function sleepSnapshot() {
  return sleepSnapshotFor('player');
}
export function onSleepTick(fn) {
  sleepTickFn = typeof fn === 'function' ? fn : null;
}
export function _sleepTickForTests() {
  tickSleepForTests();
}

export function stop() {
  playTickets.mint(); // outstanding awaits become no-ops; stale ended/error ignored
  resumeTickets.mint();
  const a = el();
  intendPlay = false;
  switching = false;
  a.pause();
  a.removeAttribute('src');
  a.load();
  a.__nurSeq = playTickets.current();
  releaseObjectUrl();
  dropPrefetch();
  // (v5.2.67) an armed timer must not duck the NEXT track's entry volume —
  // only player-close used to clear it, so any other stop leaked the fade.
  clearSleepTimer();
  emit();
}

export function currentSrc() {
  return el().currentSrc || '';
}

/** Live duration (0 when unknown) — used by the seek change handler. */
export function duration() {
  const d = el().duration;
  return Number.isFinite(d) ? d : 0;
}
