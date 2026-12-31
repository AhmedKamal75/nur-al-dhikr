/**
 * app/handlers — feature-scoped controller modules. Each exports a
 * partial click-handler map (pure (dataset, element, event) functions);
 * app/events.js merges them into the single delegation table.
 */

import { searchReciters } from '../../services/audioCatalog.js';
import { rt } from '../../app/rt.js';
import {
  downloadOne,
  startAudioPlay,
  stopReciterAudition,
  toggleAudioMute,
  toggleReciterAudition,
  claimSpeaker,
} from '../audioEngine.js';
import { fetchJSON } from '../net.js';
import { MUSHAF_META_URL, QURAN_META_URL, VIEWS } from '../../core/config.js';
import { QURAN_RECITER_IDS } from '../../core/config/quran.js';
import { globalAyahNumber } from '../../services/mushaf.js';
import { go } from '../../core/router.js';
import { t } from '../../core/i18n.js';
import { actions, store } from '../../core/state.js';
import { formatCountdown } from '../../domain/ramadan.js';
import { seekValueText } from '../../domain/spokenTime.js';
import { cycleRepeatMode } from '../../domain/audioQueue.js';
import { batchEligibility, emptyBatchKey } from '../../domain/audioBatch.js';
import { buildConfirm, buildTextPrompt } from '../../ui/menus.js';
import { closeModal, openModal } from '../../ui/modal.js';
import { showToast } from '../../ui/toast.js';
import * as audioStore from '../../services/audioStore.js';
import {
  isSurahMissing,
  markSurahMissing,
  missingSurahs,
} from '../../services/moshafAvailability.js';
import * as mediaSession from '../../services/mediaSession.js';
import * as player from '../../services/player.js';
import { SLEEP_TIMER_CHOICES, nextSleepRung } from '../../domain/sleepTimer.js';
import * as surahPlayback from '../../services/surahPlayback.js';
import { surahCount, fileCount, minuteCount, verseCount, digits } from '../../core/i18n/plural.js';

/**
 * (v5.12.0) File-engine sleep setter shared by the cycle chip (which
 * walks the ladder first) and the Audio-view select (direct pick).
 * null = off. One store/engine sync + one toast, never a partial write.
 */
function applyFileSleep(next, lang) {
  if (next == null) {
    player.clearSleepTimer();
    store.dispatch(
      actions.setAudioPlayer({ sleepEnabled: false, sleepMinutes: null, sleepLabel: '' })
    );
    showToast(t('audio.sleepOff', lang));
    return;
  }
  const armed = player.armSleepTimer(next);
  store.dispatch(
    actions.setAudioPlayer({
      sleepEnabled: true,
      sleepMinutes: armed.minutes,
      sleepLabel: armed.label,
    })
  );
  showToast(t('audio.sleepArmed', lang, { n: minuteCount(next, lang) }));
}

let catalogExpansion = 0;
async function expandCatalog(all) {
  const token = ++catalogExpansion;
  const query = store.getState().audioManager.query;
  do {
    const state = store.getState();
    if (
      token !== catalogExpansion ||
      state.activeView !== VIEWS.AUDIO ||
      state.audioManager.query !== query
    )
      return;
    const total = searchReciters(query, state.settings.customReciters || []).length;
    const count = Math.min(total, (state.audioManager.visibleCount || 60) + 60);
    const y = window.scrollY;
    store.dispatch(actions.expandAudioCatalog(count));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    window.scrollTo(0, y);
    if (!all || count >= total) return;
  } while (true);
}

export const clickHandlers = {
  'audio-catalog-more': () => expandCatalog(false),
  'audio-catalog-all': () => expandCatalog(true),
  'audio-select-moshaf': (ds) => {
    // (v5.17.191, C21) choosing a voice ends its audition — the sample's
    // whole purpose was the choice.
    stopReciterAudition();
    store.dispatch(actions.setAudioPrefs({ moshafId: ds.id }));
  },

  // (v5.17.191, C21) audition a reciter before choosing: one fixed short
  // sample (Surah 112 from that reciter's own server) on the shared
  // audition element, one at a time through the one-voice arbiter.
  'audio-audition-toggle': async (ds) => {
    if (!ds.id) return;
    await toggleReciterAudition(ds.id);
  },

  // Command-palette pick: select the voice AND land on the Audio view so
  // the choice is visible (a bare select would close the palette onto
  // whatever view was behind it with no feedback).
  'audio-pick-moshaf': (ds) => {
    stopReciterAudition();
    if (ds.id) store.dispatch(actions.setAudioPrefs({ moshafId: ds.id }));
    go(VIEWS.AUDIO, {});
  },

  'audio-download-surah': async (ds) => {
    const lang = store.getState().settings.language;
    const surah = parseInt(ds.surah, 10);
    const key = audioStore.audioKey(ds.moshaf, surah);
    if (store.getState().audioDownloading[key]) return; // already in flight
    // Known absent from this server: say so without spending the fetch.
    if (isSurahMissing(ds.moshaf, surah)) {
      showToast(t('audio.surahUnavailable', lang), { assertive: true });
      return;
    }
    store.dispatch(actions.markAudioDownloadStart(key));
    showToast(t('audio.downloading', lang));
    // v4.1: try/finally — a throw between Start/End used to wedge
    // audioDownloading[key] true forever, dead-ending the button.
    let res;
    try {
      res = await downloadOne(ds.moshaf, surah);
    } finally {
      store.dispatch(actions.markAudioDownloadEnd(key));
    }
    // FIX (review A5/B6): say how it ended — silence after "Downloading…"
    // left people guessing whether 2MB landed. A 404 is learned
    // availability, reported honestly instead of as a generic failure.
    if (!res.ok && res.error === 'missing') markSurahMissing(ds.moshaf, surah);
    if (res.ok) {
      showToast(t('audio.downloadDone', lang));
    } else if (res.error === 'missing') {
      showToast(t('audio.surahUnavailable', lang), { assertive: true });
    } else {
      showToast(t('audio.downloadFailed', lang), {
        assertive: true,
        actionLabel: t('common.retry', lang),
        onAction: () => {
          void clickHandlers['audio-download-surah'](ds);
        },
      });
    }
  },

  'audio-delete-surah': async (ds) => {
    await audioStore.deleteAudio(ds.moshaf, parseInt(ds.surah, 10));
    store.dispatch(
      actions.markAudioDownload(audioStore.audioKey(ds.moshaf, parseInt(ds.surah, 10)), 0, true)
    );
  },

  // (v5.2.61) verse packs: per-surah ayah audio for one voice. Sequential
  // (ayah files are ~100KB; politeness beats a pool here), existing files
  // skipped, status cached incrementally at the end, honest toasts.
  'verse-pack-download': async (ds) => {
    const state = store.getState();
    const lang = state.settings.language;
    const voice = QURAN_RECITER_IDS.has(ds.voice) ? ds.voice : null;
    const surah = Math.floor(Number(ds.surah));
    if (!voice || !Number.isFinite(surah) || surah < 1 || surah > 114) return;
    const key = `verse:${voice}:${surah}`;
    if (store.getState().audioDownloading[key]) return; // already in flight
    const { ensureQuranMeta } = await import('../lazyData.js');
    await ensureQuranMeta();
    const meta = store.getState().quran.meta?.surahs;
    const total = Math.floor(Number(meta?.find((s) => Number(s.number) === surah)?.ayahCount)) || 0;
    if (!total) {
      showToast(t('audio.downloadFailed', lang), { assertive: true });
      return;
    }
    const have = new Set(await audioStore.listVerseAyahs(voice));
    const base = (globalAyahNumber(meta, surah, 1) ?? 1) - 1;
    const missing = [];
    for (let a = 1; a <= total; a += 1) {
      if (!have.has(base + a)) missing.push({ ayah: a, globalN: base + a });
    }
    if (!missing.length) {
      store.dispatch(actions.setVersePackStatus({ voice, surah, done: total, total }));
      showToast(t('audio.allDone', lang));
      return;
    }
    store.dispatch(actions.markAudioDownloadStart(key));
    showToast(t('audio.downloading', lang));
    let saved = 0;
    let failed = 0;
    let evicted = 0;
    try {
      for (const { ayah, globalN } of missing) {
        // (v5.10.2) download-ordered candidates: the CORS-open EveryAyah
        // mirror leads because fetch() to the primary CDN fails CORS
        // (net::ERR_FAILED on every ayah) while <audio> streaming is fine.
        const res = await audioStore.downloadVerseFile(
          voice,
          globalN,
          surahPlayback.verseDownloadCandidates(voice, surah, ayah, globalN)
        );
        if (res.ok) {
          saved += 1;
          evicted += Array.isArray(res.evicted) ? res.evicted.length : 0;
        } else failed += 1;
      }
    } finally {
      store.dispatch(actions.markAudioDownloadEnd(key));
    }
    const done = total - (missing.length - saved);
    store.dispatch(actions.setVersePackStatus({ voice, surah, done, total }));
    if (evicted) {
      rt.lastVerseStatusVoice = null;
      store.dispatch(actions.tickerNudge());
    }
    if (evicted)
      showToast(
        t('audio.evictedWarning', lang, {
          n: fileCount(evicted, lang, { grammaticalCase: 'gen' }),
        }),
        { assertive: true }
      );
    if (failed && !saved) {
      showToast(t('audio.downloadFailed', lang), {
        assertive: true,
        actionLabel: t('common.retry', lang),
        onAction: () => {
          void clickHandlers['verse-pack-download'](ds);
        },
      });
    } else if (failed)
      showToast(
        t('audio.versePackDone', lang, {
          n: verseCount(done, lang, { grammaticalCase: 'gen' }),
          m: digits(total, lang),
        })
      );
    else showToast(t('audio.downloadDone', lang));
  },

  'verse-pack-delete': async (ds) => {
    const voice = QURAN_RECITER_IDS.has(ds.voice) ? ds.voice : null;
    const surah = Math.floor(Number(ds.surah));
    if (!voice || !Number.isFinite(surah) || surah < 1 || surah > 114) return;
    const meta = store.getState().quran.meta?.surahs;
    const total = Math.floor(Number(meta?.find((s) => Number(s.number) === surah)?.ayahCount)) || 0;
    const base = (globalAyahNumber(meta, surah, 1) ?? 1) - 1;
    for (let a = 1; a <= total; a += 1) {
      await audioStore.deleteVerseAudio(voice, base + a);
    }
    store.dispatch(actions.setVersePackStatus({ voice, surah, done: 0, total }));
  },

  'audio-download-all': async (ds) => {
    const state = store.getState();
    const lang = state.settings.language;
    rt.batchCancelled = false;
    // (C68) Recomputed at tap time from the same rule the button was labelled
    // with: the queue can empty between render and tap, and the two ways it can
    // be empty are different facts. The number on the button is a snapshot, not
    // a promise, so this is the authority for what actually queues.
    const batch = batchEligibility({
      downloads: state.audioDownloads,
      moshafId: ds.moshaf,
      isUnavailable: (n) => isSurahMissing(ds.moshaf, n),
    });
    const missing = batch.eligible;
    const skippedKnown = missingSurahs(ds.moshaf).filter(
      (n) => !state.audioDownloads[`${ds.moshaf}:${n}`]
    ).length;
    let skippedNew = 0;
    if (!missing.length) {
      showToast(t(emptyBatchKey(batch.allDownloaded), lang));
      return;
    }
    // (v4.2) the batch is now CANCELLABLE: the view re-renders with the
    // Download All button flipped to "Stop" while this runs (ephemeral
    // audioManager.batchRunning flag). The old cancel check read a flag
    // nothing ever set — dead code since v3.x, so a mobile-data user
    // starting a 114-file (~1–2GB) batch had NO stop affordance.
    store.dispatch(actions.setAudioBatchRunning(true));
    showToast(
      t('audio.batchStarted', lang, {
        n: surahCount(missing.length, lang, { grammaticalCase: 'gen' }),
      })
    );
    // (NF03-RESUME) persist the pending list BEFORE work starts; rewrite
    // it as files land so a reload/crash/quit leaves a resume prompt.
    // A stale prompt from an older batch is cleared first via the empty
    // completion below when nothing remains.
    await audioStore.saveBatchQueue(ds.moshaf, missing);
    store.dispatch(actions.setAudioBatchResume(null));
    let ok = 0;
    let quotaHit = false;
    const evictedKeys = [];
    try {
      // (v4.3) 3-wide download pool: the batch used to run strictly
      // sequentially, so one slow CDN response stalled the whole 114-file
      // (~1–2GB) queue. Three parallel transfers cut wall time ~2–3× while
      // staying polite to mobile data. Stop/quota flags are checked before
      // each NEW file starts; files already saved stay saved.
      const queue = [...missing];
      const persistRemaining = () => {
        // Crash-safe: the surviving workers' shifts already happened, so
        // the snapshot is the true remainder. Fire-and-forget by design —
        // persistence must never stall the pool.
        audioStore.saveBatchQueue(ds.moshaf, queue);
      };
      const worker = async () => {
        while (queue.length && !rt.batchCancelled && !quotaHit) {
          const n = queue.shift();
          const fileKey = audioStore.audioKey(ds.moshaf, n);
          if (store.getState().audioDownloading[fileKey]) {
            persistRemaining();
            continue;
          }
          store.dispatch(actions.markAudioDownloadStart(fileKey));
          let res;
          try {
            res = await downloadOne(ds.moshaf, n);
          } finally {
            store.dispatch(actions.markAudioDownloadEnd(fileKey));
          }
          if (res.ok) {
            ok += 1;
            if (Array.isArray(res.evicted)) evictedKeys.push(...res.evicted);
          } else if (res.error === 'quota') quotaHit = true;
          else if (res.error === 'missing') {
            const before = missingSurahs(ds.moshaf).length;
            markSurahMissing(ds.moshaf, n);
            if (missingSurahs(ds.moshaf).length > before) skippedNew += 1;
          }
          // Finished (saved or permanently classified): it is no longer
          // pending. Quota-stopped items stay queued for an explicit resume.
          if (res.ok || res.error === 'missing') persistRemaining();
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      if (quotaHit) showToast(t('audio.quota', lang), { assertive: true });
      // Fully drained (not cancelled, not quota-stopped): nothing left to
      // resume — drop the record so no stale prompt survives.
      if (!queue.length && !rt.batchCancelled && !quotaHit) {
        await audioStore.clearBatchQueue(ds.moshaf);
      }
    } finally {
      const cancelled = rt.batchCancelled;
      rt.batchCancelled = false;
      store.dispatch(actions.setAudioBatchRunning(false));
      const skipped = skippedKnown + skippedNew;
      showToast(
        cancelled
          ? t('audio.batchCancelled', lang, { n: surahCount(ok, lang, { grammaticalCase: 'gen' }) })
          : skipped > 0
            ? t('audio.batchDoneSkipped', lang, {
                n: surahCount(ok, lang, { grammaticalCase: 'gen' }),
                m: skipped,
              })
            : t('audio.batchDone', lang, { n: surahCount(ok, lang, { grammaticalCase: 'gen' }) })
      );
      if (evictedKeys.length) {
        for (const key of new Set(evictedKeys)) {
          store.dispatch(actions.markAudioDownload(key, 0, true));
        }
        rt.lastVerseStatusVoice = null;
        showToast(
          t('audio.evictedWarning', lang, {
            n: fileCount(new Set(evictedKeys).size, lang, { grammaticalCase: 'gen' }),
          }),
          {
            assertive: true,
          }
        );
      }
    }
  },

  // (v4.2) the Stop affordance for a running batch: the loop above checks
  // the flag before every file, so cancellation is instant and everything
  // already saved stays saved.
  'audio-batch-stop': () => {
    rt.batchCancelled = true;
  },

  // (NF03-RESUME) dismiss an interrupted batch: forget the pending queue
  // (stopping is separate — a stopped batch stays resumable until this).
  'audio-batch-dismiss': async (ds) => {
    if (ds?.moshaf) await audioStore.clearBatchQueue(ds.moshaf);
    store.dispatch(actions.setAudioBatchResume(null));
  },

  'audio-delete-moshaf': async (ds) => {
    const n = await audioStore.deleteMoshafAudio(ds.moshaf);
    // (NF03-RESUME) wiping the files also drops its queue record — there
    // is nothing left to resume.
    await audioStore.clearBatchQueue(ds.moshaf);
    // (v4.3) one batched mutation instead of 114 dispatches: every dispatch
    // used to notify subscribers (a full re-render of the 114-cell download
    // grid) AND schedule a persist — a one-gesture delete cost >100
    // synchronous re-renders of jank on mid-range phones.
    store.batch(() => {
      for (let s = 1; s <= 114; s += 1) {
        store.dispatch(actions.markAudioDownload(audioStore.audioKey(ds.moshaf, s), 0, true));
      }
      if (store.getState().audioManager.batchResume?.moshaf === ds.moshaf) {
        store.dispatch(actions.setAudioBatchResume(null));
      }
    });
    const lang = store.getState().settings.language;
    showToast(t('audio.deleted', lang, { n: fileCount(n, lang, { grammaticalCase: 'gen' }) }));
  },

  'audio-remove-custom': (ds) => {
    // (v5.2.67) deleting the voice that is playing stops the element too —
    // the reducer clears the store shape, but only the engine owns sound.
    const p = store.getState().player;
    if (p?.moshafId === ds.id) player.stop();
    // (v5.17.214, B77) the reducer nulls player.moshafId for the removed
    // voice; with no live audio the minimized mirror must reset, exactly
    // like player-close — a surviving "minimized" would open the NEXT
    // session as a pill.
    if (p?.moshafId === ds.id) store.dispatch(actions.playerMinSet(false));
    store.dispatch(actions.removeCustomReciter(ds.id));
  },

  'quran-play-surah': async (ds) => {
    const state = store.getState();
    const surah = parseInt(ds.surah, 10);
    // (UX-7) the tile serves the ONE session: a verse session holding
    // this surah owns the tap (pause/resume in place) whichever engine
    // the glyph came from — no more "which engine will wake" guessing.
    const sp = state.surahPlayback;
    if (sp?.active && Number(sp.surah) === surah) {
      const paused = sp.paused === true;
      store.dispatch(
        actions.setSurahPlayback(paused ? surahPlayback.resume() : surahPlayback.pause())
      );
      return;
    }
    const p = state.player;
    // If this exact track is playing → pause; if paused on it → resume;
    // otherwise start it. Moshaf resolution (incl. loading the lazily
    // fetched catalog) lives inside startAudioPlay — review A1.
    if (p?.moshafId && p.surah === surah) {
      if (p.playing) {
        player.pause();
        store.dispatch(actions.setAudioPlayer({ playing: false }));
      } else {
        // (v5.12.0 hostile review) optimistic-revert, same as player-toggle.
        const outcome = player.toggle();
        store.dispatch(actions.setAudioPlayer({ playing: true }));
        if (outcome && typeof outcome.then === 'function') {
          outcome.then((playing) => {
            if (playing !== true) store.dispatch(actions.setAudioPlayer({ playing: false }));
          });
        }
      }
      return;
    }
    surahPlayback.stop();
    // (v5.10.5) playback-mode pref: fresh taps follow it — 'ayah' starts
    // the verse engine (highlight follow, repeat, compare, echo), 'surah'
    // the continuous file (zero gaps, 312 voices). Toggles on an ACTIVE
    // session above never yank it; study actions always use ayah mode.
    if (store.getState().settings.reciteMode === 'ayah') {
      const { startVerseSurah } = await import('./quranAudio.js');
      await startVerseSurah(surah, {});
      return;
    }
    startAudioPlay(state.settings.audio.moshafId, surah);
  },

  'audio-play-moshaf': (ds) => {
    startAudioPlay(ds.moshaf, 1);
  },

  /* ---------------- Recitation queues (playlists) ---------------- */

  'playlist-create': () => {
    const lang = store.getState().settings.language;
    openModal(
      buildTextPrompt({
        title: t('playlist.createTitle', lang),
        placeholder: t('playlist.namePh', lang),
        confirmAction: 'submit-new-playlist',
        lang,
      }),
      { labelledBy: 'modal-title-prompt' }
    );
  },

  'playlist-delete': (ds) => {
    if (!ds.id) return;
    const lang = store.getState().settings.language;
    openModal(
      buildConfirm({
        message: t('playlist.deleteConfirm', lang),
        confirmAction: 'playlist-delete-confirmed',
        confirmData: { id: ds.id },
        lang,
      })
    );
  },

  'playlist-delete-confirmed': (ds) => {
    if (!ds.id) return;
    closeModal();
    store.dispatch(actions.deletePlaylist(ds.id));
    showToast(t('playlist.deleted', store.getState().settings.language));
  },

  // (v5.2.75, UP-11) rename wires the long-present PLAYLIST_RENAME path
  // (same prompt pattern as playlist-create, prefilled).
  'playlist-rename': (ds) => {
    if (!ds.id) return;
    const st = store.getState();
    const pl = (st.playlists || []).find((p) => p.id === ds.id);
    if (!pl) return;
    openModal(
      buildTextPrompt({
        title: t('playlist.renameTitle', st.settings.language),
        placeholder: t('playlist.namePh', st.settings.language),
        value: pl.name || '',
        confirmAction: 'submit-rename-playlist',
        confirmData: { id: ds.id },
        lang: st.settings.language,
      }),
      { labelledBy: 'modal-title-prompt' }
    );
  },

  // Play a queue in order through the verse engine (first resolvable item
  // starts; the rest follow via the engine's queue advance). Empty or
  // fully-unresolvable queues say so instead of failing silently.
  'playlist-play': async (ds) => {
    if (!ds.id) return;
    const lang = store.getState().settings.language;
    const pl = (store.getState().playlists || []).find((p) => p.id === ds.id);
    if (!pl || !pl.items.length) {
      showToast(t('playlist.empty', lang));
      return;
    }
    // Toggle: tapping play on the queue that is already running stops it.
    {
      const st = store.getState();
      const q = st.surahPlayback?.queue;
      if (
        st.surahPlayback?.active &&
        Array.isArray(q) &&
        surahPlayback.queueSignature(q) === surahPlayback.queueSignature(pl.items)
      ) {
        surahPlayback.stop();
        mediaSession.clearMetadata();
        return;
      }
    }
    let state = store.getState();
    try {
      if (!state.quran.meta) {
        store.dispatch(actions.setQuranMeta(await fetchJSON(QURAN_META_URL)));
        state = store.getState();
      }
      // (2026-12-31) THE INDEX AND ITS LINE GRID HAVE ONE DOOR. Fetching the index here set the meta
      // without the grid, and ensureMushafMeta's early return then never fetched it: the mushaf drew
      // skeleton bars over the Qur'an for the rest of the session.
      if (!state.mushaf.meta || !state.mushaf.lines) {
        const { ensureMushafMeta } = await import('../lazyData.js');
        await ensureMushafMeta();
        state = store.getState();
      }
      const idx = pl.items.findIndex(
        (it, i) => surahPlayback.resolveQueueItem(pl.items, i, state.quran.meta.surahs) != null
      );
      if (idx < 0) {
        showToast(t('playlist.unresolvable', lang), { assertive: true });
        return;
      }
      const r = surahPlayback.resolveQueueItem(pl.items, idx, state.quran.meta.surahs);
      // (v5.2.67, generalised v5.17.43) one voice: the full-surah track
      // yields paused and docked rather than sounding under the queue. This
      // handled the player only — a dhikr clip or TTS played under it.
      claimSpeaker('verse');
      surahPlayback.start({
        surah: r.surah,
        from: r.from,
        to: r.end,
        total: r.total,
        reciterId: state.settings.reciter,
        reciterIdB: state.settings.reciterB,
        compare: state.settings.reciterCompare === true,
        surahsMeta: state.quran.meta.surahs,
        repeat: state.settings.audio?.ayahRepeat,
        loop: 1,
        speed: state.settings.audio?.verseRate ?? 1,
        baseVolume: state.settings.audio?.verseVolume ?? 1,
        queue: pl.items,
        qIndex: idx,
      });
      closeModal();
    } catch (err) {
      console.error('[playlist] failed to start', err);
      const retryLang = store.getState().settings.language;
      showToast(t('audio.reciteStartFailed', retryLang), {
        assertive: true,
        actionLabel: t('common.retry', retryLang),
        onAction: () => {
          void clickHandlers['playlist-play'](ds);
        },
      });
    }
  },

  'playlist-remove-item': (ds) => {
    if (!ds.id || ds.index == null) return;
    store.dispatch(actions.removePlaylistItem(ds.id, parseInt(ds.index, 10)));
  },

  // (v5.2.75, UP-11) reorder one range up/down inside its queue.
  'playlist-move-item': (ds) => {
    if (!ds.id || ds.index == null) return;
    store.dispatch(actions.movePlaylistItem(ds.id, parseInt(ds.index, 10), Number(ds.dir)));
  },

  // Save the range picker's current from/to into an existing queue.
  // NOTE: the dispatcher calls handlers as (dataset, event, element) —
  // the element is the THIRD arg; reading .closest off the second used to
  // silently no-op the whole save path (no toast, no error, empty queues).
  'playlist-save-range': (ds, _e, el) => {
    const lang = store.getState().settings.language;
    const form = el?.closest?.('form');
    const fd = form ? new FormData(form) : null;
    const saved = resolveRangeSave(ds, {
      surah: form?.dataset.surah,
      from: fd?.get('from'),
      to: fd?.get('to'),
      playlist: fd?.get('playlist'),
    });
    if (!saved) return;
    store.dispatch(
      actions.addPlaylistItem(saved.id, { surah: saved.surah, from: saved.from, to: saved.to })
    );
    closeModal();
    showToast(t('playlist.addedRange', lang));
  },

  /* ---------------- Player bar ---------------- */

  // (v5.12.0) minimize/restore the player bar (both engines): pure chrome
  // toggle — audio keeps playing, position is untouched.
  'player-min-toggle': () => {
    store.dispatch(actions.playerMinToggle());
  },

  // (v5.12.0) element mute (M key / mute chips, both engines): the ui
  // flag mirrors the rendered chips, the engines own the elements.
  'audio-mute-toggle': () => {
    store.dispatch(actions.audioMutedSet(toggleAudioMute()));
  },

  'player-toggle': () => {
    const p = store.getState().player;
    if (!p?.moshafId) return;
    if (p.playing) {
      player.pause();
      store.dispatch(actions.setAudioPlayer({ playing: false }));
    } else {
      // (v5.12.0 hostile review) optimistic playing:true, but the toggle
      // outcome promise reverts it on a blocked play() — no false icon.
      const outcome = player.toggle();
      store.dispatch(actions.setAudioPlayer({ playing: true }));
      if (outcome && typeof outcome.then === 'function') {
        outcome.then((playing) => {
          if (playing !== true) store.dispatch(actions.setAudioPlayer({ playing: false }));
        });
      }
    }
  },

  'player-close': () => {
    player.stop();
    player.clearSleepTimer();
    mediaSession.clearMetadata();
    // (v5.17.210) closing the player clears the minimized flag too:
    // playerMin mirrors chrome around LIVE audio, so with no audio a
    // surviving "minimized" would open the NEXT session as a pill.
    store.dispatch(actions.playerMinSet(false));
    store.dispatch(
      actions.setAudioPlayer({
        moshafId: null,
        surah: null,
        playing: false,
        offline: false,
        sleepEnabled: false,
        sleepMinutes: null,
        sleepLabel: '',
      })
    );
  },

  // Sleep timer for full-surah listening — the shared domain ladder
  // (off → 5 → 15 → 30 → 45 → 60 → off). The timer survives track
  // changes; closing the player clears it.
  'player-sleep-cycle': () => {
    const snap = player.sleepSnapshot();
    applyFileSleep(nextSleepRung(snap.enabled, snap.minutes), store.getState().settings.language);
  },

  'audio-sleep-cycle': () => {
    const p = store.getState().player || {};
    const next = nextSleepRung(p.sleepEnabled === true, Number(p.sleepMinutes));
    applyFileSleep(next, store.getState().settings.language);
  },

  'player-next': () => {
    const p = store.getState().player;
    if (p?.surah != null && p.surah < 114) startAudioPlay(p.moshafId, p.surah + 1);
  },

  'player-prev': () => {
    const p = store.getState().player;
    if (p?.surah != null && p.surah > 1) startAudioPlay(p.moshafId, p.surah - 1);
  },

  'player-repeat': () => {
    // (v5.2.67) off → one → all: repeat-all wraps 114→1 in the shared
    // advance (domain/audioQueue.js) instead of stopping at a real end.
    const cur = cycleRepeatMode(store.getState().settings.audio?.repeat);
    store.dispatch(actions.setAudioPrefs({ repeat: cur }));
  },

  'player-rate': () => {
    // Canonical ladder (services/surahPlayback.js) — no local copy.
    const cur = store.getState().settings.audio.rate || 1;
    const next = surahPlayback.nextSpeed(cur);
    player.setRate(next);
    store.dispatch(actions.setAudioPrefs({ rate: next }));
  },

  // (v5.12.0) fine seek for touch users: the same ±10s step the arrow
  // keys use (app/audioEngine.js) — the range thumb alone can't hit it.
  'player-seek-back': () => {
    player.seekBy(-10);
  },

  'player-seek-fwd': () => {
    player.seekBy(10);
  },
};

/**
 * change/input registries (Blueprint D): { sel, run(ds, el, e) } owned by
 * the feature that renders the control. events.js dispatches first-match-
 * wins through the same rejection boundary as click handlers.
 */
export const changeHandlers = [
  {
    sel: '[data-player-seek]',
    run: (ds, el) => {
      const pct = parseFloat(el.value) || 0;
      player.seek((pct / 100) * player.duration());
    },
  },
  {
    // (v5.12.0) Audio-view playback defaults: direct picks for the same
    // settings the player chips cycle (repeat default, live loop, file
    // sleep). Hostile values no-op — never a partial write.
    sel: '[data-audio-pref]',
    run: (ds, el) => {
      const pref = el.dataset?.pref;
      const lang = store.getState().settings.language;
      if (pref === 'ayahRepeat') {
        const v = parseInt(el.value, 10);
        if (!surahPlayback.REPEAT_CYCLE.includes(v)) return;
        const echoOn = store.getState().surahPlayback?.listenRepeat === true;
        const live = surahPlayback.isActive();
        store.batch(() => {
          store.dispatch(
            actions.updateSettings({
              audio: { ...store.getState().settings.audio, ayahRepeat: v },
            })
          );
          if (live) store.dispatch(actions.setSurahPlayback(surahPlayback.setRepeat(v)));
          // Same ∞-echo yield as the cycle chip (handlers/quranAudio.js).
          if (v === -1 && echoOn && live) {
            store.dispatch(actions.setSurahPlayback(surahPlayback.setListenRepeat(false)));
            showToast(t('audio.echoNeedsRepeat', lang));
          }
        });
        return;
      }
      if (pref === 'loop') {
        const v = parseInt(el.value, 10);
        if (!surahPlayback.LOOP_CYCLE.includes(v)) return;
        if (!surahPlayback.isActive()) {
          showToast(t('audio.loopNeedsSession', lang));
          return;
        }
        store.dispatch(actions.setSurahPlayback(surahPlayback.setLoop(v)));
        showToast(t(v === 1 ? 'audio.loopOff' : 'audio.loopOn', lang, { n: v }));
        return;
      }
    },
  },
  {
    // (v5.12.0) volume commits on release (change) — the live drag rides
    // the input registry below, so streaming isn't re-rendered per tick.
    sel: '[data-player-volume]',
    run: (ds, el) => {
      const v = Math.max(0, Math.min(100, parseFloat(el.value) || 0)) / 100;
      player.setVolume(v);
      const cur = store.getState().settings.audio || {};
      if (cur.fileVolume !== v) store.dispatch(actions.setAudioPrefs({ fileVolume: v }));
    },
  },
];

export const inputHandlers = [
  {
    // Live time preview while dragging the seek range — the seek itself
    // still commits on change (release), so streaming isn't thrashed.
    sel: '[data-player-seek]',
    run: (ds, el) => {
      const dur = player.duration();
      const bar = document.querySelector('.player-bar');
      const timeEl = bar?.querySelector('[data-player-time]');
      if (dur > 0) {
        const pct = parseFloat(el.value) || 0;
        const n = Math.max(0, Math.floor((pct / 100) * dur));
        if (timeEl) timeEl.textContent = formatCountdown(n * 1000);
        // (C67) Scrubbing speaks where the thumb is going, from the same
        // preview second as the visible label. The seek still commits on
        // change, not here.
        const lang = store.getState().settings.language;
        const spoken = seekValueText(n, dur, lang);
        if (spoken === null) {
          if (el.hasAttribute('aria-valuetext')) el.removeAttribute('aria-valuetext');
        } else if (el.getAttribute('aria-valuetext') !== spoken) {
          el.setAttribute('aria-valuetext', spoken);
        }
      }
    },
  },
  {
    // Live loudness while dragging — persistence waits for change
    // (release), mirroring the seek input/change split above.
    sel: '[data-player-volume]',
    run: (ds, el) => {
      player.setVolume(Math.max(0, Math.min(100, parseFloat(el.value) || 0)) / 100);
    },
  },
  {
    sel: '[data-bind="audio-search"]',
    run: (ds, el) => {
      const v = el.value;
      clearTimeout(rt.audioSearchTimer);
      rt.audioSearchTimer = setTimeout(() => {
        store.dispatch(actions.setAudioManagerQuery(v));
        requestAnimationFrame(() => {
          const input = document.getElementById('audio-search-input');
          if (input && document.activeElement !== input) {
            input.focus();
            input.setSelectionRange(input.value.length, input.value.length);
          }
        });
      }, 180);
    },
  },
];

/**
 * Pure core of playlist-save-range: resolve { surah, from, to, id } from
 * the picker's dataset + field values, or null when unusable. Hostile or
 * missing values degrade to null (the handler no-ops) — never throw.
 */
export function resolveRangeSave(ds, fields = {}) {
  const surah = parseInt(fields.surah ?? ds?.surah, 10);
  const from = Math.max(1, parseInt(fields.from, 10) || 1);
  let to = Math.max(1, parseInt(fields.to, 10) || 1);
  if (to < from) to = from;
  const id = String(fields.playlist ?? ds?.playlist ?? '');
  if (!Number.isFinite(surah) || surah < 1 || surah > 114 || !id) return null;
  return { surah, from, to, id };
}
