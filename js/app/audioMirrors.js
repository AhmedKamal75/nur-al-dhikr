/**
 * app/audioMirrors.js — the surahPlayback wiring boot installs (v5.17.220).
 *
 * One place that connects the verse engine to the store: the progress
 * mirror and the listening stamp (which rides the mirror's afterChange
 * hook because the engine has a single ayah-change slot). Boot and the
 * tests both call this, so a removed hook fails a test instead of silently
 * dropping pause and ayah-change stamps in production.
 */
import { wireSurahPlaybackMirror } from './surahPlaybackMirror.js';
import { wireListeningStamp } from './listeningStamp.js';

export function wireAudioMirrors({
  surahPlayback,
  store,
  actions,
  mediaSession,
  gapTelemetry,
  showToast,
  doc,
  win,
  now,
}) {
  const listeningStamp = wireListeningStamp({ surahPlayback, store, actions, doc, win, now });
  wireSurahPlaybackMirror({
    surahPlayback,
    store,
    actions,
    mediaSession,
    gapTelemetry,
    showToast,
    afterChange: listeningStamp.ayahChanged,
  });
  return { listeningStamp };
}
