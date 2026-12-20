/**
 * views/ramadan.js
 * The Ramadan & Fasting companion: a live Suhoor–Iftar countdown driven by
 * the person's actual Fajr/Maghrib times (same solar-position engine the
 * Prayer view uses), a 29/30-day fasting tracker, a Laylat al-Qadr
 * odd-night indicator for the last ten nights, and — outside Ramadan — a
 * countdown to the next Ramadan and Eid al-Fitr.
 *
 * The ticking seconds are NOT re-rendered through the store (that would
 * churn localStorage every second); app.js patches the countdown DOM nodes
 * directly each tick, the same way the Qibla compass patches its dial.
 */

import { t, dateLocale } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { emptyStateHTML } from '../ui/emptyState.js';
import { pickLocale } from '../core/utils.js';
import { buildHash } from '../core/router.js';
import { VIEWS, SUHOOR_OFFSETS } from '../core/config.js';
import { calculateTimes, formatClock, resolveHour12 } from '../domain/prayer.js';
import { prayerClock } from '../domain/timezone.js';
import { permissionState } from '../services/notifications.js';
import {
  ramadanInfo,
  ramadanLength,
  nextRamadan,
  nextEidAlFitr,
  fastPhase,
  qadrNightFor,
  fastTrackerDays,
  keptFastCount,
  ramadanLogKey,
} from '../domain/ramadan.js';
import {
  monthEntry,
  taraweehCount,
  itikafCount,
  ramadanKhatmPlan,
} from '../domain/ramadanPlanner.js';
import { viewMenuButton } from '../ui/viewSheet.js';
import { dayCount, digits } from '../core/i18n/plural.js';

/**
 * Resolve the iftar/suhoor dua item id against the live library index —
 * preferred known ids first, then any matching item in the Ramadan
 * category, then the category's first item. Content ids are data, not
 * code: hardcoding them broke silently whenever the library was edited
 * (exactly what the v2.5 data cleanup did).
 */
const IFTAR_PREFERENCE = ['dua-ram-002', 'glm-ram-002', 'dua-ram-001'];
const SUHOOR_PREFERENCE = ['glm-ram-004', 'dua-ram-004', 'glm-ram-001', 'dua-ram-001'];

function resolveDuaId(itemIndex, preferred, match) {
  for (const id of preferred) {
    if (itemIndex[id]) return id;
  }
  const entries = Object.values(itemIndex).filter((e) => e.category?.id === 'ramadan-special');
  const matched = match
    ? entries.find((e) => match.test((e.item?.title?.en || '').toLowerCase()))
    : null;
  if (matched) return matched.item.id;
  return entries[0]?.item?.id || null;
}

function phaseCard(state, lang, times, tomorrowFajr) {
  // (v5.17.143) compare on the location's clock, matching the times.
  const phase = fastPhase(prayerClock(state.settings.prayer, new Date()).date, times, tomorrowFajr);
  const isFasting = phase.phase === 'fasting';
  // (v5.17.211, C31) 12/24-hour display preference.
  const hour12 = resolveHour12(state.settings?.clockFormat);
  const targetClock = formatClock(
    phase.targetHours,
    hour12,
    {
      am: t('common.am', lang),
      pm: t('common.pm', lang),
    },
    lang
  );

  const duaId = isFasting
    ? resolveDuaId(state.library.itemIndex, IFTAR_PREFERENCE, /iftar|breaking fast|fasting person/)
    : resolveDuaId(state.library.itemIndex, SUHOOR_PREFERENCE, /suhoor|pre-dawn|sahar/);
  const duaLink = duaId
    ? `<a class="btn btn--secondary btn--sm" href="${buildHash(VIEWS.FOCUS, { id: 'ramadan-special', subId: duaId })}" data-action="navigate" data-view="${VIEWS.FOCUS}" data-id="ramadan-special" data-sub-id="${duaId}">
        ${icon('hands', { size: 15 })} ${t(isFasting ? 'ramadan.iftarDua' : 'ramadan.suhoorDua', lang)}
      </a>`
    : ''; // library not loaded yet — better no button than a dead link

  return `
  <section class="ramadan-hero ${isFasting ? 'ramadan-hero--fasting' : 'ramadan-hero--night'}">
    <div class="ramadan-hero__head">
      <span class="ramadan-hero__icon">${icon(isFasting ? 'sun' : 'star', { size: 28 })}</span>
      <div class="ramadan-hero__labels">
        <span class="ramadan-hero__phase">${t(isFasting ? 'ramadan.fastingNow' : 'ramadan.nightNow', lang)}</span>
        <span class="ramadan-hero__target">${t(isFasting ? 'ramadan.iftarAt' : 'ramadan.suhoorEndsAt', lang)} <bdi dir="ltr">${targetClock}</bdi></span>
      </div>
    </div>
    <p class="ramadan-hero__countdown" data-ramadan-countdown dir="ltr" aria-live="off">–:––:––</p>
    <p class="ramadan-hero__caption">${t(isFasting ? 'ramadan.untilIftar' : 'ramadan.untilSuhoor', lang)}</p>
    <div class="ramadan-hero__duas">${duaLink}</div>
  </section>`;
}

function trackerPanel(state, lang, hijri, times = null, totalDays = null) {
  const total = totalDays ?? ramadanLength(hijri.year);
  const days = fastTrackerDays(state.ramadanLog, hijri.year, hijri.day, total);
  const kept = keptFastCount(state.ramadanLog, hijri.year);
  // (v4.3) Laylat al-Qadr attribution follows the Islamic night (Maghrib →
  // Fajr), not the calendar day number — the extracted rule lives in
  // domain/ramadan.js#qadrNightFor with the full reasoning + tests.
  const nowHours = prayerClock(state.settings.prayer, new Date()).localHours;
  const qadr = qadrNightFor(hijri, times, nowHours, total);
  const nightDay = qadr ? qadr.dayOfRamadan : hijri.day + 1;

  // Backfill allowed: any elapsed day of this Ramadan toggles (forgotten
  // yesterday is correctable); future days stay disabled — fasting
  // tomorrow can't be logged today.
  const loggable = (d) => d.day <= hijri.day;
  const cells = days
    .map(
      (d) => `
    <button type="button" class="fast-dot ${d.kept ? 'fast-dot--kept' : ''} ${d.isToday ? 'fast-dot--today' : ''}"
      data-action="ramadan-toggle-fast" data-day="${d.day}" data-log-key="${ramadanLogKey(hijri.year)}"
      aria-pressed="${d.kept}" aria-label="${t('ramadan.fastDay', lang, { n: digits(d.day, lang) })}"
      ${loggable(d) ? '' : 'disabled'} title="${t('ramadan.fastDay', lang, { n: digits(d.day, lang) })}"></button>`
    )
    .join('');

  return `
  <section class="panel panel--fast-tracker">
    <div class="panel__header">
      <h2>${t('ramadan.fastTracker', lang)}</h2>
      <span class="streak-badge">${icon('check', { size: 14 })} ${kept} / ${total}</span>
    </div>
    <div class="fast-dot-grid">${cells}</div>
    <p class="panel__subtext">${t('ramadan.fastTrackerHint', lang)}</p>
    ${
      qadr?.inLastTen
        ? `
    <div class="qadr-banner ${qadr.isLikelyQadrNight ? 'qadr-banner--odd' : ''}">
      ${icon('sparkle', { size: 16 })}
      <span>${qadr.isLikelyQadrNight ? t('ramadan.qadrTonight', lang) : t('ramadan.lastTenNights', lang, { n: digits(nightDay, lang) })}</span>
    </div>`
        : ''
    }
  </section>`;
}

/**
 * (v5.2.27) Ramadan planner — the taraweeh / i'tikaf / last-ten-nights
 * logs the store has persisted since v4.4 (`domain/ramadanPlanner.js`,
 * `RAMADAN_PLANNER_TOGGLE`) but no view ever rendered. Same dot-grid idiom
 * as the fasting tracker (no new CSS): backfill allowed for elapsed days,
 * future days disabled, per-section kept/total badge.
 */
export function plannerPanel(state, lang, hijri, total) {
  const key = ramadanLogKey(hijri.year);
  const taraweeh = monthEntry(state.taraweehLog, key);
  const itikaf = monthEntry(state.itikafLog, key);
  const lastTen = monthEntry(state.lastTenLog, key);
  const taraweehKept = taraweehCount(key, state.taraweehLog);
  const itikafKept = itikafCount(key, state.itikafLog);
  const lastTenKept = Object.values(lastTen).filter(Boolean).length;
  const lastTenTotal = Math.max(0, total - 20);

  const loggable = (day) => day <= hijri.day;
  const dots = (entry, slice, labelKey, from = 1, to = total) => {
    const cells = [];
    for (let d = from; d <= to; d += 1) {
      const on = !!entry[String(d)];
      cells.push(`
      <button type="button" class="fast-dot ${on ? 'fast-dot--kept' : ''}"
        data-action="ramadan-planner-toggle" data-slice="${slice}" data-key="${key}" data-day="${d}"
        aria-pressed="${on}" aria-label="${t(labelKey, lang, { n: d })}"
        ${loggable(d) ? '' : 'disabled'} title="${t(labelKey, lang, { n: d })}"></button>`);
    }
    return cells.join('');
  };

  return `
  <details class="panel ramadan-secondary-disclosure panel--ramadan-planner">
    <summary class="ramadan-secondary-disclosure__summary">
      <span class="ramadan-secondary-disclosure__title">${t('ramadan.plannerTitle', lang)}</span>
      <span class="ramadan-secondary-disclosure__meta">${t('ramadan.plannerSummary', lang, { taraweeh: `${taraweehKept}/${total}`, itikaf: `${itikafKept}/${total}`, lastTen: `${lastTenKept}/${lastTenTotal}` })}</span>
    </summary>
    <div class="ramadan-secondary-disclosure__body">
      <p class="panel__subtext">${t('ramadan.plannerHint', lang)}</p>
      <div class="panel__header panel__header--sub">
        <h3>${t('ramadan.taraweeh', lang)}</h3>
        <span class="streak-badge">${icon('check', { size: 14 })} ${taraweehKept} / ${total}</span>
      </div>
      <div class="fast-dot-grid">${dots(taraweeh, 'taraweehLog', 'ramadan.taraweehNight')}</div>
      <div class="panel__header panel__header--sub">
        <h3>${t('ramadan.itikaf', lang)}</h3>
        <span class="streak-badge">${icon('check', { size: 14 })} ${itikafKept} / ${total}</span>
      </div>
      <div class="fast-dot-grid">${dots(itikaf, 'itikafLog', 'ramadan.itikafDay')}</div>
      <div class="panel__header panel__header--sub">
        <h3>${t('ramadan.lastTen', lang)}</h3>
        <span class="streak-badge">${icon('check', { size: 14 })} ${lastTenKept} / ${lastTenTotal}</span>
      </div>
      <div class="fast-dot-grid">${dots(lastTen, 'lastTenLog', 'ramadan.lastTenDay', 21, total)}</div>
    </div>
  </details>`;
}

/**
 * (v5.2.74, UP-08) Ramadan khatm pace: the dead-code ramadanKhatmPlan,
 * fed by the khatma machinery's own mushafPagesRead — no second progress
 * system. Renders only inside Ramadan (the planner returns null outside).
 * Exported for tests (renderRamadan itself reads the live date).
 */
export function khatmPanel(state, lang, hijri, total) {
  const pagesRead = Object.keys(state.mushafPagesRead || {}).length;
  const plan = ramadanKhatmPlan({ hijri, ramadanLength: total, pagesReadInRamadan: pagesRead });
  if (!plan) return '';
  return `
  <section class="panel panel--ramadan-khatm">
    <div class="panel__header">
      <h2>${t('ramadan.khatmTitle', lang)}</h2>
      <span class="streak-badge">${icon(plan.onTrack ? 'check' : 'book', { size: 14 })} ${t(plan.onTrack ? 'ramadan.khatmOnTrack' : 'ramadan.khatmOffTrack', lang)}</span>
    </div>
    <p class="panel__subtext">${t('ramadan.khatmHint', lang)}</p>
    <div class="ramadan-countdown-row">
      ${countdownBlock(t('ramadan.khatmRead', lang), `${pagesRead} / 604`, '')}
      ${countdownBlock(t('ramadan.khatmPerDay', lang), String(plan.perDayNeeded), '')}
    </div>
    <div class="quick-actions quick-actions--compact">
      <a class="quick-action quick-action--quran" href="${buildHash(VIEWS.MUSHAF)}" data-action="navigate" data-view="${VIEWS.MUSHAF}">
        ${icon('quran', { size: 22 })}<span>${t('ramadan.readQuran', lang)}</span>
      </a>
    </div>
  </section>`;
}

function alertsPanel(state, lang, times) {
  // (v5.17.211, C31) 12/24-hour display preference.
  const hour12 = resolveHour12(state.settings?.clockFormat);
  const ra = state.settings.prayer.ramadanAlerts || {
    suhoor: false,
    iftar: false,
    suhoorOffset: 30,
  };
  const perm = permissionState();
  const granted = perm === 'granted';
  const offsetOptions = SUHOOR_OFFSETS.map(
    (m) => `<option value="${m}" ${ra.suhoorOffset === m ? 'selected' : ''}>${m}</option>`
  ).join('');

  const permBanner = granted
    ? ''
    : `
    <div class="qadr-banner">
      ${icon('bell', { size: 16 })}
      <span>${perm === 'denied' ? t('ramadan.alertsDenied', lang) : t('ramadan.alertsNeedPermission', lang)}</span>
      ${perm === 'default' ? `<button type="button" class="btn btn--secondary btn--sm" data-action="ramadan-enable-notifications">${t('ramadan.enableNotifications', lang)}</button>` : ''}
    </div>`;

  const activeAlerts = Number(ra.suhoor) + Number(ra.iftar);

  return `
  <details class="panel ramadan-secondary-disclosure">
    <summary class="ramadan-secondary-disclosure__summary">
      <span class="ramadan-secondary-disclosure__title">${t('ramadan.alertsTitle', lang)}</span>
      <span class="ramadan-secondary-disclosure__meta">${t('ramadan.alertsSummary', lang, { active: activeAlerts })}</span>
    </summary>
    <div class="ramadan-secondary-disclosure__body">
      ${permBanner}
      <div class="prayer-row">
        <span class="prayer-row__icon">${icon('utensils', { size: 18 })}</span>
        <span class="prayer-row__name">${t('ramadan.suhoorAlert', lang)}</span>
        <span class="prayer-row__time" dir="ltr">${formatClock(Math.max(0, times.fajr - (ra.suhoorOffset || 30) / 60), hour12, { am: t('common.am', lang), pm: t('common.pm', lang) }, lang)}</span>
        <button type="button" class="icon-btn icon-btn--sm ${ra.suhoor ? 'icon-btn--active-bell' : ''}" data-action="toggle-ramadan-alert" data-alert="suhoor" aria-pressed="${ra.suhoor}" aria-label="${t('ramadan.suhoorAlert', lang)}">
          ${icon('bell', { size: 15 })}
        </button>
      </div>
      <div class="prayer-row">
        <span class="prayer-row__icon">${icon('sunset', { size: 18 })}</span>
        <span class="prayer-row__name">${t('ramadan.iftarAlert', lang)}</span>
        <span class="prayer-row__time" dir="ltr">${formatClock(times.maghrib, hour12, { am: t('common.am', lang), pm: t('common.pm', lang) }, lang)}</span>
        <button type="button" class="icon-btn icon-btn--sm ${ra.iftar ? 'icon-btn--active-bell' : ''}" data-action="toggle-ramadan-alert" data-alert="iftar" aria-pressed="${ra.iftar}" aria-label="${t('ramadan.iftarAlert', lang)}">
          ${icon('bell', { size: 15 })}
        </button>
      </div>
      <div class="sound-picker-row">
        <label class="field-label" for="suhoor-offset-select">${t('ramadan.suhoorOffset', lang)}</label>
        <select class="select" id="suhoor-offset-select" data-bind="ramadan-suhoor-offset">${offsetOptions}</select>
      </div>
      <p class="panel__subtext">${t('ramadan.alertsNote', lang)}</p>
    </div>
  </details>`;
}

function linksPanel(lang) {
  return `
  <nav class="ramadan-explore" aria-label="${t('ramadan.explore', lang)}">
    <span class="ramadan-explore__label">${t('ramadan.explore', lang)}</span>
    <div class="quick-actions quick-actions--compact">
      <a class="quick-action quick-action--prayer" href="${buildHash(VIEWS.CATEGORY, { id: 'ramadan-special' })}" data-action="navigate" data-view="${VIEWS.CATEGORY}" data-id="ramadan-special">
        ${icon('hands', { size: 22 })}<span>${t('ramadan.ramadanDuas', lang)}</span>
      </a>
      <a class="quick-action quick-action--quran" href="${buildHash(VIEWS.MUSHAF)}" data-action="navigate" data-view="${VIEWS.MUSHAF}">
        ${icon('quran', { size: 22 })}<span>${t('ramadan.readQuran', lang)}</span>
      </a>
      <a class="quick-action quick-action--qibla" href="${buildHash(VIEWS.PRAYER)}" data-action="navigate" data-view="${VIEWS.PRAYER}">
        ${icon('compass', { size: 22 })}<span>${t('nav.prayer', lang)}</span>
      </a>
      <!-- (REORG Phase 8) section hop: #/zakat stays a real route and now
           lights the You door via the in-chrome You switch. -->
      <a class="quick-action quick-action--tasbih" href="${buildHash(VIEWS.ZAKAT)}" data-action="navigate" data-view="${VIEWS.ZAKAT}">
        ${icon('calculator', { size: 22 })}<span>${t('nav.zakat', lang)}</span>
      </a>
    </div>
  </nav>`;
}

function countdownBlock(label, value, sub) {
  return `
  <div class="ramadan-countdown-block">
    <span class="ramadan-countdown-block__label">${label}</span>
    <span class="ramadan-countdown-block__value" dir="ltr">${value}</span>
    ${sub ? `<span class="ramadan-countdown-block__sub">${sub}</span>` : ''}
  </div>`;
}

export function renderRamadan(state) {
  const lang = state.settings.language;
  const p = state.settings.prayer;
  const hasLocation = p.latitude != null && p.longitude != null;

  const { inRamadan, hijri } = ramadanInfo(new Date());
  // (C84) the era is a word, not a constant: «هـ» in Arabic, "AH" in English,
  // from the same key the calendar and the home hero already use.
  const hijriDateLabel = `${digits(hijri.day, lang)} ${pickLocale(hijri.monthName, lang)} ${digits(hijri.year, lang)} ${t('calendar.ah', lang)}`;

  let main;

  if (!hasLocation) {
    // (v4.2) shared empty-state builder — the hand-rolled twins of this
    // block (prayer/qibla/ramadan) had already drifted once before.
    main = emptyStateHTML({
      iconName: 'rayah',
      title: t('ramadan.locationNeeded', lang),
      actionHTML: `
      <button type="button" class="btn btn--primary" data-action="prayer-request-location">${icon('location', { size: 16 })} ${t('prayer.enableLocation', lang)}</button>
      <button type="button" class="link-btn" data-action="prayer-manual-location">${t('prayer.manualLocation', lang)}</button>`,
    });
  } else if (inRamadan) {
    const now = new Date();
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
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const tomorrowTimes = calculateTimes({
      date: tomorrow,
      latitude: p.latitude,
      longitude: p.longitude,
      // (v4.3) tomorrow's own UTC offset: on the night a DST shift occurs,
      // reusing TODAY's offset put tomorrow's Fajr a full hour off in the
      // suhoor countdown. (v5.17.143): resolved from the location's zone.
      timezoneOffsetHours: prayerClock(p, tomorrow).offsetHours,
      method: p.method,
      asr: p.asr,
      offsets: p.offsets,
    });

    const total = ramadanLength(hijri.year);
    const daysLeft = total - hijri.day;

    main = `
    ${phaseCard(state, lang, times, tomorrowTimes.fajr)}

    <div class="ramadan-countdown-row">
      ${countdownBlock(t('ramadan.dayOf', lang), `${hijri.day} / ${total}`, hijriDateLabel)}
      ${countdownBlock(t('ramadan.daysLeft', lang), String(daysLeft), t('ramadan.daysLeftSub', lang))}
    </div>

    ${trackerPanel(state, lang, hijri, times, total)}
    ${khatmPanel(state, lang, hijri, total)}
    ${plannerPanel(state, lang, hijri, total)}
    ${alertsPanel(state, lang, times)}
    ${linksPanel(lang)}`;
  } else {
    const nr = nextRamadan(new Date());
    const eid = nextEidAlFitr(new Date());
    const lastKept = keptFastCount(state.ramadanLog, hijri.year - (hijri.month >= 10 ? 0 : 1));

    const fmtDate = (d) =>
      d.toLocaleDateString(dateLocale(lang, 'en-GB'), {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

    main = `
    <section class="ramadan-hero ramadan-hero--waiting">
      <div class="ramadan-hero__head">
        <span class="ramadan-hero__icon">${icon('rayah', { size: 28 })}</span>
        <div class="ramadan-hero__labels">
          <span class="ramadan-hero__phase">${t('ramadan.notYet', lang)}</span>
          <span class="ramadan-hero__target">${hijriDateLabel}</span>
        </div>
      </div>
      <div class="ramadan-countdown-row ramadan-countdown-row--stacked">
        ${countdownBlock(t('ramadan.untilRamadan', lang), dayCount(nr.daysUntil, lang), fmtDate(nr.startDate))}
        ${countdownBlock(t('ramadan.untilEid', lang), dayCount(eid.daysUntil, lang), fmtDate(eid.startDate))}
      </div>
      ${lastKept > 0 ? `<p class="ramadan-hero__caption">${t('ramadan.lastKept', lang, { n: digits(lastKept, lang) })}</p>` : ''}
    </section>
    ${linksPanel(lang)}`;
  }

  return `
  <section class="view view--ramadan">
    <div class="view-header view-header--row">
      <h1 class="view__title">${t('ramadan.title', lang)}</h1>
      ${viewMenuButton('ramadan', lang, { labelKey: 'viewMenu.ramadan' })}
    </div>
    ${main}
    <p class="view__meta">${t('ramadan.hijriNote', lang)}</p>
  </section>`;
}
