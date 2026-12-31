/**
 * views/audioManager.js
 * Reciters & offline downloads:
 *  - searchable catalog of 312 mushafs (mp3quran + quranicaudio) + the
 *    user's custom reciters,
 *  - per-surah download grid for the selected moshaf with Download All,
 *    per-file delete, moshaf wipe, storage usage bar,
 *  - custom-reciter form (any server following 001.mp3…114.mp3).
 *
 * Downloads run through app.js (the only place allowed to fetch); this
 * view is a pure template over state + the download registry.
 */

import { t, isRTL } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { escapeHTML, highlightMatch, pickLocale, toEasternArabicNumerals } from '../core/utils.js';
import { QURAN_RECITERS, reciterDisplayName } from '../core/config/quran.js';
import {
  verseVoiceFor,
  queueSignature,
  normalizeRepeat,
  normalizeLoop,
  REPEAT_CYCLE,
  LOOP_CYCLE,
} from '../services/surahPlayback.js';
import { SLEEP_TIMER_CHOICES, nextSleepRung } from '../domain/sleepTimer.js';
import {
  searchReciters,
  reciterCatalogPage,
  findMoshaf,
  rewayaAr,
  translationLabel,
} from '../services/audioCatalog.js';
import { isSurahMissing } from '../services/moshafAvailability.js';
import { batchEligibility, downloadActionKey } from '../domain/audioBatch.js';
import { digits, fileCount } from '../core/i18n/plural.js';
import { formatBytes } from '../services/audioStore.js';
import { skeletonReciterRows } from '../ui/skeleton.js';
import { emptyStateHTML, loadErrorStateHTML } from '../ui/emptyState.js';
import { VIEWS } from '../core/config.js';
import { buildHash } from '../core/router.js';
import { readListeningList } from '../domain/lastPosition.js';
import { surahNameFrom } from '../domain/surahName.js';

function surahName(state, n, lang) {
  // One language at a time, like every other name in the app: Arabic reads
  // «البقرة», English reads "Al-Baqarah". The transliteration beside the
  // Arabic was the only place a reader met the same name twice, and the only
  // place a screen reader in Arabic read a Latin name aloud.
  // (C108) The fallback is a count, not a reference. `#N` is this app's
  // reference form (the numeral rule's #4757 - an identifier a reader carries
  // to another book or site), so a download row labelled `#1` read as a
  // dangling reference where it means "the first surah", and a screen reader
  // in Arabic announced "hash one". A count localizes through the digits
  // helper below, and the label is built from the same `quran.surah` string the
  // reader meets in every other surah reference, so no new copy arrives here.
  return (
    surahNameFrom(state.quran.meta?.surahs, n, lang) ||
    `${t('quran.surah', lang)} ${digits(n, lang)}`
  );
}

/**
 * (NF03-RESUME) interrupted-batch banner: shows only when the rehydrated
 * resume prompt names the SELECTED moshaf and no batch is running.
 * Resume reuses Download All (it recomputes the missing set); Dismiss
 * forgets the queue. Exported for unit tests.
 */
export function resumeBannerHTML(state, selected, lang) {
  const resume = state.audioManager?.batchResume;
  if (!resume || resume.moshaf !== selected?.id || state.audioManager?.batchRunning) return '';
  if (!Number.isFinite(Number(resume.left)) || Number(resume.left) <= 0) return '';
  return `
      <div class="dl-resume" role="status">
        <p class="dl-resume__text">${escapeHTML(t('audio.batchResume', lang, { n: digits(resume.left, lang) }))}</p>
        <div class="dl-resume__actions">
          <button type="button" class="btn btn--primary btn--sm" data-action="audio-download-all" data-moshaf="${escapeHTML(selected.id)}">
            ${icon('download', { size: 14 })} ${escapeHTML(t('audio.batchResumeGo', lang))}
          </button>
          <button type="button" class="btn btn--ghost btn--sm" data-action="audio-batch-dismiss" data-moshaf="${escapeHTML(selected.id)}">
            ${escapeHTML(t('common.close', lang))}
          </button>
        </div>
      </div>`;
}

/** (v5.17.252, C42) how many recent places the audio view lists. */
export const AUDIO_RECENT_MAX = 5;

/**
 * (v5.17.252, C42) Recently listened: the bounded list of places the reader
 * stopped at, newest first, each carrying its own saved second. The tap runs
 * the same surah-play action the Home row uses, so it resumes that surah at
 * that ayah and second; nothing here starts audio on its own. One reader
 * (readListeningList) feeds this and the Home head row, so the two surfaces
 * cannot disagree about what is recent.
 */
function recentlyListHTML(state, lang) {
  const list = readListeningList(state);
  if (!list.length) return '';
  const rows = list
    .slice(0, AUDIO_RECENT_MAX)
    .map((rec) => {
      const name =
        surahNameFrom(state.quran?.meta?.surahs, rec.surah, lang) ||
        `${t('quran.surah', lang)} ${rec.surah}`;
      const pos = rec.positionSec > 0 ? ` data-position="${rec.positionSec}"` : '';
      return `
      <a class="worship-row" href="${buildHash(VIEWS.QURAN, { id: String(rec.surah) })}" data-action="surah-play" data-surah="${rec.surah}" data-from="${rec.ayah}"${pos}>
        <span class="worship-row__icon">${icon('quran', { size: 16 })}</span>
        <span class="worship-row__name">${escapeHTML(name)}</span>
        <span class="worship-row__value" dir="auto">${escapeHTML(t('audio.recentlyValue', lang, { n: rec.ayah }))}</span>
        <span class="worship-row__go" aria-hidden="true">${icon(isRTL(lang) ? 'chevronLeft' : 'chevronRight', { size: 13 })}</span>
      </a>`;
    })
    .join('');
  return `
    <section class="panel panel--recent" aria-labelledby="recent-list-title">
      <h2 class="panel__title" id="recent-list-title">${escapeHTML(t('audio.recentlyListened', lang))}</h2>
      <div class="recent-list">${rows}</div>
    </section>`;
}

export function renderAudio(state) {
  const lang = state.settings.language;
  const q = state.audioManager?.query || '';
  const hits = searchReciters(q, state.settings.customReciters || []);
  const selectedId = state.settings.audio.moshafId;
  const selected = selectedId ? findMoshaf(selectedId, state.settings.customReciters || []) : null;
  const downloads = state.audioDownloads || {};

  const catalogPage = reciterCatalogPage(hits, selected, state.audioManager?.visibleCount);
  const audition = state.audioManager?.audition || null;
  const renderRow = (r, pinned = false) => {
    const active = r.id === selectedId;
    // (v5.17.191, C21) audition before choosing: one small play/stop
    // control per row (Surah 112 from this reciter's own server). The
    // playing row shows the stop glyph and aria-pressed; a failed sample
    // (unreachable, offline, CORS-blocked) shows the honest unavailable
    // chip and the control stays so a retry is one tap.
    const auditionHere = audition && audition.id === r.id;
    const auditionPlaying = !!(auditionHere && audition.status === 'playing');
    const auditionBtn = `<button type="button" class="icon-btn icon-btn--sm reciter-row__audition${auditionPlaying ? ' is-playing' : ''}" data-action="audio-audition-toggle" data-id="${escapeHTML(r.id)}" aria-pressed="${auditionPlaying ? 'true' : 'false'}" aria-label="${escapeHTML(t(auditionPlaying ? 'audio.auditionStop' : 'audio.auditionPlay', lang))}">${icon(auditionPlaying ? 'stop' : 'play', { size: 14 })}</button>`;
    const auditionError =
      auditionHere && audition.status === 'error'
        ? `<span class="chip chip--muted reciter-row__audition-error">${escapeHTML(t('audio.sampleUnavailable', lang))}</span>`
        : '';
    // Riwaya renders localized in AR (unmapped Latin omitted, never leaked).
    const rewaya = lang === 'ar' ? rewayaAr(r.rewaya) : String(r.rewaya || '');
    const trans = translationLabel(r, lang);
    const subBits = [
      r.nameAr && r.nameEn && lang === 'ar' ? r.nameEn : r.nameAr || '',
      rewaya,
      trans,
    ].filter(Boolean);
    // (v5.17.27, OPEN-ISSUES #13) whole-surah honesty in the picker
    // itself: every moshaf row carries the no-ayah-timings chip (the
    // fileModeNote sentence as its title). Verse rows below carry none.
    const timingBadge = ` <span class="chip chip--muted" title="${escapeHTML(t('audio.fileModeNote', lang))}">${escapeHTML(t('audio.wholeSurahBadge', lang))}</span>`;
    return `
    <div class="reciter-row ${active ? 'reciter-row--active' : ''}">
      <button type="button" class="reciter-row__main" data-action="audio-select-moshaf" data-id="${escapeHTML(r.id)}" aria-pressed="${active ? 'true' : 'false'}">
        <span class="reciter-row__name">${pinned ? `<span class="reciter-row__selected-label">${t('audio.selectedOutside', lang)}</span>` : ''}${highlightMatch(lang === 'ar' && r.nameAr ? r.nameAr : r.nameEn, String(q).split(/\s+/))}</span><span class="reciter-row__badges">${trans ? ` <span class="chip chip--muted">${escapeHTML(trans)}</span>` : ''}${timingBadge}</span>
        ${subBits.length ? `<span class="reciter-row__sub">${escapeHTML(subBits.join(' — '))}</span>` : ''}
      </button>
      ${auditionBtn}${auditionError}
      ${r.source === 'custom' ? `<button type="button" class="icon-btn icon-btn--sm" data-action="audio-remove-custom" data-id="${escapeHTML(r.id)}" aria-label="${t('common.delete', lang)}">${icon('trash', { size: 14 })}</button>` : ''}
    </div>`;
  };
  const rows = catalogPage.rows.map((r) => renderRow(r)).join('');
  const pinnedRow = catalogPage.pinned ? renderRow(catalogPage.pinned, true) : '';

  let grid = '';
  if (selected) {
    const doneCount = Object.keys(downloads).filter((k) => k.startsWith(`${selected.id}:`)).length;
    const totalBytes = Object.entries(downloads)
      .filter(([k]) => k.startsWith(`${selected.id}:`))
      .reduce((n, [, v]) => n + (v.bytes || 0), 0);
    // Header metadata, localized: Arabic riwaya/translation labels in AR.
    const selRewaya =
      lang === 'ar' ? rewayaAr(selected.rewaya) || selected.rewaya : selected.rewaya;
    const selTrans = translationLabel(selected, lang);

    const cells = [];
    for (let n = 1; n <= 114; n += 1) {
      const key = `${selected.id}:${n}`;
      const dl = downloads[key];
      // v3.14 Phase C: an in-flight download shows a spinner cell (and the
      // tap is ignored by the handler), so a 2MB fetch never reads as a
      // dead button.
      const busy = !!(state.audioDownloading && state.audioDownloading[key]);
      // Learned availability: surahs the server 404'd stay disabled with
      // an honest label instead of failing on every tap.
      // (v5.17.53, merged-plan item 6) the cell carries the ONE missing-data
      // frame hook (audio-missing); the reciter-specific reason stays in the
      // title/aria-label because "not from THIS reciter" is load-bearing.
      const unavailable = !dl && isSurahMissing(selected.id, n);
      const label = lang === 'ar' ? t('quran.surah', lang) + ' ' + digits(n, lang) : String(n);
      // (v5.10.2) one-button cells: a downloaded surah PLAYS on tap (the
      // unified quran-play-surah toggle — pause/resume in place, offline
      // blob aware), with delete kept as the small trailing button; an
      // undownloaded cell downloads exactly as before.
      const cellAction = dl ? 'quran-play-surah' : 'audio-download-surah';
      cells.push(`
      <div class="dl-cell ${dl ? 'dl-cell--done' : ''}${busy ? ' dl-cell--busy' : ''}${unavailable ? ' dl-cell--missing missing-data missing-data--audio-missing' : ''}">
        <button type="button" class="dl-cell__btn" data-action="${cellAction}" data-moshaf="${escapeHTML(selected.id)}" data-surah="${n}"
          ${unavailable ? 'disabled aria-disabled="true"' : ''}
          title="${escapeHTML(unavailable ? t('audio.surahUnavailable', lang) : surahName(state, n, lang))}"
          aria-label="${escapeHTML(unavailable ? `${surahName(state, n, lang)} — ${t('audio.surahUnavailable', lang)}` : `${surahName(state, n, lang)} — ${dl ? t('audio.play', lang) : t('audio.downloadFile', lang)}`)}">
          <span class="dl-cell__num">${label}</span>
          <span class="dl-cell__name">${escapeHTML(surahName(state, n, lang))}</span>
          <span class="dl-cell__state">${dl ? icon('play', { size: 13 }) : busy ? `<span class="dl-cell__spinner" role="status" aria-label="${t('common.loading', lang)}"></span>` : unavailable ? icon('close', { size: 13 }) : icon('download', { size: 13 })}</span>
        </button>
        ${
          dl
            ? `<span class="dl-cell__bytes">${formatBytes(dl.bytes, lang)}</span>
        <button type="button" class="dl-cell__delete" data-action="audio-delete-surah" data-moshaf="${escapeHTML(selected.id)}" data-surah="${n}" aria-label="${escapeHTML(`${surahName(state, n, lang)} — ${t('audio.deleteFile', lang)}`)}" title="${escapeHTML(t('audio.deleteFile', lang))}">${icon('trash', { size: 11 })}</button>`
            : ''
        }
      </div>`);
    }

    // (C68) The bulk action names how many files the tap would actually queue,
    // from the same eligibility the handler uses. When nothing is eligible it
    // is not an action at all, and the two zero states say different things.
    const batch = batchEligibility({
      downloads: state.audioDownloads,
      moshafId: selected.id,
      isUnavailable: (n) => isSurahMissing(selected.id, n),
    });
    const batchCount = batch.eligible.length;
    const batchKey = downloadActionKey(batchCount);
    const batchLabel = batchKey
      ? t(batchKey, lang, {
          n:
            batchKey === 'audio.downloadMany'
              ? digits(batchCount, lang)
              : fileCount(batchCount, lang, { grammaticalCase: 'gen' }),
        })
      : '';
    const batchStatus = batchCount
      ? ''
      : batch.allDownloaded
        ? t('audio.allDone', lang)
        : t('audio.noneAvailable', lang);

    grid = `
    <section class="panel panel--dl">
      <div class="panel__header">
        <h2>${escapeHTML(lang === 'ar' && selected.nameAr ? selected.nameAr : selected.nameEn)}${selRewaya ? ` — ${escapeHTML(selRewaya)}` : ''}${selTrans ? ` <span class="chip chip--muted">${escapeHTML(selTrans)}</span>` : ''}</h2>
        <span class="chip__count">${digits(doneCount, lang)} / ${digits(114, lang)} · ${formatBytes(totalBytes, lang)}</span>
      </div>
      ${resumeBannerHTML(state, selected, lang)}
      <div class="dl-actions">
        ${
          state.audioManager?.batchRunning
            ? `<button type="button" class="btn btn--danger btn--sm" data-action="audio-batch-stop" data-moshaf="${escapeHTML(selected.id)}">
          ${icon('close', { size: 14 })} ${t('audio.batchStop', lang)}
        </button>`
            : batchCount
              ? `<button type="button" class="btn btn--primary btn--sm" data-action="audio-download-all" data-moshaf="${escapeHTML(selected.id)}">
          ${icon('download', { size: 14 })} ${escapeHTML(batchLabel)}
        </button>`
              : `<p class="dl-status" role="status">${escapeHTML(batchStatus)}</p>`
        }
        <button type="button" class="btn btn--secondary btn--sm" data-action="audio-play-moshaf" data-moshaf="${escapeHTML(selected.id)}">
          ${icon('play', { size: 14 })} ${t('audio.playFirst', lang)}
        </button>
        ${doneCount ? `<button type="button" class="btn btn--ghost btn--sm" data-action="audio-delete-moshaf" data-moshaf="${escapeHTML(selected.id)}">${icon('trash', { size: 13 })} ${t('audio.deleteAll', lang)}</button>` : ''}
      </div>
      <div class="dl-grid">${cells.join('')}</div>
    </section>`;
  }

  // One screen for every voice: the 16 verse-by-verse CDN voices ride
  // along here (streaming-only — no per-surah files to download), so the
  // verse-voice vs full-mushaf picker split stops hiding them from each other.
  const verseRows = QURAN_RECITERS.map(
    (r) => `
    <button type="button" class="reciter-row ${state.settings.reciter === r.id ? 'reciter-row--active' : ''}" data-action="set-setting" data-key="reciter" data-value="${r.id}" aria-pressed="${state.settings.reciter === r.id}">
      <span class="reciter-row__name">${escapeHTML(pickLocale({ en: r.nameEn, ar: r.nameAr }, lang))}</span>
      ${state.settings.reciter === r.id ? icon('check', { size: 16 }) : ''}
    </button>`
  ).join('');
  const verseSection = `
  <details class="panel audio-secondary-disclosure">
    <summary class="audio-secondary-disclosure__summary">${t('audio.verseVoices', lang)}</summary>
    <div class="audio-secondary-disclosure__body">
      <p class="panel__subtext">${t('audio.verseVoicesHint', lang)}</p>
      <div class="reciter-list">${verseRows}</div>
    </div>
  </details>`;

  // (v5.2.61) offline verse packs: per-surah ayah audio for the ACTIVE
  // voice (no separate picker — packs always follow settings.reciter).
  // Status rides the ephemeral audioVerse cache (IDB truth, rescanned on
  // view open); busy spinners ride the shared audioDownloading registry.
  const voice = typeof state.settings.reciter === 'string' ? state.settings.reciter : '';
  const packs = (state.audioVerse && state.audioVerse[voice]) || {};
  const voiceMeta = state.quran.meta?.surahs || [];
  const ayahCountOf = (n) => voiceMeta.find((s) => Number(s.number) === n)?.ayahCount;
  let packDone = 0;
  let packTotal = 0;
  const packCells = [];
  for (let n = 1; n <= 114; n += 1) {
    const total = Math.floor(Number(ayahCountOf(n))) || 0;
    const done = Math.max(0, Math.floor(Number(packs[n]?.done)) || 0);
    if (total > 0) {
      packDone += Math.min(done, total);
      packTotal += total;
    }
    const key = `verse:${voice}:${n}`;
    const busy = !!(state.audioDownloading && state.audioDownloading[key]);
    const complete = total > 0 && done >= total;
    const label = lang === 'ar' ? t('quran.surah', lang) + ' ' + digits(n, lang) : String(n);
    const cellAction = complete ? 'verse-pack-delete' : 'verse-pack-download';
    packCells.push(`
      <div class="dl-cell ${complete ? 'dl-cell--done' : ''}${busy ? ' dl-cell--busy' : ''}">
        <button type="button" class="dl-cell__btn" data-action="${cellAction}" data-voice="${escapeHTML(voice)}" data-surah="${n}"
          title="${escapeHTML(surahName(state, n, lang))}"
          aria-label="${escapeHTML(surahName(state, n, lang))} — ${complete ? t('audio.deleteFile', lang) : t('audio.downloadFile', lang)}">
          <span class="dl-cell__num">${label}</span>
          <span class="dl-cell__name">${escapeHTML(surahName(state, n, lang))}</span>
          <span class="dl-cell__state">${complete ? icon('check', { size: 13 }) : busy ? `<span class="dl-cell__spinner" role="status" aria-label="${t('common.loading', lang)}"></span>` : icon('download', { size: 13 })}</span>
        </button>
        ${total > 0 ? `<span class="dl-cell__bytes">${digits(Math.min(done, total), lang)}/${digits(total, lang)}</span>` : ''}
      </div>`);
  }
  const versePacks = `
  <details class="panel panel--dl audio-secondary-disclosure">
    <summary class="audio-secondary-disclosure__summary">${t('audio.versePacks', lang)} <span class="chip__count">${digits(packDone, lang)} / ${digits(packTotal, lang)}</span></summary>
    <div class="audio-secondary-disclosure__body">
      <p class="panel__subtext">${t('audio.versePacksHint', lang)}</p>
      <div class="dl-grid">${packCells.join('')}</div>
    </div>
  </details>`;

  const storageRow = `
  <details class="panel audio-secondary-disclosure">
    <summary class="audio-secondary-disclosure__summary">${t('audio.customTitle', lang)}</summary>
    <div class="audio-secondary-disclosure__body">
      <form class="editor-form" data-form="audio-custom-reciter">
        <label class="field">${t('audio.customName', lang)}<input class="input" name="name" required placeholder="${t('audio.customNamePh', lang)}" /></label>
        <label class="field">${t('audio.customServer', lang)}<input class="input" name="server" dir="ltr" required placeholder="https://example.com/quran/" /></label>
        <p class="panel__subtext">${t('audio.customHint', lang)}</p>
        <div class="editor-form__actions">
          <button type="submit" class="btn btn--primary btn--sm">${t('common.save', lang)}</button>
        </div>
      </form>
    </div>
  </details>`;

  // (REORG Phase 7) Qur'an listening is the book's listening depth: the
  // List/Word/Audio switch carries the hop back to the mushaf and the
  // reader with existing navigate actions only — no new view, no new
  // handler, no interstitial. The Audio segment is active here.
  // (2026-12-31, Main) THE TWO PREFERENCES, SIDE BY SIDE, WHERE THEY ARE SET.
  // A reader who wonders why the verse session plays a different voice goes where the voice is chosen,
  // and this reads the SAME state the notice and the console bar read: verseVoiceFor(settings.reciter)
  // is what verse playback will use, and settings.audio.moshafId is the full-surah choice. When both
  // resolve to one person the two lines simply carry the same name - that is the state a reader most
  // wants to confirm, so nothing here may look like a warning: no chip, no accent, no colour.
  const verseVoiceName = reciterDisplayName(verseVoiceFor(state.settings.reciter).id, lang);
  const fullSurahName = (() => {
    const id = state.settings.audio?.moshafId;
    // (2026-12-31, Main) TWO EMPTY STATES, AND THEY ARE DIFFERENT. A reader who has never chosen a
    // full-surah reciter gets a word; an id we cannot name gets a dash. The dash is not "unavailable" -
    // that would assert something about the reciter - it says we cannot say, and when the catalog has
    // failed the same screen already carries the error and its retry. Never "loading": the row and the
    // error state must not be on screen saying two different things, which is the fault 5.17.407 removed
    // from the mushaf.
    if (!id) return t('audio.voicePairNotSet', lang);
    const found = findMoshaf(id, state.settings.customReciters || []);
    if (found) return pickLocale({ en: found.nameEn, ar: found.nameAr }, lang);
    return '\u2014';
  })();
  const voicePairRow = `
    <dl class="voice-pair" data-voice-pair>
      <div class="voice-pair__row">
        <dt class="voice-pair__label">${t('audio.verseVoiceRow', lang)}</dt>
        <dd class="voice-pair__value" data-voice-pair-verse>${escapeHTML(verseVoiceName)}</dd>
      </div>
      <div class="voice-pair__row">
        <dt class="voice-pair__label">${t('audio.fullSurahRow', lang)}</dt>
        <dd class="voice-pair__value" data-voice-pair-full>${escapeHTML(fullSurahName)}</dd>
      </div>
    </dl>`;

  return `
  <section class="view view--audio">
    <h1 class="view__title">${t('audio.title', lang)}</h1>
    ${voicePairRow}
    <p class="view__subtitle">${t('audio.subtitle', lang)}</p>
    <div class="search-bar audio-search">
      <span class="search-bar__icon" aria-hidden="true">${icon('search', { size: 18 })}</span>
      <input type="search" class="search-bar__input" id="audio-search-input"
        placeholder="${t('audio.searchPh', lang)}" aria-label="${t('audio.searchPh', lang)}" value="${escapeHTML(q)}"
        data-bind="audio-search" autocomplete="off" />
    </div>
    ${
      state.loadErrors?.['reciters-catalog']
        ? loadErrorStateHTML({ lang, tierKey: 'reciters-catalog', t })
        : !state.audioManager?.catalogReady && !hits.length
          ? skeletonReciterRows(lang, 6)
          : ''
    }
    ${q ? '' : recentlyListHTML(state, lang)}
    ${q ? '' : verseSection}
    ${q ? '' : buildPlaybackDefaults(state, lang)}
    ${pinnedRow ? `<div class="reciter-list reciter-list--selected">${pinnedRow}</div>` : ''}
    <p class="audio-catalog-count" role="status">${t('audio.catalogCount', lang, { x: digits(catalogPage.shown, lang), y: digits(catalogPage.total, lang) })}</p>
    ${rows ? `<div class="reciter-list">${rows}</div>` : state.audioManager?.catalogReady && !hits.length ? emptyStateHTML({ iconName: 'volume', title: t('search.noResults', lang), hint: t('audio.noResultsHint', lang) }) : ''}
    ${catalogPage.shown < catalogPage.total ? `<div class="audio-catalog-actions"><button type="button" class="btn btn--secondary" data-action="audio-catalog-more">${t('audio.catalogNext', lang, { n: digits(catalogPage.pageSize, lang) })}</button><button type="button" class="btn btn--ghost" data-action="audio-catalog-all">${t('audio.catalogAll', lang)}</button></div>` : ''}

    ${grid}
    ${q ? '' : versePacks}
    ${renderQueuePanel(state, lang)}
    ${storageRow}
    <p class="view__meta">${t('audio.note', lang)}</p>
  </section>`;
}

/**
 * (v5.12.0) Playback defaults: direct picks for the per-ayah repeat
 * default, the live range loop, and file-mode sleep — the same settings
 * the player chips cycle, without the tapping. No new data-actions: one
 * [data-audio-pref] change arm (handlers/audio.js) serves all three.
 */
function buildPlaybackDefaults(state, lang) {
  const audio = state.settings.audio || {};
  const rep = normalizeRepeat(audio.ayahRepeat);
  const repOpts = REPEAT_CYCLE.map(
    (n) =>
      `<option value="${n}"${n === rep ? ' selected' : ''}>${n === -1 ? '∞' : `×${n}`}</option>`
  ).join('');
  const live = state.surahPlayback?.active === true;
  const loop = normalizeLoop(state.surahPlayback?.loop);
  const loopOpts = LOOP_CYCLE.map(
    (n) =>
      `<option value="${n}"${n === loop ? ' selected' : ''}>${n === 1 ? escapeHTML(t('audio.loopOnce', lang)) : `×${n}`}</option>`
  ).join('');
  const sleeping = state.player?.sleepEnabled === true;
  const sleepMinutes = sleeping ? Number(state.player?.sleepMinutes) : null;
  const sleepLabel =
    sleeping && SLEEP_TIMER_CHOICES.includes(sleepMinutes)
      ? t('units.m', lang, { n: digits(sleepMinutes, lang) })
      : '';
  const sleepControlLabel =
    sleeping && sleepLabel
      ? `${t('audio.sleepTimer', lang)} — ${sleepLabel}`
      : t('audio.sleepTimer', lang);
  return `
  <details class="panel audio-secondary-disclosure">
    <summary class="audio-secondary-disclosure__summary">${t('audio.playbackDefaults', lang)}</summary>
    <div class="audio-secondary-disclosure__body">
      <p class="panel__subtext">${t('audio.playbackDefaultsHint', lang)}</p>
      <div class="editor-form">
      <label class="field">${t('audio.repeatAyah', lang)}<select class="select" data-audio-pref="ayahRepeat">${repOpts}</select></label>
      <label class="field">${t('audio.rangeLoop', lang)}<select class="select" data-audio-pref="loop"${live ? '' : ' disabled aria-disabled="true"'}>${loopOpts}</select>
        <span class="editor-form__note">${escapeHTML(live ? t('audio.loopMode', lang) : t('audio.loopNeedsSession', lang))}</span></label>
      <label class="field">${t('audio.sleepTimer', lang)}
        <button type="button" class="btn btn--secondary btn--sm" data-action="audio-sleep-cycle" aria-pressed="${sleeping}" aria-label="${escapeHTML(sleepControlLabel)}" title="${escapeHTML(sleepControlLabel)}">
          ${icon('bed', { size: 14 })}
          <span>${escapeHTML(sleeping && sleepLabel ? sleepLabel : t('audio.sleepOff', lang))}</span>
        </button>
        <span class="editor-form__note">${escapeHTML(t('audio.sleepFileHint', lang))}</span></label>
      </div>
    </div>
  </details>`;
}

/**
 * Recitation queues: named lists of (surah, from, to) ranges played in
 * order through the verse-by-verse engine. Ranges are saved from any
 * ayah-range picker; queues play from here.
 */
function renderQueuePanel(state, lang) {
  const lists = state.playlists || [];
  const playingId =
    state.surahPlayback?.active && Array.isArray(state.surahPlayback.queue)
      ? queueIdOf(state)
      : null;
  const itemLabel = (it) => {
    const name = surahName(state, it.surah, lang);
    const range = it.to != null && it.to !== it.from ? `:${it.from}–${it.to}` : `:${it.from}`;
    return `${name} ${range}`;
  };
  // (C71) Accessible names for the two removal controls, which both used to be
  // announced as "Delete". The numeric position and the range reference are
  // isolated as LTR runs, and a user-chosen queue name with FSI/PDI so a mixed
  // direction name is not forced into one script. t() escapes every
  // interpolated value, so the finished label is already attribute-safe:
  // escaping it again would double-encode the queue name.
  const LRI = '\u2066';
  const FSI = '\u2068';
  const PDI = '\u2069';
  const isolateRef = (text) => `${LRI}${text}${PDI}`;
  const isolateName = (text) => `${FSI}${text}${PDI}`;
  const deleteQueueLabel = (name) =>
    t('playlist.deleteQueueAria', lang, { queue: isolateName(String(name || '')) });
  const removeRangeLabel = (position, range, name) =>
    t('playlist.removeRangeAria', lang, {
      position: isolateRef(String(position)),
      range: isolateRef(String(range)),
      queue: isolateName(String(name || '')),
    });
  const rows = lists
    .map(
      (p) => `
    <div class="queue-row">
      <div class="queue-row__head">
        <span class="queue-row__name">${escapeHTML(p.name)}</span>
        <span class="chip__count">${digits(p.items.length, lang)}</span>
        <button type="button" class="btn ${playingId === p.id ? 'btn--primary' : 'btn--secondary'} btn--sm" data-action="playlist-play" data-id="${escapeHTML(p.id)}">
          ${icon(playingId === p.id ? 'stop' : 'play', { size: 14 })} ${t(playingId === p.id ? 'audio.reciteStop' : 'playlist.playQueue', lang)}
        </button>
        <button type="button" class="icon-btn icon-btn--sm" data-action="playlist-rename" data-id="${escapeHTML(p.id)}" aria-label="${t('playlist.renameTitle', lang)}" title="${t('playlist.renameTitle', lang)}">
          ${icon('edit', { size: 14 })}
        </button>
        <button type="button" class="icon-btn icon-btn--sm" data-action="playlist-delete" data-id="${escapeHTML(p.id)}" aria-label="${deleteQueueLabel(p.name)}">
          ${icon('trash', { size: 14 })}
        </button>
      </div>
      ${
        p.items.length
          ? `<ol class="queue-row__items">${p.items
              .map((it, i) => {
                // One computation per row, used by both the visible
                // reference and the accessible name, so the two can never
                // disagree.
                const label = itemLabel(it);
                return `
            <li class="queue-row__item">
              <span class="queue-row__item-label" dir="auto">${escapeHTML(label)}</span>
              <button type="button" class="icon-btn icon-btn--sm" data-action="playlist-move-item" data-id="${escapeHTML(p.id)}" data-index="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="${t('settings.moveUp', lang)}" title="${t('settings.moveUp', lang)}">
                ${icon('chevronUp', { size: 13 })}
              </button>
              <button type="button" class="icon-btn icon-btn--sm" data-action="playlist-move-item" data-id="${escapeHTML(p.id)}" data-index="${i}" data-dir="1" ${i === p.items.length - 1 ? 'disabled' : ''} aria-label="${t('settings.moveDown', lang)}" title="${t('settings.moveDown', lang)}">
                ${icon('chevronDown', { size: 13 })}
              </button>
              <button type="button" class="icon-btn icon-btn--sm" data-action="playlist-remove-item" data-id="${escapeHTML(p.id)}" data-index="${i}" aria-label="${removeRangeLabel(i + 1, label, p.name)}">
                ${icon('close', { size: 13 })}
              </button>
            </li>`;
              })
              .join('')}</ol>`
          : `<p class="empty-hint">${t('playlist.empty', lang)}</p>`
      }
    </div>`
    )
    .join('');
  return `
    <details class="panel panel--queue audio-secondary-disclosure">
      <summary class="audio-secondary-disclosure__summary">${t('playlist.title', lang)}</summary>
      <div class="audio-secondary-disclosure__body">
        <div class="panel__actions">
          <button type="button" class="btn btn--secondary btn--sm" data-action="playlist-create">
            ${icon('plus', { size: 14 })} ${t('playlist.create', lang)}
          </button>
        </div>
        <p class="panel__subtext">${t('playlist.hint', lang)}</p>
        ${rows || `<p class="empty-hint">${t('playlist.noQueues', lang)}</p>`}
      </div>
    </details>`;
}

/**
 * Which saved queue (if any) the running verse session is playing: the
 * engine holds the item list, not the playlist id, so match by exact item
 * sequence against saved lists.
 */
function queueIdOf(state) {
  const sig = queueSignature(state.surahPlayback?.queue);
  if (!sig) return null;
  return (state.playlists || []).find((p) => queueSignature(p.items) === sig)?.id || null;
}
