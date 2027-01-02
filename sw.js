/**
 * sw.js
 * Offline-first caching strategy:
 *  - APP_SHELL (HTML/CSS/JS/manifest/icons/fonts): precached on install,
 *    served cache-first, refreshed on every new SW version.
 *  - /data/*.json (content libraries): stale-while-revalidate via a
 *    MIGRATED (not version-wiped) data cache, so a release never deletes
 *    the surahs/books/tafsir editions the person already downloaded.
 *  - Navigation requests: cached shell served instantly, refreshed in the
 *    background — an offline-first app must not block cold launch on the
 *    network. offline.html is the last-resort fallback.
 */

const VERSION = 'nur-al-dhikr-v5.17.437';
const SHELL_CACHE = `${VERSION}-shell`;
const DATA_CACHE = `${VERSION}-data`;
/**
 * (2026-12-30) THE 604 PRINTED-PAGE FACES, in a bucket of their own.
 *
 * Deliberately NOT versioned with the release: these are CDN bytes that do not
 * change when the app does, a reader spends about 80MB on them, and a version
 * bump must not throw them away. The name is exported by js/core/config/quran.js
 * as MUSHAF_FONT_CACHE; the worker cannot import that module, so the string is
 * duplicated here and tests/mushaf-font-cache.test.js asserts the two match.
 */
// (2026-12-30) The cut is in the name on purpose (see js/core/config/quran.js):
// a change to the face URLs retires this bucket, and activate deletes the old
// one because it is no longer the name it keeps.
const MUSHAF_FONT_CACHE = 'nur-mushaf-fonts-hafs-v2';
const MUSHAF_FONT_HOST = 'static.qurancdn.com';
// The handful of *extra* tafsir/i'rab editions too large to bundle on-device
// (see TAFSIR_REMOTE_URL in config.js) are fetched from this single public
// host only when the person explicitly taps "Download". Once fetched, the
// response is cached here forever — cache-first, since a classical tafsir's
// text for a given ayah never changes — so it reads offline from then on,
// exactly like every other on-device data file.
const TAFSIR_REMOTE_HOST = 'raw.githubusercontent.com';

const APP_SHELL = [
  './',
  'index.html',
  'offline.html',
  'favicon.ico',
  'manifest.json',
  'assets/css/variables.css',
  'assets/css/base.css',
  'assets/css/layout.css',
  'assets/css/components.css',
  'assets/css/cards.css',
  'assets/css/quran.css',
  'assets/css/tajweed-course.css',
  'assets/css/animations.css',
  'assets/css/desktop.css',
  'assets/css/accessibility.css',
  'assets/css/deslopify.css',
  'js/app.js',
  'js/app/audioEngine.js',
  'js/app/autoFit.js',
  'js/app/kashida.js',
  'js/app/boot.js',
  'js/app/compassRuntime.js',
  'js/app/dataCache.js',
  'js/app/drawer.js',
  'js/app/events.js',
  'js/app/mushafSwipe.js',
  'js/app/surahPlaybackMirror.js',
  'js/app/fileImports.js',
  'js/app/focusRuntime.js',
  'js/app/counterReset.js',
  'js/app/focusWakeLock.js',
  'js/app/tasbihWakeLock.js',
  'js/app/forms.js',
  'js/app/fullscreen.js',
  'js/app/hadithData.js',
  'js/app/handlers/audio.js',
  'js/app/handlers/content.js',
  'js/app/handlers/editor.js',
  'js/app/handlers/grammar.js',
  'js/app/handlers/hifz.js',
  'js/app/handlers/items.js',
  'js/app/handlers/journal.js',
  'js/app/handlers/location.js',
  'js/app/handlers/navigation.js',
  'js/app/handlers/offline.js',
  'js/app/handlers/quiz.js',
  'js/app/handlers/quran.js',
  'js/app/handlers/quranAudio.js',
  'js/app/handlers/speech.js',
  'js/app/handlers/viewMenus.js',
  'js/app/handlers/system.js',
  'js/app/handlers/tasbih.js',
  'js/app/handlers/worship.js',
  'js/app/handlers/zakat.js',
  'js/app/inputs.js',
  'js/app/installPrompt.js',
  'js/app/libraryLoad.js',
  'js/app/lazyData.js',
  'js/app/listenAll.js',
  'js/app/asyncResource.js',
  'js/app/bulkResources.js',
  'js/app/net.js',
  'js/app/offlineJobs.js',
  'js/app/offlineProbe.js',
  'js/app/persistRequest.js',
  'js/app/palette.js',
  'js/app/updatePrompt.js',
  'js/app/paletteTyping.js',
  'js/app/listeningStamp.js',
  'js/app/audioMirrors.js',
  'js/app/practice.js',
  'js/app/quizDeck.js',
  'js/app/quranData.js',
  'js/app/quranSearch.js',
  'js/app/keepInView.js',
  'js/app/mushafDwell.js',
  'js/app/readingTimer.js',
  'js/app/recitationFollow.js',
  'js/app/renderer.js',
  'js/app/rt.js',
  'js/app/shared.js',
  'js/app/stateSub.js',
  'js/app/staleTab.js',
  'js/app/tafsirSearch.js',
  'js/app/tickers.js',
  'js/app/triggers.js',
  'js/core/config.js',
  'js/core/config/app.js',
  'js/core/config/counts.js',
  'js/core/config/nav.js',
  'js/core/config/quran.js',
  'js/core/config/sanitize.js',
  'js/core/config/views.js',
  'js/core/config/routeCss.js',
  'js/core/fetch.js',
  'js/core/i18n.js',
  'js/core/i18n/ar.js',
  'js/core/i18n/en.js',
  'js/core/i18n/plural.js',
  'js/core/icons.js',
  'js/core/jsonParseWorker.js',
  'js/core/migration.js',
  'js/core/router.js',
  'js/core/schema.js',
  'js/core/state.js',
  'js/core/state/actions.js',
  'js/core/state/initial.js',
  'js/core/state/reducer.js',
  'js/core/state/restore.js',
  'js/core/retiredIds.js',
  'js/core/state/selectors.js',
  'js/core/state/slices/audio.js',
  'js/core/state/slices/hadith.js',
  'js/core/state/slices/library.js',
  'js/core/state/slices/quran.js',
  'js/core/state/slices/shell.js',
  'js/core/state/slices/worship.js',
  'js/core/state/store.js',
  'js/core/state/streak.js',
  'js/core/storage.js',
  'js/core/crossTab.js',
  'js/core/idb/openDB.js',
  'js/core/theme.js',
  'js/core/pageTrace.js',
  'js/core/fontPrefetch.js',
  'js/core/methodTrace.js',
  'js/core/traceSurfaces.js',
  'js/core/traceChannel.js',
  'js/core/perf.js',
  'js/views/debugPanel.js',
  'js/core/utils.js',
  'js/domain/adhkarTiming.js',
  'js/domain/ambient.js',
  'js/domain/surahNamesFace.js',
  'js/views/mushafTray.js',
  'js/domain/ayahClipboard.js',
  'js/domain/ayahStep.js',
  'js/domain/audioQueue.js',
  'js/domain/audioBatch.js',
  'js/domain/calendar.js',
  'js/domain/mushafText.js',
  'js/domain/mushafBismillah.js',
  // (2026-12-26) The printed line grid: where the words of a verse sit on a
  // page. The page cannot render its rows without it, so a first visit that
  // installs the service worker without it boots offline into a page with no
  // text on it.
  'js/domain/mushafLineRanges.js',
  'js/domain/occasionContent.js',
  'js/domain/celebrate.js',
  'js/domain/tasbihMeaning.js',
  'js/domain/completedCards.js',
  'js/domain/compass.js',
  'js/domain/contentLens.js',
  'js/domain/dailyAyah.js',
  'js/domain/duaJournal.js',
  'js/domain/fasting.js',
  'js/domain/garden.js',
  'js/domain/gestures.js',
  'js/domain/grades.js',
  'js/domain/grammarDrill.js',
  'js/domain/hadithClipboard.js',
  'js/domain/hadithRef.js',
  'js/domain/hadithSearch.js',
  'js/domain/hadithStudy.js',
  'js/domain/homeInvitations.js',
  'js/domain/homePanels.js',
  'js/domain/hifz.js',
  'js/domain/khatma.js',
  'js/domain/install.js',
  'js/domain/kids.js',
  'js/domain/launchIntents.js',
  'js/domain/lastPosition.js',
  'js/domain/surahName.js',
  'js/domain/localeContent.js',
  'js/domain/locations.js',
  'js/domain/lexicalProvenance.js',
  'js/domain/milestones.js',
  'js/domain/moods.js',
  'js/domain/mutashabihat.js',
  'js/domain/mushafFit.js',
  'js/domain/mushafFitAudit.js',
  'js/domain/nudge.js',
  'js/domain/offline.js',
  'js/domain/onboarding.js',
  'js/domain/planExport.js',
  'js/domain/playerShortcuts.js',
  'js/domain/prayer.js',
  'js/domain/prayerExport.js',
  'js/domain/prayerLog.js',
  'js/domain/prayerTimeline.js',
  'js/domain/qada.js',
  'js/domain/qibla.js',
  'js/domain/quickTiles.js',
  'js/domain/quiz.js',
  'js/domain/quranSearch.js',
  'js/domain/ramadan.js',
  'js/domain/spokenTime.js',
  'js/domain/ramadanPlanner.js',
  'js/domain/readerWindow.js',
  'js/domain/reflections.js',
  'js/domain/reminderPresets.js',
  'js/domain/review.js',
  'js/domain/roots.js',
  'js/domain/rootAwareSearch.js',
  'js/domain/search.js',
  'js/services/focusQueue.js',
  'js/services/moodSelection.js',
  'js/domain/searchPagination.js',
  'js/domain/sessionFlags.js',
  'js/domain/sleepTimer.js',
  'js/domain/statistics.js',
  'js/domain/sunnah.js',
  'js/domain/tafsirRequests.js',
  'js/domain/tafsirSearch.js',
  'js/domain/tajweed.js',
  'js/domain/tajweedRules.js',
  'js/domain/tajweedSites.js',
  'js/views/studyContext.js',
  'js/views/tajweedCourseView.js',
  'js/domain/tajweedCourse.js',
  'js/domain/tajweedSources.js',
  'js/domain/tajweedLessons.js',
  'js/domain/tajweedPractice.js',
  'js/domain/timezone.js',
  'js/domain/tickets.js',
  'js/domain/translationCompare.js',
  'js/domain/wmm-coefs.js',
  'js/domain/wmm.js',
  'js/domain/surahMeta.js',
  'js/domain/wordStudy.js',
  'js/domain/worship.js',
  'js/domain/writingExport.js',
  'js/domain/zakat.js',
  'js/services/alertTriggers.js',
  'js/services/appBadge.js',
  'js/services/contentPrefs.js',
  'js/services/audioCatalog.js',
  'js/services/audioContext.js',
  'js/services/audioStore.js',
  'js/services/backup.js',
  'js/services/calendarNotes.js',
  'js/services/checklist.js',
  'js/services/countUndo.js',
  'js/services/dataHealth.js',
  'js/services/dhikrAudio.js',
  'js/services/editor.js',
  'js/services/floatingCounter.js',
  'js/services/gapTelemetry.js',
  'js/services/hadith.js',
  'js/services/mediaSession.js',
  'js/services/moshafAvailability.js',
  'js/services/mushaf.js',
  'js/services/notifications.js',
  'js/services/player.js',
  'js/services/sleepTimerController.js',
  'js/services/prayerSound.js',
  'js/services/reciterAudition.js',
  'js/services/recitation.js',
  'js/services/shareCard.js',
  'js/services/soundDesign.js',
  'js/services/speech.js',
  'js/services/surahPlayback.js',
  'js/services/tasbih.js',
  'js/ui/calendarModals.js',
  'js/ui/card.js',
  'js/ui/disclosurePins.js',
  'js/ui/emptyState.js',
  'js/ui/menus.js',
  'js/ui/missingData.js',
  'js/ui/modal.js',
  'js/ui/editorDiscardGuard.js',
  'js/ui/overlayPress.js',
  'js/ui/readerNotice.js',
  'js/ui/readingTokens.js',
  'js/ui/recitationConsole.js',
  'js/ui/shell.js',
  'js/ui/skeleton.js',
  'js/ui/staleBanner.js',
  'js/ui/toast.js',
  'js/ui/viewSheet.js',
  'js/views/about.js',
  'js/views/ambient.js',
  'js/views/audioManager.js',
  'js/views/ayahStudy.js',
  'js/views/backupSummary.js',
  'js/views/calendar.js',
  'js/views/category.js',
  'js/views/certificate.js',
  'js/views/checklist.js',
  'js/views/collection.js',
  'js/views/collections.js',
  'js/views/editor.js',
  'js/views/garden.js',
  'js/views/favorites.js',
  'js/views/focus.js',
  'js/views/hadith.js',
  'js/views/hadithCard.js',
  'js/views/home.js',
  'js/views/installRow.js',
  'js/views/journal.js',
  'js/views/khatma.js',
  'js/views/kids.js',
  'js/views/library.js',
  'js/views/mood.js',
  'js/views/mushafBookmarks.js',
  'js/views/mushafAyahMarkup.js',
  'js/views/mushafGlyphPage.js',
  'js/domain/mushafGlyphRows.js',
  'js/views/mushafSheet.js',
  'js/views/mushafJump.js',
  'js/views/mushafPlayer.js',
  'js/views/mushafPageFind.js',
  'js/views/onboardingPanel.js',
  'js/views/mushafReader.js',
  'js/views/mushafSurahBanner.js',
  'js/core/state/sliceWatch.js',
  'js/views/mushafRenderKey.js',
  'js/views/mushafPageArticle.js',
  'js/views/mutashabihat.js',
  'js/views/hifz.js',
  'js/views/myNotes.js',
  'js/views/offline.js',
  'js/views/palette.js',
  'js/domain/whatsNew.js',
  'js/views/playerBar.js',
  'js/views/prayer.js',
  'js/views/qibla.js',
  'js/views/quiz.js',
  'js/views/quran.js',
  'js/views/ramadan.js',
  'js/views/roots.js',
  'js/views/search.js',
  'js/views/settings.js',
  'js/views/statistics.js',
  'js/views/studyTray.js',
  'js/views/tafsirPanel.js',
  'js/views/tajweedSettings.js',
  'js/views/tajweedConvention.js',
  'js/views/tajweedPracticeView.js',
  'js/views/tasbih.js',
  'js/views/viewSheets.js',
  'js/views/zakat.js',
  'assets/icons/icon-48.png',
  'assets/icons/icon-72.png',
  'assets/icons/icon-96.png',
  'assets/icons/icon-128.png',
  'assets/icons/icon-192.png',
  'assets/icons/icon-256.png',
  'assets/icons/icon-384.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-maskable-192.png',
  'assets/icons/icon-maskable-512.png',
  'assets/icons/apple-touch-icon.png',
  'assets/fonts/Amiri-Regular.woff2',
  'assets/fonts/Amiri-Bold.woff2',
  'assets/fonts/AmiriQuran.woff2',
  'assets/fonts/ScheherazadeNew-Regular.woff2',
  'assets/fonts/ScheherazadeNew-Bold.woff2',
  'assets/fonts/ScheherazadeNew-OFL.txt',
  // The licence that ships with the face the mushaf draws in
  'assets/fonts/KFGQPC-Uthmanic-HAFS-v22-LICENSE.txt',
  'assets/fonts/OFL.txt',
  // The one deliberate /data/ entry — see the NOTE below. Every audio tap and
  // every mushaf open needs these two before it can render anything.
  'data/quran-meta.json',
  'data/mushaf-meta.json',
  // (2026-12-26) And the grid, for the same reason with a sharper edge: a mushaf
  // page cannot be drawn without it at all. The meta says which pages exist, the
  // grid says which words sit on which printed line, and a page opened without
  // the grid is the permanent skeleton. 63 KB gzipped. It cannot live only in
  // DATA_CACHE because the offline batch writes ~1,400 files there and a copy
  // written at install is the oldest thing in that cache.
  //
  // WHY THIS WAS MISSED FOR A RELEASE, recorded because it is the cause and not
  // the symptom: the offline set is a hand-maintained list of URLs in
  // js/domain/offline.js, sitting beside the code that reads the same files, and
  // the list had no way to notice a new one. The count test pinned 605 and was
  // right; the set was wrong. Deriving the set from what the mushaf actually
  // requests would make this class of defect impossible - adding a file to the
  // reader would add it to the download - and that is worth doing the next time
  // the data paths of the reader change, rather than as a refactor tonight.
  'data/mushaf/lines.json',
];
// NOTE: assets/audio/adhan/adhan.mp3 (~2.4MB) is intentionally NOT precached —
// it is cached cache-first on first play (isAdhanRequest below), so install
// stays lean while repeat alerts work offline (OPEN-ISSUES #8).
// NOTE: /data/*.json is intentionally NOT precached — every data request is
// served (and cached) by staleWhileRevalidate into DATA_CACHE at runtime,
// so precached copies in SHELL_CACHE would be unreachable dead weight
// (~3.5MB of install bandwidth). First open populates DATA_CACHE instead.
//
// The two entries above are the one deliberate exception, and they are in
// SHELL rather than DATA on purpose. Every tap that starts a surah awaits
// quran-meta and mushaf-meta before the playback engine can build a session
// (startVerseSurah in js/app/handlers/quranAudio.js, then
// surahPlayback.start(), which refuses a session without an ayahCount), so
// on a cold cache those two files stand between a tap and any audio at all.
// They are tiny — 3.6 KB and 19 KB gzipped, 23 KB together.
//
// They cannot live in DATA_CACHE: putWithEviction drops the oldest third of
// that cache whenever a put hits quota, and DATA_CACHE is exactly where the
// offline-essentials batch writes ~1,400 corpus files. A copy written at
// install is the oldest thing in that cache, so the batch evicts precisely
// the two files it was meant to guarantee — observed on CI as the mushaf
// failing to open offline after the batch. SHELL_CACHE is never written by a
// data batch, so the copy survives it; staleWhileRevalidate below falls back
// to it on a DATA_CACHE miss and seeds DATA_CACHE as it serves. DATA_CACHE
// still wins whenever it holds the bytes, so a stale shell copy can never
// shadow a fresh one.
//
// Versioning: because these bytes now ship in the shell, a change to either
// file changes APP_SHELL bytes, and the shell-bytes contract forbids that
// without a version bump. That is the behaviour we want for a file every
// audio and mushaf path needs: a corpus change reaches readers as a release,
// not as a silent mid-session swap.
//
self.addEventListener('install', (event) => {
  // No skipWaiting() here, deliberately: on an UPDATE the new worker waits
  // until the person taps "Refresh" (app.js posts SKIP_WAITING below), so a
  // running session is never swapped underneath them mid-use. First
  // installs still activate immediately — there's no previous worker to
  // wait for.
  //
  // Precache requests use cache: 'reload' so they bypass the browser's
  // HTTP disk cache: without this, a stale heuristic-cached copy of an
  // asset can land in the brand-new cache and the "updated" app would
  // keep serving the old bytes (observed and reproduced in testing).
  //
  // (v4.3) a failed precache now FAILS the install (precacheShell
  // rethrows): the previous worker keeps serving — and the browser retries
  // the download on the next navigation — instead of a "successfully"
  // installed worker with an empty shell whose activate would delete the
  // old, working shell cache and leave the app offline-dead.
  // (2026-12-27) THE SWAP IS ATOMIC, AND IT IS THE WHOLE CONTRACT.
  // Until tonight the new worker waited here until a page asked it to take
  // over (SKIP_WAITING) or until the last old tab closed. On 5.17.357 that
  // served a reader TWO VERSIONS AT ONCE: the old worker answered for the
  // shell and the stylesheet out of its own cache while the composite pages'
  // assets - not in the old version's APP_SHELL at all - missed and came
  // back fresh from the network. Page 537 drew correctly beside page 536
  // drawn by a stylesheet from another version, with the version number in
  // the app still claiming the new release. Precache first, then take over:
  // a worker only claims once its cache is provably whole (precacheShell
  // throws on failure, so this line never runs on a partial shell).
  event.waitUntil(precacheShell().then(() => self.skipWaiting()));
});

/**
 * Precache with one automatic retry, a client-facing failure signal, and
 * (v4.3) a rethrow on final failure so `install` fails and the PREVIOUS
 * worker keeps controlling the page. addAll() is all-or-nothing: a single
 * transient 500 used to leave the app with an empty shell cache and
 * nothing but a console.warn to show for it — the person then had a
 * "successfully installed" app that was fully network-dependent, and the
 * next activate deleted the old working shell on top of it.
 */
async function precacheShell() {
  const cache = await caches.open(SHELL_CACHE);
  const requests = APP_SHELL.map((url) => new Request(url, { cache: 'reload' }));
  try {
    await cache.addAll(requests);
    // (v5.17.31) success signal to go with the precache-failed one below:
    // the page turns it into the install.shellReady flag (silent success —
    // a toast on every fresh install would be noise).
    try {
      const clientList = await self.clients.matchAll({ includeUncontrolled: true });
      for (const client of clientList) client.postMessage({ type: 'precache-complete' });
    } catch {
      /* no clients to notify */
    }
    return;
  } catch (err) {
    console.warn('[sw] precache failed — retrying once', err);
  }
  try {
    await cache.addAll(requests);
  } catch (err) {
    console.warn('[sw] precache failed', err);
    try {
      const clientList = await self.clients.matchAll({ includeUncontrolled: true });
      for (const client of clientList) client.postMessage({ type: 'precache-failed' });
    } catch {
      /* no clients to notify */
    }
    // (v4.3) fail the install: an empty shell must never activate over a
    // working one. The page surfaces a Retry toast (triggers.js) which
    // posts PRECACHE_RETRY; a failed install also makes the browser retry
    // on later navigations.
    throw err;
  }
}

// The client-side update flow (app.js) asks a waiting worker to take over
// immediately when the person taps "Refresh" on the update toast. The new
// worker then claims the page (below) and the app reloads into it.

/* (5.17.290) The page's clear and this worker both write the data caches, and
 * neither could see the other: a clear that deleted the cache while a
 * stale-while-revalidate refresh was in flight was re-seeded by that refresh,
 * and an activate-time migration could copy a reader's cleared files forward
 * into the new cache. The page now tells this worker when it is clearing, and
 * the worker pauses its own data writes until the clear is done plus a short
 * grace period. The marker is in memory for the common case and mirrored into
 * the shell cache so a restarted worker still honours it; it is deliberately
 * NOT a per-write cache read, which would cost an I/O per cached file. */
const CLEAR_GRACE_MS = 30000;
const CLEAR_MARKER_KEY = '/__data-clear-marker';
let clearInFlight = 0;
let clearGraceUntil = 0;
let clearMarkerPromise = null;

/**
 * (5.17.291) The read is cached as a PROMISE, not a boolean. A boolean set
 * before the await let a second caller entering during the read return
 * immediately with the grace still at zero, and write into a cache a clear owns.
 */
function readClearMarkerOnce() {
  if (!clearMarkerPromise) clearMarkerPromise = loadClearMarker();
  return clearMarkerPromise;
}

async function loadClearMarker() {
  try {
    const shell = await caches.open(SHELL_CACHE);
    const hit = await shell.match(CLEAR_MARKER_KEY);
    if (!hit) return;
    const stamp = await hit.json().catch(() => null);
    const at = Number(stamp?.at) || 0;
    // A marker written by a clear that never sent its end (the page died, or the
    // worker was restarted mid-clear) still protects the grace window and then
    // expires: a worker that refused writes forever would be worse than the race.
    if (at && Date.now() - at < CLEAR_GRACE_MS) clearGraceUntil = at + CLEAR_GRACE_MS;
    else await shell.delete(CLEAR_MARKER_KEY).catch(() => {});
  } catch {
    /* no marker is the normal case */
  }
}

async function clearClearMarker() {
  try {
    const shell = await caches.open(SHELL_CACHE);
    await shell.delete(CLEAR_MARKER_KEY);
  } catch {
    /* the in-memory flags already say writes may resume */
  }
}

async function writeClearMarker() {
  try {
    const shell = await caches.open(SHELL_CACHE);
    await shell.put(
      CLEAR_MARKER_KEY,
      new Response(JSON.stringify({ at: Date.now() }), {
        headers: { 'content-type': 'application/json' },
      })
    );
  } catch {
    /* the in-memory flag still holds for this worker's lifetime */
  }
}

async function clearMarkerActive() {
  await readClearMarkerOnce();
  return clearInFlight > 0 || Date.now() < clearGraceUntil;
}

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  else if (event.data && event.data.type === 'DATA_CLEAR_BEGIN') {
    // The page waits for this ack before it deletes anything: postMessage is
    // asynchronous, so deleting first would leave the same window, only smaller.
    clearInFlight += 1;
    event.waitUntil(
      writeClearMarker().then(() => {
        event.ports?.[0]?.postMessage({ type: 'DATA_CLEAR_ACK' });
      })
    );
  } else if (event.data && event.data.type === 'DATA_CLEAR_END') {
    clearInFlight = Math.max(0, clearInFlight - 1);
    // (5.17.291) No grace on the normal path. The page deletes before it sends
    // this, so writes are safe again the moment it arrives; leaving a grace here
    // refused the writes a batch makes straight afterwards, which showed the
    // reader rows stuck at 0 of N and then a success sentence over the top. The
    // grace still exists for the crash path: a marker found at startup with no
    // end message behind it.
    clearGraceUntil = 0;
    event.waitUntil(clearClearMarker());
  } else if (event.data && event.data.type === 'GET_VERSION') {
    // (v5.17.224, C40) the update toast names the version this worker carries.
    event.ports?.[0]?.postMessage({ type: 'version', version: VERSION });
  } else if (event.data && event.data.type === 'PRECACHE_RETRY') {
    // (v4.3) the page's "precache failed → Retry" toast gives the failed
    // install another attempt at filling this worker's shell cache.
    event.waitUntil(
      precacheShell()
        .then(() => self.skipWaiting())
        .catch(() => {
          try {
            self.clients
              .matchAll({ includeUncontrolled: true })
              .then((clientList) => {
                for (const client of clientList) client.postMessage({ type: 'precache-failed' });
              })
              .catch(() => {});
          } catch {
            /* nothing more we can do */
          }
        })
    );
  } else if (event.data && event.data.type === 'schedule-prayer-triggers') {
    // Prayer-alert reliability (v3.20): the page hands over the next 24h of
    // pre-computed adhan alerts; see the section below.
    event.waitUntil(
      schedulePrayerTriggers(event.data.plan)
        .then((result) => {
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({ type: 'schedule-prayer-triggers-result', ...result });
          }
        })
        .catch(() => {
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({
              type: 'schedule-prayer-triggers-result',
              armed: 0,
              supported: false,
            });
          }
        })
    );
  }
});

/* ------------------------------------------------------------------ */
/* Prayer-alert reliability (v3.20)                                    */
/* ------------------------------------------------------------------ */
// Until now, adhan alerts only fired while a tab was open. The page (via
// js/alertTriggers.js, a pure ES module) computes the next 24h of alerts
// and posts them here. This worker stores the plan in IndexedDB, arms each
// entry as a browser-level timestamped notification trigger where the
// Notification Triggers API exists (fires even with every tab closed),
// cancels stale arms, and — where periodic background sync is available —
// shows any alert whose time passed while nothing was open.
//
// NOTE: sw.js is a CLASSIC worker and cannot import ES modules. The three
// small helpers below are deliberate inline mirrors of js/alertTriggers.js
// (sanitizePlan / selectDueAlerts / pruneFiredMap); tests/alertTriggers.test.js
// asserts these mirror markers exist so the two cannot silently diverge.

const ALERT_DB = 'nur-alerts';
const ALERT_DB_VERSION = 1;
const ALERT_PLAN_KEY = 'plan';
const ALERT_FIRED_KEY = 'fired';
const ALERT_TAG_PREFIX = 'prayer-';
const ALERT_MAX_LATENESS_MS = 15 * 60 * 1000;

function alertDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(ALERT_DB, ALERT_DB_VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    // (review v3.21): an upgrade blocked by a lingering old-generation
    // connection previously hung the promise forever — fail it instead.
    req.onblocked = () => reject(new Error('alert DB open blocked'));
  });
}

async function alertKvGet(key) {
  const db = await alertDb();
  // (review v3.21): connections were leaked (never closed) — close them.
  try {
    return await new Promise((resolve, reject) => {
      const req = db.transaction('kv', 'readonly').objectStore('kv').get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
}

async function alertKvPut(key, value) {
  const db = await alertDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

// --- inline mirrors of js/alertTriggers.js (keep in sync; test-enforced) ---
function alertCleanStr(v, max) {
  return typeof v === 'string' ? v.slice(0, max) : '';
}

function sanitizePlan(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const e of raw) {
    if (!e || typeof e !== 'object') continue;
    const ts = Number(e.ts);
    if (!Number.isFinite(ts) || ts <= 0) continue;
    const key = alertCleanStr(e.key, 120);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      key,
      kind: e.kind === 'prayer' ? 'prayer' : '',
      name: alertCleanStr(e.name, 30),
      ts,
      title: alertCleanStr(e.title, 300),
      body: alertCleanStr(e.body, 300),
      tag: alertCleanStr(e.tag, 60),
    });
    if (out.length >= 16) break;
  }
  out.sort((a, b) => a.ts - b.ts);
  return out;
}

function selectDueAlerts(plan, nowMs, firedMap, maxLatenessMs = ALERT_MAX_LATENESS_MS) {
  if (!Array.isArray(plan)) return [];
  const fired = firedMap && typeof firedMap === 'object' ? firedMap : {};
  return plan.filter(
    (e) =>
      e &&
      Number.isFinite(e.ts) &&
      e.ts <= nowMs &&
      nowMs - e.ts <= maxLatenessMs &&
      !Object.prototype.hasOwnProperty.call(fired, e.key)
  );
}

function pruneFiredMap(firedMap, nowMs, maxAgeMs = 48 * 60 * 60 * 1000, maxKeys = 200) {
  const fired = firedMap && typeof firedMap === 'object' ? firedMap : {};
  const cutoff = nowMs - maxAgeMs;
  const out = {};
  for (const k of Object.keys(fired)) {
    const at = Number(fired[k]);
    if (Number.isFinite(at) && at >= cutoff) out[k] = at;
  }
  // (review v3.21): the mirror omitted the module's 200-key cap — a drift
  // the marker-grep test could never see. Body now matches js/alertTriggers.js.
  const keys = Object.keys(out).sort((a, b) => out[a] - out[b]);
  while (keys.length > maxKeys) delete out[keys.shift()];
  return out;
}
// --------------------------------------------------------------------------

function alertTriggersSupported() {
  try {
    return (
      typeof Notification !== 'undefined' &&
      'showTrigger' in Notification.prototype &&
      typeof self.TimestampTrigger === 'function'
    );
  } catch {
    return false;
  }
}

async function showPrayerAlert(entry) {
  const options = {
    body: entry.body || '',
    tag: entry.tag || entry.key,
    icon: 'assets/icons/icon-192.png',
    data: { key: entry.key },
  };
  if (alertTriggersSupported()) options.showTrigger = new TimestampTrigger(entry.ts);
  await self.registration.showNotification(entry.title || '', options);
}

async function schedulePrayerTriggers(plan) {
  const clean = sanitizePlan(plan);
  try {
    await alertKvPut(ALERT_PLAN_KEY, { plan: clean, savedAt: Date.now() });
  } catch (err) {
    console.warn('[sw] alert plan persist failed', err);
  }

  let supported = false;
  let armed = 0;
  try {
    supported = alertTriggersSupported();
  } catch {
    supported = false;
  }

  if (supported) {
    // Cancel previously armed triggers that are no longer in the plan
    // (toggled-off prayer, revoked permission, replaced plan). includeTriggered
    // only exists on browsers with the triggers API; degrade quietly.
    const keepTags = new Set(clean.map((e) => e.tag || e.key).filter(Boolean));
    let existing = [];
    try {
      existing = await self.registration.getNotifications({ includeTriggered: true });
    } catch {
      try {
        existing = await self.registration.getNotifications();
      } catch {
        existing = [];
      }
    }
    for (const n of existing) {
      if (typeof n.tag === 'string' && n.tag.startsWith(ALERT_TAG_PREFIX) && !keepTags.has(n.tag)) {
        try {
          n.close();
        } catch {
          /* already gone */
        }
      }
    }
    for (const entry of clean) {
      try {
        await showPrayerAlert(entry);
        armed += 1;
      } catch (err) {
        console.warn('[sw] alert trigger arm failed', err);
      }
    }
  }

  return { armed, supported };
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag !== 'prayer-alert-sync') return;
  event.waitUntil(handlePrayerAlertSync());
});

// (review v3.21): tapping a worker-shown prayer alert used to do nothing —
// focus the running app if any window is open, otherwise open it.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of clientList) {
        if ('focus' in client) return client.focus();
      }
      return self.clients.openWindow('/');
    })()
  );
});

// Best-effort catch-up for browsers WITHOUT notification triggers: when the
// browser grants a periodic sync (installed PWA, Chromium, its own cadence),
// show any planned alert whose time passed while nothing was open — never
// more than ALERT_MAX_LATENESS_MS late, and never the same alert twice.
async function handlePrayerAlertSync() {
  let stored;
  try {
    stored = await alertKvGet(ALERT_PLAN_KEY);
  } catch {
    return;
  }
  const now = Date.now();
  // (review v3.21): a plan saved more than ~its own 24h window ago is stale
  // — the page would have re-armed on any open. Never show from it.
  if (!stored || !Number.isFinite(stored.savedAt) || now - stored.savedAt > 30 * 60 * 60 * 1000) {
    return;
  }
  const plan = sanitizePlan(stored && stored.plan);
  if (!plan.length) return;
  let fired = {};
  try {
    fired = (await alertKvGet(ALERT_FIRED_KEY)) || {};
  } catch {
    fired = {};
  }
  const due = selectDueAlerts(plan, now, fired);
  let shown = false;
  for (const entry of due) {
    try {
      await showPrayerAlert(entry);
      fired[entry.key] = now;
      shown = true;
    } catch {
      /* notification permission may have been revoked mid-flight */
    }
  }
  if (shown) {
    try {
      await alertKvPut(ALERT_FIRED_KEY, pruneFiredMap(fired, now));
    } catch {
      /* a re-show later is better than a crash here */
    }
  }
}

/**
 * (v5.17.328, C105) The path a shell entry is stored under, relative to the
 * scope, which is how APP_SHELL names it.
 *
 * The completeness check compared `new URL(req.url).pathname` - which on a
 * project deployment is `/nur-al-dhikr/js/app.js` - against APP_SHELL's
 * `js/app.js`, and neither of its two lookups stripped the scope. On this
 * deployment it therefore counted 0 of 324 on every activation, took the
 * "new shell incomplete, keep the old caches" branch, and never deleted a
 * stale shell. That is why a reader who updated kept running the version they
 * first installed: the check could not pass, and `caches.match` then served
 * the oldest copy it found.
 */
function shellRelativePath(request) {
  let path;
  try {
    path = new URL(request.url).pathname;
  } catch {
    return '';
  }
  let scopePath = '/';
  try {
    scopePath = new URL(self.registration.scope).pathname;
  } catch {
    /* keep the root default */
  }
  const rel =
    scopePath !== '/' && path.startsWith(scopePath)
      ? path.slice(scopePath.length)
      : path.replace(/^\//, '');
  return rel === '' ? './' : rel;
}

/**
 * (v5.17.328, C105) The shell cache, and only the shell cache. `caches.match`
 * searches every cache in creation order, so a worker that had just updated to
 * 327 would answer a page's `js/core/config.js` with 326's bytes out of an
 * older cache it did not create and never deleted. A worker serves only from
 * the cache it owns.
 */
async function shellMatch(request) {
  const shell = await caches.open(SHELL_CACHE);
  return shell.match(request);
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    migrateDataCache()
      .then(() => refreshReleaseStampedData())
      .then(() => caches.keys())
      .then(async (keys) => {
        // (v4.3) never delete the old shell cache when the new one is
        // incomplete: a partially-filled shell (a mid-waiting-worker retry,
        // a crashed addAll before the rethrow guard existed) must not leave
        // BOTH shells broken. Old caches are only cleaned up once the new
        // shell is provably complete; leftovers are swept by the next
        // successful activate.
        let newShellCount = -1;
        try {
          const shell = await caches.open(SHELL_CACHE);
          // (5.17.291) Count only the app's own shell entries. The clear marker
          // lives in this cache too, so counting raw keys let a shell missing one
          // real file pass as complete, and activate then deleted the old caches.
          // The marker stays here rather than in a cache of its own because the
          // cleanup below deletes every cache that is not the shell or the data
          // cache, which is this very code.
          const wanted = new Set(APP_SHELL);
          newShellCount = (await shell.keys()).filter((req) => {
            const rel = shellRelativePath(req);
            return wanted.has(rel);
          }).length;
        } catch {
          newShellCount = -1;
        }
        const shellComplete = newShellCount >= APP_SHELL.length;
        if (!shellComplete) {
          console.warn(
            '[sw] new shell incomplete (' +
              newShellCount +
              '/' +
              APP_SHELL.length +
              ', scope ' +
              self.registration.scope +
              ') — keeping old caches'
          );
          return;
        }
        await Promise.all(
          keys
            .filter((k) => k !== SHELL_CACHE && k !== DATA_CACHE && k !== MUSHAF_FONT_CACHE)
            .map((k) => caches.delete(k))
        );
      })
      .then(() => healShell().catch(() => {}))
      .then(() => self.clients.claim())
  );
});

/**
 * (v5.17.327, C100a) The files a release itself rewrites, so their bytes are
 * expected to differ between two versions for a reason the reader can see.
 *
 * migrateDataCache copies every old data entry forward, which is right for
 * content - a surah, a tafsir edition, a downloaded book is the same text in
 * the new version and re-fetching 13MB on a bad connection to prove it is the
 * opposite of the offline promise. It is wrong for these: the release list
 * carried forward from the previous version is what the reader saw when the
 * update prompt appeared, so the first load after updating showed the old
 * notes and the reader had to open the list twice to see what changed.
 *
 * So they migrate like everything else - the offline fallback stays - and then
 * activate replaces them from the network, which is one small JSON per release
 * and no content. Only files something in the app actually reads belong here;
 * data/manifest.json is version-stamped too but nothing on the client reads it,
 * and a request per activation for a file nobody opens is a cost with no fix
 * behind it.
 */
const RELEASE_STAMPED_DATA = ['data/whats-new.json'];

async function refreshReleaseStampedData() {
  // Same rule as the migration and the refresh path: a clear owns the data
  // caches while it runs, and writing here is how a file the reader just
  // removed comes back.
  if (await clearMarkerActive()) return;
  let cache;
  try {
    cache = await caches.open(DATA_CACHE);
  } catch {
    return;
  }
  await Promise.all(
    RELEASE_STAMPED_DATA.map(async (path) => {
      let url;
      try {
        url = new URL(path, self.registration.scope).toString();
        // no-store: the point is the bytes this version shipped, not whatever
        // an HTTP cache kept from the version before it.
        const response = await fetch(url, { cache: 'no-store' });
        if (response && response.status === 200) {
          await cache.put(url, response.clone()).catch(() => {});
        }
      } catch {
        /* offline: the migrated copy stays, and SWR refreshes it on first use */
      }
    })
  );
}

/**
 * A release must not delete the person's offline content. Every previous
 * version wiped `*-data` wholesale on activate — downloaded Sahih books
 * (13MB Bukhari), visited surahs, tafsir editions — forcing a full re-fetch
 * on bad connections, directly contradicting the "cached offline forever"
 * promise. Before deleting old caches, copy their data entries forward into
 * the new DATA_CACHE (SWR refreshes content freshness afterwards).
 *
 * (v5.17.2, audit F-05) bounded migration: at most MIGRATE_ENTRY_CAP
 * entries per old cache are copied (low-storage devices must never spike
 * past quota mid-upgrade), and an old cache is deleted ONLY when every
 * entry landed — a partial copy keeps the source so no ayah is lost.
 */
const MIGRATE_ENTRY_CAP = 3000;
async function migrateDataCache() {
  // (5.17.290) A clear owns the data caches while it runs: copying entries
  // forward here is exactly how a cleared file comes back.
  if (await clearMarkerActive()) return;
  let keys;
  try {
    keys = await caches.keys();
  } catch {
    return;
  }
  const oldDataCaches = keys.filter((k) => k.endsWith('-data') && k !== DATA_CACHE);
  if (!oldDataCaches.length) return;
  let target;
  try {
    target = await caches.open(DATA_CACHE);
  } catch {
    return;
  }
  for (const key of oldDataCaches) {
    let old;
    try {
      old = await caches.open(key);
    } catch {
      continue;
    }
    let requests;
    try {
      requests = await old.keys();
    } catch {
      continue;
    }
    let failed = 0;
    let settled = 0;
    for (const req of requests) {
      if (settled >= MIGRATE_ENTRY_CAP) break;
      settled += 1;
      try {
        const response = await old.match(req);
        if (response) await target.put(req, response);
      } catch {
        failed += 1;
      }
    }
    // Fully migrated (or empty) source: drop the duplicate so the upgrade
    // never costs 2x storage. Partial copies keep the old cache intact.
    if (failed === 0 && settled >= requests.length) {
      try {
        await caches.delete(key);
      } catch {
        /* orphaned old cache: quota-safe, cleaned next activate */
      }
    }
  }
}

/**
 * cache.put with quota awareness: on failure evict the least-recently-
 * SERVED third of the cache and retry once. A rejected put used to discard
 * a response that had just arrived successfully over the network, handing
 * the caller the {error:'offline'} stub instead of real data.
 * (v4.3) eviction order is now honest LRU-ish: serving a cached entry
 * re-inserts it (staleWhileRevalidate below), so cache.keys() insertion
 * order tracks recency — the oldest third is the least-recently-used
 * third, and the surah the person is actively reading (always the most
 * recently served) is never the eviction victim.
 */
/**
 * Write one face, or none of them.
 *
 * A failed put empties the bucket: a partial set is a mushaf with holes, and the
 * row that promises the printed page has no way to say which pages are missing.
 */
async function putFace(cache, request, response) {
  try {
    await cache.put(request, response);
    return true;
  } catch {
    try {
      const keys = await cache.keys();
      await Promise.all(keys.map((k) => cache.delete(k)));
    } catch {
      /* a bucket that cannot be emptied leaves the row honest: the probe counts it */
    }
    return false;
  }
}

async function putWithEviction(cache, request, response) {
  try {
    await cache.put(request, response);
    return;
  } catch {
    /* fall through to eviction */
  }
  try {
    const keys = await cache.keys();
    const evict = keys.slice(0, Math.max(1, Math.ceil(keys.length / 3)));
    await Promise.all(evict.map((k) => cache.delete(k)));
    await cache.put(request, response);
  } catch {
    /* genuinely out of quota — serve without caching */
  }
}

function isDataRequest(url) {
  return (
    url.pathname.includes('/data/') &&
    (url.pathname.endsWith('.json') || url.pathname.endsWith('.json.gz'))
  );
}

/**
 * (v5.17.26, OPEN-ISSUES #8) the bundled adhan recording (~2.4MB) is NOT
 * precached — matching by path suffix so it keeps working under any scope
 * the app is served from.
 */
function isAdhanRequest(url) {
  return url.pathname.endsWith('assets/audio/adhan/adhan.mp3');
}

/**
 * (B6) refresh recency on a hit: delete + re-insert moves the entry to
 * the end of cache.keys() insertion order, turning the eviction policy
 * into least-recently-SERVED (see putWithEviction). Re-inserts whatever
 * is CURRENT at call time — callers must run this after revalidation
 * settles, never concurrently with it.
 */
async function bumpRecency(cache, request) {
  // (5.17.291) The delete-and-re-insert below is a write. It runs one line after
  // the guarded refresh in the same function, so leaving it unguarded put the
  // entry straight back after a clear: match, clear deletes, put re-inserts.
  if (await clearMarkerActive()) return;
  const current = await cache.match(request);
  if (!current) return;
  const copy = current.clone();
  await cache.delete(request);
  await cache.put(request, copy);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    // Everything cross-origin (audio CDN, etc.) passes straight through
    // uncached — except the one on-demand tafsir host, which gets a
    // permanent cache-first entry the moment the person downloads it.
    if (url.hostname === TAFSIR_REMOTE_HOST) {
      event.respondWith(cacheFirstCrossOrigin(request));
      return;
    }
    // The printed page's face: cache-first into its own bucket, so a page whose
    // face has been downloaded draws with no connection and a page whose face has
    // not been downloaded is a network request that simply fails.
    if (url.hostname === MUSHAF_FONT_HOST) {
      event.respondWith(cacheFirstCrossOrigin(request, MUSHAF_FONT_CACHE));
    }
    return;
  }

  if (isDataRequest(url)) {
    event.respondWith(staleWhileRevalidate(request, event));
    return;
  }

  if (isAdhanRequest(url)) {
    // Cache-on-first-use: the first alert fetches from the network and
    // cacheFirst stores the full 200 response (a 206 range slice is never
    // stored — see the status guard in cacheFirst); every later alert,
    // online or offline, plays from the shell cache.
    event.respondWith(cacheFirst(request));
    return;
  }

  if (request.mode === 'navigate') {
    // Cached shell first, refreshed in the background: a cold launch on a
    // slow connection previously blocked on the network timeout even with
    // the entire shell precached — the opposite of offline-first.
    event.respondWith(cachedShellNavigation(request, event));
    return;
  }

  event.respondWith(cacheFirst(request));
});

/**
 * (2026-12-27) THE SHELL HEALS ITSELF. A complete precache is not a permanent
 * one: the browser reclaims cache storage under pressure, and a shell that has
 * lost entries serves a page that is half this version and half the network's -
 * which is how a reader came to see one mushaf page drawn in the wrong face
 * while its neighbour was right, with the app still reporting the new version.
 *
 * Every navigation now checks the shell against the list this version promises
 * and refetches what is missing, before the page needs it. A page that can be
 * half-old is impossible rather than merely reported; the report stays, because
 * a shell that had to heal is a fact worth counting.
 */
async function healShell() {
  let cache;
  try {
    cache = await caches.open(SHELL_CACHE);
  } catch {
    return { missing: 0, healed: 0 };
  }
  const present = new Set();
  try {
    for (const req of await cache.keys()) present.add(shellRelativePath(req));
  } catch {
    return { missing: 0, healed: 0 };
  }
  const missing = APP_SHELL.filter((rel) => !present.has(rel));
  if (!missing.length) return { missing: 0, healed: 0 };
  let healed = 0;
  for (const rel of missing) {
    try {
      const response = await fetch(new Request(rel, { cache: 'reload' }));
      if (response && response.status === 200) {
        await cache.put(rel, response);
        healed += 1;
      }
    } catch {
      /* offline: the next navigation tries again */
    }
  }
  reportShellMiss(
    'healed ' + healed + '/' + missing.length + ': ' + missing.slice(0, 8).join(', ')
  );
  return { missing: missing.length, healed };
}

async function cachedShellNavigation(request, event) {
  // (2026-12-27) Heal before serving: the navigation is the moment the reader
  // is about to draw a page, so it is the moment a half-filled shell must not
  // be handed one.
  if (event) event.waitUntil(healShell().catch(() => {}));
  const cached = await shellMatch('index.html');
  const networkFetch = fetch(request)
    .then(async (response) => {
      // (v4.3) status 200 only: a 206 partial (media-style range request)
      // is `ok:true` but cache.put() rejects it with a TypeError.
      if (response && response.status === 200) {
        try {
          const cache = await caches.open(SHELL_CACHE);
          await cache.put('index.html', response.clone());
        } catch {
          /* background refresh is best-effort */
        }
      }
      return response;
    })
    .catch(() => null);
  if (cached) {
    // (v4.3) the background refresh must outlive respondWith — without
    // waitUntil the worker can be terminated before the put lands.
    if (event) event.waitUntil(networkFetch);
    return cached;
  }
  const fresh = await networkFetch;
  return fresh || (await shellMatch('offline.html')) || Response.error();
}

/** Is this relative path one this version promises to precache? */
function isPrecachedShellPath(rel) {
  return typeof rel === 'string' && rel !== '' && APP_SHELL.includes(rel);
}

/**
 * (2026-12-27) Say it once, on the console and to the page, when a precached
 * asset is not in the precache. Silence here is what let a mixed-version
 * session look like a broken page rather than a broken worker.
 */
const shellMissReported = new Set();
function reportShellMiss(rel) {
  if (shellMissReported.has(rel)) return;
  shellMissReported.add(rel);
  console.error('[sw] shell asset missing from the precache of ' + VERSION + ': ' + rel);
  self.clients
    .matchAll({ includeUncontrolled: true })
    .then((clientList) => {
      for (const client of clientList) client.postMessage({ type: 'shell-miss', path: rel });
    })
    .catch(() => {});
}

async function cacheFirst(request) {
  const cached = await shellMatch(request);
  if (cached) return cached;
  // (2026-12-27) A file this version precaches must never be missing from
  // this version's cache: if it is, the worker and its cache disagree about
  // which version is running, which is exactly the state that drew one page
  // of the Qur'an from two different releases. Serving it from the network
  // would paper that over, so it is reported instead - loudly, once per
  // path, and the request still completes so a reader is never blocked by
  // our own bookkeeping.
  if (isPrecachedShellPath(shellRelativePath(request))) {
    reportShellMiss(shellRelativePath(request));
  }
  try {
    const response = await fetch(request);
    // (v4.3) status 200 only before caching: 206 responses are ok:true but
    // un-cacheable (put throws); the floating put is also awaited-errored
    // now instead of silently rejecting.
    if (response && response.status === 200) {
      const cache = await caches.open(SHELL_CACHE);
      cache.put(request, response.clone()).catch(() => {
        /* best-effort fill; quota errors surface via putWithEviction paths */
      });
    }
    return response;
  } catch {
    // (B13) no cache fallback can exist here: `cached` was null past the
    // early return above, so say so plainly instead of implying one.
    return Response.error();
  }
}

async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(DATA_CACHE);
  let cached = await cache.match(request);
  if (!cached) {
    // The shell holds the two metadata files the audio and mushaf paths
    // cannot start without. A DATA_CACHE miss is normal after a big download
    // batch evicted them, so serve the shell copy and seed DATA_CACHE with it
    // — the network refresh below still runs and still wins when it lands.
    const shell = await caches.open(SHELL_CACHE);
    const fromShell = await shell.match(request);
    if (fromShell) {
      cached = fromShell;
      // (5.17.290) Same rule as the refresh below: no data writes while a clear
      // is in flight, or the clear's work is undone by a seed.
      if (!(await clearMarkerActive())) cache.put(request, fromShell.clone()).catch(() => {});
    }
  }
  const networkFetch = fetch(request)
    .then((response) => {
      // Store the fresh copy WITHOUT delaying the response: the refresh
      // rides waitUntil (legal here — respondWith is still awaiting this
      // promise, so the event is active). If the event has already
      // settled (cache-hit path), the refresh degrades to best-effort.
      const refresh = (async () => {
        // (5.17.290) A clear in flight owns the data caches. Writing here is
        // how a file the reader just removed comes back a moment later.
        if (response && response.status === 200 && !(await clearMarkerActive())) {
          await putWithEviction(cache, request, response.clone()).catch(() => {});
        }
        // (B6) recency AFTER revalidation settles: the old code bumped
        // recency in a second concurrent waitUntil (delete + re-insert of
        // the stale copy), which could land after the network put and
        // overwrite fresh bytes with stale ones. Serialized here, the
        // bump re-inserts whatever is current — fresh when revalidation
        // succeeded, the stale copy only when it didn't.
        await bumpRecency(cache, request).catch(() => {});
      })();
      try {
        if (event) event.waitUntil(refresh);
      } catch {
        /* event settled — untracked best-effort refresh */
      }
      return response;
    })
    .catch(() => null);

  return (
    cached ||
    (await networkFetch) ||
    // (v4.3) 503, not 200: the old 200-OK stub slipped through fetchJSON's
    // !res.ok guard and poisoned every error+Retry path — {error:'offline'}
    // got cached as real data, rendered as empty content, and the Retry
    // affordance built in v4.1 never appeared. A 503 makes fetchJSON throw,
    // which is exactly the path the loadErrors machinery was built for.
    offlineStub()
  );
}

/**
 * (v5.2.20, F-015) The offline stub in one place: both SW fallbacks and
 * the app's fetchJSON guard (which rejects the {error:'offline'} shape)
 * agree on this exact body + status. Wire-identical to the two inline
 * copies it replaces.
 */
function offlineStub() {
  return new Response(JSON.stringify({ error: 'offline' }), {
    status: 503,
    statusText: 'Offline',
    headers: { 'Content-Type': 'application/json' },
  });
}

async function cacheFirstCrossOrigin(request, cacheName = DATA_CACHE) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response && response.status === 200) {
      // (5.17.291) Same rule as every other data write: a clear in flight owns
      // the caches, and this path had no guard at all. The page faces are not
      // study data and are cleared by their own row, so the marker does not
      // apply to them - a reader clearing tafsir must not stop their faces being
      // stored while they are still downloading.
      if (cacheName !== DATA_CACHE || !(await clearMarkerActive())) {
        // (2026-12-30, verdict fa18e628) THE FACE BUCKET IS ALL OR NOTHING.
        // putWithEviction drops the FIRST third of a cache's keys, and for this
        // bucket that is pages 1..202 - al-Fatiha and al-Baqarah, the pages every
        // reader opens. The Cache API keeps no access times, so there is no LRU
        // order to use instead. A put that cannot fit therefore empties the
        // bucket rather than leaving a mushaf with its beginning missing, and the
        // row then reads not-downloaded instead of claiming a page set.
        if (cacheName === MUSHAF_FONT_CACHE) await putFace(cache, request, response.clone());
        else await putWithEviction(cache, request, response.clone());
      }
      return response;
    }
    return response;
  } catch {
    // (v4.3) 503 stub — same rationale as staleWhileRevalidate. For a face there
    // is no stub that helps: the @font-face request fails and the page falls
    // back, which is what it did before this bucket existed.
    return cacheName === DATA_CACHE ? offlineStub() : Response.error();
  }
}
