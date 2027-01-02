/**
 * app/surahPlaybackMirror.js — the surahPlayback → store mirror.
 *
 * Continuous recitation: the engine owns the audio; this mirrors its
 * progress into the store so every view (reader, Mushaf, player bar)
 * renders the moving highlight reactively. Extracted from boot.js
 * (v5.17.214, B77) so unit tests can drive the REAL wiring against the
 * fake audio driver — the replace-while-minimized regression needed the
 * engine's stop/start, not a re-typed copy.
 */

import { t } from '../core/i18n.js';
import { isKidsActive } from '../core/config.js';

export function wireSurahPlaybackMirror({
  surahPlayback,
  store,
  actions,
  mediaSession,
  gapTelemetry,
  showToast,
  afterChange = null,
}) {
  surahPlayback.onAyahChange((surah, ayah) => {
    // carry the live repeat budget too, so the recitation console's chip
    // renders from state rather than going stale between ayah changes
    const snap = surahPlayback.snapshot();
    // (v5.10.6) one dispatch for the whole advance: the card highlight
    // key rides WITH the session mirror, so each ayah costs exactly one
    // render instead of two back-to-back full rebuilds.
    const recitingKey = ayah != null && surah != null ? `${surah}:${ayah}` : null;
    // (v5.11.0 C) gap-telemetry dispatch stamp — the service no-ops
    // unless the user opted in, so this stays unconditional here.
    gapTelemetry.markDispatch(recitingKey);
    store.batch(() => {
      store.dispatch(
        actions.setSurahPlayback({
          active: ayah != null,
          surah,
          ayah,
          from: snap.from,
          repeat: snap.repeat,
          // (v5.2.0) echo mode + "your turn" pause ride the same mirror.
          listenRepeat: snap.listenRepeat === true,
          waiting: snap.waiting === true,
          // FIX (v5.2.1): the mirror used to drop total/end, so every
          // counter in the app ("1 / 0" in the player bar AND the
          // fullscreen glass bar) read zero. The engine owns them.
          total: snap.total,
          end: snap.end,
          // FIX: the mirror also dropped listen mode + voices, so enabling
          // continuous/compare then advancing one ayah silently lost them
          // (continuous "didn't work"; a reciter change never stuck).
          continuous: snap.continuous === true,
          reciterId: snap.reciterId,
          reciterIdB: snap.reciterIdB,
          compare: snap.compare === true,
          loop: snap.loop,
          speed: snap.speed,
          queue: snap.queue,
          qIndex: snap.qIndex,
          stopAt: snap.stopAt,
          paused: snap.paused === true,
        })
      );
      store.dispatch(actions.setRecitingAyah(recitingKey));
    });
    // (v5.17.214, B77) this mirror is the ONLY path a natural end takes:
    // ayah == null means the verse session is over, so no live audio
    // remains to be minimized and the pill flag resets — but ONLY when no
    // replacement session exists. start() stops the old session first,
    // which notifies (null, null) synchronously; clearing there would
    // un-minimize a pill whose audio never stopped. The engine creates
    // the replacement session synchronously inside start(), so a
    // microtask sees it and skips the clear. (Manual stops already clear
    // it in recite-stop; PLAYER_MIN_SET no-ops on an unchanged flag.)
    if (ayah == null) {
      queueMicrotask(() => {
        if (!surahPlayback.isActive()) store.dispatch(actions.playerMinSet(false));
      });
    }
    // Lock-screen / headset metadata follows the reciting ayah (cleared
    // when the session closes) — best-effort, silent where unsupported.
    if (ayah != null) {
      mediaSession.syncMetadata(
        mediaSession.verseMetadata({
          surah,
          ayah,
          total: snap.total,
          reciter: snap.reciterId,
          lang: store.getState().settings.language,
        })
      );
    } else {
      mediaSession.clearMetadata();
    }
    // Kids-mode plain count (v5.17.58, merged-plan item 11): a naturally
    // finished surah increments the heard total. The engine flags only
    // true play-throughs (manual stops never set it), and the flag is
    // single-read, so a finish can never double-count. No awards.
    const finished = surahPlayback.consumeLastFinish();
    if (finished != null && isKidsActive(store.getState())) {
      store.dispatch(actions.recordKidsHeard());
      showToast(t('kids.heardDone', store.getState().settings.language));
    }
    // (v5.17.220, C37) the engine has ONE ayah-change slot; the listening
    // stamp rides this callback instead of replacing it. Never breaks the mirror.
    if (afterChange) {
      try {
        afterChange(surah, ayah);
      } catch {
        /* a stamp failure must never break playback mirroring */
      }
    }
  });
}
