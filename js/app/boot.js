/**
 * app/boot.js — the composition root: hydrate the store, load the
 * content libraries, wire every runtime subsystem, then hand control to
 * the router and the renderer. One boot, one error boundary.
 */

import { rt } from './rt.js';
import { renderErrorScreen } from './drawer.js';
import {
  bindClickDelegation,
  bindSubmitDelegation,
  bindGlobalEvents,
  bindInputDelegation,
  bindKeyDelegation,
} from './events.js';
import { mountShell, paintChrome, render, setChromeInteractive } from './renderer.js';
import { onStateChange } from './stateSub.js';
import { armPrayerTriggers, registerServiceWorker } from './triggers.js';
import { VIEWS } from '../core/config.js';
import { t } from '../core/i18n.js';
import { go, initRouter } from '../core/router.js';
import { actions, store } from '../core/state.js';
import { lastWrittenSnapshot, loadStateRaw } from '../core/storage.js';
import { applyTheme, watchSystemTheme } from '../core/theme.js';
import { applyTajweedColors } from './handlers/quran.js';
import { refreshGeoPermission } from './handlers/location.js';
import { handleImportFile } from './fileImports.js';
import { isBackupFile, parseProtocolLaunch, parseShareTarget } from '../domain/launchIntents.js';
import { loadLibraries, loadReferenceLocalisation, refreshLibraryIndex } from './net.js';
import { showToast } from '../ui/toast.js';
import {
  nextRecoveryNotice,
  refreshStaleBanner,
  showStale,
  showStaleSaveFailed,
  showStorageFault,
  showStorageParseNotice,
} from './staleTab.js';
import { flushReading, syncReadingVisibility } from './readingTimer.js';
import {
  flushMushafDwell,
  noteMushafScroll,
  pauseMushafDwell,
  resumeMushafDwell,
} from './mushafDwell.js';
import { clearAppBadge, refreshAppBadge } from '../services/appBadge.js';
import { maybeAutoBackupNow } from '../services/backup.js';

/* Boot                                                                */
/* ------------------------------------------------------------------ */

export async function boot() {
  try {
    // (v5.17.231) Boot-complete signal. Cleared as the first statement inside
    // the try and set only as the last statement of a successful boot, before
    // the catch. Placement is the contract: `data-booted="true"` means the app
    // finished wiring every listener and surface it wires. It does not mean
    // data is loaded, and it does not mean the app is healthy now.
    //
    // Why the automatic checks wait on it: a real cross-tab write that lands
    // before the listener is attached is caught by the baseline comparison
    // (C41); a synthetic StorageEvent a test dispatches into a half-wired app
    // is not, and neither is anything else fired at a page mid-boot. So a spec
    // waits for a fully wired app rather than for a first-paint element.
    //
    // (v5.17.299) This comment used to say "#topbar paints from the shell long
    // before loadLibraries() resolves". It did not: mountShell() only caches
    // element references, the topbar in index.html ships empty, and its only
    // writer was the render() at the end of boot. The claim closed the question
    // for a long time, so it is corrected here and the paint now happens above,
    // with the skeleton. The e2e guards are offline-transitions' slow-network
    // case and tests/e2e/chrome-before-data.spec.js.
    //
    // Do not hoist this line, do not move it after the catch, and re-audit it
    // if boot() gains an early return or a second caller.
    document.documentElement.removeAttribute('data-booted');
    // (v4.4) The file:// guard in index.html paints a standalone notice
    // because module scripts never load under file://. If boot ever runs,
    // the context is module-capable — drop the notice before first paint.
    document.getElementById('file-protocol-notice')?.remove();
    // (v5.17.369) Read the browser's geolocation answer once, where an await is
    // free, so the Prayer tab's button can consult it at the tap without
    // spending the gesture. See handlers/location.js.
    refreshGeoPermission();

    // (v4.1) mountShell lives INSIDE the try: a throw here used to escape
    // boot() entirely — an unhandled rejection and a blank screen instead
    // of the error screen every other boot failure gets.
    mountShell();
    store.hydrate();
    // (v5.17.239, B127) a snapshot this build cannot use. The future case is
    // read-only, so it gets the strip: nothing to dismiss, nothing this tab can
    // do. The parse case carries on as a fresh install with the bytes kept, so
    // it gets one dismissible line that says exactly that.
    if (store.storageFault?.cause === 'future') {
      showStorageFault();
    } else if (store.storageFault?.cause === 'parse') {
      // Dismissible and persistent, not a toast: losing notes is not a toast.
      showStorageParseNotice();
    }
    // (v5.17.226, C41) what this tab hydrated, so a foreign write that lands
    // before the cross-tab listener is attached is still detected.
    const snapshotAtHydrate = loadStateRaw();
    // (v5.14.0, V10b) restored audio budget applies before any download —
    // otherwise a 50 MiB pref would idle behind the 200 MiB default.
    try {
      const { applyAudioCacheCapFromSettings } = await import('../services/audioStore.js');
      applyAudioCacheCapFromSettings(store.getState().settings);
    } catch {
      /* default cap stands; the slider repairs it on next visit */
    }
    // (v5.2.53) rolling auto-backup heartbeat (fire-and-forget, total):
    // a returning user whose snapshot is older than a week banks a fresh
    // on-device copy; first runs and failures resolve silently.
    maybeAutoBackupNow();
    // (v5.2.44) a stale icon badge (yesterday's remaining prayers, a dead
    // streak warning) must not survive the app being opened — clear it
    // before first paint; the fresh count syncs below once state is live.
    // Fire-and-forget: the badge sync never throws or rejects.
    clearAppBadge();

    // (v4.1) Theme + a static skeleton BEFORE the ~2.2MB library download:
    // the first meaningful paint used to wait for loadLibraries(), leaving
    // an unstyled blank page for seconds on a slow first visit. The first
    // real render replaces this skeleton through the patch engine.
    applyTheme(store.getState().settings);
    // (v5.17.299) Paint the chrome from what boot already knows, before the
    // library and data load. It needs no response: the language and the route
    // are hydrated, and the header, the nav and the floating language toggle
    // are the app's frame rather than its content. Until this release the only
    // writer of #topbar was the render() near the end of boot, so a reader on a
    // slow connection saw the skeleton under an empty header for as long as the
    // connection took. Same function as the real render, so nothing drifts; the
    // later render still runs and confirms anything that does depend on data.
    // (v4.6.0) the user's tajweed family colors ride the same startup
    // moment as the theme — restored prefs apply before first paint.
    applyTajweedColors(store.getState());
    showBootSkeleton();
    // (v5.17.299) The chrome above the library download has to be LIVE when it
    // appears. The click delegation is bound here, before the paint; the rest of
    // bindGlobalEvents() (keyboard, scroll, fullscreen, install prompt) still
    // runs at the end of boot, and its own call to this function is a no-op.
    // Painting first shipped a header that was visible and dead for the whole
    // download: the browser smoke clicked quick search inside that window and
    // the palette never opened.
    bindClickDelegation();
    // Same reason, same place: a form submitted before boot finishes used to
    // navigate with its fields in the URL and take the sheet with it.
    bindSubmitDelegation();
    // (v5.17.308) and the input delegation, for the same reason: a field the
    // reader can reach before boot finishes must hear what they type into it.
    bindInputDelegation();
    // (v5.17.333) and the keyboard delegation, because the drawer the chrome
    // paints is opened by a click that is already live while its Escape closer
    // was still bound at the end of boot: a reader who opened the menu inside
    // the download window had a drawer that would not close on Escape.
    bindKeyDelegation();
    paintChrome(store.getState());

    // (2026-12-29, 382) THE FIRST PAINT DOES NOT WAIT FOR THE FEATURES.
    //
    // Measured cold at 1.5 Mbps with the cache off: 250 requests, 240 of them
    // JavaScript, before anything was on screen - the shell's own graph dragged
    // in the audio engine, the media-session and speech services, the
    // notification scheduler, the hadith warmer, the install prompt, cross-tab
    // and the gap telemetry, none of which a reader needs to SEE the app. On a
    // phone that queue is the wait.
    //
    // None of them is used before the chrome is painted - every call site is
    // below this line - so they are fetched here, after the paint, in parallel,
    // and the reader gets the frame first. The store subscription, the event
    // delegation, the service worker and the library load are all still wired
    // ahead of this, so nothing the reader can touch inside the download window
    // is dead. F-005/F-006 still see these modules: the reachability walk reads
    // dynamic imports too, so the precache contract is unchanged.
    const [
      { wirePlayer, startAudioPlay: wireAudioStart },
      fullSurahPlayer,
      { warmHadithDaily },
      { wireInstallPrompt },
      { initCrossTab },
      { wireAudioMirrors },
      notifications,
      mediaSession,
      recitation,
      speech,
      surahPlayback,
      gapTelemetry,
    ] = await Promise.all([
      import('./audioEngine.js'),
      import('../services/player.js'),
      import('./hadithData.js'),
      import('./installPrompt.js'),
      import('../core/crossTab.js'),
      import('./audioMirrors.js'),
      import('../services/notifications.js'),
      import('../services/mediaSession.js'),
      import('../services/recitation.js'),
      import('../services/speech.js'),
      import('../services/surahPlayback.js'),
      import('../services/gapTelemetry.js'),
    ]);

    // (v4.2) register the SW and wire the pagehide safety net BEFORE the
    // ~2.2MB library download: on a first visit the two biggest network
    // jobs (shell precache + content libraries) used to run SEQUENTIALLY —
    // the worker didn't even start caching until the libraries finished.
    // registerServiceWorker is fire-and-forget and never rejects into boot.
    registerServiceWorker();
    // (v4.3) persist flush on exit: the store's persist is a 200ms
    // TRAILING debounce, so during sustained tasbih tapping no write ever
    // lands — closing the app inside the final window silently lost the
    // whole burst. pagehide (mobile app-switch, tab close) and
    // visibilitychange→hidden both flush synchronously; localStorage writes
    // complete reliably there.
    const flushPendingPersist = () => {
      try {
        store.flushPersist();
      } catch {
        /* a failed flush must never break the rest of the pagehide chain */
      }
    };
    window.addEventListener('pagehide', flushPendingPersist);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        // Bank the open reading stretch before the tab freezes — timers
        // don't run backgrounded, so unflushed time would vanish. (2026-12-29)
        // The classic reader's dwell gate stops and resumes with it, so a tab
        // hidden and forgotten never counts as fifteen seconds of reading.
        syncReadingVisibility();
        flushPendingPersist();
      } else {
        syncReadingVisibility();
      }
    });
    // Same banking when the page itself goes away (persist flushes after,
    // so the seconds are included in what lands on disk).
    window.addEventListener('pagehide', () => flushReading());
    // (2026-12-29) The mushaf page's dwell follows the same visibility the
    // reading clock does: it pauses when the tab hides and resumes when it comes
    // back, and a page left open overnight is not a night of reading.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') pauseMushafDwell();
      else resumeMushafDwell();
    });
    window.addEventListener('pagehide', () => flushMushafDwell());
    // A scroll inside the page is the other half of the credit rule - and it is
    // the ZOOMED reader's half. Where the page opens (fullscreen, fitted) the
    // document is one viewport tall and nothing scrolls; in manual fit the
    // column scrolls inside the sheet, which is an element scroll that a plain
    // window listener never hears. Capture catches it, and the target check keeps
    // a scroll in a sheet or the drawer from crediting a page nobody read.
    // (2026-12-29, the reviewer's measurement: the card no longer promises this.)
    window.addEventListener(
      'scroll',
      (e) => {
        const node = e.target;
        if (node && node.nodeType === 1 && !node.closest?.('.view--mushaf')) return;
        noteMushafScroll();
      },
      { passive: true, capture: true }
    );
    window.addEventListener('pagehide', () => {
      if (rt.triggerArmTimer) {
        clearTimeout(rt.triggerArmTimer);
        rt.triggerArmTimer = null;
        armPrayerTriggers(true);
      }
    });

    // The citation map is not content and nothing renders a citation before the
    // libraries land, so it loads beside them rather than in front of them: a
    // slow map must not hold up the first paint, and a missing one must not
    // fail the boot.
    const [{ documents, order }] = await Promise.all([
      loadLibraries(),
      loadReferenceLocalisation(),
    ]);
    store.dispatch(actions.bootComplete({ documents, order, itemIndex: {} }));
    refreshLibraryIndex();
    rt.lastCustomContentRef = store.getState().customContent;

    watchSystemTheme(() => applyTheme(store.getState().settings));
    // (v5.17.193, C25) Listen reads its voice + speed from live settings at
    // use time (no re-sync needed when the preference changes), and the
    // Settings row learns when the platform finally delivers its voice list
    // (B60) through the ephemeral speechVoices snapshot.
    speech.configureSpeech(() => {
      const s = store.getState().settings;
      return { voiceURI: s.voiceURI, rate: s.voiceRate };
    });
    // Dispatch once up front as well: on a browser with no speechSynthesis
    // warmVoices returns early, and without this the Settings row would sit
    // on "checking installed voices" forever.
    store.dispatch(actions.setSpeechVoices(speech.voicesState()));
    speech.warmVoices(() => store.dispatch(actions.setSpeechVoices(speech.voicesState())));
    // Reflect the shared recitation <audio> element's play/stop state back
    // into the store so any card/button showing that ayah re-renders with
    // the right "now playing" affordance, the same way speakingItemId does
    // for text-to-speech.
    // (v5.10.6) single render per advance: while a verse session is active
    // its own mirror below already carries the key (batched into the same
    // dispatch) — a second render here would double every handoff's main-
    // thread bill. Single-ayah taps (no session) still flow through here.
    recitation.onPlaybackChange((key) => {
      if (surahPlayback.isActive()) return;
      store.dispatch(actions.setRecitingAyah(key));
    });
    // Continuous recitation: the engine owns the audio; the mirror lives
    // in app/surahPlaybackMirror.js (extracted v5.17.214 so unit tests
    // drive the real wiring against the fake audio driver).
    // (v5.17.220, C37) where listening stopped: stamped on pause, ayah change
    // and page hide; shown on Home only when the reader taps it.
    wireAudioMirrors({ surahPlayback, store, actions, mediaSession, gapTelemetry, showToast });
    // Lock-screen controls: the verse session wins when active (prev/next
    // ayah, play/pause in place), otherwise the full-surah player steps
    // tracks and toggles. Installed once; all decisions read live state
    // inside the callbacks.
    mediaSession.installMediaHandlers({
      onPrev: () => {
        if (surahPlayback.isActive()) surahPlayback.skip(-1);
        else {
          const p = store.getState().player;
          if (p?.moshafId && p.surah > 1) wireAudioStart(p.moshafId, p.surah - 1);
        }
      },
      onNext: () => {
        if (surahPlayback.isActive()) surahPlayback.skip(1);
        else {
          const p = store.getState().player;
          if (p?.moshafId && p.surah != null && p.surah < 114)
            wireAudioStart(p.moshafId, p.surah + 1);
        }
      },
      onToggle: () => {
        const sp = store.getState().surahPlayback;
        if (sp?.active) {
          store.dispatch(
            actions.setSurahPlayback(
              sp.paused === true ? surahPlayback.resume() : surahPlayback.pause()
            )
          );
          return;
        }
        const p = store.getState().player;
        if (!p?.moshafId) return;
        if (p.playing) {
          fullSurahPlayer.pause();
          store.dispatch(actions.setAudioPlayer({ playing: false }));
        } else {
          // (v5.12.0 hostile review) optimistic-revert, same as player-toggle.
          const outcome = fullSurahPlayer.toggle();
          store.dispatch(actions.setAudioPlayer({ playing: true }));
          if (outcome && typeof outcome.then === 'function') {
            outcome.then((playing) => {
              if (playing !== true) store.dispatch(actions.setAudioPlayer({ playing: false }));
            });
          }
        }
      },
    });
    surahPlayback.onError((surah, ayah) => {
      console.error('[surah-playback] verse failed', surah, ayah);
      const lang = store.getState().settings.language;
      // First-ayah failure = voice/CDN outage or offline (not one bad file):
      // degrade to the full-surah stream of the same surah instead of
      // silence. Mid-session failures keep the plain error toast (the
      // session already delivered audio; auto-switching would be a surprise).
      const sp = store.getState().surahPlayback;
      const s = Math.floor(Number(surah));
      const firstAyah =
        Number.isFinite(s) &&
        s >= 1 &&
        s <= 114 &&
        sp &&
        sp.from != null &&
        Number(sp.ayah) === Number(sp.from) &&
        Number(ayah) === Number(sp.from);
      if (firstAyah) {
        const moshafId = store.getState().settings.audio?.moshafId || null;
        wireAudioStart(moshafId, s);
        showToast(t('audio.verseFallbackSurah', lang));
      } else {
        showToast(t('audio.reciteVerseFailed', lang));
      }
    });
    notifications.startScheduler(
      () => store.getState().reminders,
      // (review v3.21): accessor, not a frozen snapshot — notification copy
      // follows the language setting for the whole session.
      () => store.getState().settings.language,
      () => store.getState().calendarNotes,
      () => store.getState().settings.prayer,
      () => store.getState().zakatHistory,
      () => store.getState().fastingPrefs,
      // (v5.2.28) first-class clock settings (Jumu'ah, daily verse, Fitr).
      () => store.getState().settings
    );

    // (review v3.21): a settings-change re-arm is debounced 250ms; a tab
    // closed inside that window would leave the OFF state's cancellation
    // unsent. pagehide flushes the pending arm synchronously (best effort).
    // (v4.2) the listener itself is now attached before loadLibraries()
    // above — a first-visit failure inside that await used to skip it.

    store.subscribe(onStateChange);
    // (v5.17.299) From here a state change repaints, so the chrome painted
    // above the download can honour its language switch: the next paint (the
    // real render, below) clears the disabled state that told the reader it was
    // not ready. Before this line the switch is painted disabled on purpose.
    setChromeInteractive(true);
    // FIX (review v3.1 A4): persistence failures (e.g. storage quota
    // exceeded) were silent — the app looked like it was saving while every
    // write was lost. One honest toast, once per broken session.
    store.onPersistError = (error, meta) => {
      showToast(t('storage.persistFailed', store.getState().settings.language), {
        duration: 6000,
        assertive: true,
      });
      // A failed recovery copy while stale means nothing is being saved
      // anywhere, so the strip must stop promising a copy.
      if (meta && meta.stale) showStaleSaveFailed();
    };
    // A write that works again must unstick the strip: it stops claiming
    // nothing is saved and goes back to the ordinary stale line.
    store.onPersistRecovered = (meta) => {
      if (meta && meta.stale) showStale();
    };
    // (v5.17.226, C41) two tabs share one snapshot. The moment another tab
    // writes it, this tab is stale: say so once, keep this tab's own work in
    // its own recovery copy instead of writing over the newer snapshot, and
    // let the reader reload. Merging two divergent snapshots is deliberately
    // out of scope — one silent loss must not become a guessed merge.
    initCrossTab({
      baseline: snapshotAtHydrate,
      // Only another tab makes this foreign. This tab dispatches its own
      // changes during boot (library index, dangling-ref prune, load errors),
      // and one of them can still be sitting in the 200ms debounce when the
      // listener attaches — then the disk holds this tab's PREVIOUS write and
      // differs from its state without anything foreign happening. So a value
      // this tab wrote itself is never foreign, and anything else must hold
      // something this tab's state does not.
      isForeign: (raw) => raw !== lastWrittenSnapshot() && store.isForeignSnapshot(raw),
      onStale: () => {
        if (store.markStale()) showStale();
      },
    });
    // A previous stale tab left work behind: offer it before the reader
    // starts, one copy at a time. Nothing is deleted without them seeing it.
    nextRecoveryNotice();
    // The strip can stay up indefinitely, so it follows a language change
    // instead of stranding English text inside an Arabic page.
    let bannerLang = store.getState().settings.language;
    store.subscribe((state) => {
      if (state.settings.language !== bannerLang) {
        bannerLang = state.settings.language;
        refreshStaleBanner();
      }
    });
    wirePlayer();
    initRouter(); // dispatches the first NAVIGATE
    render(store.getState(), { trigger: 'boot' });
    // (v5.2.66, item 24) OS launch entry points (share/file/protocol)
    // override the boot route — after the first NAVIGATE so there is
    // always a sane route underneath, silent everywhere unsupported.
    consumeLaunchIntents();

    // Warm today's daily hadith (index + small bundled books — never the
    // multi-MB Sahihs). Fire-and-forget: the Home card appears when ready.
    warmHadithDaily();

    // (v5.17.17) The About copy promises "works offline". Until now that was
    // only true after the reader found the Offline screen, so a worshipper
    // opening the app in a field with no prior signal got a dead Qur'an.
    // The essential corpus is small enough to just have. Deferred to idle so
    // it never competes with first paint, and skipped on save-data/2G.
    try {
      const { maybeAutoDownloadEssentials } = await import('./offlineJobs.js');
      maybeAutoDownloadEssentials();
    } catch (err) {
      // Offline reading is a promise, not a blocker: a failure here must
      // never stop the app from opening.
      console.error('[offline] essentials auto-download unavailable', err);
    }

    // (v5.17.207, C30 B) one quiet persistent-storage request, once per
    // device, only when the reader has content to lose. The module is
    // imported at fire time inside the timer, never during boot: an await
    // here delays bindGlobalEvents() and a fast first tap lands unhandled.
    {
      const idle = globalThis.requestIdleCallback;
      const ask = () =>
        import('./persistRequest.js')
          .then((m) => m.requestPersistenceOnce())
          .catch((err) => console.error('[persist] request unavailable', err));
      setTimeout(() => {
        if (typeof idle === 'function') idle(ask, { timeout: 5000 });
        else ask();
      }, 20000);
    }

    wireInstallPrompt();
    bindGlobalEvents();

    // v3.20 prayer-alert reliability: re-arm on every return to the app so
    // an open-then-closed-then-reopened day always has a fresh 24h of
    // timestamped triggers (the TODO's "on each app open" requirement).
    // (v5.2.44) the icon badge re-syncs on the same signal — a day that
    // rolled over while the tab was hidden re-badges without a reload.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        armPrayerTriggers();
        refreshAppBadge(() => store.getState());
      }
    });
    // (v5.2.44) first fresh badge right after boot (the early clear above
    // removed the stale one; this paints today's truth).
    refreshAppBadge(() => store.getState());
    // (v5.17.231) last statement of a successful boot: from here the app is
    // fully wired. A throw above leaves this unset on purpose — a failed boot
    // must never claim readiness.
    document.documentElement.setAttribute('data-booted', 'true');
  } catch (err) {
    renderErrorScreen(err);
  }
}

/**
 * Strip the one-shot launch query (?title/&text/&url=/proto=) while keeping
 * the hash route, so a reload boots clean instead of re-firing the intent.
 */
function stripLaunchQuery() {
  try {
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname + window.location.hash
    );
  } catch {
    /* opaque origins: the query stays, the intent still runs once per load */
  }
}

/**
 * (v5.2.66, item 24) consume OS launch intents: shared content searches
 * the library, protocol deep-links route, and .json open-with files reuse
 * the backup-import confirm flow. Every branch fails closed to the normal
 * boot route on junk input or missing APIs.
 */
function consumeLaunchIntents() {
  const search = window.location.search || '';
  // File open-with works whether or not a query rides along — and on
  // browsers without launchQueue the manifest file_handlers simply never
  // fire, so this stays a silent no-op there.
  const lq = window.launchQueue;
  if (lq && typeof lq.setConsumer === 'function') {
    lq.setConsumer(async (launchParams) => {
      for (const handle of launchParams?.files ?? []) {
        if (!handle || !isBackupFile(handle.name)) continue;
        try {
          handleImportFile(await handle.getFile());
        } catch (err) {
          console.error('[launch] open-with failed', err);
          const lang = store.getState().settings.language;
          showToast(t('common.error', lang), {
            assertive: true,
            actionLabel: t('common.retry', lang),
            onAction: () => {
              void handle
                .getFile()
                .then(handleImportFile)
                .catch((retryErr) => {
                  console.error('[launch] open-with retry failed', retryErr);
                });
            },
          });
        }
      }
    });
  }
  const share = parseShareTarget(search);
  if (share) {
    stripLaunchQuery();
    showToast(t('share.received', store.getState().settings.language));
    go(VIEWS.SEARCH, { q: share.q });
    return;
  }
  const proto = parseProtocolLaunch(search);
  if (proto) {
    stripLaunchQuery();
    go(proto.view, proto.params);
  }
}

/**
 * Static first-paint skeleton: an honest "the app is here, content is on
 * its way" shape mirroring the home hero, instead of a blank page while
 * the content libraries download. Announced politely to screen readers.
 */
function showBootSkeleton() {
  // (v5.17.386) THE SKELETON IS ALREADY ON THE SCREEN. It is markup in
  // index.html now, so it painted with the first paint at ~1.4s instead of
  // waiting for this module graph to arrive at ~9.4s. What is left for this
  // function is the one thing the static markup cannot know: the reader's
  // language, for the polite status line.
  //
  // If the element is gone, a real render has already replaced it - which is
  // the normal path on a warm load - and there is nothing to announce.
  const status = document.querySelector('[data-boot-skeleton-status]');
  if (!status) return;
  const lang = store.getState().settings.language;
  // (v5.17.386) THE SPLASH IS IN THE READER'S LANGUAGE, like the rest of the
  // app. The static markup carries the Arabic name - 'app.name' from ar.js,
  // pulled verbatim, because Arabic is what most readers get and it is the
  // app's own name - and an English reader gets the English one here, a moment
  // later, rather than reading a transliteration with a macron in it as the
  // first thing the app ever shows them.
  const title = document.querySelector('[data-boot-skeleton-title]');
  if (title) {
    title.textContent = t('app.name', lang);
    title.lang = lang === 'ar' ? 'ar' : 'en';
    title.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }
  status.textContent = t('common.loading', lang);
}
