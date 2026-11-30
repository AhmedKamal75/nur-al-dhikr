/**
 * speech.js
 * Thin wrapper around window.speechSynthesis for the "Listen" action on
 * cards. Entirely best-effort: many platforms lack an Arabic voice, in
 * which case we fall back to reading the transliteration.
 *
 * (v5.17.193, C25) Listen honesty + a voice/rate preference:
 *  - the fallback is no longer silent. speakItem reports which mode it
 *    used through onMode, and every caller says so out loud;
 *  - the person's chosen voice (settings.voiceURI) and speed
 *    (settings.voiceRate) are read at USE time and the saved voice is
 *    validated against the live voice list — a voice uninstalled since
 *    the pick silently falls back to the first Arabic voice instead of
 *    leaving Listen dead;
 *  - (B60) "no Arabic voice" is never decided before the voice list has
 *    actually loaded. getVoices() is empty on several browsers until the
 *    async `voiceschanged` event, and deciding early read as "this device
 *    has no Arabic voice" on devices that do. speakItem waits (bounded)
 *    for the list, then decides once.
 *
 * Prefs arrive through configureSpeech() rather than an import of the
 * store: services stay store-free, and the value is read at use time so a
 * settings change never needs a re-sync.
 */
import { DEFAULT_SPEECH_RATE, SPEECH_RATES } from '../core/config.js';

// currentUtterance is intentionally never read back — some browsers
// (historically Chrome) garbage-collect a SpeechSynthesisUtterance mid-speech
// if nothing holds a strong reference to it, silently killing playback.
// eslint-disable-next-line no-unused-vars
let currentUtterance = null;
let currentItemId = null;

/** The preview line: the same dhikr already used as the typeface preview
 *  in Settings (no new content — one existing in-app string, reused). */
export const SPEECH_PREVIEW_TEXT = 'سُبْحَانَ اللهِ';
/** Sentinel item id for a preview, so one-voice arbitration can see it. */
export const SPEECH_PREVIEW_ID = 'speech-preview';

export function isSupported() {
  // typeof guard: pure render helpers may run under Node (tests, SSR-ish
  // prerender) where there is no window at all.
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/* ------------------------------------------------------------------ */
/* Preferences (read at use time)                                      */
/* ------------------------------------------------------------------ */

let getPrefs = () => ({ voiceURI: '', rate: DEFAULT_SPEECH_RATE });

/** Boot hands the service a reader for the live settings (never a copy). */
export function configureSpeech(fn) {
  if (typeof fn === 'function') getPrefs = fn;
}

function prefs() {
  let raw = null;
  try {
    raw = getPrefs();
  } catch {
    raw = null;
  }
  const p = raw && typeof raw === 'object' ? raw : {};
  const rate = Number(p.rate);
  return {
    voiceURI: typeof p.voiceURI === 'string' ? p.voiceURI : '',
    rate: SPEECH_RATES.includes(rate) ? rate : DEFAULT_SPEECH_RATE,
  };
}

/* ------------------------------------------------------------------ */
/* The live voice list (and B60: never decide before it loads)         */
/* ------------------------------------------------------------------ */

let voicesReady = false;
let deadlineArmed = false;
let changeListener = null;
// Bounded wait for the async list. Long enough for a slow platform to
// deliver `voiceschanged`, short enough that a device with no voices at
// all still gets an answer instead of a stuck "checking" state.
let voiceWaitMs = 1500;
const voiceWaiters = new Set();

/** Test seam: shrink the bounded wait so a test does not sleep 1.5s. */
export function setVoiceWaitMs(ms) {
  voiceWaitMs = Math.max(0, Number(ms) || 0);
}

/** Test seam: forget the learned voice list and any prefs source. */
export function resetSpeechForTests() {
  voicesReady = false;
  deadlineArmed = false;
  changeListener = null;
  voiceWaiters.clear();
  speechToken += 1;
  currentUtterance = null;
  currentItemId = null;
  voiceWaitMs = 1500;
  getPrefs = () => ({ voiceURI: '', rate: DEFAULT_SPEECH_RATE });
}

function flushVoiceWaiters() {
  const waiters = [...voiceWaiters];
  voiceWaiters.clear();
  for (const fn of waiters) fn();
}

/** The raw list, learning "the list has arrived" the moment it is non-empty. */
function rawVoices() {
  if (!isSupported()) return [];
  const list = window.speechSynthesis.getVoices() || [];
  if (list.length && !voicesReady) {
    voicesReady = true;
    flushVoiceWaiters();
  }
  return list;
}

export function isArabicVoice(v) {
  return String(v?.lang || '')
    .toLowerCase()
    .startsWith('ar');
}

/** Every installed Arabic voice, in the platform's own order. */
export function arabicVoiceList() {
  return rawVoices().filter(isArabicVoice);
}

/** Snapshot for the Settings row: ready (the list has loaded), counts. */
export function voicesState() {
  const all = rawVoices();
  const arabic = all.filter(isArabicVoice);
  return {
    supported: isSupported(),
    ready: voicesReady || !isSupported(),
    all: all.length,
    arabic: arabic.length,
  };
}

/**
 * The Arabic voice to speak with: the saved one when it is still
 * installed, else the first Arabic voice, else null (honest fallback).
 */
export function resolveArabicVoice() {
  const list = arabicVoiceList();
  if (!list.length) return null;
  const want = prefs().voiceURI;
  if (want) {
    const hit = list.find((v) => v.voiceURI === want);
    if (hit) return hit;
  }
  return list[0];
}

/**
 * (B60) Resolve once the platform has delivered a voice list, or after the
 * bounded wait. Resolves true when voices arrived, false on the timeout —
 * both are answers; neither is "no Arabic voice" on its own.
 */
export function awaitVoices() {
  if (!isSupported()) return Promise.resolve(false);
  if (rawVoices().length) return Promise.resolve(true);
  armVoiceDeadline();
  return new Promise((resolve) => {
    let settled = false;
    const done = (ready) => {
      if (settled) return;
      settled = true;
      voiceWaiters.delete(done);
      resolve(ready === true);
    };
    voiceWaiters.add(done);
  });
}

/**
 * The bounded wait, armed by boot as well as by a speak attempt: a device
 * whose list never arrives must not sit on "checking installed voices"
 * forever, so the deadline ends the waiting once and re-renders the row.
 */
function armVoiceDeadline() {
  if (deadlineArmed || voicesReady || !isSupported()) return;
  deadlineArmed = true;
  setTimeout(() => {
    deadlineArmed = false;
    if (voicesReady) return;
    voicesReady = true;
    flushVoiceWaiters();
    changeListener?.();
  }, voiceWaitMs);
}

/* ------------------------------------------------------------------ */
/* Speaking                                                            */
/* ------------------------------------------------------------------ */

// Generation token: cancel() fires the OLD utterance's onend/onerror
// asynchronously, which used to wipe the NEW session's id when two Listen
// taps raced (no button showed playing, second tap stacked a voice).
let speechToken = 0;

/**
 * Speak Arabic text if an Arabic voice is available, otherwise speak the
 * transliteration in the default voice.
 *
 * @returns {'unsupported'|'arabic'|'transliteration'|'pending'} the mode,
 *   or 'pending' when the voice list had not loaded yet (B60) — the mode
 *   then arrives through onMode, so a caller that only wants to report the
 *   fallback can ignore the return value and listen for onMode.
 */
export function speakItem(item, { onEnd, onMode, fallbackText } = {}) {
  if (!isSupported()) return 'unsupported';
  stop();

  const tok = ++speechToken;
  const decide = (voice) => {
    if (tok !== speechToken) return null;
    const mode = voice ? 'arabic' : 'transliteration';
    // fallbackText lets a caller with nothing honest to read in the default
    // voice (the preview) pass '' instead of having Arabic text pronounced
    // by an English voice.
    const text = voice
      ? item.arabic
      : fallbackText !== undefined
        ? fallbackText
        : item.transliteration || item.arabic;
    onMode?.(mode);
    if (!text) return mode;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = voice ? voice.lang || 'ar-SA' : 'en-US';
    if (voice) utter.voice = voice;
    utter.rate = prefs().rate;
    utter.onend = () => {
      if (tok !== speechToken) return; // stale utterance from a raced tap
      currentUtterance = null;
      currentItemId = null;
      onEnd?.();
    };
    utter.onerror = () => {
      if (tok !== speechToken) return;
      currentUtterance = null;
      currentItemId = null;
      onEnd?.();
    };
    currentUtterance = utter;
    currentItemId = item.id;
    window.speechSynthesis.speak(utter);
    return mode;
  };

  const voice = resolveArabicVoice();
  if (voice) return decide(voice);
  // The list has loaded (or the bounded wait already expired): an empty
  // Arabic list is now a real answer, not a premature one.
  if (voicesReady) return decide(null);
  // (B60) Not loaded yet — wait, then decide. Saying "no Arabic voice"
  // here is exactly the bug: the list is usually a beat behind boot.
  awaitVoices().then(() => decide(resolveArabicVoice()));
  return 'pending';
}

/** Preview the chosen voice and speed with one existing in-app dhikr. */
export function speakPreview(opts = {}) {
  // No Arabic voice means no honest preview: Arabic read by an English voice
  // is not the thing this control promises, so nothing is spoken.
  return speakItem(
    { id: SPEECH_PREVIEW_ID, arabic: SPEECH_PREVIEW_TEXT },
    { ...opts, fallbackText: '' }
  );
}

export function stop() {
  speechToken += 1; // invalidate any in-flight end/error callbacks first
  if (isSupported() && window.speechSynthesis.speaking) {
    window.speechSynthesis.cancel();
  }
  currentUtterance = null;
  currentItemId = null;
}

export function isSpeaking() {
  return isSupported() && window.speechSynthesis.speaking;
}

/** True only when the *given* item is the one currently being read aloud. */
export function isSpeakingItem(itemId) {
  return isSpeaking() && currentItemId === itemId;
}

/**
 * Voices load asynchronously on some browsers; call this once at boot to
 * warm the cache. `onChange` fires when the platform delivers the list, so
 * the Settings row can stop saying "checking" without a reload.
 */
export function warmVoices(onChange) {
  if (!isSupported()) return;
  changeListener = typeof onChange === 'function' ? onChange : null;
  const notify = () => {
    rawVoices();
    changeListener?.();
  };
  rawVoices();
  window.speechSynthesis.onvoiceschanged = notify;
  changeListener?.();
  // (B60) the same bounded wait a speak attempt uses: the Settings row must
  // stop saying "checking" even on a device that never delivers a list.
  armVoiceDeadline();
}
