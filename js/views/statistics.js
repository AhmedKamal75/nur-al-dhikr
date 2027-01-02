/**
 * views/statistics.js
 */
import { t, isRTL, dateLocale } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { emptyStateHTML } from '../ui/emptyState.js';
import { dateKey, escapeHTML, categoryDisplayName } from '../core/utils.js';
import { buildHash } from '../core/router.js';
import { VIEWS } from '../core/config.js';
import { worshipReview, reviewIsEmpty, keyToDate } from '../domain/review.js';
import {
  weekWindow,
  monthWindow,
  mostReadCategories,
  intensityBucket,
  totalInLastDays,
  averagePerDay,
  activeDays,
  monthTotal,
  goalProgress,
  streakCoaching,
  surahPageCounts,
  topSurahsByPages,
} from '../domain/statistics.js';
import { derivedStreak } from '../core/state/streak.js';
import { viewMenuButton } from '../ui/viewSheet.js';
import { dueCounts, dueSurahs, dueAyahs } from '../domain/hifz.js';
import { planStatus } from '../domain/khatma.js';
import { bookmarkPage, juzReadStates } from '../services/mushaf.js';
import { stats as gapStats } from '../services/gapTelemetry.js';
import { pageCount, digits, sampleCount } from '../core/i18n/plural.js';

function findCategoryMeta(state, categoryId) {
  const docs = [...Object.values(state.library.documents), ...Object.values(state.customContent)];
  for (const doc of docs) {
    const cat = doc.categories.find((c) => c.id === categoryId);
    if (cat) return cat;
  }
  return null;
}

/** Today's accumulated Qur'an/Mushaf reading seconds (0 when none). */
export function todayReadingSec(state) {
  const entry = state.statistics?.dailyHistory?.[dateKey(new Date())];
  const n = Number(entry?.readingSec);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** Compact duration: "45s", "12 min", "1h 5m" — unit-tested below. */
export function formatReadingMinutes(totalSec) {
  const s = Math.floor(Number(totalSec));
  if (!Number.isFinite(s) || s <= 0) return '0 min';
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** 'YYYY-MM' for a Date, matching the statsHeatmapRef format in state. */
function monthRef(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** Parse a 'YYYY-MM' ref back into a local Date (first of month). */
function refDate(ref) {
  const [y, m] = ref.split('-').map(Number);
  return new Date(y, m - 1, 1);
}

/**
 * (v5.2.75, UP-05) memorization digest + juz reading strip. The global
 * available-review counts (surah tracks + ayah tracks) deep-link into the
 * reader at the first available surah; the 30-cell strip shows pages read per
 * juz from the khatma machinery's own mushafPagesRead. Empty states keep
 * the nudge tone (no dates, no counts, no shaming); the whole panel stays
 * hidden until there is anything to digest or map.
 *
 * (v5.17.57, merged-plan item 10) this panel is the private practice
 * ledger: counts live HERE, never on Home — pause-not-fail words, the
 * numbers stay honest.
 */
export function memorizationPanel(state, lang) {
  const today = dateKey(new Date());
  const due = dueCounts(state.hifzRecords, state.hifzAyahRecords, today);
  const strips = juzReadStates(state.mushaf?.meta?.juzFirstPage, state.mushafPagesRead);
  const hasHifz =
    Object.keys(state.hifzRecords || {}).length > 0 ||
    Object.keys(state.hifzAyahRecords || {}).length > 0;
  const hasPages = Object.keys(state.mushafPagesRead || {}).length > 0;
  if (!hasHifz && !hasPages) return '';

  let dueRow = '';
  if (hasHifz) {
    if (due.surahs > 0 || due.ayahs > 0) {
      const firstSurah =
        dueSurahs(state.hifzRecords, today)[0]?.surah ??
        dueAyahs(state.hifzAyahRecords, today)[0]?.surah ??
        null;
      const href =
        firstSurah != null ? buildHash(VIEWS.QURAN, { id: firstSurah }) : buildHash(VIEWS.QURAN);
      const data = firstSurah != null ? `data-id="${firstSurah}"` : '';
      dueRow = `
      <a class="stat-garden-link" href="${href}" data-action="navigate" data-view="${VIEWS.QURAN}" ${data}>
        ${icon('book', { size: 18 })}
        <span>${t('stats.reviewDue', lang)}: ${t('stats.reviewDueLine', lang, { s: due.surahs, a: due.ayahs })}</span>
        ${icon('chevronRight', { size: 16 })}
      </a>`;
    } else {
      dueRow = `<p class="panel__subtext">${t('stats.reviewDueEmpty', lang)}</p>`;
    }
  }

  const strip =
    strips.length > 0
      ? `
      <div class="panel__header panel__header--sub"><h3>${t('stats.juzTitle', lang)}</h3></div>
      <div class="juz-strip" role="img" aria-label="${escapeHTML(t('stats.juzTitle', lang))}">
        ${strips
          .map((j) => {
            const cls = j.done ? 'juz-chip--done' : j.read > 0 ? 'juz-chip--started' : '';
            return `<span class="juz-chip ${cls}" title="${escapeHTML(t('stats.juzCell', lang, { n: digits(j.juz, lang), r: digits(j.read, lang), t: digits(j.total, lang) }))}">${j.juz}</span>`;
          })
          .join('')}
      </div>`
      : '';

  // (v5.2.80, UP-05) khatma % line: the same pagesRead the strip maps,
  // reduced through the khatma machinery's own planStatus (no plan needed
  // for the base read/total/pct). Links back into the Mushaf at the
  // bookmark so the loop closes: statistics → continue reading.
  let khatmaRow = '';
  if (hasPages) {
    const khatma = planStatus({ pagesRead: state.mushafPagesRead, plan: state.khatmaPlan });
    // Hostile-input discipline: the bookmark is sanitized upstream, but the
    // href still interpolates a clamped number only — never raw state.
    // (2026-12-26) the resolved place: the bookmark's ayah anchor decides the
    // page when it carries one, so this link keeps landing on their ayah.
    const page = bookmarkPage(state);
    const href = buildHash(VIEWS.MUSHAF, { page: String(page) });
    // (v5.17.302) the same sentence the mushaf panel writes: every number in it
    // is a quantity, and Arabic percentages carry ٪ rather than %.
    const khatmaLine = t('stats.khatmaLine', lang, {
      r: digits(khatma.read, lang),
      t: digits(khatma.total, lang),
      p: digits(khatma.pct, lang),
    });
    khatmaRow = `
      <a class="stat-garden-link" href="${href}" data-action="navigate" data-view="${VIEWS.MUSHAF}" data-page="${escapeHTML(String(page))}">
        ${icon('book', { size: 18 })}
        <span>${t('stats.khatmaProgress', lang)}: ${khatmaLine}</span>
        ${icon('chevronRight', { size: 16 })}
      </a>`;
  }

  if (!dueRow && !strip && !khatmaRow) return '';
  return `
    <section class="panel panel--memorization">
      <div class="panel__header"><h2>${t(hasHifz ? 'stats.reviewDue' : 'stats.juzTitle', lang)}</h2></div>
      ${dueRow}
      ${khatmaRow}
      ${strip}
    </section>`;
}

/**
 * v3.23.0 — the worship "year in review" panel, top of the Statistics
 * view. Computed entirely from data already tracked (js/review.js);
 * framed as a quiet summary of what the person actually did — never a
 * count of days missed, never a leaderboard. Every label uses the
 * "label: {n}" shape so Arabic number agreement can't betray the copy.
 */
function reviewStatCard(lang, labelKey, n) {
  return `
      <div class="stat-card">
        <span class="stat-card__value">${digits(Number(n) || 0, lang)}</span>
        <span class="stat-card__label">${t(labelKey, lang)}</span>
      </div>`;
}

function reviewWindowBlock(lang, title, win, fasts, sadaqah) {
  return `
    <div class="review-window">
      <h3 class="review-window__title">${escapeHTML(title)}</h3>
      <div class="stat-grid">
        ${reviewStatCard(lang, 'review.pages', win.pages)}
        ${reviewStatCard(lang, 'review.recitations', win.recitations)}
        ${reviewStatCard(lang, 'review.prayers', win.prayers)}
        ${reviewStatCard(lang, 'review.jamaah', win.jamaah)}
        ${reviewStatCard(lang, 'review.fasts', fasts)}
        ${reviewStatCard(lang, 'review.sadaqah', sadaqah)}
      </div>
    </div>`;
}

function reviewPanelHTML(state) {
  const lang = state.settings.language;
  const review = worshipReview(state);
  if (reviewIsEmpty(review)) {
    return `
    <section class="panel">
      <div class="panel__header"><h2>${t('review.title', lang)}</h2></div>
      ${emptyStateHTML({
        iconName: 'book',
        title: t('review.empty', lang),
        // (v5.12.1 UX audit S13) hint-less dead end → next move (existing
        // quiz view, plain navigate — no new action).
        actionHTML: `<a class="btn btn--primary btn--sm" href="${buildHash(VIEWS.QUIZ)}" data-action="navigate" data-view="${VIEWS.QUIZ}">${escapeHTML(t('quiz.start', lang))}</a>`,
      })}
    </section>`;
  }
  const since = review.sinceKey
    ? // (C84) The S11 pin here matched the streak cards beside it, and those
      // cards were a miss rather than a decision: they rendered a raw number
      // and never went through the count formatter 5.17.313 introduced. Now
      // that they read in Arabic, this date reads with them.
      keyToDate(review.sinceKey).toLocaleDateString(dateLocale(lang, 'en-US'), {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : null;
  const streakCards = `
      <div class="stat-grid">
        ${reviewStatCard(lang, 'review.longestDhikr', review.streaks.longestRecitations)}
        ${reviewStatCard(lang, 'review.longestReading', review.streaks.longestReading)}
        ${reviewStatCard(lang, 'review.currentReading', review.streaks.currentReading)}
      </div>`;
  const allTimeCards = `
      <div class="stat-grid">
        ${reviewStatCard(lang, 'review.bookmarks', review.allTime.ayahBookmarks)}
        ${reviewStatCard(lang, 'review.khatmas', review.allTime.khatmas)}
        ${reviewStatCard(lang, 'review.mushafPages', review.allTime.mushafPages)}
      </div>`;
  return `
    <section class="panel">
      <div class="panel__header"><h2>${t('review.title', lang)}</h2></div>
      <p class="panel__subtext">${t('review.subtitle', lang)}</p>
      ${
        since
          ? `<p class="panel__subtext">${t('review.since', lang, { date: since })} · ${t('review.daysActive', lang, { n: digits(review.windows.all.days, lang) })}</p>`
          : ''
      }
      ${reviewWindowBlock(lang, t('review.last90', lang), review.windows.d90, review.fasts.d90, review.sadaqah.d90)}
      ${reviewWindowBlock(lang, t('review.hijriYear', lang, { n: digits(review.hijriYear, lang) }), review.windows.hijriYear, review.fasts.hijriYear, review.sadaqah.hijriYear)}
      ${reviewWindowBlock(lang, t('review.allTime', lang), review.windows.all, review.fasts.all, review.sadaqah.all)}
      <h3 class="review-window__title">${t('review.streaks', lang)}</h3>
      ${streakCards}
      <h3 class="review-window__title">${t('review.kept', lang)}</h3>
      ${allTimeCards}
    </section>`;
}

/**
 * (v5.11.0 C) opt-in, local-only follow-gap measurements: the toggle rides the
 * shared toggle-setting change arm (no new handler), the samples render from
 * the service (node-safe: memory only).
 *
 * (C90b) A closed disclosure in every state, not an open panel. This is the
 * only region on the screen that measures the device rather than the reader's
 * worship, so the reader's own practice leads and a diagnostic waits one tap
 * away. The title says "Device measurements" instead of "follow-gap
 * telemetry" because "telemetry" means transmission and this module's whole
 * contract is that nothing is transmitted: a word that claims the opposite of
 * the sentence three lines under it has no business on a reader's screen.
 *
 * The row's meta line is stateless on purpose. It used to say "Off, never
 * uploaded", which was false the moment the toggle went on, because the row is
 * closed in every state and the text is static. A status line that lies about
 * the state of a privacy control is worse than none.
 */
function gapPanelHTML(state, lang) {
  const on = state.settings.gapTelemetry === true;
  const s = gapStats();
  const ms = (v) => (v == null ? '—' : `${v} ms`);
  const body = !on
    ? ''
    : s.count === 0
      ? `<p class="panel__subtext">${t('stats.gapEmpty', lang)}</p>`
      : `
      <div class="ranked-list">
        <div class="ranked-row">
          <span class="ranked-row__label">${t('stats.gapSamples', lang, { n: sampleCount(s.count, lang) })}</span>
          <span class="ranked-row__value" dir="ltr">p95 ${ms(s.gap.p95)}</span>
        </div>
        <div class="ranked-row">
          <span class="ranked-row__label">${t('stats.gapHandoff', lang)}</span>
          <span class="ranked-row__value" dir="ltr">p50 ${ms(s.gap.p50)} · max ${ms(s.gap.max)}</span>
        </div>
        <div class="ranked-row">
          <span class="ranked-row__label">${t('stats.gapEffect', lang)}</span>
          <span class="ranked-row__value" dir="ltr">p50 ${ms(s.effect.p50)}</span>
        </div>
        <div class="ranked-row">
          <span class="ranked-row__label">${t('stats.gapLongtasks', lang)}</span>
          <span class="ranked-row__value" dir="ltr">${s.longtasks.count} · ${ms(s.longtasks.totalMs)}</span>
        </div>
      </div>
      <p><button type="button" class="btn btn--ghost btn--sm" data-action="gap-telemetry-clear">${icon('trash', { size: 14 })} ${t('stats.gapClear', lang)}</button></p>`;
  return `
    <details class="statistics-details" data-gap-telemetry>
      <summary class="statistics-details__summary">
        <span class="statistics-details__title" id="gap-panel-title">${t('stats.gapTitle', lang)}</span>
        <span class="statistics-details__meta">${t('stats.gapMeta', lang)}</span>
      </summary>
      <div class="statistics-details__body">
        <p class="panel__subtext">${t('stats.gapHint', lang)}</p>
        <p class="panel__subtext">${t('stats.gapLocalOnly', lang)}</p>
        <label class="toggle-row">
          <span class="toggle-row__label">${escapeHTML(t('stats.gapEnable', lang))}</span>
          <span class="switch">
            <input type="checkbox" data-action="toggle-setting" data-key="gapTelemetry" ${on ? 'checked' : ''} />
            <span class="switch__track"></span>
          </span>
        </label>
        ${on && s.unsupported ? `<p class="panel__subtext">${t('stats.gapUnsupported', lang)}</p>` : ''}
        ${body}
      </div>
    </details>`;
}

export function renderStatistics(state) {
  const lang = state.settings.language;
  const stats = state.statistics;
  const week = weekWindow(stats, 7);
  const weekTotal = week.reduce((a, d) => a + d.count, 0);
  const maxWeek = Math.max(1, ...week.map((d) => d.count));
  const bestDayIdx = week.reduce((best, d, i) => (d.count > week[best].count ? i : best), 0);

  // Heatmap focus month: ephemeral state (defaults to the current month), so
  // browsing history never persists and a fresh open always lands on "now".
  const currentRef = monthRef(new Date());
  const focusRef = state.statsHeatmapRef || currentRef;
  const focusDate = refDate(focusRef);
  const monthCells = monthWindow(stats, focusDate);
  const maxMonth = Math.max(1, ...monthCells.filter(Boolean).map((c) => c.count));
  const focusTotal = monthTotal(stats, focusDate);
  const topCats = mostReadCategories(stats, 5);
  // (v5.10.1) goal + streak coaching + per-surah reading depth. The surah
  // breakdown derives from the mushaf page log (no new recording), so old
  // histories gain it for free; unknown meta renders #N, never blank.
  const goal = goalProgress(stats, state.settings.dailyGoal);
  // (C58) The streak cards read the run the calendar says is current, derived
  // from the history at display time, not the stored figure — which is only as
  // fresh as the last counted action and is copied as-is by a restore.
  const streak = derivedStreak(stats, state.settings.dailyGoal);
  const coach = streakCoaching(streak.currentStreak, streak.longestStreak);
  const topSurahs = topSurahsByPages(
    surahPageCounts(state.mushafPagesRead, state.mushaf?.meta?.ayahPages),
    state.quran?.meta?.surahs
  );
  // (v5.2.75, UP-05) reader- or memorizer-only users own progress too: the
  // digest panel has something to say before the first tasbih tap.
  const hasAnyData =
    stats.totalRecitations > 0 ||
    Object.keys(state.hifzRecords || {}).length > 0 ||
    Object.keys(state.hifzAyahRecords || {}).length > 0 ||
    Object.keys(state.mushafPagesRead || {}).length > 0;

  const weekBars = week
    .map((d, i) => {
      const h = Math.max(4, Math.round((d.count / maxWeek) * 104));
      const dayLabel = d.date.toLocaleDateString(dateLocale(lang, 'en-US'), {
        weekday: 'narrow',
      });
      const fullDay = d.date.toLocaleDateString(dateLocale(lang, 'en-US'), {
        weekday: 'long',
      });
      const isBest = i === bestDayIdx && d.count > 0;
      return `
    <div class="bar-chart__col">
      <span class="bar-chart__value ${d.count ? '' : 'bar-chart__value--zero'}">${escapeHTML(String(d.count || ''))}</span>
      <div class="bar-chart__bar ${isBest ? 'bar-chart__bar--best' : ''}" style="--bar-h:${h}px" role="img" aria-label="${escapeHTML(fullDay)}: ${escapeHTML(String(d.count))}" title="${escapeHTML(String(d.count))}"></div>
      <span class="bar-chart__label" aria-hidden="true">${dayLabel}</span>
    </div>`;
    })
    .join('');

  // (v4.2) the today marker must key on the LOCAL date, like monthCells —
  // a UTC key pointed at tomorrow's cell every evening in UTC−X zones.
  const todayKey = dateKey(new Date());
  const heatCells = monthCells
    .map((c) => {
      if (!c) return `<span class="heatmap__cell heatmap__cell--empty"></span>`;
      const bucket = intensityBucket(c.count, maxMonth);
      const dayLabel = c.date.toLocaleDateString(dateLocale(lang, 'en-US'), {
        weekday: 'long',
        day: 'numeric',
      });
      const isToday = c.key === todayKey;
      return `<span class="heatmap__cell heatmap__cell--${bucket} ${
        isToday ? 'heatmap__cell--today' : ''
      }" role="img" aria-label="${escapeHTML(dayLabel)}: ${escapeHTML(String(c.count))}" title="${escapeHTML(c.key)}: ${escapeHTML(String(c.count))}">${c.date.getDate()}</span>`;
    })
    .join('');

  const monthLabel = focusDate.toLocaleDateString(dateLocale(lang, 'en-US'), {
    month: 'long',
    year: 'numeric',
  });
  const canGoNext = focusRef !== currentRef;
  const canGoPrev =
    focusRef !== monthRef(new Date(new Date().getFullYear(), new Date().getMonth() - 11, 1));

  const topCatsHTML = topCats
    .map(({ categoryId, count }) => {
      if (categoryId === 'tasbih-dhikr') {
        return `
      <div class="ranked-row">
        <span class="ranked-row__icon ranked-row__icon--emerald">${icon('tasbih', { size: 16 })}</span>
        <span class="ranked-row__label">${t('nav.tasbih', lang)}</span>
        <span class="ranked-row__value">${escapeHTML(String(count))}</span>
      </div>`;
      }
      const cat = findCategoryMeta(state, categoryId);
      return `
    <div class="ranked-row">
      <span class="ranked-row__icon ranked-row__icon--${escapeHTML(cat?.color || 'slate')}">${icon(cat?.icon || 'book', { size: 16 })}</span>
      <span class="ranked-row__label">${escapeHTML(cat ? categoryDisplayName(cat, lang) : categoryId)}</span>
      <span class="ranked-row__value">${escapeHTML(String(count))}</span>
    </div>`;
    })
    .join('');

  return `
  <section class="view view--statistics">
    <div class="view-header view-header--row">
      <h1 class="view__title">${t('nav.statistics', lang)}</h1>
      ${viewMenuButton('statistics', lang, { labelKey: 'viewMenu.statistics' })}
    </div>

    ${reviewPanelHTML(state)}

    ${
      hasAnyData
        ? `
    <div class="stat-grid statistics-overview">
      <div class="stat-card">
        <span class="stat-card__value">${digits(stats.totalRecitations, lang)}</span>
        <span class="stat-card__label">${t('stats.totalRecitations', lang)}</span>
      </div>
      <div class="stat-card">
        <span class="stat-card__value" dir="ltr">${formatReadingMinutes(todayReadingSec(state))}</span>
        <span class="stat-card__label">${t('stats.readingToday', lang)}</span>
      </div>
      <div class="stat-card">
        <span class="stat-card__value">${digits(streak.currentStreak, lang)}</span>
        <span class="stat-card__label">${t('stats.currentStreak', lang)} (${t('stats.days', lang)})</span>
      </div>
      <div class="stat-card">
        <span class="stat-card__value">${digits(activeDays(stats), lang)}</span>
        <span class="stat-card__label">${t('stats.activeDays', lang)}</span>
      </div>
    </div>

    <div class="statistics-links">
      <a class="stat-garden-link" href="${buildHash(VIEWS.GARDEN)}" data-action="navigate" data-view="${VIEWS.GARDEN}">
        ${icon('sprout', { size: 18 })}
        <span>${t('garden.invite', lang)}</span>
        ${icon('chevronRight', { size: 16 })}
      </a>

      <a class="stat-garden-link" href="${buildHash(VIEWS.CERTIFICATE)}" data-action="navigate" data-view="${VIEWS.CERTIFICATE}">
        ${icon('award', { size: 18 })}
        <span>${t('stats.viewCertificate', lang)}</span>
        ${icon('chevronRight', { size: 16 })}
      </a>
    </div>

    <details class="statistics-details">
      <summary class="statistics-details__summary">
        <span class="statistics-details__title">${t('stats.detailsTitle', lang)}</span>
        <span class="statistics-details__meta">${t('stats.longestStreak', lang)}: ${streak.longestStreak}</span>
      </summary>
      <div class="statistics-details__body">
        <div class="stat-grid statistics-overview statistics-overview--secondary">
          <div class="stat-card">
            <span class="stat-card__value">${digits(streak.longestStreak, lang)}</span>
            <span class="stat-card__label">${t('stats.longestStreak', lang)}</span>
          </div>
          <div class="stat-card">
            <span class="stat-card__value">${totalInLastDays(stats, 30)}</span>
            <span class="stat-card__label">${t('stats.last30Days', lang)}</span>
          </div>
          <div class="stat-card">
            <span class="stat-card__value">${averagePerDay(stats, 30)}</span>
            <span class="stat-card__label">${t('stats.avgPerDay', lang)}</span>
          </div>
        </div>

        ${
          // (v5.17.4xx) no goal, no panel: a reader who has set no target is
          // not shown a bar measuring him against one.
          goal.set
            ? `<section class="panel">
      <div class="panel__header"><h2>${t('stats.goalTitle', lang)}</h2></div>
      <p class="stat-goal__line" dir="ltr">${goal.today} / ${goal.goal}</p>
      <div class="stat-goal__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${goal.pct}" aria-label="${t('stats.goalTitle', lang)}">
        <span class="stat-goal__bar-fill" style="--fill:${goal.pct}%"></span>
      </div>
      <p class="panel__subtext">${goal.met ? t('stats.goalMet', lang) : t('stats.goalLeft', lang, { n: digits(goal.remaining, lang) })}</p>
    </section>`
            : ''
        }

    <section class="panel">
      <div class="panel__header"><h2>${t('stats.streakCoachTitle', lang)}</h2></div>
      <p class="panel__subtext">${
        coach.nextMilestone
          ? coach.toGo === 1
            ? t('stats.streakEve', lang, { m: coach.nextMilestone })
            : t('stats.streakToGo', lang, {
                n: digits(coach.toGo, lang),
                m: digits(coach.nextMilestone, lang),
              })
          : t('stats.streakTop', lang)
      }</p>
    </section>

    ${
      topSurahs.length
        ? `
    <section class="panel">
      <div class="panel__header"><h2>${t('stats.topSurahs', lang)}</h2></div>
      <div class="ranked-list">${topSurahs
        .map(
          (s) => `
      <div class="ranked-row">
        <span class="ranked-row__label" dir="rtl" lang="ar">${escapeHTML(s.nameAr)}</span>
        ${s.nameEn && lang !== 'ar' ? `<span class="ranked-row__sub">${escapeHTML(s.nameEn)}</span>` : ''}
        <span class="ranked-row__value" dir="ltr">${pageCount(s.pages, lang)}</span>
      </div>`
        )
        .join('')}</div>
    </section>`
        : ''
    }

    ${memorizationPanel(state, lang)}

    <section class="panel">
      <div class="panel__header">
        <h2>${t('stats.week', lang)}</h2>
        <span class="panel__header-side" dir="ltr">${t('stats.weekTotal', lang)}: ${weekTotal}</span>
      </div>
      <div class="bar-chart bar-chart--lg">${weekBars}</div>
    </section>

    <section class="panel">
      <div class="panel__header">
        <h2>${t('stats.heatmap', lang)}</h2>
        <span class="heatmap-month-nav">
          <button type="button" class="icon-btn icon-btn--sm" data-action="stats-heatmap-export" aria-label="${t('stats.heatmapExport', lang)}" title="${t('stats.heatmapExport', lang)}">${icon('download', { size: 16 })}</button>
          <button type="button" class="icon-btn icon-btn--sm" data-action="stats-heatmap-shift" data-delta="-1" aria-label="${t('stats.monthPrev', lang)}" ${canGoPrev ? '' : 'disabled'}>${icon(isRTL(lang) ? 'chevronRight' : 'chevronLeft', { size: 16 })}</button>
          <span class="heatmap-month-nav__label">${monthLabel}</span>
          <button type="button" class="icon-btn icon-btn--sm" data-action="stats-heatmap-shift" data-delta="1" aria-label="${t('stats.monthNext', lang)}" ${canGoNext ? '' : 'disabled'}>${icon(isRTL(lang) ? 'chevronLeft' : 'chevronRight', { size: 16 })}</button>
        </span>
      </div>
      <div class="heatmap">
        <div class="heatmap__dow" aria-hidden="true">${(lang === 'ar'
          ? ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت']
          : ['S', 'M', 'T', 'W', 'T', 'F', 'S']
        )
          .map((d) => `<span>${d}</span>`)
          .join('')}</div>
        <div
          class="heatmap__grid"
          role="img"
          aria-label="${escapeHTML(monthLabel)} — ${t('stats.monthTotalLabel', lang)}: ${focusTotal}"
        >
          ${heatCells}
        </div>
      </div>
      ${focusTotal ? `<p class="panel__subtext" dir="ltr">${escapeHTML(monthLabel)} — ${t('stats.monthTotalLabel', lang)}: ${focusTotal}</p>` : ''}
    </section>

    ${
      topCats.length
        ? `
    <section class="panel">
      <div class="panel__header"><h2>${t('stats.mostRead', lang)}</h2></div>
      <div class="ranked-list">${topCatsHTML}</div>
    </section>`
        : ''
    }
      </div>
    </details>
    `
        : emptyStateHTML({
            iconName: 'stats',
            title: t('stats.noData', lang),
            // (v5.12.1 UX audit S13) the title already hints the move; the
            // panel now offers it as a button (existing library view).
            actionHTML: `<a class="btn btn--primary btn--sm" href="${buildHash(VIEWS.HOME)}" data-action="navigate" data-view="${VIEWS.HOME}">${escapeHTML(t('nav.home', lang))}</a>`,
          })
    }
    ${gapPanelHTML(state, lang)}
  </section>`;
}
