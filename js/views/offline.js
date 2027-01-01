/**
 * views/offline.js — the Offline library (v5.3.0): one-tap bulk download
 * of every on-demand text corpus, per-group status, a storage meter, and
 * a pointer to reciter-audio downloads (which stay per-reciter in Audio).
 */
import { t, isRTL, dateLocale } from '../core/i18n.js';
import { digits } from '../core/i18n/plural.js';
import { icon } from '../core/icons.js';
import { buildHash } from '../core/router.js';
import { escapeHTML } from '../core/utils.js';
import { VIEWS } from '../core/config.js';
import { backupSummaryHTML } from './backupSummary.js';
import { OFFLINE_GROUPS } from '../domain/offline.js';
import { formatBytes } from '../services/audioStore.js';

function fmtDate(at, lang) {
  try {
    return new Date(at).toLocaleDateString(dateLocale(lang, 'en-US'), {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

/**
 * (2026-12-30, Main's ruling) ONE RULE FOR ALL SEVEN ROWS, and the button follows
 * the state it sits beside.
 *
 * The screen showed "Not downloaded" with a Repair button on three rows and
 * "Not downloaded" with a Download button on two others, two rows apart: a reader
 * was told he had broken something he never touched. The states are the same
 * three the status line uses, so the action reads them the same way.
 *
 * @returns {'download'|'repair'|'none'} what the row offers
 */
export function rowAction(measured, stored) {
  if (!measured || !(Number(measured.total) > 0)) return 'download';
  const missing = Math.max(0, Number(measured.total) - Number(measured.present));
  if (missing === 0) return 'none'; // it is here: nothing to fetch
  if (missing === Number(measured.total)) {
    // Never downloaded says Download; a row that WAS downloaded and lost its
    // files says Repair, because that is the state that has something to mend.
    return stored && Number(stored.total) > 0 && Number(stored.done) >= Number(stored.total)
      ? 'repair'
      : 'download';
  }
  return 'repair'; // a real partial download is the one state that is a repair
}

function groupStatusHTML(status, group, lang, probe, unknown = false) {
  // (CR-99) What the caches say beats what the last job said. A measured row
  // leads with the gap and never shows a date beside one; a measured complete
  // row keeps the date it already had. No probe result means the stored row
  // stands unchanged.
  const measured = probe ? probe[group.id] : null;
  // (2026-12-30) THE MUSHAF ROW IS ONLY DONE WHEN THE FACES ARE HERE TOO. It used
  // to complete on 605 JSON files while not one printed face was on the device,
  // and that is the claim Ahmed photographed: a page that says it is downloaded
  // and draws as something else with no connection. One badge, and it means both.
  if (
    group.id === 'mushaf' &&
    measured &&
    measured.total > 0 &&
    measured.present >= measured.total
  ) {
    const faces = probe ? probe.mushafFonts : null;
    if (faces && faces.total > 0 && faces.present < faces.total) {
      return `<span class="offline-row__status offline-row__status--gap">${escapeHTML(
        t('offline.mushafNeedsFonts', lang)
      )}</span>`;
    }
  }
  if (measured && measured.total > 0) {
    const missing = Math.max(0, measured.total - measured.present);
    if (missing === 0) {
      const done = status?.[group.id];
      return `<span class="offline-row__status offline-row__status--done">${icon('check', { size: 14 })} ${escapeHTML(t('offline.complete', lang))}${done?.at ? ` · ${escapeHTML(fmtDate(done.at, lang))}` : ''}</span>`;
    }
    // (2026-12-30, Main's ruling) THREE STATES, AND THEY ARE DIFFERENT FACTS.
    // Nothing on the device and nothing ever recorded is NOT a fault report: a
    // reader who never tapped the row, or who removed the download on purpose,
    // is told it is not downloaded. A row that DID record a finished download
    // says it was downloaded and is gone, because browser storage can be taken
    // back and that is a different fact. "604 of 604 files missing" is neither:
    // it reads as a fault in both cases. The count stays for a real partial
    // download, which is the one state where it is the honest answer.
    const stored = status?.[group.id];
    if (missing === measured.total) {
      if (stored && stored.total > 0 && stored.done >= stored.total) {
        return `<span class="offline-row__status offline-row__status--gap">${escapeHTML(
          t('offline.wasDownloadedMissing', lang)
        )}</span>`;
      }
      return `<span class="offline-row__status missing-data missing-data--offline-missing">${escapeHTML(
        t('offline.notDownloaded', lang)
      )}</span>`;
    }
    return `<span class="offline-row__status offline-row__status--gap">${escapeHTML(t('offline.missingOfTotal', lang, { missing: digits(missing, lang), total: digits(measured.total, lang) }))}</span>`;
  }
  // (C75) A check that could not run says so, rather than falling through to
  // the stored row or to "Not downloaded": both of those are confident claims.
  if (unknown && !measured) {
    return `<span class="offline-row__status offline-row__status--unknown">${escapeHTML(t('offline.checkUnknown', lang))}</span>`;
  }
  const st = status?.[group.id];
  if (st && st.total > 0 && st.done >= st.total) {
    return `<span class="offline-row__status offline-row__status--done">${icon('check', { size: 14 })} ${escapeHTML(t('offline.complete', lang))}${st.at ? ` · ${escapeHTML(fmtDate(st.at, lang))}` : ''}</span>`;
  }
  if (st && st.total > 0) {
    return `<span class="offline-row__status">${escapeHTML(t('offline.partial', lang, { done: digits(st.done, lang), total: digits(st.total, lang) }))}</span>`;
  }
  // (v5.17.53, merged-plan item 6) not-downloaded rows carry the ONE
  // missing-data frame hook; the short row words stay (block contexts use
  // missingData.offline-missing, the identical sentence).
  return `<span class="offline-row__status missing-data missing-data--offline-missing">${escapeHTML(t('offline.notDownloaded', lang))}</span>`;
}

export function renderOffline(state) {
  const lang = state.settings.language;
  const jobs = state.offlineJobs || {};
  const status = state.settings.offline || {};
  const running = jobs.running === true;
  const compressed = state.settings.compressedDownloads === true;
  // (v5.17.17) Absent means ON: the essentials batch is default-on, so this
  // must read `!== false` or an un-upgraded install would show it disabled.
  // Deliberately NOT disabled while a batch runs: this pref only decides
  // what the NEXT batch does, so flipping it mid-download is harmless and
  // greying it out just makes the screen feel stuck.
  const essentialsAuto = state.settings.offlineEssentialsAuto !== false;
  const pct = jobs.total > 0 ? Math.min(100, Math.round((jobs.done / jobs.total) * 100)) : 0;
  // One source for every figure on this screen: the button and the explanation
  // beside it read the same groups, so they cannot disagree. A number typed
  // into a sentence is a number that goes stale silently.
  const sumGroupMB = (key) => OFFLINE_GROUPS.reduce((n, g) => n + (Number(g[key]) || 0), 0);
  // (v5.17.299) What a download COSTS is the file size, on every surface that
  // says so — the same measure the hadith tiles state and the same number a
  // removal frees. The compressed figure belongs only to the sentence that
  // describes the compressed mode, where both numbers appear and each is
  // labelled with the mode it belongs to. A button quoting the compressed sum
  // beside a tile quoting one book's file size reads as "everything costs
  // barely more than Bukhari".
  const downloadAllMB = sumGroupMB('sizeMB');
  // (2026-12-30) THE ESSENTIALS SENTENCE READS THE SAME FIGURES THE ROWS DO. It
  // carried "about 3 MB" typed into the string while the rows beside it said 3
  // and 5, and the measured pair is 2.4 and 4.5 - the fault this branch spent the
  // day fixing, in the one sentence that describes the download. The two ids are
  // the two things the sentence names; the numbers come from the same list.
  const essentialsSize = formatBytes(
    OFFLINE_GROUPS.filter((g) => g.id === 'quran' || g.id === 'mushaf').reduce(
      (n, g) => n + (Number(g.sizeMB) || 0),
      0
    ) *
      1024 *
      1024,
    lang
  );
  // (CR-105) How many groups the probe actually found on the device. Null when
  // the probe has not run or could not run: the line then shows the catalog size
  // only, because a count it cannot stand behind is the thing this screen spent
  // the day removing.
  const probeNow = state.offlineProbe || null;
  const groupsOnDevice =
    probeNow && state.offlineProbeUnknown !== true
      ? OFFLINE_GROUPS.filter((g) => {
          const seen = probeNow[g.id];
          return seen && seen.total > 0 && seen.present >= seen.total;
        }).length
      : null;

  const quota = jobs.quota;
  const meter =
    quota && quota.quota > 0
      ? `<p class="panel__subtext">${escapeHTML(
          t('offline.storageMeter', lang, {
            used: formatBytes(quota.usage, lang),
            quota: formatBytes(quota.quota, lang),
          })
        )}</p>`
      : // (v5.17.53, merged-plan item 6) unknown quota keeps its exact words
        // and carries the ONE missing-data frame hook.
        `<p class="panel__subtext missing-data missing-data--offline-missing">${escapeHTML(t('offline.storageUnknown', lang))}</p>`;
  // (v5.2.75, PERF-02) audio-cache budget beside the device meter.
  const ac = jobs.audioCache;
  const audioMeter =
    ac && Number.isFinite(ac.bytes) && Number.isFinite(ac.cap) && ac.cap > 0
      ? `<p class="panel__subtext">${escapeHTML(
          t('offline.audioCacheMeter', lang, {
            used: formatBytes(ac.bytes, lang),
            cap: formatBytes(ac.cap, lang),
          })
        )}</p>`
      : '';
  // (v5.14.0, V10b) user-set budget slider (50–500 MiB) under the meter.
  const cacheMB = (() => {
    const n = Math.round(Number(state.settings.audio?.audioCacheMB));
    return Number.isFinite(n) && n >= 50 && n <= 500 ? n : 200;
  })();
  const cacheSlider = `
      <label class="field">${escapeHTML(t('offline.cacheLimit', lang))} · <span>${escapeHTML(
        formatBytes(cacheMB * 1024 * 1024, lang)
      )}</span>
        <input type="range" class="slider" min="50" max="500" step="50" value="${cacheMB}" dir="ltr" data-bind="audio-cache-limit" aria-label="${escapeHTML(t('offline.cacheLimit', lang))}" />
      </label>
      <p class="panel__subtext">${escapeHTML(t('offline.cacheLimitHint', lang))}</p>`;

  const probe = state.offlineProbe || null;
  const rows = OFFLINE_GROUPS.map((g) => {
    const mb = compressed ? g.gzMB : g.sizeMB;
    const measured = probe ? probe[g.id] : null;
    const action = rowAction(measured, status?.[g.id]);
    const needsRepair = action === 'repair';
    return `
    <div class="offline-row" data-offline-row="${g.id}">
      <span class="offline-row__icon">${icon('book', { size: 18 })}</span>
      <span class="offline-row__text">
        <span class="offline-row__name">${escapeHTML(t(`offline.group.${g.id}`, lang))}</span>
        <span class="offline-row__sub">${escapeHTML(
          t('offline.groupAbout', lang, { size: formatBytes(mb * 1024 * 1024, lang) })
        )}</span>
        ${
          g.id === 'mushafFonts'
            ? `<span class="offline-row__sub">${escapeHTML(t('offline.group.mushafFontsHint', lang))}</span>`
            : ''
        }
      </span>
      <div class="offline-row__actions">
        ${groupStatusHTML(status, g, lang, probe, state.offlineProbeUnknown === true)}
        ${
          action === 'none'
            ? ''
            : `<button type="button" class="btn btn--secondary btn--sm" data-action="offline-download-group" data-group="${g.id}" ${running ? 'disabled' : ''}>${icon(needsRepair ? 'refresh' : 'download', { size: 14 })} ${escapeHTML(t(needsRepair ? 'offline.repair' : 'offline.downloadGroup', lang))}</button>`
        }
        ${
          // (2026-12-30, verdict fa18e628 blocker 1) The faces are the one
          // download with no other way back: nothing else in the app deletes
          // that bucket. The control appears only when there is something to
          // free, same as a hadith book's removal, and it is the row's own
          // count that decides.
          g.id === 'mushafFonts' && measured && measured.present > 0
            ? `<button type="button" class="btn btn--ghost btn--sm" data-action="offline-remove-fonts" ${running ? 'disabled' : ''} aria-label="${escapeHTML(t('offline.removeFontsAria', lang))}" title="${escapeHTML(t('offline.removeFonts', lang))}">${icon('trash', { size: 14 })} ${escapeHTML(t('offline.removeFonts', lang))}</button>`
            : ''
        }
      </div>
    </div>`;
  }).join('');

  return `
  <section class="view view--offline">
    <header class="view-header view-header--row">
      <a class="back-link" href="${buildHash(VIEWS.SETTINGS)}" data-action="navigate" data-view="${VIEWS.SETTINGS}">${icon(isRTL(lang) ? 'chevronRight' : 'chevronLeft', { size: 18 })} ${t('nav.settings', lang)}</a>
      <h1 class="view__title">${t('nav.offline', lang)}</h1>
    </header>
    <p class="view__subtitle">${t('offline.lead', lang)}</p>

    <section class="offline-essentials offline-essentials--primary">
      <div class="panel__header"><h2>${t('offline.essentialsLabel', lang)}</h2></div>
      <p class="panel__subtext">${t('offline.essentialsBody', lang, { size: essentialsSize })}</p>
      <label class="mushaf-sheet__row mushaf-sheet__row--toggle">
        <span class="mushaf-sheet__label">${essentialsAuto ? escapeHTML(t('offline.essentialsBody', lang, { size: essentialsSize })) : escapeHTML(t('offline.essentialsOff', lang))}</span>
        <span class="switch">
          <input type="checkbox" data-action="offline-toggle-essentials-auto" ${essentialsAuto ? 'checked' : ''} />
          <span class="switch__track"></span>
        </span>
      </label>
    </section>

    <section class="panel">
      ${meter}
      ${audioMeter}
      ${cacheSlider}
      ${
        running
          ? `
      <div class="progress-bar" role="progressbar" aria-label="${t('offline.downloading', lang)}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
        <div class="progress-bar__fill" style="--p:${(pct / 100).toFixed(3)}"></div>
      </div>
      <p class="panel__subtext" dir="ltr">${jobs.done} / ${jobs.total}</p>
      <button type="button" class="btn btn--secondary" data-action="offline-stop">${icon('stop', { size: 14 })} ${t('offline.stop', lang)}</button>`
          : `
      ${
        // (2027-01-01, Main) A STOPPED BATCH LEAVES ITS BYTES BEHIND, AND THE SCREEN SAID NOTHING.
        // Pressing Stop cleared the progress line and the button and the panel went back to
        // "Download everything", while the files already fetched stayed in the cache - a reader
        // told nothing was downloaded while tens of megabytes of his storage were still occupied.
        // The counters are in the state the view already reads, so the line costs no new state and
        // no new CSS: it takes the same panel__subtext slot the progress line uses.
        //
        // This arm IS the not-running arm - the ternary above selects it only when no batch runs - so
        // the line needs no `running` test of its own. What decides it is jobs.stopped, which the batch
        // sets from rt.offlineBatchCancelled: a batch that FINISHED leaves done > 0 too, and so does a
        // repair on a device that already had everything, so the tally cannot decide this sentence.
        //
        // The sentence makes two claims and both are true: the files stay, and the next download picks
        // up from there, because runOfflineBatchInner reads the cache once and skips what is already in
        // it (CR-99). An earlier version of this comment said the resume claim was withheld; it was
        // not, and saying so left the next reader with the wrong idea about what shipped.
        // Both halves are needed: stopped alone would print "Stopped at 0 of 722. What is already on
        // your device stays." for a reader who pressed Stop before the first file, and the second
        // clause would be false.
        jobs.stopped === true && Number(jobs.done) > 0
          ? `<p class="panel__subtext">${escapeHTML(t('offline.stoppedPartial', lang, { done: jobs.done, total: jobs.total }))}</p>`
          : ''
      }
      <button type="button" class="btn btn--primary" data-action="offline-download-all">${icon('download', { size: 16 })} ${escapeHTML(t('offline.downloadAll', lang, { size: formatBytes(downloadAllMB * 1024 * 1024, lang) }))}</button>`
      }
    </section>

    ${backupSummaryHTML(state, { variant: 'offline' })}

    <details class="offline-management-disclosure">
      <summary class="offline-management-disclosure__summary">
        <span class="offline-management-disclosure__title">${t('offline.manageTitle', lang)}</span>
        <span class="offline-management-disclosure__meta">${escapeHTML(t('offline.manageMeta', lang, { size: formatBytes(downloadAllMB * 1024 * 1024, lang) }))}${
          groupsOnDevice === null
            ? ''
            : ' ' +
              escapeHTML(
                t('offline.manageMetaOnDevice', lang, {
                  done: digits(groupsOnDevice, lang),
                  total: digits(OFFLINE_GROUPS.length, lang),
                })
              )
        }</span>
      </summary>
      <div class="offline-management-disclosure__body">
        <section class="panel">
          <div class="panel__header"><h2>${t('offline.groupsTitle', lang)}</h2></div>
          ${rows}
        </section>

        <section class="panel">
          <div class="panel__header"><h2>${t('offline.storageModeTitle', lang)}</h2></div>
          <p class="panel__subtext">${t('offline.storageModeBody', lang, {
            normal: formatBytes(sumGroupMB('sizeMB') * 1024 * 1024, lang),
            compressed: formatBytes(sumGroupMB('gzMB') * 1024 * 1024, lang),
          })}</p>
          <p class="panel__subtext">${t('offline.persistenceNote', lang)}</p>
          <button type="button" class="btn btn--secondary btn--sm" data-action="offline-request-persistence">${icon('shield', { size: 14 })} ${escapeHTML(t('offline.persistenceAction', lang))}</button>
          <p class="panel__subtext">${t('offline.clearStudyBody', lang)}</p>
          <button type="button" class="btn btn--secondary btn--sm" data-action="offline-clear-study" ${running ? 'disabled' : ''}>${icon('trash', { size: 14 })} ${escapeHTML(t('offline.clearStudy', lang))}</button>
          <label class="mushaf-sheet__row mushaf-sheet__row--toggle">
            <span class="mushaf-sheet__label">${t('offline.compressedLabel', lang)}</span>
            <span class="switch">
              <input type="checkbox" data-action="offline-toggle-compressed" ${compressed ? 'checked' : ''} ${running ? 'disabled' : ''} />
              <span class="switch__track"></span>
            </span>
          </label>
        </section>

        <section class="panel">
          <div class="panel__header"><h2>${t('offline.audioTitle', lang)}</h2></div>
          <p class="panel__subtext">${t('offline.audioBody', lang)}</p>
          <a class="btn btn--secondary btn--sm" href="${buildHash(VIEWS.AUDIO)}" data-action="navigate" data-view="${VIEWS.AUDIO}">${icon('volume', { size: 14 })} ${t('offline.audioOpen', lang)}</a>
        </section>
      </div>
    </details>
  </section>`;
}
