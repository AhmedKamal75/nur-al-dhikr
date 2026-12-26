/**
 * views/prayer.js
 * (v4.6.0) The Prayer page is FOCUSED: the next-prayer hero, the day's
 * times, and the log strip. Everything that used to stack below — sunnah
 * tracker, qada' backlog, traveler mode, adhan & alerts, calculation
 * settings, saved places — moved into the per-view "⋯" menu
 * (views/viewSheets.js + handlers/viewMenus.js), each opening one of the
 * panel builders exported here. Same data, same handlers, one clean page.
 */
import { t, isRTL, dateLocale } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { buildHash } from '../core/router.js';
import { VIEWS } from '../core/config.js';
import { emptyStateHTML } from '../ui/emptyState.js';
import { escapeHTML } from '../core/utils.js';
import { wasCelebrated } from '../domain/celebrate.js';
import {
  calculateTimes,
  applyPrayerOffsets,
  formatClock,
  resolveHour12,
  nextPrayer,
  prayerMethodLine,
  prayerZoneName,
  compactPrayerMethodLine,
  methodAngleBits,
  METHODS,
  ASR_FACTORS,
  OFFSET_PRAYERS,
} from '../domain/prayer.js';
import { buildTimeline } from '../domain/prayerTimeline.js';
import { zoneOffsetHours, prayerClock } from '../domain/timezone.js';
import { SOUND_IDS, ADHAN_MODES, customAdhanFlags } from '../services/prayerSound.js';
import { buildMonthTimetable, timetableCell, PRAYER_EXPORT_ORDER } from '../domain/prayerExport.js';
import { selectors } from '../core/state.js';
import { viewMenuButton } from '../ui/viewSheet.js';
import {
  PRAYER_KEYS,
  prayerState,
  loggedCount,
  prayerStreak,
  prayerInsights,
  prayerWeek,
  prayerMonthCount,
  prayerMonthCells,
  completenessBucket,
} from '../domain/prayerLog.js';
import { SUNNAH_ITEMS, sunnahToday, sunnahWeek, witrStreak } from '../domain/sunnah.js';
import { qadaSummary, pendingByPrayer } from '../domain/qada.js';
import {
  CITY_PRESETS,
  CITY_REGIONS,
  LOCATION_PROFILES_PRESETS,
  profileMatchesActive,
  nearbyMosqueMapUrl,
} from '../domain/locations.js';
import { digits, prayerCount } from '../core/i18n/plural.js';

const PRAYER_ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

/**
 * Methods whose angles have been compared against the authority's own timetable
 * for a city, rather than only against the convention the method publishes.
 * The distinction matters because prayer.methodDetail states that no monthly
 * table was compared: true for six of the seven, false for this one, whose
 * provenance (four months across Cairo, Alexandria, Aswan and Matruh, maximum
 * disagreement two minutes) is written for the home screen instead.
 */
const METHODS_COMPARED_WITH_TABLE = new Set(['Egyptian']);

export const PRAYER_ICONS = {
  fajr: 'sunrise',
  sunrise: 'sun',
  dhuhr: 'sun',
  asr: 'sun',
  maghrib: 'sunset',
  isha: 'star',
};

/**
 * (v5.2.60) Alert reliability status: the arm state the app already
 * tracks (alertTriggerStatus) finally renders — modes 'off'/unknown say
 * nothing (nothing armed, nothing to report):
 *  - triggers: pre-scheduled with the browser, count shown;
 *  - tab:      in-tab only (Safari/Firefox reality) + the calendar
 *              fallback CTA (OS-level alerts, no backend);
 *  - permission: one-tap enable.
 * Pure over ({mode, count}, lang) — unit-tested.
 */
/** (v5.17.144) display name for the saved location: a preset-linked city
 *  resolves in the active language; free-text/GPS keeps its stored name. */
export function prayerPlaceName(p, lang) {
  const preset = p?.cityId ? CITY_PRESETS.find((c) => c.id === p.cityId) : null;
  if (preset) return lang === 'ar' ? preset.ar : preset.en;
  return p?.locationName || `${p?.latitude?.toFixed(2)}, ${p?.longitude?.toFixed(2)}`;
}

export function alertStatusHTML(status, lang) {
  const mode = status && typeof status.mode === 'string' ? status.mode : 'unknown';
  const count = Math.floor(Number(status?.count)) || 0;
  // (2026-12-26) The condition, not just the permission. An alert on the web
  // needs the reader's browser to run the app in the background, the browser
  // decides when that happens, it stops when the reader stops using the app,
  // and on Safari and Firefox an alert only fires while a tab is open. The
  // permission line alone was true and not enough: a reader could grant it,
  // close the tab, get nothing, and have been told nothing false.
  const conditionLine = `<p class="panel__subtext prayer-reliability__condition">${t('prayer.alertNoticeDetail', lang)}</p>`;
  if (mode === 'triggers' && count > 0) {
    return `<p class="panel__subtext prayer-reliability">${icon('bell', { size: 14 })} ${t('prayer.reliabilityArmed', lang, { n: count })}</p>${conditionLine}`;
  }
  if (mode === 'tab') {
    return `<p class="panel__subtext prayer-reliability">${icon('bell', { size: 14 })} ${t('prayer.reliabilityTab', lang)} <button type="button" class="link-btn link-btn--sm" data-action="prayer-month-ics">${icon('calendar', { size: 13 })} ${t('prayer.addToCalendar', lang)}</button></p>`;
  }
  if (mode === 'permission') {
    return `<p class="panel__subtext prayer-reliability">${icon('bell', { size: 14 })} ${t('prayer.alertNoticeLead', lang)} <button type="button" class="link-btn link-btn--sm" data-action="prayer-enable-notifications">${t('prayer.enableNotifications', lang)}</button></p>${conditionLine}`;
  }
  return '';
}

export function renderPrayer(state) {
  const lang = state.settings.language;
  const p = state.settings.prayer;
  // (v5.17.211, C31) 12/24-hour display preference ('device' resolves
  // against the runtime locale). Display-only — alerts compare "HH:MM".
  const hour12 = resolveHour12(state.settings?.clockFormat);
  const hasLocation = p.latitude != null && p.longitude != null;

  if (!hasLocation) {
    return `
    <section class="view view--prayer">
      <div class="view-header view-header--row">
        <h1 class="view__title">${t('nav.prayer', lang)}</h1>
        ${viewMenuButton('prayer', lang, { labelKey: 'viewMenu.prayer' })}
      </div>
      ${emptyStateHTML({
        iconName: 'compass',
        title: t('prayer.locationNeeded', lang),
        // (v5.17.53, merged-plan item 6) the hint speaks through the ONE
        // missing-data pattern (single source); the city guidance moves to
        // the extra line so no information is lost.
        hint: t('missingData.location-missing', lang),
        actionHTML: `
      <button type="button" class="btn btn--primary" data-action="prayer-request-location">${icon('location', { size: 16 })} ${t('prayer.enableLocation', lang)}</button>
      <button type="button" class="link-btn" data-action="prayer-manual-location">${t('prayer.manualLocation', lang)}</button>`,
        className: 'missing-data missing-data--location-missing',
        extraHTML:
          `<p class="empty-state__hint">${escapeHTML(t('prayer.chooseCity', lang))}</p>` +
          CITY_REGIONS.map(
            (r) => `
        <details class="city-group">
          <summary>${escapeHTML(t(`prayer.region.${r}`, lang))}</summary>
          <div class="chip-row" role="group" aria-label="${escapeHTML(t(`prayer.region.${r}`, lang))}">${CITY_PRESETS.filter(
            (c) => c.region === r
          )
            .map(
              (c) =>
                `<button type="button" class="chip" data-action="prayer-use-city" data-city-id="${c.id}" data-lat="${c.lat}" data-lng="${c.lng}" data-name="${escapeHTML(lang === 'ar' ? c.ar : c.en)}">${escapeHTML(lang === 'ar' ? c.ar : c.en)}</button>`
            )
            .join('')}</div>
        </details>`
          ).join(''),
      })}
    </section>`;
  }

  const now = new Date();
  // (v5.17.143) the clock the times are expressed on: the saved location's
  // own IANA timezone when it resolves, the device clock only as fallback.
  // Before this, settings.prayer.timezone was stored but never read and the
  // device offset won silently (2026-11-23 phone QA, item 3).
  const clock = prayerClock(p, now);
  const times = calculateTimes({
    date: now,
    latitude: p.latitude,
    longitude: p.longitude,
    timezoneOffsetHours: clock.offsetHours,
    method: p.method,
    asr: p.asr,
    offsets: p.offsets,
  });
  // (v4.3) polar honesty: at extreme latitudes some times are astronomical
  // fallbacks (the sun never reaches that position today). List them by
  // localized name under the rows instead of presenting clamped transits as
  // measured worship times.
  const fallbackNames = times?.unreachable ? PRAYER_ORDER.filter((n) => times.unreachable[n]) : [];
  const next = nextPrayer(times, clock.date);
  const nowHours = clock.localHours;
  const minsUntil = Math.round(((next.hours - nowHours + 24) % 24) * 60);
  const hrsUntil = Math.floor(minsUntil / 60);
  const remMins = minsUntil % 60;

  // FIX (review v3.3 A7, reworked v5.17.143): times are now computed on
  // the saved location's own clock. Two honest flags remain: when the
  // location's zone resolved but differs from this device's zone (>= 45
  // min), say which clock is on screen; when the zone could not resolve
  // and the longitude-implied offset disagrees with the device's, the old
  // mismatch warning still applies.
  const deviceOffsetHours = -now.getTimezoneOffset() / 60;
  const longitudeImpliedOffset = Math.round((p.longitude / 15) * 4) / 4; // nearest 15 min
  const tzZoneShown =
    clock.source === 'location' && Math.abs(clock.offsetHours - deviceOffsetHours) >= 0.75;
  const tzMismatch =
    clock.source !== 'location' && Math.abs(longitudeImpliedOffset - deviceOffsetHours) >= 0.75;

  // Prayer log (v3.0): tri-state cycle button per fard prayer, riding the
  // same dailyChecklist storage the habit checklist uses (see js/prayerLog.js).
  const todayLog = selectors.todayChecklist(state);
  // (v5.10.1) iqama waits: display-only minutes after adhan per fard
  // prayer (sanitized 0..60). The row shows the iqama clock time beneath
  // the adhan time wherever a wait is set — times and alerts never move.
  const iqama = p.iqama && typeof p.iqama === 'object' ? p.iqama : {};

  const rows = PRAYER_ORDER.map((name) => {
    const isNext = name === next.name;
    const alertOn = !!p.alerts?.[name];
    const isFard = name !== 'sunrise';
    const pstate = isFard ? prayerState(todayLog, name) : null;
    const isFallback = fallbackNames.includes(name);
    const iq = isFard ? Math.floor(Number(iqama[name])) || 0 : 0;
    const iqamaLine =
      iq > 0 && Number.isFinite(Number(times[name]))
        ? `<span class="prayer-row__iqama">${t('prayer.iqamaAt', lang, { time: formatClock(Number(times[name]) + iq / 60, hour12, { am: t('common.am', lang), pm: t('common.pm', lang) }, lang) })}</span>`
        : '';
    const logBtn = !isFard
      ? ''
      : `
      <button type="button" class="icon-btn icon-btn--sm prayer-log-btn ${pstate ? `prayer-log-btn--${pstate}` : ''}" data-action="prayer-log-cycle" data-prayer="${name}" aria-pressed="${!!pstate}" aria-label="${t(pstate === 'jamaah' ? 'plog.state.jamaah' : pstate === 'prayed' ? 'plog.state.prayed' : 'plog.logAction', lang)}" title="${t(pstate === 'jamaah' ? 'plog.state.jamaah' : pstate === 'prayed' ? 'plog.state.prayed' : 'plog.logAction', lang)}">
        ${pstate === 'jamaah' ? icon('mosque', { size: 15 }) : pstate === 'prayed' ? icon('check', { size: 15 }) : '<span class="prayer-log-dot" aria-hidden="true"></span>'}
      </button>`;
    return `
    <div class="prayer-row ${isNext ? 'prayer-row--active' : ''} ${isFallback ? 'prayer-row--fallback' : ''}">
      <span class="prayer-row__icon">${icon(PRAYER_ICONS[name], { size: 18 })}</span>
      <span class="prayer-row__name">${t('prayer.' + name, lang)}${isFallback ? ' <span class="prayer-row__fallback-mark" aria-hidden="true">*</span>' : ''}</span>
      <span class="prayer-row__time" dir="ltr"${isFallback ? ` title="${t('prayer.fallbackNote', lang)}" aria-describedby="prayer-fallback-note"` : ''}>${formatClock(times[name], hour12, { am: t('common.am', lang), pm: t('common.pm', lang) }, lang)}</span>
      ${iqamaLine}
      ${logBtn}
      <button type="button" class="icon-btn icon-btn--sm ${alertOn ? 'icon-btn--active-bell' : ''}" data-action="toggle-prayer-alert" data-prayer="${name}" aria-pressed="${alertOn}" aria-label="${t(alertOn ? 'prayer.alertOn' : 'prayer.alertOff', lang)}" title="${t(alertOn ? 'prayer.alertOn' : 'prayer.alertOff', lang)}">
        ${icon('bell', { size: 15 })}
      </button>
    </div>`;
  }).join('');

  // Week strip + streak + month count for the log panel.
  const week = prayerWeek(state.dailyChecklist, 7, now);
  const streak = prayerStreak(state.dailyChecklist, now);
  const monthCount = prayerMonthCount(state.dailyChecklist, now);
  const loggedToday = loggedCount(todayLog);
  // (v5.10.1) 30-day insights: completion rate, jamaah share, most-missed
  // prayer, best streak. Renders only once two days carry any log — a
  // single tap is not a pattern, and empty zeros would read as judgment.
  const insights = prayerInsights(state.dailyChecklist, 30, now);
  const insightsHTML =
    insights.days >= 2
      ? `
      <div class="plog-insights">
        <p class="plog-insights__row">${icon('stats', { size: 15 })} ${t('plog.rate30', lang, { n: Math.round(insights.rate * 100) })}</p>
        <p class="plog-insights__row">${icon('mosque', { size: 15 })} ${t('plog.jamaahRate', lang, { n: digits(Math.round(insights.jamaahRate * 100), lang) })}</p>
        ${
          // (v5.17.57, merged-plan item 10) pause-not-fail: a gentle
          // return, never a miss count — numbers live in the ledger.
          insights.mostMissed
            ? `<p class="plog-insights__row">${icon('info', { size: 15 })} ${t('plog.mostMissed', lang, { prayer: t(`prayer.${insights.mostMissed}`, lang) })}</p>`
            : ''
        }
        ${
          insights.bestStreak > 0
            ? `<p class="plog-insights__row">${icon('award', { size: 15 })} ${t('plog.bestStreak', lang, { n: digits(insights.bestStreak, lang) })}</p>`
            : ''
        }
      </div>`
      : '';

  const weekCells = week
    .map(
      (d) => `
    <div class="plog-week__day ${d.complete ? 'plog-week__day--complete' : ''}" role="img" aria-label="${d.date.toLocaleDateString(dateLocale(lang, 'en-US'), { weekday: 'long' })}: ${digits(d.count, lang)}/${digits(d.total, lang)}" title="${digits(d.count, lang)}/${digits(d.total, lang)}">
      <span class="plog-week__label" aria-hidden="true">${d.date.toLocaleDateString(dateLocale(lang, 'en-US'), { weekday: 'narrow' })}</span>
      <span class="plog-week__dots" aria-hidden="true">
        ${PRAYER_KEYS.map((k) => `<span class="plog-dot ${d.states[k] ? `plog-dot--${d.states[k]}` : ''}"></span>`).join('')}
      </span>
    </div>`
    )
    .join('');

  // (v5.17.184, C16) read-only month grid: 0-5 completeness per day in
  // fixed neutral buckets, month nav + Today inside the same 12-month
  // window the stats heatmap uses. Pure lookup — no editing affordance,
  // no streak mechanics; the cells carry the count only in aria/title.
  const plogCurrentRef = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const plogFocusRef = state.prayerLogMonthRef || plogCurrentRef;
  const [plogY, plogM] = plogFocusRef.split('-').map(Number);
  const plogFocusDate = new Date(plogY, plogM - 1, 1);
  const plogCells = prayerMonthCells(state.dailyChecklist, plogFocusDate);
  const plogFocusCount = prayerMonthCount(state.dailyChecklist, plogFocusDate);
  const plogMonthLabel = plogFocusDate.toLocaleDateString(dateLocale(lang, 'en-US'), {
    month: 'long',
    year: 'numeric',
  });
  const plogMinRef = (() => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  })();
  const plogCanPrev = plogFocusRef !== plogMinRef;
  const plogCanNext = plogFocusRef !== plogCurrentRef;
  const plogTodayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const plogGridCells = plogCells
    .map((c) => {
      if (!c) return `<span class="heatmap__cell heatmap__cell--empty"></span>`;
      const dayLabel = c.date.toLocaleDateString(dateLocale(lang, 'en-US'), {
        weekday: 'long',
        day: 'numeric',
      });
      const bucket = completenessBucket(c.count);
      const countLabel = `${digits(c.count, lang)}/${digits(PRAYER_KEYS.length, lang)}`;
      return `<span class="heatmap__cell plog-month__cell plog-month__cell--${bucket} ${
        c.key === plogTodayKey ? 'heatmap__cell--today' : ''
      }" role="img" aria-label="${escapeHTML(dayLabel)}: ${countLabel}" title="${escapeHTML(dayLabel)}: ${countLabel}">${digits(c.date.getDate(), lang)}</span>`;
    })
    .join('');

  // (v5.17.144) a preset-chosen city renders in the ACTIVE language, not
  // the language it was picked in: the settings carry the preset id and the
  // name resolves live. Free-text / GPS locations keep their stored name.
  const placeName = escapeHTML(prayerPlaceName(p, lang));
  const dateLabel = now.toLocaleDateString(dateLocale(lang, 'en-US'), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  return `
  <section class="view view--prayer">
    <div class="view-header view-header--row">
      <h1 class="view__title">${t('nav.prayer', lang)}</h1>
      ${viewMenuButton('prayer', lang, { labelKey: 'viewMenu.prayer' })}
    </div>

    <div class="next-prayer-card">
      <div class="next-prayer-card__main">
        <span class="next-prayer-card__label">${t('prayer.next', lang)}</span>
        <span class="next-prayer-card__name">${icon(PRAYER_ICONS[next.name] || 'sun', { size: 22 })} ${t('prayer.' + next.name, lang)}</span>
        <span class="next-prayer-card__countdown">${t('prayer.in', lang)} <span data-prayer-countdown dir="ltr">${hrsUntil > 0 ? t('units.h', lang, { n: digits(hrsUntil, lang) }) + ' ' : ''}${t('units.m', lang, { n: digits(remMins, lang) })}</span></span>
      </div>
      <div class="next-prayer-card__place">
        ${icon('location', { size: 13 })}
        <span>${placeName}</span>${clock.timeZone ? ` <span class="next-prayer-card__tz">${escapeHTML(prayerZoneName(clock.timeZone))}</span>` : ''}
        <button type="button" class="link-btn link-btn--sm next-prayer-card__change" data-action="prayer-manual-location">${t('prayer.changeLocation', lang)}</button>
      </div>
      ${
        /* (2026-12-26) The method line is a card-wide row, not a column inside
           the main block. Inside it, the line had 188-210px at 360dp because
           the place rail takes the rest of the row, so it wrapped in both
           languages no matter how short the string was. Measured on the real
           element: it needs 230-360px on one line and the card's inner width is
           304px, so the row has to be the card's width. */ ''
      }
      <span class="next-prayer-card__method">${compactPrayerMethodLine(p, lang)}</span>
    </div>

    <section class="panel panel--times">
      <div class="panel__header">
        <h2>${t('prayer.timesTitle', lang)}</h2>
        <span class="panel__header-side">${dateLabel}</span>
      </div>
      ${(() => {
        // (v5.2.0) Full-day timeline: all six times at a glance with a
        // moving "now" marker. Pure HTML (no new data-actions); positions
        // come from domain/prayerTimeline.js. dir=ltr — time flows left
        // to right in both languages, like a clock face.
        const nowHours = now.getHours() + now.getMinutes() / 60;
        const tl = buildTimeline(times, nowHours);
        if (!tl.markers.length) return '';
        const dots = tl.markers
          .map(
            (m) =>
              `<span class="prayer-timeline__dot${next.name === m.name ? ' prayer-timeline__dot--next' : ''}" style="inset-inline-start:${(m.at * 100).toFixed(2)}%" title="${escapeHTML(`${t('prayer.' + m.name, lang)} · ${formatClock(times[m.name], hour12, { am: t('common.am', lang), pm: t('common.pm', lang) }, lang)}`)}"></span>`
          )
          .join('');
        return `
      <div class="prayer-timeline" dir="ltr" role="img" aria-label="${escapeHTML(t('prayer.timelineLabel', lang))}">
        <div class="prayer-timeline__track"></div>
        ${dots}
        ${
          tl.nowAt === null
            ? ''
            : `<span class="prayer-timeline__now" style="inset-inline-start:${(tl.nowAt * 100).toFixed(2)}%"></span>`
        }
      </div>`;
      })()}
      <div class="prayer-list">${rows}</div>
      ${alertStatusHTML(state.alertTriggerStatus, lang)}
      ${
        fallbackNames.length
          ? // (v5.17.53, merged-plan item 6) polar honesty keeps its exact
            // words (the prayer names + estimate guidance are load-bearing)
            // and carries the ONE missing-data frame hook.
            `<p class="panel__subtext prayer-fallback-note missing-data missing-data--location-missing" id="prayer-fallback-note">${icon('info', { size: 14 })} ${t('prayer.polarNote', lang, { names: fallbackNames.map((n) => t('prayer.' + n, lang)).join(lang === 'ar' ? '، ' : ', ') })}</p>`
          : ''
      }
      ${
        /* FIX (review v3.3 A7, reworked v5.17.143): times follow the saved
          location's own clock now. When that clock is not this device's,
          name the clock on screen; when no zone resolved and the longitude
          disagrees with the device, the older warning still stands. */ ''
      }
      ${tzZoneShown ? `<p class="panel__subtext tz-mismatch-note">${icon('info', { size: 14 })} ${t('prayer.tzZoneShown', lang, { zone: clock.timeZone })}</p>` : ''}
      ${tzMismatch ? `<p class="panel__subtext tz-mismatch-note">${icon('info', { size: 14 })} ${t('prayer.tzMismatch', lang)}</p>` : ''}
    </section>

    <section class="panel panel--prayer-log">
      <div class="panel__header">
        <h2>${t('plog.title', lang)}</h2>
        ${
          streak > 0
            ? `<span class="streak-badge${wasCelebrated('plog-day') ? ' celebrate' : ''}">${icon('flame', { size: 15 })} ${t('plog.streak', lang, { n: digits(streak, lang) })}</span>`
            : ''
        }
      </div>
      <p class="panel__subtext" dir="auto">${digits(loggedToday, lang)} / ${digits(PRAYER_KEYS.length, lang)} ${t('checklist.today', lang)}${monthCount ? ` · ${t('plog.monthCount', lang, { n: prayerCount(monthCount, lang) })}` : ''}</p>
      <div class="plog-week">${weekCells}</div>
      ${insightsHTML}
      <div class="plog-month">
        <span class="heatmap-month-nav">
          <button type="button" class="icon-btn icon-btn--sm" data-action="plog-month-shift" data-delta="-1" aria-label="${t('stats.monthPrev', lang)}" title="${t('stats.monthPrev', lang)}" ${plogCanPrev ? '' : 'disabled'}>${icon(isRTL(lang) ? 'chevronRight' : 'chevronLeft', { size: 16 })}</button>
          <span class="heatmap-month-nav__label">${plogMonthLabel}</span>
          <button type="button" class="icon-btn icon-btn--sm" data-action="plog-month-shift" data-delta="1" aria-label="${t('stats.monthNext', lang)}" title="${t('stats.monthNext', lang)}" ${plogCanNext ? '' : 'disabled'}>${icon(isRTL(lang) ? 'chevronLeft' : 'chevronRight', { size: 16 })}</button>
          <button type="button" class="link-btn" data-action="plog-month-today" ${plogFocusRef === plogCurrentRef ? 'hidden' : ''}>${t('calendar.today', lang)}</button>
        </span>
        <div class="heatmap">
          <div class="heatmap__dow" aria-hidden="true">${(lang === 'ar'
            ? ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت']
            : ['S', 'M', 'T', 'W', 'T', 'F', 'S']
          )
            .map((d) => `<span>${d}</span>`)
            .join('')}</div>
          <div
            class="heatmap__grid"
            role="group"
            aria-label="${escapeHTML(plogMonthLabel)} · ${escapeHTML(t('plog.monthCount', lang, { n: prayerCount(plogFocusCount, lang) }))}"
          >
            ${plogGridCells}
          </div>
        </div>
        ${plogFocusCount ? `<p class="panel__subtext" dir="auto">${escapeHTML(plogMonthLabel)} · ${escapeHTML(t('plog.monthCount', lang, { n: prayerCount(plogFocusCount, lang) }))}</p>` : ''}
      </div>
      <p class="panel__subtext">${t('plog.hint', lang)}</p>
    </section>

  </section>`;
}

/* ------------------------------------------------------------------ */
/* (v4.6.0) The panels the "⋯" menu opens as modals. Pure templates,   */
/* identical to what used to stack on the page — same handlers.        */
/* ------------------------------------------------------------------ */

export function sunnahPanelHTML(state) {
  const lang = state.settings.language;
  const now = new Date();
  const sunnahDay = sunnahToday(state.sunnahLog, now);
  const sunnahWeekCells = sunnahWeek(state.sunnahLog, now)
    .map(
      (d) => `
    <div class="plog-week__day ${d.count === SUNNAH_ITEMS.length ? 'plog-week__day--complete' : ''}" role="img" aria-label="${d.dateKey}: ${digits(d.count, lang)}/${digits(SUNNAH_ITEMS.length, lang)}" title="${digits(d.count, lang)}/${digits(SUNNAH_ITEMS.length, lang)}">
      <span class="plog-week__label" aria-hidden="true">${d.dateKey.slice(8)}</span>
      <span class="plog-week__dots" aria-hidden="true">${SUNNAH_ITEMS.map((i) => `<span class="plog-dot ${d.entry[i.id] ? 'plog-dot--prayed' : ''}"></span>`).join('')}</span>
    </div>`
    )
    .join('');
  const wStr = witrStreak(state.sunnahLog, now);
  return `
  <div class="panel panel--sunnah view-panel-modal">
    <div class="panel__header">
      <h2 id="panel-sunnah-title">${t('sunnah.title', lang)}</h2>
      ${wStr > 0 ? `<span class="streak-badge">${icon('star', { size: 14 })} ${t('sunnah.witrStreak', lang, { n: digits(wStr, lang) })}</span>` : ''}
    </div>
    <div class="sunnah-row-list">
      ${SUNNAH_ITEMS.map(
        (i) => `
      <label class="checklist-row ${sunnahDay[i.id] ? 'checklist-row--checked' : ''}">
        <input type="checkbox" class="checklist-row__input" data-action="sunnah-toggle" data-id="${i.id}" ${sunnahDay[i.id] ? 'checked' : ''} />
        <span class="checklist-row__icon">${icon(i.icon, { size: 17 })}</span>
        <span class="checklist-row__label">${t('sunnah.' + i.id, lang)}</span>
        <span class="checklist-row__check">${sunnahDay[i.id] ? icon('check', { size: 15 }) : ''}</span>
      </label>`
      ).join('')}
    </div>
    <div class="plog-week">${sunnahWeekCells}</div>
    <p class="panel__subtext">${t('sunnah.hint', lang)}</p>
  </div>`;
}

export function qadaPanelHTML(state) {
  const lang = state.settings.language;
  const qada = qadaSummary(state.qadaLog);
  const byPrayer = pendingByPrayer(state.qadaLog);
  return `
  <div class="panel panel--qada view-panel-modal">
    <div class="panel__header">
      <h2 id="panel-qada-title">${t('qada.title', lang)}</h2>
      ${qada.pending ? `<span class="view__meta" dir="ltr">${t('qada.remaining', lang, { n: digits(qada.pending, lang) })}</span>` : ''}
    </div>
    ${qada.pending ? '' : `<p class="panel__subtext">${t(qada.completed ? 'qada.allClear' : 'qada.empty', lang)}</p>`}
    ${PRAYER_KEYS.filter((k) => byPrayer[k] > 0)
      .map(
        (k) => `
    <div class="qada-row">
      <span class="qada-row__name">${t('prayer.' + k, lang)}</span>
      <span class="view__meta" dir="ltr">×${byPrayer[k]}</span>
      <button type="button" class="btn btn--secondary btn--sm" data-action="qada-complete" data-prayer="${k}">${icon('check', { size: 14 })} ${t('qada.prayed', lang)}</button>
      <button type="button" class="icon-btn icon-btn--sm" data-action="qada-clear-prayer" data-prayer="${k}" aria-label="${t('qada.clearPrayer', lang)}" title="${t('qada.clearPrayer', lang)}">${icon('close', { size: 14 })}</button>
    </div>`
      )
      .join('')}
    ${qada.completed ? `<p class="panel__subtext">${t('qada.completedCount', lang, { n: digits(qada.completed, lang) })}</p>` : ''}
    <div class="panel__actions">
      <label class="sr-only" for="qada-prayer-select">${t('qada.whichPrayer', lang)}</label>
      <select class="select select--sm" id="qada-prayer-select" data-bind="qada-prayer">
        ${PRAYER_KEYS.map((k) => `<option value="${k}">${t('prayer.' + k, lang)}</option>`).join('')}
      </select>
      <label class="sr-only" for="qada-count-input">${t('qada.howMany', lang)}</label>
      <input type="number" class="input input--sm" id="qada-count-input" data-bind="qada-count" min="1" max="50" value="1" inputmode="numeric" />
      <button type="button" class="btn btn--primary btn--sm" data-action="qada-add">${icon('plus', { size: 14 })} ${t('qada.add', lang)}</button>
    </div>
    <p class="panel__subtext">${t('qada.hint', lang)}</p>
  </div>`;
}

export function adhanPanelHTML(state) {
  const lang = state.settings.language;
  const p = state.settings.prayer;
  const mode = ADHAN_MODES.includes(p.adhanMode) ? p.adhanMode : 'adhan';
  const flags = customAdhanFlags();
  const anyAlertOn = PRAYER_ORDER.some((n) => p.alerts?.[n]);
  const soundOptions = SOUND_IDS.map(
    (id) =>
      `<option value="${id}" ${p.alertSound === id ? 'selected' : ''}>${t('prayer.sound.' + id, lang)}</option>`
  ).join('');
  const adhanVariantRow = (kind) => {
    const isCustom = flags[kind];
    return `
        <div class="adhan-variant-row">
          <span class="adhan-variant-row__label">${t(kind === 'fajr' ? 'prayer.adhanFajr' : 'prayer.adhanStandard', lang)}</span>
          <span class="adhan-variant-row__status">${isCustom ? t('prayer.adhanCustomSet', lang) : t('prayer.adhanBundled', lang)}</span>
          <button type="button" class="icon-btn icon-btn--sm" data-action="prayer-test-sound" aria-label="${t('prayer.testSound', lang)}">${icon('volume', { size: 15 })}</button>
          <button type="button" class="icon-btn icon-btn--sm" data-action="prayer-adhan-import" data-kind="${kind}" aria-label="${t('prayer.adhanImport', lang)}">${icon('download', { size: 15 })}</button>
          ${isCustom ? `<button type="button" class="icon-btn icon-btn--sm" data-action="prayer-adhan-clear" data-kind="${kind}" aria-label="${t('prayer.adhanClear', lang)}">${icon('close', { size: 15 })}</button>` : ''}
        </div>`;
  };
  const modeChip = (m) => `
        <button type="button" class="adhan-mode-chip ${mode === m ? 'adhan-mode-chip--active' : ''}" data-action="prayer-set-alert-mode" data-mode="${m}" aria-pressed="${mode === m}">${t('prayer.alertMode_' + m, lang)}</button>`;
  return `
  <div class="panel view-panel-modal">
    <div class="panel__header"><h2 id="panel-adhan-title">${t('prayer.alertMode', lang)}</h2></div>
    <div class="adhan-mode-row">${modeChip('adhan')}${modeChip('tone')}${modeChip('off')}</div>
    ${
      mode === 'tone'
        ? `
    <div class="sound-picker-row">
      <select class="select" data-bind="prayer-alert-sound" aria-label="${t('prayer.alertSound', lang)}">${soundOptions}</select>
      <button type="button" class="btn btn--secondary btn--sm" data-action="prayer-test-sound">${icon('volume', { size: 14 })} ${t('prayer.testSound', lang)}</button>
    </div>
    <p class="panel__subtext">${t('prayer.alertSoundNote', lang)}</p>`
        : ''
    }
    ${
      mode === 'adhan'
        ? `
    <div class="adhan-variants">
      ${adhanVariantRow('standard')}
      ${adhanVariantRow('fajr')}
    </div>
    <p class="panel__subtext">${t('prayer.adhanNote', lang)}</p>`
        : ''
    }
    ${mode === 'off' ? '' : volumeScheduleHTML(state, lang)}
    ${anyAlertOn ? '' : `<p class="panel__subtext">${t('prayer.alertOffNote', lang)}</p>`}
  </div>`;
}

/**
 * Alert loudness: day volume slider + optional quiet-hours window at its
 * own volume. Applies to both adhan recordings and synthesized tones
 * (the platform notification sound itself stays the OS default — a
 * documented browser limit).
 */
function volumeScheduleHTML(state, lang) {
  const p = state.settings.prayer;
  const vol = Number.isFinite(Number(p.adhanVolume)) ? Number(p.adhanVolume) : 80;
  const qVol = Number.isFinite(Number(p.quietVolume)) ? Number(p.quietVolume) : 30;
  const quiet = p.quietEnabled === true;
  return `
    <div class="adhan-volume">
      <label class="field-label" for="adhan-volume-slider">${t('prayer.adhanVolume', lang)} — ${vol}%</label>
      <input type="range" class="slider" id="adhan-volume-slider" min="0" max="100" step="5" value="${vol}" data-bind="prayer-adhan-volume" aria-label="${t('prayer.adhanVolume', lang)}" />
      <label class="toggle-row">
        <span class="toggle-row__label">${t('prayer.quietEnabled', lang)}</span>
        <span class="switch">
          <input type="checkbox" data-action="toggle-prayer-quiet" ${quiet ? 'checked' : ''} />
          <span class="switch__track"></span>
        </span>
      </label>
      ${
        quiet
          ? `
      <div class="adhan-quiet-row">
        <label class="field">${t('prayer.quietStart', lang)}<input type="time" class="input" value="${p.quietStart || '22:00'}" data-bind="prayer-quiet-start" /></label>
        <label class="field">${t('prayer.quietEnd', lang)}<input type="time" class="input" value="${p.quietEnd || '06:00'}" data-bind="prayer-quiet-end" /></label>
        <label class="field">${t('prayer.quietVolume', lang)}<input type="number" class="input" min="0" max="100" step="5" value="${qVol}" data-bind="prayer-quiet-volume" /></label>
      </div>
      <p class="panel__subtext">${t('prayer.quietHint', lang)}</p>
      <label class="toggle-row">
        <span class="toggle-row__label">${t('prayer.quietCancels', lang)}</span>
        <span class="switch">
          <input type="checkbox" data-action="toggle-prayer-quiet-cancel" ${p.quietCancels === true ? 'checked' : ''} />
          <span class="switch__track"></span>
        </span>
      </label>
      <p class="panel__subtext">${t('prayer.quietCancelsHint', lang)}</p>`
          : ''
      }
    </div>`;
}

/**
 * Monthly timetable modal: every day of the month with its six times,
 * month prev/next, .ics download, and a print button (print CSS keeps
 * only the table — see layout.css).
 */
/** Context from the same saved settings and calendar dates used for rows. */
export function monthTimetableContext(p, year, month, lang) {
  const hasCoords =
    p.latitude != null &&
    p.longitude != null &&
    Number.isFinite(p.latitude) &&
    Number.isFinite(p.longitude);
  const city = CITY_PRESETS.find(
    (c) => c.id === p.cityId && c.lat === p.latitude && c.lng === p.longitude
  );
  const place = !hasCoords
    ? t('prayer.month.noLocation', lang)
    : city
      ? lang === 'ar'
        ? city.ar
        : city.en
      : `${t('prayer.month.coordinates', lang)}: ${p.latitude.toFixed(2)}, ${p.longitude.toFixed(2)}`;
  const zone = typeof p.timezone === 'string' ? p.timezone.trim() : '';
  const days = new Date(year, month, 0).getDate();
  const validZone =
    zone &&
    Array.from({ length: days }, (_, i) =>
      zoneOffsetHours(zone, new Date(year, month - 1, i + 1))
    ).every((v) => v != null);
  const method =
    typeof p.method === 'string' && Object.hasOwn(METHODS, p.method) ? p.method : 'MWL';
  const asr = typeof p.asr === 'string' && Object.hasOwn(ASR_FACTORS, p.asr) ? p.asr : 'Standard';
  // Run the engine's normalization against zero-valued times, not a copy
  // of its coercion/range rules. Only effective nonzero minutes are shown.
  const normalized = applyPrayerOffsets(
    Object.fromEntries(PRAYER_EXPORT_ORDER.map((n) => [n, 0])),
    p.offsets
  );
  const offsets = PRAYER_EXPORT_ORDER.filter((n) => normalized[n] !== 0).map((n) => {
    const minutes = Math.round(normalized[n] * 60);
    return `${t(`prayer.${n}`, lang)} ${t('units.m', lang, { n: minutes > 0 ? `+${digits(minutes, lang)}` : digits(minutes, lang) })}`;
  });
  return {
    place,
    coordinates: hasCoords && !city,
    timezone: validZone ? zone : t('prayer.month.deviceClock', lang),
    method: t(`prayer.method.${method}`, lang),
    asr: t(`prayer.asr.${asr}`, lang),
    offsets,
  };
}

export function buildMonthModal(state, year, month) {
  const lang = state.settings.language;
  const p = state.settings.prayer;
  // (v5.17.211, C31) the printable month follows the same clock setting.
  const hour12 = resolveHour12(state.settings?.clockFormat);
  const table = buildMonthTimetable({
    year,
    month,
    latitude: p.latitude,
    longitude: p.longitude,
    method: p.method,
    asr: p.asr,
    offsets: p.offsets,
    timezone: p.timezone,
  });
  if (!table) return '';
  const context = monthTimetableContext(p, table.year, table.month, lang);
  const monthName = new Date(year, month - 1, 1).toLocaleDateString(dateLocale(lang, 'en-US'), {
    month: 'long',
    year: 'numeric',
  });
  const prev = month === 1 ? { y: year - 1, m: 12 } : { y: year, m: month - 1 };
  const next = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };
  const headCells = PRAYER_EXPORT_ORDER.map(
    (n) => `<th scope="col">${t(`prayer.${n}`, lang)}</th>`
  ).join('');
  const rows = table.rows.length
    ? table.rows
        .map(
          (r) => `
      <tr>
        <th scope="row" dir="ltr">${r.day}</th>
        ${PRAYER_EXPORT_ORDER.map((n) => `<td dir="ltr">${timetableCell(r.times, n, hour12)}</td>`).join('')}
      </tr>`
        )
        .join('')
    : `<tr><td colspan="7">${t('prayer.locationNeeded', lang)}</td></tr>`;
  return `
  <div class="prayer-month" data-year="${table.year}" data-month="${table.month}" lang="${lang}" dir="${isRTL(lang) ? 'rtl' : 'ltr'}">
    <h2 id="modal-title-prayer-month">${escapeHTML(monthName)}</h2>
    <div class="prayer-month__context">
      <p><strong>${t('prayer.month.place', lang)}:</strong> <bdi dir="${context.coordinates ? 'ltr' : 'auto'}">${escapeHTML(context.place)}</bdi></p>
      <p><strong>${t('prayer.month.timezone', lang)}:</strong> <bdi>${escapeHTML(context.timezone)}</bdi></p>
      <p>${escapeHTML(context.method)} · ${t('prayer.asrMethod', lang)}: ${escapeHTML(context.asr)}</p>
      ${context.offsets.length ? `<p>${context.offsets.map((v) => `<bdi>${escapeHTML(v)}</bdi>`).join(' · ')}</p>` : ''}
      <p class="prayer-month__caveat">${t('prayer.month.caveat', lang)}</p>
    </div>
    <div class="editor-form__actions">
      <button type="button" class="btn btn--secondary btn--sm" data-action="prayer-month-nav" data-y="${prev.y}" data-m="${prev.m}">${icon(isRTL(lang) ? 'chevronRight' : 'chevronLeft', { size: 14 })} ${t('prayer.prevMonth', lang)}</button>
      <button type="button" class="btn btn--secondary btn--sm" data-action="prayer-month-nav" data-y="${next.y}" data-m="${next.m}">${t('prayer.nextMonth', lang)} ${icon(isRTL(lang) ? 'chevronLeft' : 'chevronRight', { size: 14 })}</button>
    </div>
    <div class="table-scroll">
      <table class="prayer-month__table">
        <thead><tr><th scope="col">#</th>${headCells}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <div class="editor-form__actions">
      <button type="button" class="btn btn--secondary btn--sm" data-action="prayer-month-ics" data-y="${year}" data-m="${month}">${icon('download', { size: 14 })} ${t('prayer.sheet.exportIcsMonth', lang)}</button>
      <button type="button" class="btn btn--secondary btn--sm" data-action="prayer-month-print">${icon('printer', { size: 14 })} ${t('common.print', lang)}</button>
    </div>
  </div>`;
}

export function calcPanelHTML(state) {
  const lang = state.settings.language;
  const p = state.settings.prayer;
  // (v5.2.75, UP-06) method names render localized — the raw English
  // METHODS.name strings no longer leak into non-English UI.
  const methodName = (id) => {
    const key = `prayer.method.${id}`;
    const s = t(key, lang);
    return s === key ? METHODS[id]?.name || id : s;
  };
  const methodOptions = Object.entries(METHODS)
    .map(
      ([id]) =>
        `<option value="${id}" ${p.method === id ? 'selected' : ''}>${escapeHTML(methodName(id))}</option>`
    )
    .join('');
  const asrOptions = Object.keys(ASR_FACTORS)
    .map(
      (id) =>
        `<option value="${id}" ${p.asr === id ? 'selected' : ''}>${escapeHTML(t(`prayer.asr.${id}`, lang))}</option>`
    )
    .join('');
  // Explainer for the active method: defining angles + region + note.
  const m = METHODS[p.method] || METHODS.MWL;
  const methodId = METHODS[p.method] ? p.method : 'MWL';
  // One definition of "the angles this method publishes", shared with the
  // next-prayer card so the two surfaces cannot print different numbers for the
  // same method. It also localizes the digits: this line printed "فجر 19.5°"
  // on an Arabic page until 2026-12-26, while the card beside it read ١٩٫٥.
  const angleBits = methodAngleBits(methodId, lang);
  // (v5.17.40) provenance: the source body rides the domain METHODS entry
  // (mirroring data/prayer-methods.json), rendered through the bilingual
  // prayer.methodSource label — same explainer area as the note, no new UI.
  // (v5.17.41) the label carries its own "(unverified)" qualifier, so an
  // unverified body can never read as an endorsement. The body itself is an
  // institution proper noun rendered verbatim in both languages — the
  // deliberate MEMORY.md §4 exception (surah/reciter names), not a leak:
  // transliterating an official body name would invent a translation, which
  // is worse than quoting the name honestly.
  const sourceBody =
    m.source && typeof m.source.body === 'string' && m.source.body ? m.source.body : '';
  // Manual minute offsets, one stepper per prayer (−60..+60).
  const offsets = p.offsets && typeof p.offsets === 'object' ? p.offsets : {};
  const offsetRows = OFFSET_PRAYERS.map(
    (name) => `
      <label class="field">${t(`prayer.${name}`, lang)}
        <input class="input" type="number" min="-60" max="60" step="1" inputmode="numeric" dir="ltr" data-bind="prayer-offset" data-prayer="${name}" value="${Number.isFinite(Number(offsets[name])) ? Number(offsets[name]) : 0}" aria-label="${t(`prayer.${name}`, lang)}" />
      </label>`
  ).join('');
  // (v5.10.1) iqama waits, one stepper per fard prayer (0..60 minutes).
  // Same pattern as offsets; sunrise has no iqama and is excluded.
  const iqamaPrefs = p.iqama && typeof p.iqama === 'object' ? p.iqama : {};
  const iqamaRows = PRAYER_KEYS.map(
    (name) => `
      <label class="field">${t(`prayer.${name}`, lang)}
        <input class="input" type="number" min="0" max="60" step="1" inputmode="numeric" dir="ltr" data-bind="prayer-iqama" data-prayer="${name}" value="${Number.isFinite(Number(iqamaPrefs[name])) ? Number(iqamaPrefs[name]) : 0}" aria-label="${t('prayer.iqamaTitle', lang)} — ${t(`prayer.${name}`, lang)}" />
      </label>`
  ).join('');
  return `
  <div class="panel view-panel-modal prayer-calc-panel">
    <div class="panel__header"><h2 id="panel-calc-title">${t('prayer.sheet.calc', lang)}</h2></div>

    <label class="field-label" for="prayer-method-sheet">${t('prayer.method', lang)}</label>
    <select class="select" id="prayer-method-sheet" data-bind="prayer-method" aria-label="${t('prayer.method', lang)}">${methodOptions}</select>
    <p class="panel__subtext prayer-calc-panel__summary">${escapeHTML(t(`prayer.methodRegion.${methodId}`, lang))} · ${escapeHTML(t(`prayer.methodNote.${methodId}`, lang))}</p>

    <details class="prayer-calc-panel__details" open>
      <summary>${t('prayer.methodDetails', lang)}</summary>
      <div class="prayer-calc-panel__details-body">
        <p class="panel__subtext">${escapeHTML(angleBits.join(' · '))}</p>
        ${
          // (2026-12-26) The caveat the card used to open with ("Source
          // (unverified)") lives here now, where it can say what was checked and
          // against what. Not shown for a method whose angles HAVE been compared
          // against an authority's own timetable - the paragraph would be false
          // for it. Only the Egyptian method has, and its detail is the
          // provenance paragraph written for the home screen.
          METHODS_COMPARED_WITH_TABLE.has(methodId)
            ? ''
            : `<p class="panel__subtext">${t('prayer.methodDetail', lang)}</p>`
        }
        ${sourceBody ? `<p class="panel__subtext">${t('prayer.methodSource', lang, { body: sourceBody })}</p>` : ''}
        <p class="panel__subtext">${t('prayer.calculationBasis', lang)}</p>
      </div>
    </details>

    <label class="field-label" for="prayer-asr-sheet">${t('prayer.asrMethod', lang)}</label>
    <select class="select" id="prayer-asr-sheet" data-bind="prayer-asr" aria-label="${t('prayer.asrMethod', lang)}">${asrOptions}</select>

    <details class="prayer-calc-panel__details">
      <summary>${t('prayer.fineTuneDetails', lang)}</summary>
      <div class="prayer-calc-panel__details-body">
        <p class="panel__subtext">${t('prayer.offsetsHint', lang)}</p>
        <p class="field-label">${t('prayer.offsetsTitle', lang)}</p>
        <div class="zakat-price-row">${offsetRows}</div>
      </div>
    </details>

    <details class="prayer-calc-panel__details">
      <summary>${t('prayer.iqamaDetails', lang)}</summary>
      <div class="prayer-calc-panel__details-body">
        <p class="panel__subtext">${t('prayer.iqamaHint', lang)}</p>
        <div class="zakat-price-row">${iqamaRows}</div>
      </div>
    </details>

    <p class="panel__subtext prayer-calc-panel__footer-note">${t('prayer.sheet.calcHint', lang)}</p>
  </div>`;
}

export function profilesPanelHTML(state) {
  const lang = state.settings.language;
  const p = state.settings.prayer;
  const profiles = state.locationProfiles || [];
  const profileChips = LOCATION_PROFILES_PRESETS.map((preset) => {
    const existing = profiles.find((x) => x.name.toLowerCase() === preset.key);
    const active = existing && profileMatchesActive(existing, p);
    return existing
      ? `
        <button type="button" class="chip ${active ? 'chip--active' : ''}" data-action="location-profile-apply" data-id="${escapeHTML(existing.id)}" aria-pressed="${active}" title="${t('profiles.apply', lang)}">${icon(existing.name.toLowerCase() === 'home' ? 'home' : existing.name.toLowerCase() === 'work' ? 'briefcase' : 'plane', { size: 13 })} ${escapeHTML(existing.name)}</button>`
      : `
        <button type="button" class="chip" data-action="location-profile-save" data-name="${preset.key}" title="${t('profiles.saveCurrent', lang)}">${icon(preset.icon, { size: 13 })} ${t('profiles.save_' + preset.key, lang)}</button>`;
  }).join('');
  return `
  <div class="panel panel--profiles view-panel-modal">
    <div class="panel__header"><h2 id="panel-profiles-title">${t('profiles.title', lang)}</h2></div>
    <div class="chip-row">${profileChips}</div>
    ${
      profiles.length
        ? `<div class="qada-row"><span class="panel__subtext">${escapeHTML(prayerPlaceName(p, lang))}</span>
           <button type="button" class="icon-btn icon-btn--sm" data-action="location-profile-save" data-name="" aria-label="${t('profiles.saveCurrent', lang)}" title="${t('profiles.saveCurrent', lang)}">${icon('plus', { size: 14 })}</button></div>`
        : `<p class="panel__subtext">${t('profiles.hint', lang)}</p>`
    }
    <button type="button" class="link-btn" data-action="prayer-manual-location">${icon('location', { size: 14 })} ${t('prayer.manualLocation', lang)}</button>
    ${
      nearbyMosqueMapUrl(p.latitude, p.longitude)
        ? `<a class="link-btn" href="${nearbyMosqueMapUrl(p.latitude, p.longitude)}" target="_blank" rel="noreferrer noopener">${icon('location', { size: 14 })} ${t('profiles.nearbyMosque', lang)}</a>
           <p class="panel__subtext">${t('profiles.nearbyMosqueHint', lang)}</p>`
        : ''
    }
  </div>`;
}
