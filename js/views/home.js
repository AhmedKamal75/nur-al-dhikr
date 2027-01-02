/**
 * views/home.js
 */
import { collectionReadableCount } from '../services/focusQueue.js';
import { bookmarkPage } from '../services/mushaf.js';
import { t, isRTL, dateLocale } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { buildHash } from '../core/router.js';
import { surahNameFrom } from '../domain/surahName.js';
import {
  pickLocale,
  categoryDisplayName,
  dateKey,
  escapeHTML,
  normalizeSearch,
  titleDigits,
} from '../core/utils.js';
import { selectors } from '../core/state.js';
import { sessionFlag } from '../domain/sessionFlags.js';
import { VIEWS, CHECKLIST_ITEMS } from '../core/config.js';
import { cardHTML } from '../ui/card.js';
import { emptyStateHTML, loadErrorStateHTML } from '../ui/emptyState.js';
import { completedCount } from '../services/checklist.js';
import { ramadanInfo } from '../domain/ramadan.js';
import {
  HOME_HIGHLIGHT_PANEL_IDS,
  HOME_PRIMARY_PANEL_IDS,
  resolveHomePanels,
} from '../domain/homePanels.js';
import {
  HOME_QUICK_TILE_DEFAULTS,
  QUICK_TILE_DEFS,
  resolveQuickTiles,
} from '../domain/quickTiles.js';
import { fieldTogglesFor } from '../domain/contentLens.js';
import { MOODS, itemsForMood } from '../domain/moods.js';
import {
  INVITE_IDS,
  shouldShowInvite,
  shouldShowInstallInvite,
  shouldShowBackupInvite,
  hijriInviteState,
  ramadanInviteState,
} from '../domain/homeInvitations.js';
import { detectInstallPlatform } from '../domain/install.js';
import { describeBackupSummary, backupContentCount } from './backupSummary.js';
import { defaultBackupStorage } from '../services/backup.js';
import { activeDays } from '../domain/statistics.js';
import { EVENT_LABELS, toHijri } from '../domain/calendar.js';
import {
  contentPrefsOf,
  isCategoryHidden,
  visibleCategoryItems,
} from '../services/contentPrefs.js';

/**
 * (v5.2.54) quick-action tiles: registry-driven (order/visibility from
 * settings, usage-driven until customized). Exported pure for tests —
 * pass resolved ids, language and the current adhkar window ('morning' /
 * 'evening' / null for the NOW suggestion).
 */
export function quickTilesHTML(tileIds, lang, nowWindow) {
  const tiles = (Array.isArray(tileIds) ? tileIds : [])
    .map((id) => QUICK_TILE_DEFS.find((tile) => tile.id === id))
    .filter(Boolean);
  return `
    <div class="quick-actions">
      ${tiles
        .map((tile) => {
          const suggested =
            (tile.id === 'morning' && nowWindow === 'morning') ||
            (tile.id === 'evening' && nowWindow === 'evening');
          const params = tile.params ? { ...tile.params } : {};
          return `
      <a class="quick-action quick-action--${tile.accent}${suggested ? ' quick-action--suggested' : ''}" href="${buildHash(tile.view, params)}" data-action="quick-tile" data-tile="${tile.id}" data-view="${tile.view}"${params.id ? ` data-id="${params.id}"` : ''}>
        ${icon(tile.icon, { size: 26 })}
        <span>${t(tile.labelKey, lang)}</span>
        ${suggested ? `<span class="quick-action__now">${t('home.nowBadge', lang)}</span>` : ''}
      </a>`;
        })
        .join('')}
    </div>`;
}
/** Forward/CTA chevron: points with the reading direction (U7 rule). */
const goIcon = (lang, size) => icon(isRTL(lang) ? 'chevronLeft' : 'chevronRight', { size });

import { recommendedAdhkarWindow } from '../domain/adhkarTiming.js';
import {
  calculateTimes,
  nextPrayer,
  currentPrayer,
  PRAYER_ORDER,
  formatClock,
  resolveHour12,
  prayerMethodLine,
  compactPrayerMethodLine,
} from '../domain/prayer.js';
import { prayerClock } from '../domain/timezone.js';
import { dailyHadithCardHTML } from './hadithCard.js';
import {
  countMemorized,
  dueCounts,
  dueMemRecords,
  dueSurahs,
  suggestFromKhatma,
} from '../domain/hifz.js';
import { worshipTodayRows } from '../domain/worship.js';
import { DAILY_THEMES, dailyEligibleEntries, matchesTheme } from '../domain/dailyAyah.js';
import { computeNudge, shouldShowNudge } from '../domain/nudge.js';
import {
  dedupeEntries,
  isCompletedToday,
  listCompletion,
  nextFreshIndex,
} from '../domain/reflections.js';
import { isDismissed } from '../domain/completedCards.js';
import { readLastPositions, readListeningPosition } from '../domain/lastPosition.js';
import { keyToDate } from '../domain/review.js';
import { findSession } from '../domain/tajweedCourse.js';
import { tajweedRule } from '../domain/tajweed.js';
import { PRESETS as TASBIH_PRESETS } from './tasbih.js';
import { digits, itemCount, dayCount } from '../core/i18n/plural.js';

/**
 * v3.19 combined "Today in worship" card: prayers, Qur'an reading (pages
 * today + reading streak), dhikr, fasting and sadaqah — one view over the
 * day instead of five separate counters. Every source is existing per-day
 * data (see js/worship.js); sadaqah quick-log/undo is the only input here.
 */
export function worshipTodayCardHTML(state) {
  const lang = state.settings.language;
  const rows = worshipTodayRows(
    {
      statistics: state.statistics,
      dailyChecklist: state.dailyChecklist,
      ramadanLog: state.ramadanLog,
      sadaqahLog: state.sadaqahLog,
    },
    new Date()
  );
  const views = {
    prayers: VIEWS.PRAYER,
    quran: VIEWS.MUSHAF,
    dhikr: VIEWS.TASBIH,
    fasting: VIEWS.CALENDAR,
  };
  const rowIcons = {
    prayers: 'prayer-rug',
    quran: 'quran',
    dhikr: 'bead',
    fasting: 'droplet',
    sadaqah: 'coins',
  };

  const valueText = (r) => {
    if (r.id === 'prayers') return `${digits(r.count, lang)}/${digits(r.total, lang)}`;
    if (r.id === 'quran') return t('worship.pagesToday', lang, { n: digits(r.count, lang) });
    if (r.id === 'dhikr') return t('worship.countToday', lang, { n: digits(r.count, lang) });
    return r.done ? t(`worship.${r.id}Done`, lang, { n: r.count }) : t('worship.notYet', lang);
  };

  const sadaqahList = Array.isArray(state.sadaqahLog) ? state.sadaqahLog : [];
  const sadaqah = rows.find((r) => r.id === 'sadaqah');
  const todayTs = dateKey(new Date());
  const newestTodayId = sadaqahList.find((e) => e && dateKey(new Date(e.ts)) === todayTs)?.id;

  const rowHTML = (r) => {
    const inner = `
      <span class="worship-row__icon">${icon(rowIcons[r.id], { size: 16 })}</span>
      <span class="worship-row__name">${t(`worship.row.${r.id}`, lang)}</span>
      <span class="worship-row__value ${r.done ? 'worship-row__value--done' : ''}" dir="auto">
        ${r.done ? icon('check', { size: 13 }) : ''} ${valueText(r)}
        ${r.id === 'quran' && r.streak > 1 ? `<span class="chip chip__count">${t('worship.streak', lang, { n: digits(r.streak, lang) })}</span>` : ''}
      </span>`;
    if (r.id === 'sadaqah') {
      return `
      <div class="worship-row worship-row--actions">
        ${inner}
        <button type="button" class="icon-btn icon-btn--sm" data-action="sadaqah-open-editor" aria-label="${t('worship.sadaqahEditor', lang)}" title="${t('worship.sadaqahEditor', lang)}">${icon('list', { size: 13 })}</button>
        ${
          sadaqah.done
            ? `<button type="button" class="icon-btn icon-btn--sm" data-action="sadaqah-remove" data-id="${escapeHTML(newestTodayId ?? '')}" aria-label="${t('worship.undo', lang)}" title="${t('worship.undo', lang)}" ${newestTodayId ? '' : 'disabled'}>${icon('close', { size: 13 })}</button>`
            : `<button type="button" class="chip" data-action="sadaqah-log">${t('worship.logSadaqah', lang)}</button>`
        }
      </div>`;
    }
    return `
      <a class="worship-row" href="${buildHash(views[r.id])}" data-action="navigate" data-view="${views[r.id]}">
        ${inner}
        ${goIcon(lang, 13)}
      </a>`;
  };

  return `
  <section class="panel panel--worship">
    <div class="panel__header"><h2>${icon('target', { size: 16 })} ${t('worship.title', lang)}</h2></div>
    <div class="worship-list">
      ${rows.map(rowHTML).join('')}
    </div>
  </section>`;
}

/**
 * (merged-plan item 2) the unified resume panel: one honest record over
 * the seven last-position slots (domain/lastPosition.js). The Qur'an
 * one-shot card keeps its exact legacy shape and session latch; every
 * other lived place renders as a words+numbers row (label words from
 * i18n, positions as numbers/ids, never pressure copy — no streaks, no
 * absence counts, no shame). All links reuse existing routes through the
 * existing `navigate` / `mushaf-open-at-surah` actions: no new
 * data-action, no new static view imports. When nothing was ever
 * touched, the panel says so and offers al-Fatihah — absence stated,
 * never faked. Pure (state → HTML); exported for tests.
 */
export function resumePanelHTML(state, opts = {}) {
  const lang = state.settings.language;
  const slots = readLastPositions(state);

  // (C50, v5.17.249) The card names the surah, resolved the way the listening
  // row below resolves its own: the reader's language, from the loaded meta
  // list. The number stays as the honest fallback while that list is in flight,
  // and the name is never printed beside it.
  const quranSurahName = slots.quran
    ? surahNameFrom(state.quran?.meta?.surahs, slots.quran.surah, lang)
    : '';

  // The legacy one-shot return-to-recitation, verbatim: shows only while
  // a valid bookmark exists AND this session hasn't resumed it yet.
  const quranCard =
    slots.quran && !sessionFlag('continueResumed')
      ? `
    <a class="panel panel--quran-continue" href="${buildHash(VIEWS.MUSHAF)}" data-action="mushaf-open-at-surah" data-surah="${escapeHTML(slots.quran.surah)}">
      <span class="panel--quran-continue__icon">${icon('quran', { size: 22 })}</span>
      <span class="panel--quran-continue__text">
        <span class="panel--quran-continue__label">${t('quran.continueReading', lang)}</span>
        <span class="panel--quran-continue__sub" dir="auto">${
          quranSurahName
            ? escapeHTML(quranSurahName)
            : `${t('quran.surah', lang)} ${escapeHTML(slots.quran.surah)}`
        }</span>
      </span>
      ${goIcon(lang, 18)}
    </a>`
      : '';

  const row = ({ view, params, extraAttrs, iconName, name, value }) => `
      <a class="worship-row" href="${buildHash(view, params)}" data-action="navigate" data-view="${view}"${extraAttrs || ''}>
        <span class="worship-row__icon">${icon(iconName, { size: 16 })}</span>
        <span class="worship-row__name">${name}</span>
        <span class="worship-row__value" dir="auto">${value}</span>
        ${goIcon(lang, 13)}
      </a>`;

  const rows = [];
  // (v5.17.220, C37) "Continue listening": only a valid, recent record, and
  // not while that session is already playing. It never autoplays; the tap
  // runs the existing surah-play action from the saved ayah. Numbers and
  // the surah's own name only, no pressure copy.
  const listening = readListeningPosition(state, opts.now ?? Date.now());
  if (listening && !state.surahPlayback?.active) {
    const sName =
      surahNameFrom(state.quran?.meta?.surahs, listening.surah, lang) ||
      `${t('quran.surah', lang)} ${listening.surah}`;
    // (v5.17.252, C42) the saved second rides the row, so the tap resumes the
    // ayah where it stopped; a zero is left off rather than sent as a seek.
    const posAttr = listening.positionSec > 0 ? ` data-position="${listening.positionSec}"` : '';
    rows.push(`
      <a class="worship-row" href="${buildHash(VIEWS.QURAN, { id: String(listening.surah) })}" data-action="surah-play" data-surah="${listening.surah}" data-from="${listening.ayah}"${posAttr}>
        <span class="worship-row__icon">${icon('quran', { size: 16 })}</span>
        <span class="worship-row__name">${escapeHTML(t('home.resume.listening', lang))}</span>
        <span class="worship-row__value" dir="auto">${escapeHTML(t('home.resume.listeningValue', lang, { name: sName, n: listening.ayah }))}</span>
        ${goIcon(lang, 13)}
      </a>`);
  }
  if (slots.mushaf) {
    rows.push(
      row({
        view: VIEWS.MUSHAF,
        params: { page: String(slots.mushaf.page) },
        iconName: 'quran',
        name: escapeHTML(t('home.resume.mushaf', lang)),
        value: escapeHTML(t('home.resume.page', lang, { n: digits(slots.mushaf.page, lang) })),
      })
    );
  }
  if (slots.adhkar) {
    const entry = state.library?.itemIndex?.[slots.adhkar.itemId];
    const catName = entry?.category
      ? categoryDisplayName(entry.category, lang)
      : slots.adhkar.categoryId;
    const itemTitle =
      entry?.item?.title && typeof entry.item.title === 'object'
        ? pickLocale(entry.item.title, lang)
        : null;
    rows.push(
      row({
        view: VIEWS.CATEGORY,
        params: { id: slots.adhkar.categoryId },
        extraAttrs: ` data-id="${escapeHTML(slots.adhkar.categoryId)}"`,
        iconName: 'book',
        name: escapeHTML(t('home.resume.adhkar', lang)),
        value: escapeHTML(itemTitle ? `${catName} · ${itemTitle}` : catName),
      })
    );
  }
  if (slots.tasbih) {
    const preset = TASBIH_PRESETS.find((p) => p.id === slots.tasbih.phraseId);
    const custom = !preset
      ? (Array.isArray(state.tasbihCustom) ? state.tasbihCustom : []).find(
          (c) => c && c.id === slots.tasbih.phraseId
        )
      : null;
    const label = preset
      ? lang === 'ar'
        ? preset.ar
        : preset.en
      : custom?.text || slots.tasbih.phraseId;
    rows.push(
      row({
        view: VIEWS.TASBIH,
        params: {},
        iconName: 'bead',
        name: escapeHTML(t('home.resume.tasbih', lang)),
        value: escapeHTML(String(label)),
      })
    );
  }
  if (slots.hadith) {
    const books = state.hadith?.index?.books;
    const book = Array.isArray(books) ? books.find((b) => b && b.id === slots.hadith.bookId) : null;
    const bookName =
      book?.name && typeof book.name === 'object'
        ? pickLocale(book.name, lang)
        : slots.hadith.bookId;
    rows.push(
      row({
        view: VIEWS.HADITH,
        params: { id: slots.hadith.bookId, n: String(slots.hadith.n) },
        extraAttrs: ` data-id="${escapeHTML(slots.hadith.bookId)}" data-n="${escapeHTML(String(slots.hadith.n))}"`,
        iconName: 'book',
        name: escapeHTML(t('home.resume.hadith', lang)),
        value: escapeHTML(`${bookName} · #${slots.hadith.n}`),
      })
    );
  }
  if (slots.tajweedLesson) {
    // (CR-82, v5.17.249) The row names the lesson it resumes, resolved from
    // the course's own sessions. A session id this build does not know keeps
    // the id as its value rather than inventing a name for it.
    const session = findSession(slots.tajweedLesson.sessionId);
    const lessonName = session ? pickLocale(session.title, lang) : '';
    rows.push(
      row({
        view: VIEWS.TAJWEED_COURSE,
        params: {},
        iconName: 'star',
        name: escapeHTML(t('home.resume.tajweed', lang)),
        value: escapeHTML(
          `${t('home.resume.lesson', lang)} · ${lessonName || slots.tajweedLesson.sessionId}`
        ),
      })
    );
  }
  if (slots.tajweedRule) {
    // (CR-82, v5.17.249) Same resolution one row down, from the rule registry
    // that already carries both languages. Unknown ids fall back to the id.
    const rule = tajweedRule(slots.tajweedRule.ruleId);
    const ruleName = rule ? pickLocale(rule.name, lang) : '';
    rows.push(
      row({
        view: VIEWS.TAJWEED_COURSE,
        params: {},
        iconName: 'star',
        name: escapeHTML(t('home.resume.tajweed', lang)),
        value: escapeHTML(
          `${t('home.resume.rule', lang)} · ${ruleName || slots.tajweedRule.ruleId}`
        ),
      })
    );
  }

  // Honest absence: no lived place anywhere — say so, and offer the
  // opening chapter instead of inventing a position.
  if (!quranCard && !rows.length) {
    return `
    <section class="panel panel--resume" aria-label="${escapeHTML(t('home.resumeTitle', lang))}">
      <div class="panel__header"><h2>${icon('bookmark', { size: 16 })} ${t('home.resumeTitle', lang)}</h2></div>
      <div class="worship-list">
        <a class="worship-row" href="${buildHash(VIEWS.QURAN, { id: '1' })}" data-action="navigate" data-view="${VIEWS.QURAN}" data-id="1">
          <span class="worship-row__icon">${icon('quran', { size: 16 })}</span>
          <span class="worship-row__name">${escapeHTML(t('home.resumeEmpty', lang))}</span>
          <span class="worship-row__value" dir="auto"></span>
          ${goIcon(lang, 13)}
        </a>
      </div>
    </section>`;
  }
  if (!rows.length) return quranCard;
  const singleRowClass = rows.length === 1 ? ' panel--resume--single' : '';
  return `
    ${quranCard}
    <section class="panel panel--resume${singleRowClass}" aria-label="${escapeHTML(t('home.resumeTitle', lang))}">
      <div class="panel__header"><h2>${icon('bookmark', { size: 16 })} ${t('home.resumeTitle', lang)}</h2></div>
      <div class="worship-list">
        ${rows.join('')}
      </div>
    </section>`;
}

/**
 * v3.25 gentle "it's been a while" line. The decision (whether, which kind,
 * which tier) is entirely js/nudge.js's; the anti-guilt contract is pinned
 * by tests: no counting the absence, no streak vocabulary, at most one
 * showing per 7-day quiet stretch, a dismissal that is never held against
 * anyone. The card carries NO numbers and NO dates — those would be the
 * manipulative version the TODO forbids.
 */
export function nudgeCardHTML(state, today = new Date()) {
  const lang = state.settings.language;
  const nudge = computeNudge(state, today);
  if (!nudge || !shouldShowNudge(state, nudge, today)) return '';

  const kindIcon = { quran: 'bookmark', dhikr: 'bead', prayers: 'sunrise' };
  // (v4.4) the Qur'an nudge lands on the person's saved MUSHAF page —
  // the book is the default reading experience now.
  const views = { quran: VIEWS.MUSHAF, dhikr: VIEWS.TASBIH, prayers: VIEWS.PRAYER };
  const view = views[nudge.kind] ?? VIEWS.HOME;
  // The quran CTA lands on the bookmark itself when one exists — "your
  // place is saved" must mean it literally.
  // (2026-12-26) resolved through the bookmark's ayah anchor, not the stored
  // page number, so a repaginated page cannot send the reader somewhere their
  // ayah is not printed.
  // A reader who has never saved a place gets the book itself, not page 1:
  // there is no place to resume, and saying so is the honest link.
  const hasPlace = state.mushafBookmark?.page != null || state.mushafBookmark?.ayah != null;
  const resumePage = nudge.kind === 'quran' && hasPlace ? bookmarkPage(state) : null;
  const href =
    nudge.kind === 'quran'
      ? buildHash(VIEWS.MUSHAF, resumePage ? { page: String(resumePage) } : {})
      : buildHash(view);

  return `
  <aside class="panel panel--nudge" data-nudge-card>
    <span class="panel--nudge__icon">${icon(kindIcon[nudge.kind] ?? 'sunrise', { size: 20 })}</span>
    <div class="panel--nudge__text">
      <p class="panel--nudge__title">${t(`nudge.title.${nudge.tier}`, lang)}</p>
      <p class="panel--nudge__line">${t(`nudge.line.${nudge.kind}`, lang)}</p>
      <a class="panel--nudge__cta" href="${href}" data-action="navigate" data-view="${view}"${resumePage != null ? ` data-page="${escapeHTML(String(resumePage))}"` : ''}>${t(`nudge.cta.${nudge.kind}`, lang)} ${goIcon(lang, 12)}</a>
    </div>
    <button type="button" class="icon-btn icon-btn--sm panel--nudge__dismiss" data-action="nudge-dismiss" aria-label="${t('nudge.dismiss', lang)}" title="${t('nudge.dismiss', lang)}">${icon('close', { size: 13 })}</button>
  </aside>`;
}

function greetingKey() {
  const h = new Date().getHours();
  if (h >= 4 && h < 12) return 'home.greeting.morning';
  if (h >= 12 && h < 17) return 'home.greeting.afternoon';
  if (h >= 17 && h < 20) return 'home.greeting.evening';
  return 'home.greeting.night';
}

/**
 * Deterministic "reflection of the day" — same item all day, changes daily,
 * no network/randomness. Restricted to Adhkar/Duas/Qur'anic-duas: these are
 * complete devotional texts meant to be read standalone. The Names of Allah
 * (asma) are intentionally excluded here — several (e.g. Al-Muntaqim,
 * Ad-Darr) carry theological nuance that depends on their traditional
 * pairing with a complementary name and can read as jarring shown alone,
 * out of context, on the home screen. They're still fully browsable in
 * their own library.
 *
 * (v5.2.25) freshness: when the pick is already done today (or dismissed
 * this session), the panel surfaces the next fresh entry around the ring
 * instead of repeating a finished card.
 */
function verseEligibleEntries(itemIndex) {
  return dailyEligibleEntries(itemIndex);
}

function pickDailyItem(itemIndex, theme = 'any') {
  const eligible = verseEligibleEntries(itemIndex);
  if (!eligible.length) return null;
  // (v4.4, restored v5.2.30) theme bias narrows the pool before the
  // deterministic seed pick; an empty theme pool falls back to the full
  // pool (a sparse theme must never blank the card), and the done-today
  // fall-through below walks the narrowed pool so the card stays on-theme.
  const pool =
    DAILY_THEMES.includes(theme) && theme !== 'any'
      ? eligible.filter((e) => matchesTheme(e, theme))
      : eligible;
  const use = pool.length ? pool : eligible;
  const seed = dateKey(new Date())
    .split('-')
    .reduce((a, c) => a + parseInt(c, 10), 0);
  const idx = seed % use.length;
  return { entry: use[idx], idx, eligible: use };
}

/**
 * Today's prayer times for the user's saved location (decimal hours), or
 * null when no location is set / the engine returns nothing. Computed once
 * per render and shared by the next-prayer strip and the adhkar "Now"
 * windows, so both always agree with each other and with the Prayer view.
 */
function todayPrayerTimes(state) {
  const p = state.settings.prayer;
  if (p.latitude == null || p.longitude == null) return null;
  const now = new Date();
  // (v5.17.143) the saved location's own clock, not the device's — the
  // ribbon, the adhkar windows and the countdown all read these times.
  const clock = prayerClock(p, now);
  return calculateTimes({
    date: now,
    latitude: p.latitude,
    longitude: p.longitude,
    timezoneOffsetHours: clock.offsetHours,
    method: p.method,
    asr: p.asr,
    offsets: p.offsets,
  });
}

/**
 * (IA-7, v5.17.61) the shared sun-window resolution for the adhkar
 * browser: today's real prayer times plus which adhkar window ('morning' /
 * 'evening' / null) the browser ranks by. Home keeps using it for the
 * quick tiles; the Azkar section view (renderLibrary) uses it for the
 * moved grid — one computation, two readers (rule 6). Pure; exported for
 * tests and the library view.
 */
export function resolveBrowserWindow(state) {
  const prayerTimes = todayPrayerTimes(state);
  // The window ranking compares against location-clock times, so it must
  // read the location's wall time too (v5.17.143).
  const clockNow = prayerClock(state.settings.prayer, new Date()).date;
  return { prayerTimes, nowWindow: recommendedAdhkarWindow(clockNow, prayerTimes) };
}

/**
 * v5.17.72: Tasbih is already a first-class Practise door and can also be
 * surfaced by the Home quick-action registry. Keeping a second full-width
 * row here made Home feel like a launcher instead of a daily landing, so the
 * dedicated duplicate doorway is intentionally retired.
 */
/**
 * (v5.17.50, merged-plan item 3) the six-prayer ribbon for the Home hero:
 * every prayer of the day as one tap into the Prayer view (navigate only,
 * the same deep link the old next-only strip used), with the prayer in
 * effect marked current (aria-current + the shared "Now" badge) and the
 * upcoming one marked next. The live countdown span keeps the
 * data-home-countdown hook the app ticker patches directly, so the
 * ticking still never touches the store.
 *
 * (C90a) No location, no times: one card, not six empty cells. Six
 * «—:—» columns told a first-time reader that six things were broken;
 * the card says the one true thing (the times need a location, and the
 * location stays on the device), offers the browser's own location prompt
 * as a button, and keeps the city route visible beside it for anyone who
 * would rather not share GPS. It is never taller than the placeholder
 * variant it replaced, and the title row is still the section's first
 * child, so the card sits at the same y and everything above it never
 * moves. Times are never faked. The active-method line stays off this
 * variant: with no computed times on screen a method would dangle. The
 * order derives from domain/prayer.js PRAYER_ORDER (rule 6), never a
 * pinned copy here. Pure (state/lang/times/now → HTML); exported for
 * tests.
 */
export function prayerRibbonHTML(state, lang, times, now = new Date()) {
  const p = state.settings.prayer;
  // (v5.17.211, C31) 12/24-hour display preference.
  const hour12 = resolveHour12(state.settings?.clockFormat);
  const hasLocation = p.latitude != null && p.longitude != null;
  const navAttrs = `href="${buildHash(VIEWS.PRAYER)}" data-action="navigate" data-view="${VIEWS.PRAYER}"`;
  const title = `<h2 class="home-prayer-ribbon__title">${icon('sunrise', { size: 18 })} ${t('home.prayerRibbon', lang)}</h2>`;

  if (!hasLocation || !times) {
    // (C90a) the first-run card. The button fires the browser's own
    // location prompt, so it names what will happen ("Use my location")
    // rather than a route; the line is the app's existing no-location
    // sentence, which is also the one that says the coordinate stays on
    // the device, and it is worth saying before a prompt asks for it.
    return `
  <section class="home-prayer-ribbon home-prayer-ribbon--setup" aria-label="${escapeHTML(t('home.prayerRibbon', lang))}">
    <div class="home-prayer-ribbon__head">
      ${title}
    </div>
    <p class="home-prayer-ribbon__setup home-prayer-ribbon__setup--card">${t('prayer.locationNeeded', lang)}</p>
    <div class="home-prayer-ribbon__actions">
      <button type="button" class="btn btn--primary btn--sm" data-action="prayer-request-location">${t('home.useMyLocation', lang)}</button>
      <a class="link-btn link-btn--sm" ${navAttrs}>${t('home.chooseCity', lang)}</a>
    </div>
  </section>`;
  }

  const next = nextPrayer(times, now);
  const current = currentPrayer(times, now);
  const amPm = { am: t('common.am', lang), pm: t('common.pm', lang) };
  const cells = PRAYER_ORDER.map((name) => {
    const isCurrent = name === current.name;
    const isNext = name === next.name && !isCurrent;
    const badge = isCurrent
      ? `<span class="home-prayer-ribbon__badge">${t('home.nowBadge', lang)}</span>`
      : isNext
        ? `<span class="home-prayer-ribbon__badge home-prayer-ribbon__badge--next">${t('home.nextBadge', lang)}</span>`
        : '';
    return `
      <a class="home-prayer-ribbon__cell${isCurrent ? ' home-prayer-ribbon__cell--current' : ''}${isNext ? ' home-prayer-ribbon__cell--next' : ''}" ${navAttrs}${isCurrent ? ' aria-current="true"' : ''}>
        <span class="home-prayer-ribbon__topline"><span class="home-prayer-ribbon__name">${t('prayer.' + name, lang)}</span>${badge}</span>
        <span class="home-prayer-ribbon__time" dir="ltr">${formatClock(times[name], hour12, amPm, lang)}</span>
      </a>`;
  }).join('');

  return `
  <section class="home-prayer-ribbon" aria-label="${escapeHTML(t('home.prayerRibbon', lang))}">
    <div class="home-prayer-ribbon__head">
      ${title}
      <p class="home-prayer-ribbon__next">
        ${
          /* (v5.17.370) The separator sits only between the two labels. It used
             to hang at the end of the line when the time wrapped, which reads
             as unfinished; now the row is "Next prayer · Isha" and the time
             follows whole, on its own line at 360px. */
          ''
        }<span>${t('home.nextPrayer', lang)} · ${t('prayer.' + next.name, lang)} <span class="home-prayer-ribbon__next-time" dir="ltr">${formatClock(next.hours, hour12, amPm, lang)}</span></span>
        <span class="home-prayer-strip__countdown" dir="auto" data-home-countdown></span>
      </p>
    </div>
    <p class="home-prayer-ribbon__method">${t('prayer.method', lang)}: ${compactPrayerMethodLine(p, lang)}</p>
    <div class="home-prayer-ribbon__cells" dir="ltr">${cells}
    </div>
  </section>`;
}

/**
 * (v5.17.229) Stack the six-prayer ribbon to 3x2 when a name does not fit its
 * cell, and only then.
 *
 * Six columns on a 320px phone at 1.35x text leave about 40px per cell, and a
 * name like "Sunrise" or "Maghrib" then breaks across two lines - mid-word,
 * because the cell has `overflow-wrap: anywhere`. The reader sees
 * "Maghrib" split into two fragments, which is worse than a second row.
 *
 * The condition is MEASURED, not a width or font-size guess, and it is a wrap
 * rather than an overflow: with `overflow-wrap: anywhere` the text never
 * overflows its box, so `scrollWidth > clientWidth` never fires (measured at
 * 320/1.35, 360/1.0 and 390/1.35 - every name reports scrollWidth equal to
 * clientWidth, while Sunrise/Maghrib/الشروق/المغرب report two line boxes).
 * The honest signal for "this name does not fit" is therefore a second line
 * box, with the overflow test kept for a name that is a single unbreakable
 * glyph run.
 *
 * Called from the renderer in the SAME task as the patch that wrote the
 * ribbon, so the class is in place before the first paint. A rAF or a timeout
 * would paint one row of six and then jump to two rows, which is the reflow
 * flash the design rules out.
 *
 * It always starts from the unstacked state and measures that, so repeated
 * calls settle on the same answer instead of oscillating: once stacked, the
 * cells are wide and nothing wraps, but the next call removes the class
 * before it measures again.
 */
export function syncPrayerRibbonStack(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return false;
  const cells = root.querySelector('.home-prayer-ribbon__cells');
  if (!cells) return false;
  cells.classList.remove('home-prayer-ribbon__cells--stacked');
  let cramped = false;
  const range = document.createRange();
  for (const name of cells.querySelectorAll('.home-prayer-ribbon__name')) {
    // The name is a flex item, so it is blockified and its OWN rect is one box
    // even when the text wraps. A Range over its contents reports one rect per
    // line box, which is the signal we need. Three guards, each for a way this
    // count can lie:
    //   - zero-width rects are dropped first: a trailing space leaves one at
    //     the line end (and in RTL at the line start) and would read as a
    //     whole extra line;
    //   - rects are deduped by rounded top, so several fragments on one line
    //     count once;
    //   - a name that yields no rect at all (hidden, not yet laid out) is
    //     SKIPPED, never called one line - guessing "fits" there is a failure
    //     no screenshot would show.
    range.selectNodeContents(name);
    const lines = new Set();
    for (const rect of range.getClientRects()) {
      if (rect.width > 0 && rect.height > 0) lines.add(Math.round(rect.top));
    }
    if (!lines.size) continue;
    // +0.5 absorbs sub-pixel rounding; scrollWidth is an integer.
    const overflowing = name.scrollWidth > name.clientWidth + 0.5;
    if (lines.size > 1 || overflowing) {
      cramped = true;
      break;
    }
  }
  range.detach?.();
  if (cramped) cells.classList.add('home-prayer-ribbon__cells--stacked');
  return cramped;
}

/**
 * (v5.17.50, merged-plan item 3) the visible label for the sun-based
 * ranking the browser already applies (rankBrowserDocuments): the order
 * on screen is explained on screen, in both languages. Pure — exported
 * for tests.
 */
export function adhkarWindowLabel(nowWindow, lang) {
  if (nowWindow === 'morning') return t('home.window.morning', lang);
  if (nowWindow === 'evening') return t('home.window.evening', lang);
  return t('home.window.none', lang);
}

/** The Hijri date chip rendered in the hero (e.g. "24 Ṣafar 1448 AH"). */
function hijriChipHTML(lang) {
  const h = toHijri(new Date());
  const monthName = pickLocale(h.monthName, lang);
  return `<span class="home-hero__hijri" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">${escapeHTML(`${digits(h.day, lang)} ${monthName} ${digits(h.year, lang)}`)} ${t('home.hijriOn', lang)}</span>`;
}

/** (v4.3) Cold-start offline: the library tier failed at boot — say so
 *  with a Retry affordance instead of letting Home render as an app full
 *  of inexplicably empty lists. Hidden again the moment any library is
 *  present (partial load is better than a full-page error). */
function libraryErrorHTML(state, lang) {
  if (!state.loadErrors?.library) return '';
  if (state.library.order?.length) return '';
  return `<section class="panel">${loadErrorStateHTML({ lang, tierKey: 'library', t })}</section>`;
}

/**
 * (REORG Phase 3) Home IS the adhkar browser: a grid of named category
 * tiles — each tile with a live item count, the kept section-level
 * completion counter, and an explicit Read-now action — with the 12 moods
 * as a filter row BELOW the grid (v5.17.56, merged-plan item 9: the dhikr
 * owns the fold) and the three seasonal invitations under that. The 99
 * Names, Zakat and Certificates are re-homed into a Reference row outside
 * the daily grid: reference, not a daily worship sequence.
 *
 * Read-only on purpose: hiding, reordering, editing and custom libraries
 * stay in the Library view (linked below), so this browser adds no
 * data-action beyond the existing `navigate` and the invitations' calm
 * `home-invite-dismiss`, and no view import beyond the domain/service
 * helpers the Library view already reads. Routes move; `data/` does not.
 */
const BROWSER_REFERENCE_LIBRARY_ID = 'asma';

/** The lensed documents in the user's order — the Library view's math,
 *  minus the manage chrome (browser is reading mode, always). */
function browserDocuments(state, nowWindow = null) {
  const prefs = contentPrefsOf(state);
  const deletedLibs = prefs.deletedLibraries || {};
  const hiddenLibs = prefs.hiddenLibraries || {};
  const customDocs = Object.values(state.customContent || {}).filter(
    (doc) => !hiddenLibs[doc.metadata.id]
  );
  const lensedDocs = (state.library.order || [])
    .map((id) => state.library.documents[id])
    .filter(Boolean)
    .filter((doc) => !deletedLibs[doc.metadata.id] && !hiddenLibs[doc.metadata.id]);
  const libRank = new Map((prefs.libraryOrderOverrides || []).map((id, i) => [id, i]));
  const all = [...lensedDocs, ...customDocs];
  // (v5.17.47, C4 rank) an explicit user order is the user's own data and
  // always wins. Without one the sections rank themselves — recency (the
  // section left off), then use (history opens per section), then corpus
  // size (live visible items, not a pinned list) — instead of catalog
  // order. Rule 6: the order derives from the corpus + the reader's own
  // history, so the tree cannot drift from itself.
  if (libRank.size) {
    return all
      .map((doc, i) => ({ doc, i }))
      .sort(
        (a, b) =>
          (libRank.get(a.doc.metadata.id) ?? 1e9) - (libRank.get(b.doc.metadata.id) ?? 1e9) ||
          a.i - b.i
      )
      .map((entry) => entry.doc);
  }
  return rankBrowserDocuments(state, all, nowWindow);
}

/**
 * (v5.17.47, C4 rank) order sections by the reader's reality, not the
 * catalog's. Sources, in precedence order: the section left off (most
 * recent history entry), per-section open counts from state.history
 * (most-recent-first [{ itemId, categoryId, ts }]), the sun-based adhkar
 * window (morning/evening puts the adhkar library first), then live
 * corpus size descending, then catalog order as the stable tiebreak.
 * Pure — exported for tests.
 */
export function rankBrowserDocuments(state, docs, nowWindow = null) {
  const index = state.library?.itemIndex || {};
  const use = new Map();
  const history = Array.isArray(state.history) ? state.history : [];
  for (const h of history) {
    const docId = index[h?.itemId]?.document?.metadata?.id;
    if (docId) use.set(docId, (use.get(docId) || 0) + 1);
  }
  const leftOffDoc = index[history[0]?.itemId]?.document?.metadata?.id ?? null;
  const catalogRank = new Map((state.library?.order || []).map((id, i) => [id, i]));
  const timedDoc =
    nowWindow === 'morning' || nowWindow === 'evening'
      ? (docs.find((d) => (d.categories || []).some((c) => c.id === nowWindow))?.metadata?.id ??
        null)
      : null;
  return [...docs].sort((a, b) => {
    const aId = a.metadata.id;
    const bId = b.metadata.id;
    if (aId === leftOffDoc && bId !== leftOffDoc) return -1;
    if (bId === leftOffDoc && aId !== leftOffDoc) return 1;
    if (aId === timedDoc && bId !== timedDoc) return -1;
    if (bId === timedDoc && aId !== timedDoc) return 1;
    const usage = (use.get(bId) || 0) - (use.get(aId) || 0);
    if (usage) return usage;
    const size = docCorpusCount(state, b) - docCorpusCount(state, a);
    if (size) return size;
    return (catalogRank.get(aId) ?? 1e9) - (catalogRank.get(bId) ?? 1e9);
  });
}

/** Live visible items in a document — the corpus size the ranking reads. */
export function docCorpusCount(state, doc) {
  return (doc.categories || []).reduce((n, cat) => n + visibleCategoryItems(state, cat).length, 0);
}

/** One document's categories in the user's order, hidden/deleted removed
 *  (reading-mode semantics, exactly like the Library view). An explicit
 *  user order wins; without one the tiles rank themselves — the sun-based
 *  window first (morning/evening adhkar at their hour), then the
 *  reader's most-opened categories, then live item count — so the four
 *  most-used categories surface instead of sitting alphabetical. */
function browserCategories(state, doc, nowWindow = null) {
  const prefs = contentPrefsOf(state);
  const deletedCats = prefs.deletedCategories || {};
  const catRank = new Map(
    (prefs.categoryOrderOverrides?.[doc.metadata.id] || []).map((id, i) => [id, i])
  );
  const allCats = [...doc.categories].filter(
    (cat) => !isCategoryHidden(state, cat.id) && !deletedCats[cat.id]
  );
  if (catRank.size) {
    return [...allCats].sort(
      (a, b) =>
        (catRank.get(a.id) ?? 1e9) - (catRank.get(b.id) ?? 1e9) || (a.order || 0) - (b.order || 0)
    );
  }
  return rankBrowserCategories(state, allCats, nowWindow);
}

/**
 * (v5.17.47, C4 rank) order tiles by the reader's reality. Sources: the
 * sun-based window id ('morning' / 'evening') first at its hour, then
 * open counts per categoryId from state.history, then live visible item
 * count descending, then the document's own order as the stable
 * tiebreak. Pure — exported for tests.
 */
export function rankBrowserCategories(state, cats, nowWindow = null) {
  const use = new Map();
  const history = Array.isArray(state.history) ? state.history : [];
  for (const h of history) {
    if (h?.categoryId) use.set(h.categoryId, (use.get(h.categoryId) || 0) + 1);
  }
  return [...cats].sort((a, b) => {
    if (nowWindow && a.id === nowWindow && b.id !== nowWindow) return -1;
    if (nowWindow && b.id === nowWindow && a.id !== nowWindow) return 1;
    const usage = (use.get(b.id) || 0) - (use.get(a.id) || 0);
    if (usage) return usage;
    const size = visibleCategoryItems(state, b).length - visibleCategoryItems(state, a).length;
    if (size) return size;
    return (a.order || 0) - (b.order || 0);
  });
}

/** One named tile: live count, kept completion counter, Read-now action.
 *  Two sibling links (never nested) to the same category route — the tile
 *  body and the explicit CTA both navigate, with no interstitial. */
function browserTileHTML(state, cat, lang) {
  const items = visibleCategoryItems(state, cat);
  const href = buildHash(VIEWS.CATEGORY, { id: cat.id });
  const navAttrs = `href="${href}" data-action="navigate" data-view="${VIEWS.CATEGORY}" data-id="${escapeHTML(cat.id)}"`;
  // The section-level completion counter, kept: silent until the first
  // item is done today, achieved at 100% — a wall of 0% on every tile
  // would read as shame, which this app refuses.
  const { done, total, pct } = listCompletion(items, state.counters, dateKey(new Date()));
  const progress =
    done > 0
      ? `<span class="category-tile__count">${escapeHTML(t('category.progressToday', lang, { done: digits(done, lang), total: digits(total, lang), pct: digits(pct, lang) }))}</span>`
      : '';
  const featured = cat.id === 'morning' || cat.id === 'evening';
  return `
      <div class="category-tile-wrap${featured ? ' category-tile-wrap--featured' : ''}">
        <a class="category-tile" ${navAttrs}${featured ? ' data-featured="true"' : ''} aria-label="${escapeHTML(`${titleDigits(categoryDisplayName(cat, lang), lang)} — ${itemCount(items.length, lang)}`)}">
          <span class="category-tile__icon category-tile__icon--${escapeHTML(cat.color || 'slate')}">${icon(cat.icon || 'book', { size: 22 })}</span>
          <span class="category-tile__text">
            <span class="category-tile__name">${escapeHTML(titleDigits(categoryDisplayName(cat, lang), lang))}</span>
            <span class="category-tile__count">${itemCount(items.length, lang)}</span>
            ${progress}
          </span>
          <span class="category-tile__arrow" aria-hidden="true">${goIcon(lang, 14)}</span>
        </a>
      </div>`;
}

/** The 12 moods ride a filter row BELOW the grid now (v5.17.56, merged-plan
 *  item 9) — browse-by-need stays one tap away, but the dhikr itself owns
 *  the fold. Chips carry the existing 44px ::after apron, so Elder/a11y
 *  targets are untouched. */
function browserMoodRowHTML(state, lang) {
  const index = state.library?.itemIndex;
  if (!index || !Object.keys(index).length) return '';
  const chips = MOODS.map((mood) => {
    const count = itemsForMood(mood, index).length;
    return `
      <a class="chip" href="${buildHash(VIEWS.MOOD, { id: mood.id })}" data-action="navigate" data-view="${VIEWS.MOOD}" data-id="${mood.id}" aria-label="${escapeHTML(`${t(`mood.${mood.id}`, lang)} — ${itemCount(count, lang)}`)}">
        ${icon(mood.icon, { size: 15 })}
        <span>${escapeHTML(t(`mood.${mood.id}`, lang))}</span>
        <span class="chip__count">${itemCount(count, lang)}</span>
      </a>`;
  }).join('');
  return `
    <section class="library-section library-section--moods" aria-label="${escapeHTML(t('moods.title', lang))}">
      <h2 class="library-section__title">${escapeHTML(t('moods.title', lang))}</h2>
      <p class="library-section__desc">${escapeHTML(t('moods.subtitle', lang))}</p>
      <div class="chip-row chip-row--scroll" role="group" aria-label="${escapeHTML(t('moods.title', lang))}">${chips}</div>
    </section>`;
}

/** Reference, not a daily sequence: the Names row reuses the worship-row
 *  shape beside Zakat and Certificates — direct `navigate` links, no
 *  interstitial, deep links unchanged. */
function browserReferenceHTML(state, lang) {
  const docs = browserDocuments(state);
  const asmaDoc = docs.find((doc) => doc.metadata.id === BROWSER_REFERENCE_LIBRARY_ID);
  const asmaCats = asmaDoc ? browserCategories(state, asmaDoc) : [];
  const row = ({ view, id, iconName, name, value }) => `
      <a class="worship-row" href="${buildHash(view, id ? { id } : {})}" data-action="navigate" data-view="${view}"${id ? ` data-id="${escapeHTML(id)}"` : ''}>
        <span class="worship-row__icon">${icon(iconName, { size: 16 })}</span>
        <span class="worship-row__name">${escapeHTML(name)}</span>
        <span class="worship-row__value" dir="auto">${value}</span>
        ${goIcon(lang, 13)}
      </a>`;
  const rows = [
    ...asmaCats.map((cat) =>
      row({
        view: VIEWS.CATEGORY,
        id: cat.id,
        iconName: cat.icon || 'star',
        name: categoryDisplayName(cat, lang),
        value: escapeHTML(itemCount(visibleCategoryItems(state, cat).length, lang)),
      })
    ),
    row({ view: VIEWS.ZAKAT, iconName: 'calculator', name: t('zakat.title', lang), value: '' }),
    row({
      view: VIEWS.CERTIFICATE,
      iconName: 'award',
      name: t('certificate.title', lang),
      value: '',
    }),
  ].join('');
  return `
    <section class="panel panel--worship" aria-label="${escapeHTML(t('home.referenceTitle', lang))}">
      <div class="panel__header"><h2>${escapeHTML(t('home.referenceTitle', lang))}</h2></div>
      <p class="panel__subtext">${escapeHTML(t('home.referenceSub', lang))}</p>
      <div class="worship-list">${rows}</div>
    </section>`;
}

/**
 * (v5.17.47, C4) "How am I doing" as one slim strip near the top instead
 * of a full panel at the very bottom. Same sources as the worship panel
 * (worshipTodayRows over existing per-day data), navigate-only links to
 * the same three doors — the panel below keeps the detail, this strip
 * only answers at a glance. No new data-action, no new strings.
 */
export function homeTodayStripHTML(state) {
  const lang = state.settings.language;
  const rows = worshipTodayRows(
    {
      statistics: state.statistics,
      dailyChecklist: state.dailyChecklist,
      ramadanLog: state.ramadanLog,
      sadaqahLog: state.sadaqahLog,
    },
    new Date()
  );
  const byId = new Map(rows.map((r) => [r.id, r]));
  const prayers = byId.get('prayers');
  const quran = byId.get('quran');
  const dhikr = byId.get('dhikr');
  if (!prayers || !quran || !dhikr) return '';
  const quranValue =
    quran.count > 0
      ? t('worship.pagesToday', lang, { n: digits(quran.count, lang) })
      : t('home.notStarted', lang);
  const dhikrValue =
    dhikr.count > 0
      ? t('worship.countToday', lang, { n: digits(dhikr.count, lang) })
      : t('home.notStarted', lang);
  const cell = ({ view, iconName, label, value }) => `
      <a class="home-today__cell" href="${buildHash(view)}" data-action="navigate" data-view="${view}">
        <span class="home-today__icon">${icon(iconName, { size: 15 })}</span>
        <span class="home-today__label">${label}</span>
        <span class="home-today__value" dir="auto">${value}</span>
      </a>`;
  return `
  <section class="home-today" aria-label="${escapeHTML(t('worship.title', lang))}">
    ${cell({ view: VIEWS.PRAYER, iconName: 'prayer-rug', label: t('worship.row.prayers', lang), value: `${digits(prayers.count, lang)}/${digits(prayers.total, lang)}` })}
    ${cell({ view: VIEWS.MUSHAF, iconName: 'quran', label: t('worship.row.quran', lang), value: escapeHTML(quranValue) })}
    ${cell({ view: VIEWS.TASBIH, iconName: 'bead', label: t('worship.row.dhikr', lang), value: escapeHTML(dhikrValue) })}
  </section>`;
}

/**
 * (v5.17.56, merged-plan item 9) the three below-fold invitations: a Hijri
 * date note (the calendar's own event list), a Friday Al-Kahf invitation
 * (the preset anchor's Friday), and a Ramadan countdown/companion
 * invitation (the companion's own season math). One honest door each —
 * calendar, Surah Al-Kahf, the Ramadan companion — navigate only; the
 * dismiss button is the single new data-action (`home-invite-dismiss`,
 * persisted calm dismissal through SETTINGS_UPDATE). No numbers except
 * the Ramadan day/countdown, no names, no history read, no notification
 * armed from here. Pure (state/date → HTML); exported for tests.
 */
export function homeInvitesHTML(state, today = new Date()) {
  const lang = state.settings.language;
  const dismissed = state.settings.dismissedInvites || {};
  const cards = [];

  const dismissBtn = (id) => `
      <button type="button" class="icon-btn icon-btn--sm panel--nudge__dismiss" data-action="home-invite-dismiss" data-id="${id}" aria-label="${escapeHTML(t('nudge.dismiss', lang))}" title="${escapeHTML(t('nudge.dismiss', lang))}">${icon('close', { size: 13 })}</button>`;

  const card = ({ id, iconName, title, line, extra, cta }) => `
    <aside class="panel panel--nudge home-invite" data-home-invite="${id}">
      <span class="panel--nudge__icon">${icon(iconName, { size: 20 })}</span>
      <div class="panel--nudge__text">
        <p class="panel--nudge__title">${title}</p>
        <p class="panel--nudge__line">${line}</p>
        ${extra || ''}
        ${cta}
      </div>
      ${dismissBtn(id)}
    </aside>`;

  const ctaLink = (view, params, label, extraAttrs = '') => `
        <a class="panel--nudge__cta" href="${buildHash(view, params)}" data-action="navigate" data-view="${view}"${extraAttrs}>${label} ${goIcon(lang, 12)}</a>`;

  // (2026-12-26) the two spans that run over days: which copy prefix says it and
  // where its CTA leads. Rendering instruction, so it lives with the surface;
  // the span's own day count comes from hijriInviteState, never from here.
  // The keys are written out rather than built from a prefix: a key assembled
  // at runtime is a key no one can grep, and the i18n audit calls it an orphan.
  const SPAN_INVITE = {
    lastTenNights: {
      view: VIEWS.RAMADAN,
      params: {},
      copy: {
        titleIn: 'home.invite.lastTenTitleIn',
        bodyIn: 'home.invite.lastTenBodyIn',
        titleLast: 'home.invite.lastTenTitleLast',
        bodyLast: 'home.invite.lastTenBodyLast',
        cta: 'home.invite.lastTenCta',
      },
    },
    sixOfShawwal: {
      view: VIEWS.CALENDAR,
      // The fasting panel is a collapsed disclosure on that page; the route
      // names it so the tap lands with it open (see stateSub's opener).
      params: { open: 'fasting' },
      openPanel: 'fasting',
      copy: {
        titleIn: 'home.invite.sixTitleIn',
        bodyIn: 'home.invite.sixBodyIn',
        titleLast: 'home.invite.sixTitleLast',
        bodyLast: 'home.invite.sixBodyLast',
        cta: 'home.invite.sixCta',
      },
    },
  };

  // One builder per invitation; INVITE_IDS (domain/homeInvitations.js) is
  // the render order, so the order lives in exactly one place.
  const builders = {
    hijri: () => {
      if (!shouldShowInvite('hijri', today, dismissed)) return '';
      const st = hijriInviteState(today, state.occasionContent?.entries);
      if (!st.eventKey || !st.eventDate) return '';
      const span = st.active ? SPAN_INVITE[st.eventKey] : null;
      if (span) {
        // The last day says the span is closing rather than showing its
        // highest day and letting the reader work out that tomorrow it is gone.
        const last = st.active.day >= st.active.days;
        return card({
          id: 'hijri',
          iconName: 'calendar',
          title: escapeHTML(t(last ? span.copy.titleLast : span.copy.titleIn, lang)),
          line: escapeHTML(t(last ? span.copy.bodyLast : span.copy.bodyIn, lang)),
          extra: '',
          // (2026-12-26) the calendar CTA names the panel it opens: the href
          // carries the param for a fresh load and data-query carries it
          // through the SPA click handler, which builds params from the DOM.
          cta: ctaLink(
            span.view,
            span.params,
            escapeHTML(t(span.copy.cta, lang)),
            span.openPanel ? ` data-query="open=${span.openPanel}"` : ''
          ),
        });
      }
      const hijriDate = `${digits(st.hijri.day, lang)} ${pickLocale(st.hijri.monthName, lang)} ${digits(st.hijri.year, lang)} ${t('home.hijriOn', lang)}`;
      const eventLabel = EVENT_LABELS[st.eventKey]?.[lang] || EVENT_LABELS[st.eventKey]?.en;
      const gdate = st.eventDate.toLocaleDateString(dateLocale(lang, 'en-US'), {
        month: 'short',
        day: 'numeric',
      });
      return card({
        id: 'hijri',
        iconName: 'calendar',
        title: escapeHTML(t('home.invite.hijriTitle', lang)),
        // t() escapes interpolated vars; the static template stays raw.
        line: t('home.invite.hijriBody', lang, { hijri: hijriDate, event: eventLabel, gdate }),
        extra: `<p class="panel__subtext">${escapeHTML(t('calendar.estimateNote', lang))}</p>`,
        cta: ctaLink(VIEWS.CALENDAR, {}, escapeHTML(t('home.invite.hijriCta', lang))),
      });
    },
    friday: () => {
      if (!shouldShowInvite('friday', today, dismissed)) return '';
      return card({
        id: 'friday',
        iconName: 'quran',
        title: escapeHTML(t('home.invite.fridayTitle', lang)),
        line: escapeHTML(t('home.invite.fridayBody', lang)),
        extra: '',
        cta: ctaLink(
          VIEWS.QURAN,
          { id: '18' },
          escapeHTML(t('home.invite.fridayCta', lang)),
          ' data-id="18"'
        ),
      });
    },
    ramadan: () => {
      if (!shouldShowInvite('ramadan', today, dismissed)) return '';
      const st = ramadanInviteState(today);
      const inSeason = st.mode === 'in';
      return card({
        id: 'ramadan',
        iconName: 'rayah',
        title: escapeHTML(
          t(inSeason ? 'home.invite.ramadanTitleIn' : 'home.invite.ramadanTitleNear', lang)
        ),
        line: inSeason
          ? t('home.invite.ramadanBodyIn', lang, { n: digits(st.day, lang) })
          : t('home.invite.ramadanBodyNear', lang, { n: dayCount(st.daysUntil, lang) }),
        extra: '',
        cta: ctaLink(VIEWS.RAMADAN, {}, escapeHTML(t('home.invite.ramadanCta', lang))),
      });
    },
    // (v5.17.189, C19) the install invitation: returning readers only
    // (shouldShowInstallInvite owns the trigger). The CTA and "Not now"
    // are buttons, not doors — the handler acts per platform (browser
    // dialog where one exists, the steps sheet otherwise) and stamps the
    // existing deferral memory. The store flags are enough here: the
    // installed/prompt distinction decides the label, and the UA probe
    // stays in the handler (home.js imports no view).
    install: () => {
      const platform = detectInstallPlatform({
        installed: !!state.install?.installed,
        promptReady: !!state.install?.promptReady,
        ua: '',
      });
      if (
        !shouldShowInstallInvite({
          activeDayCount: activeDays(state.statistics || {}),
          platform,
          deferral: state.settings.installDeferral,
          dismissedInvites: dismissed,
          installOutcome: state.install?.outcome ?? null,
          date: today,
        })
      )
        return '';
      const act =
        platform === 'prompt'
          ? `<button type="button" class="panel--nudge__cta home-invite__act" data-action="home-invite-install">${icon('download', { size: 13 })} ${escapeHTML(t('home.invite.installCtaPrompt', lang))}</button>`
          : `<button type="button" class="panel--nudge__cta home-invite__act" data-action="home-invite-install">${escapeHTML(t('home.invite.installCtaSteps', lang))} ${goIcon(lang, 12)}</button>`;
      const later = `<button type="button" class="home-invite__later" data-action="home-invite-install-later">${escapeHTML(t('onboarding.installLater', lang))}</button>`;
      return card({
        id: 'install',
        iconName: 'download',
        title: escapeHTML(t('home.invite.installTitle', lang)),
        line: escapeHTML(t('home.invite.installBody', lang)),
        extra: '',
        cta: `<span class="home-invite__actions">${act} ${later}</span>`,
      });
    },
    // (C30) the backup invitation: one door, the same export action Settings
    // uses (export-backup stamps lastBackupAt, which clears the nudge and so
    // the card). The decision reuses describeBackupSummary(state).nudge; it
    // also needs real content to lose. One honest line when this device has
    // no storage for the automatic copy.
    backup: () => {
      if (
        !shouldShowBackupInvite({
          nudge: describeBackupSummary(state, today.getTime()).nudge,
          contentCount: backupContentCount(state),
          dismissedInvites: dismissed,
          date: today,
        })
      )
        return '';
      const noAuto = defaultBackupStorage()
        ? ''
        : `<p class="panel__subtext">${escapeHTML(t('home.invite.backupNoAuto', lang))}</p>`;
      return card({
        id: 'backup',
        iconName: 'shield',
        title: escapeHTML(t('home.invite.backupTitle', lang)),
        line: escapeHTML(t('home.invite.backupBody', lang)),
        extra: noAuto,
        cta: `<button type="button" class="panel--nudge__cta home-invite__act" data-action="export-backup">${icon('download', { size: 13 })} ${escapeHTML(t('home.invite.backupCta', lang))}</button>`,
      });
    },
  };

  for (const id of INVITE_IDS) {
    const html = builders[id]();
    if (html) cards.push(html);
  }

  if (!cards.length) return '';
  return `<div class="home-invites">${cards.join('')}</div>`;
}

export function adhkarBrowserHTML(state, nowWindow = null, { heading = true } = {}) {
  const lang = state.settings.language;
  const docs = browserDocuments(state, nowWindow);
  if (!docs.length) return '';
  const dailyDocs = docs.filter((doc) => doc.metadata.id !== BROWSER_REFERENCE_LIBRARY_ID);
  const sections = dailyDocs
    .map((doc) => {
      const cats = browserCategories(state, doc, nowWindow);
      if (!cats.length) return '';
      return `
    <section class="library-section" id="home-section-${escapeHTML(doc.metadata.id)}">
      <h2 class="library-section__title">${escapeHTML(pickLocale(doc.metadata.name, lang))}</h2>
      ${doc.metadata.description?.[lang] ? `<p class="library-section__desc">${escapeHTML(titleDigits(pickLocale(doc.metadata.description, lang), lang))}</p>` : ''}
      <div class="category-grid">${cats.map((cat) => browserTileHTML(state, cat, lang)).join('')}</div>
    </section>`;
    })
    .join('');
  return `
  <section class="home-browser" aria-label="${escapeHTML(t('home.browserTitle', lang))}">
    <div class="view-header">
      ${
        // (v5.17.327, C102) The browser carries its own heading, which is right on
        // Home and wrong in the library, where the page already has an H1 and the
        // same subtitle - the reader saw the sentence twice. A component that
        // carries its own header can only be embedded in a page that does not.
        heading
          ? `<h2 class="view__title">${escapeHTML(t('home.browserTitle', lang))}</h2>
      <p class="view__subtitle">${escapeHTML(t('home.browserSub', lang))}</p>`
          : ''
      }
      <p class="home-browser__window">${escapeHTML(adhkarWindowLabel(nowWindow, lang))}</p>
    </div>
    ${sections}
    ${browserMoodRowHTML(state, lang)}
    ${homeInvitesHTML(state)}
    ${browserReferenceHTML(state, lang)}
    <p><a class="btn btn--ghost btn--sm" href="${buildHash(VIEWS.HOME)}" data-action="navigate" data-view="${VIEWS.HOME}">${escapeHTML(t('home.openLibrary', lang))} ${goIcon(lang, 14)}</a></p>
  </section>`;
}

export function renderHome(state) {
  const lang = state.settings.language;
  const today = selectors.todayStats(state);
  // (v5.17.4xx) No goal, no measurement. A number the reader never chose is
  // not a target, and 0% of an unset goal is the app scolding him for nothing.
  const goal = Number(state.settings.dailyGoal) > 0 ? Number(state.settings.dailyGoal) : null;
  const pct = goal ? Math.min(100, Math.round((today.recitations / goal) * 100)) : null;

  const dailyPick = pickDailyItem(state.library.itemIndex, state.settings.dailyAyahTheme);
  // (v5.2.25) feed queue: done-today and session-dismissed items never
  // repeat down the Home stream, and no item appears twice across the
  // verse/recent/favorites panels (first occurrence wins).
  const todayKey = dateKey(new Date());
  const isStaleEntry = (entry) => {
    const id = entry?.item?.id;
    if (id == null) return true;
    if (isDismissed(id)) return true;
    return isCompletedToday(state.counters?.[id], todayKey);
  };
  let daily = dailyPick?.entry || null;
  if (daily && isStaleEntry(daily) && dailyPick.eligible.length > 1) {
    const fresh = nextFreshIndex(dailyPick.eligible, dailyPick.idx, isStaleEntry);
    if (fresh >= 0) daily = dailyPick.eligible[fresh];
  }
  const shownIds = new Set(daily?.item?.id != null ? [daily.item.id] : []);
  const takeFresh = (entries, limit = Infinity) => {
    const out = [];
    for (const entry of dedupeEntries(entries)) {
      const id = entry?.item?.id;
      if (id == null || shownIds.has(id) || isStaleEntry(entry)) continue;
      shownIds.add(id);
      out.push(entry);
      if (out.length >= limit) break;
    }
    return out;
  };
  // Today's real prayer times, shared by the strip and the adhkar windows
  // (one computation, two readers — see resolveBrowserWindow above).
  const { prayerTimes, nowWindow } = resolveBrowserWindow(state);

  const recentCandidates = dedupeEntries(
    state.history.map((h) => state.library.itemIndex[h.itemId]).filter(Boolean)
  ).filter((entry) => !shownIds.has(entry.item.id) && !isStaleEntry(entry));
  const recentLimit = Math.max(
    3,
    Math.min(500, Math.floor(Number(state.activeParams?.recent)) || 3)
  );
  const recentEntries = takeFresh(recentCandidates, recentLimit);
  const favEntries = takeFresh(
    state.favorites
      .slice(0, 3)
      .map((id) => state.library.itemIndex[id])
      .filter(Boolean)
  );
  const pinnedCollections = state.collections.slice(0, 3);

  // Active non-main profile rides the hero as a tappable chip (into
  // Settings → profiles) so nobody mistakes whose streaks these are.
  const profile = (state.profiles || []).find((p) => p.id === state.activeProfile);
  const profileChip = profile
    ? `
      <a class="chip chip--active home-hero__profile" href="${buildHash(VIEWS.SETTINGS)}" data-action="navigate" data-view="${VIEWS.SETTINGS}">${icon('folder', { size: 13 })} ${escapeHTML(profile.name)}</a>`
    : '';

  // Home panels as an id-keyed map: the user's saved order + hides
  // (settings.homeOrder / hiddenHome) rearrange them below. Conditional
  // panels evaluate to '' when they have nothing to say, exactly as before.
  const homePanels = {
    ramadan: (() => {
      const { inRamadan, hijri } = ramadanInfo(new Date());
      return inRamadan
        ? `
    <a class="panel panel--ramadan-banner" href="${buildHash(VIEWS.RAMADAN)}" data-action="navigate" data-view="${VIEWS.RAMADAN}">
      <span class="panel--ramadan-banner__icon">${icon('rayah', { size: 22 })}</span>
      <span class="panel--ramadan-banner__text">
        <span class="panel--ramadan-banner__label">${t('ramadan.bannerTitle', lang)}</span>
        <span class="panel--ramadan-banner__sub">${t('ramadan.bannerSub', lang, { n: digits(hijri.day, lang) })}</span>
      </span>
      ${goIcon(lang, 18)}
    </a>`
        : '';
    })(),
    checklist: `
    <a class="panel panel--checklist-summary-link" href="${buildHash(VIEWS.CHECKLIST)}" data-action="navigate" data-view="${VIEWS.CHECKLIST}">
      <span class="panel--checklist-summary-link__icon">${icon('target', { size: 22 })}</span>
      <span class="panel--checklist-summary-link__text">
        <span class="panel--checklist-summary-link__label">${t('you.myAdhkar', lang)}</span>
        <span class="panel--checklist-summary-link__sub" dir="ltr">${completedCount(selectors.todayChecklist(state))} / ${CHECKLIST_ITEMS.length} ${t('checklist.today', lang)}</span>
      </span>
      ${goIcon(lang, 18)}
    </a>`,
    // (merged-plan item 2) the unified last-position resume: seven
    // slots, one honest record (see resumePanelHTML above). The panel id
    // stays 'continue' so saved orders and hides keep working.
    continue: resumePanelHTML(state),
    // (v5.17.57, merged-plan item 10) the progress panel carries no
    // streak KPI: counts live in the private ledger (Statistics), Home
    // keeps the day's bar only — pause, never fail.
    progress:
      today?.recitations > 0 && goal
        ? `
    <section class="panel panel--progress">
      <div class="panel__header">
        <h2>${t('home.dailyProgress', lang)}</h2>
      </div>
      <div class="progress-bar" role="progressbar" aria-label="${t('home.dailyProgress', lang)}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
        <div class="progress-bar__fill" style="--p:${(pct / 100).toFixed(3)}"></div>
      </div>
      <p class="panel__subtext" dir="ltr">${escapeHTML(String(today?.recitations || 0))} / ${escapeHTML(String(goal))}</p>
    </section>`
        : `
    <section class="panel panel--progress panel--progress-empty">
      <div class="panel--progress-empty__icon" aria-hidden="true">${icon('sparkle', { size: 20 })}</div>
      <div class="panel--progress-empty__text">
        <h2>${t('home.dailyProgress', lang)}</h2>
        <p class="panel__subtext">${escapeHTML(t('home.startYourDay', lang))}</p>
      </div>
      <a class="link-btn link-btn--sm" href="${buildHash(VIEWS.LIBRARY)}" data-action="navigate" data-view="${VIEWS.LIBRARY}">${escapeHTML(t('nav.azkar', lang))} ${goIcon(lang, 12)}</a>
    </section>`,
    verse: daily
      ? `
    <section class="panel panel--reflection">
      <div class="panel__header"><h2>${t('home.verseOfTheDay', lang)}</h2></div>
      ${cardHTML(daily.item, daily.category, { lang, isFavorite: selectors.isFavorite(state, daily.item.id), isSpeaking: state.speakingItemId === daily.item.id, isPlayingAudio: state.dhikrAudioItemId === daily.item.id, counter: selectors.getCounter(state, daily.item.id), showTransliteration: state.settings.showTransliteration, showTranslation: state.settings.showTranslation, compact: true, fields: fieldTogglesFor(state, daily.document?.metadata?.id) })}
    </section>`
      : '',
    hadith: dailyHadithCardHTML(state),
    hifz: hifzReviewCardHTML(state),
    hadithreview: hadithReviewCardHTML(state),
    review: reviewDigestCardHTML(state),
    worship: worshipTodayCardHTML(state),
    recent: recentEntries.length
      ? `
    <section class="panel" data-home-recents>
      <div class="panel__header"><h2>${t('home.panel.recent', lang)}</h2></div>
      <p class="panel__subtext">${t('list.shown', lang, { n: digits(recentEntries.length, lang), total: digits(recentCandidates.length, lang) })}</p>
      <div class="card-row">
        ${recentEntries.map((e) => cardHTML(e.item, e.category, { lang, isFavorite: selectors.isFavorite(state, e.item.id), isSpeaking: state.speakingItemId === e.item.id, isPlayingAudio: state.dhikrAudioItemId === e.item.id, counter: selectors.getCounter(state, e.item.id), compact: true, showTranslation: false, fields: fieldTogglesFor(state, e.document?.metadata?.id) })).join('')}
      </div>
      ${recentEntries.length < recentCandidates.length ? `<button type="button" class="btn btn--secondary btn--sm" data-action="home-recents-more" data-count="${recentLimit + 3}">${t('list.more', lang)}</button>` : ''}
    </section>`
      : emptyStateHTML({
          iconName: 'book',
          title: t('home.blankPage', lang),
          hint: t('home.noRecent', lang),
          actionHTML: `<a class="btn btn--primary btn--sm" href="${buildHash(VIEWS.HOME)}" data-action="navigate" data-view="${VIEWS.HOME}">${escapeHTML(t('nav.home', lang))}</a>`,
        }),
    favorites: favEntries.length
      ? `
    <section class="panel">
      <div class="panel__header">
        <h2>${t('home.favorites', lang)}</h2>
        <a href="${buildHash(VIEWS.FAVORITES)}" data-action="navigate" data-view="${VIEWS.FAVORITES}" aria-label="${t('home.viewAll.favorites', lang)}">${goIcon(lang, 16)}</a>
      </div>
      <div class="card-row">
        ${favEntries.map((e) => cardHTML(e.item, e.category, { lang, isFavorite: true, isSpeaking: state.speakingItemId === e.item.id, isPlayingAudio: state.dhikrAudioItemId === e.item.id, counter: selectors.getCounter(state, e.item.id), compact: true, showTranslation: false, fields: fieldTogglesFor(state, e.document?.metadata?.id) })).join('')}
      </div>
    </section>`
      : '',
    collections: pinnedCollections.length
      ? `
    <section class="panel">
      <div class="panel__header">
        <h2>${t('home.collections', lang)}</h2>
        <a href="${buildHash(VIEWS.COLLECTIONS)}" data-action="navigate" data-view="${VIEWS.COLLECTIONS}" aria-label="${t('home.viewAll.collections', lang)}">${goIcon(lang, 16)}</a>
      </div>
      <div class="chip-row">
        ${pinnedCollections.map((c) => `<a class="chip chip--collection" href="${buildHash(VIEWS.COLLECTION, { id: c.id })}" data-action="navigate" data-view="${VIEWS.COLLECTION}" data-id="${escapeHTML(c.id)}">${escapeHTML(pickLocale(c.name, lang))} <span class="chip__count">${digits(collectionReadableCount(state, c), lang)}</span></a>`).join('')}
      </div>
    </section>`
      : '',
  };
  const orderedHomePanelIds = resolveHomePanels(
    state.settings.homeOrder,
    state.settings.hiddenHome
  );
  const primaryPanelSet = new Set(HOME_PRIMARY_PANEL_IDS);
  const highlightPanelSet = new Set(HOME_HIGHLIGHT_PANEL_IDS);
  const renderPanelGroup = (ids) => ids.map((id) => homePanels[id] || '').join('');
  // Progress is a Today summary, not a "next" task. Keep it beside the
  // prayer/today strip; Continue remains the only primary next-task panel.
  const progressPanel = orderedHomePanelIds.includes('progress') ? homePanels.progress || '' : '';
  const primaryPanels = renderPanelGroup(
    orderedHomePanelIds.filter((id) => primaryPanelSet.has(id) && id !== 'progress')
  );
  const highlightPanels = renderPanelGroup(
    orderedHomePanelIds.filter((id) => highlightPanelSet.has(id))
  );
  const supportingPanels = renderPanelGroup(
    orderedHomePanelIds.filter((id) => !primaryPanelSet.has(id) && !highlightPanelSet.has(id))
  );

  // Home has one stable editorial argument: orient → today → start → resume.
  // Optional panels are explicitly opt-in and remain below the daily core.
  // The adhkar grid is never a Home panel; it has its own Azkar door.
  return `
  <section class="view view--home">
    <!-- Home has one argument: orient → act → review → explore. -->
    <div class="home-hero home-hero--line">
      <h1 class="home-hero__title">${t('app.name', lang)}</h1>
      <p class="home-hero__tagline">${t('app.tagline', lang)}</p>
      <p class="home-hero__greeting">${t(greetingKey(), lang)}${hijriChipHTML(lang)}</p>
      ${profileChip}
      ${state.statistics?.totalRecitations === 1 ? `<p class="home-hero__seed" dir="auto">${escapeHTML(t('home.firstSeed', lang))}</p>` : ''}
    </div>

    <div class="home-core" data-home-core>
      <section class="home-section home-section--today" aria-labelledby="home-today-heading">
        <div class="home-section__heading">
          <h2 id="home-today-heading">${t('home.todayHeading', lang)}</h2>
        </div>
        ${prayerRibbonHTML(state, lang, prayerTimes, prayerClock(state.settings.prayer, new Date()).date)}
        ${libraryErrorHTML(state, lang)}
        ${homeTodayStripHTML(state)}
        ${progressPanel}
      </section>

      <section class="home-section home-section--actions" aria-labelledby="home-start-heading">
        <div class="home-section__heading">
          <h2 id="home-start-heading">${t('home.startHeading', lang)}</h2>
        </div>
        ${quickTilesHTML(
          resolveQuickTiles({
            order: state.settings.quickOrder,
            hidden: state.settings.hiddenQuick,
            visits: state.tileVisits,
            defaultOrder: HOME_QUICK_TILE_DEFAULTS,
            // Home is the daily landing, not a second application launcher.
            // Settings exposes the full registry; Home surfaces only the two
            // current daily worship shortcuts by default.
            limit: 2,
          }),
          lang,
          nowWindow
        )}
      </section>
    </div>

    <div class="home-secondary" data-home-secondary>
      ${
        primaryPanels
          ? `<section class="home-section home-section--next" aria-labelledby="home-next-heading">
        <div class="home-section__heading"><h2 id="home-next-heading">${t('home.nextHeading', lang)}</h2></div>
        ${primaryPanels}
      </section>`
          : ''
      }
      ${
        highlightPanels
          ? `<section class="home-section home-section--reflection" aria-labelledby="home-reflection-heading">
        <div class="home-section__heading"><h2 id="home-reflection-heading">${t('home.reflectionHeading', lang)}</h2></div>
        ${highlightPanels}
      </section>`
          : ''
      }
      ${nudgeCardHTML(state)}
      ${
        supportingPanels
          ? `<section class="home-section home-section--supporting">
        ${supportingPanels}
      </section>`
          : ''
      }
    </div>

  </section>`;
}

/**
 * hifzReviewCardHTML — moved here from views/quran.js (v5.2.18).
 * It is a Home panel, and Home importing it from the classic reader
 * pulled the whole reader into the boot parse. Moved verbatim.
 */
/**
 * v3.17 Home card: the hifz review queue. Due surahs (oldest first) link
 * straight into memorize mode (#/quran/N?mem=1); when the Mushaf meta is
 * already in memory, surahs fully READ via the khatma page-tracking but not
 * yet memorized are offered as honest "ready to memorize" suggestions.
 * Computed from persisted records only — zero network, zero boot cost; the
 * card is silently absent until the person has actually marked something.
 *
 * (v5.17.57, merged-plan item 10) the gentle queue: the title is
 * "Available review", chips carry names only (no +N overdue, no due-today
 * line, no totals) — counts live in the private ledger (Statistics),
 * linked below. Pause-not-fail: pausing is stated, loss never implied.
 */
export function hifzReviewCardHTML(state) {
  const lang = state.settings.language;
  const records = state.hifzRecords ?? {};
  const memorized = countMemorized(records);
  // (review v3.21): count BEFORE the display cap — the cap bounds chips,
  // never words: Home shows no counts at all now (ledger keeps them).
  const dueAll = dueSurahs(records);
  const due = dueAll.slice(0, 4);
  const surahMetas = state.quran.meta?.surahs ?? null;
  const nameOf = (n) => {
    const s = surahMetas?.find((x) => Number(x.number) === n);
    return s ? (lang === 'ar' ? s.nameAr : s.nameTransliteration) : `#${n}`;
  };
  const suggestions =
    state.mushaf.meta?.ayahPages && surahMetas
      ? suggestFromKhatma(
          records,
          state.mushafPagesRead,
          state.mushaf.meta.ayahPages,
          surahMetas,
          3
        )
      : [];
  if (!memorized && !suggestions.length) return '';

  const dueChips = due
    .map(
      (d) => `
      <a class="chip" href="${buildHash(VIEWS.QURAN, { id: d.surah, mem: '1' })}" title="${t('hifz.memorizedBadge', lang, { date: d.due })}">
        ${escapeHTML(nameOf(d.surah))}
      </a>`
    )
    .join('');
  const suggChips = suggestions
    .map(
      (s) => `
      <a class="chip" href="${buildHash(VIEWS.QURAN, { id: s.surah })}">${escapeHTML(nameOf(s.surah))}</a>`
    )
    .join('');

  return `
  <section class="panel panel--hifz">
    <div class="panel__header">
      <h2>${icon('target', { size: 16 })} ${t('hifz.cardTitle', lang)}</h2>
    </div>
    <p class="panel__subtext">${escapeHTML(t('hifz.availableHint', lang))}</p>
    ${dueChips ? `<div class="chip-row chip-row--scroll">${dueChips}</div>` : ''}
    ${
      suggChips
        ? `
    <p class="panel__subtext">${t('hifz.suggestHint', lang)}</p>
    <div class="chip-row chip-row--scroll">${suggChips}</div>`
        : ''
    }
    <p><a class="btn btn--ghost btn--sm" href="${buildHash(VIEWS.STATISTICS)}" data-action="navigate" data-view="${VIEWS.STATISTICS}">${escapeHTML(t('hifz.openLedger', lang))} ${goIcon(lang, 14)}</a></p>
  </section>`;
}

/**
 * (v5.17.215, C32) Home due list for memorized hadith: the hifz card's
 * pattern over the shared SRS ladder. A calm count plus up to three
 * chips deep-linking into the reader (#/hadith/<book>?n=<n>). Reads the
 * persisted records only — no new storage, zero network, zero boot cost;
 * the card is silently absent until the person has memorized a hadith,
 * and book names fall back to the raw id until the hadith index loads.
 * Keys arrive sanitized ("<bookId>:<n>", see MEM_KEY_RES.hadith); the
 * shape guard below keeps a hostile backup from rendering a broken chip.
 */
export function hadithReviewCardHTML(state) {
  const lang = state.settings.language;
  const records = state.hadithMemRecords ?? {};
  if (!Object.keys(records).length) return '';
  const parseKey = (key) => /^([A-Za-z0-9_-]{1,40}):(\d{1,6})$/.exec(key);
  const dueAll = dueMemRecords(records).filter((d) => parseKey(d.key));
  const due = dueAll.slice(0, 3);
  const books = state.hadith?.index?.books ?? [];
  // (v5.17.216, B82) the chip title speaks the reader's locale, digits
  // pinned Latin like every neighboring date (statistics S11).
  const fmtDue = (iso) => {
    const dt = keyToDate(iso);
    return dt
      ? dt.toLocaleDateString(dateLocale(lang, 'en-US'), {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          numberingSystem: 'latn',
        })
      : iso;
  };
  const labelOf = (key) => {
    const [, bookId, n] = parseKey(key);
    const meta = books.find((b) => b.id === bookId);
    return `${meta ? pickLocale(meta.name, lang) : bookId} · #${n}`;
  };
  const chips = due
    .map((d) => {
      const [, bookId, n] = parseKey(d.key);
      return `
      <a class="chip" href="${buildHash(VIEWS.HADITH, { id: bookId, n })}" data-action="navigate" data-view="${VIEWS.HADITH}" data-id="${escapeHTML(bookId)}" data-n="${escapeHTML(n)}" title="${t('hadith.reviewBadge', lang, { date: fmtDue(d.due) })}">${escapeHTML(labelOf(d.key))}</a>`;
    })
    .join('');
  return `
  <section class="panel panel--hadith-review">
    <div class="panel__header">
      <h2>${icon('target', { size: 16 })} ${t('hadith.reviewTitle', lang)}</h2>
    </div>
    <p class="panel__subtext">${escapeHTML(dueAll.length ? t('hadith.reviewReady', lang, { n: digits(dueAll.length, lang) }) : t('hadith.reviewNone', lang))}</p>
    ${chips ? `<div class="chip-row chip-row--scroll">${chips}</div>` : ''}
  </section>`;
}

/**
 * (v5.6.0, B-1) "Due for review" digest: one daily nudge aggregating the
 * three persisted memories — hifz lapses (surah + ayah level), 99-names
 * quiz misses, tajweed weak rules — into deep links per row. Silent until
 * anything is actually due. Links only; the owning views keep the detail
 * (this panel never duplicates them).
 *
 * (v5.17.57, merged-plan item 10) the gentle ledger door: no total badge,
 * no per-row counts — counts live in the private ledger (Statistics),
 * linked below. Pause-not-fail: pausing is stated, loss never implied.
 */
export function reviewDigestCardHTML(state) {
  const lang = state.settings.language;
  const hifzDue = dueCounts(state.hifzRecords ?? {}, state.hifzAyahRecords ?? {});
  const hifzN = (hifzDue.surahs || 0) + (hifzDue.ayahs || 0);
  const quizN = Object.keys(state.quizMissRecords ?? {}).length;
  const tajweedN = Object.keys(state.tajweedMissRecords ?? {}).length;
  const total = hifzN + quizN + tajweedN;
  if (!total) return '';

  const dueList = dueSurahs(state.hifzRecords ?? {});
  const hifzHref =
    dueList.length > 0
      ? buildHash(VIEWS.QURAN, { id: dueList[0].surah, mem: '1' })
      : buildHash(VIEWS.QURAN);
  const row = (inner) => `
      <div class="review-digest__row">${inner}</div>`;
  return `
  <section class="panel panel--review-digest">
    <div class="panel__header">
      <h2>${icon('repeat', { size: 16 })} ${t('home.reviewTitle', lang)}</h2>
    </div>
    <p class="panel__subtext">${escapeHTML(t('home.reviewGentle', lang))}</p>
    <div class="review-digest__rows">
      ${hifzN ? row(`<a class="chip" href="${hifzHref}" data-action="navigate" data-view="${VIEWS.QURAN}">${escapeHTML(t('home.reviewHifz', lang))}</a>`) : ''}
      ${quizN ? row(`<a class="chip" href="${buildHash(VIEWS.QUIZ)}" data-action="navigate" data-view="${VIEWS.QUIZ}">${escapeHTML(t('quiz.title', lang))}</a>`) : ''}
      ${tajweedN ? row(`<button type="button" class="chip" data-action="practice-start" data-rule="review">${icon('repeat', { size: 13 })} ${escapeHTML(t('practice.reviewMistakes', lang))}</button>`) : ''}
    </div>
    <p><a class="btn btn--ghost btn--sm" href="${buildHash(VIEWS.STATISTICS)}" data-action="navigate" data-view="${VIEWS.STATISTICS}">${escapeHTML(t('hifz.openLedger', lang))} ${goIcon(lang, 14)}</a></p>
  </section>`;
}

/**
 * (v5.2.29) Sadaqah amount/note editor — the recorded v3.19 follow-up.
 * A modal form (amount + note, both optional) over the recent-gifts list;
 * amounts are display-only per entry and never summed (gifts may mix
 * currencies). Pure template — `sadaqah-entry` in app/forms.js logs,
 * `sadaqah-remove` deletes (rebuilt in place when the modal is open).
 */
export function sadaqahHistoryHTML(state, query = '', limit = 20) {
  const lang = state.settings.language;
  const log = Array.isArray(state.sadaqahLog) ? state.sadaqahLog : [];
  const fmtDay = (ts) => {
    try {
      return new Date(ts).toLocaleDateString(dateLocale(lang, 'en-GB'), {
        day: 'numeric',
        month: 'short',
      });
    } catch {
      return '';
    }
  };
  const terms = normalizeSearch(query).split(' ').filter(Boolean);
  const filtered = log.filter((e) =>
    terms.every((term) =>
      normalizeSearch(`${e.note || ''} ${e.amount ?? ''} ${fmtDay(e.ts)}`).includes(term)
    )
  );
  const shown = Math.min(filtered.length, Math.max(20, Number(limit) || 20));
  const rows = filtered
    .slice(0, shown)
    .map(
      (e) => `<div class="prayer-row">
      <span class="prayer-row__icon">${icon('coins', { size: 18 })}</span>
      <span class="prayer-row__name">${escapeHTML(fmtDay(e.ts))}${e.note ? ` · ${escapeHTML(e.note)}` : ''}</span>
      ${e.amount != null ? `<span class="prayer-row__time" dir="ltr">${escapeHTML(String(e.amount))}</span>` : ''}
      <button type="button" class="icon-btn icon-btn--sm" data-action="sadaqah-remove" data-id="${escapeHTML(e.id)}" aria-label="${t('common.delete', lang)}">${icon('trash', { size: 15 })}</button>
    </div>`
    )
    .join('');
  return `<div data-gift-list data-query="${escapeHTML(query)}" data-limit="${shown}">
    <p class="panel__subtext" data-gift-count>${t('list.shown', lang, { n: digits(shown, lang), total: digits(filtered.length, lang) })} · ${t('list.total', lang, { n: digits(log.length, lang) })}</p>
    ${rows || `<p class="empty-hint">${t(log.length ? 'list.noMatches' : 'worship.sadaqahEmpty', lang)}</p>`}
    ${shown < filtered.length ? `<button type="button" class="btn btn--secondary btn--sm" data-action="sadaqah-history-more">${t('list.older', lang)}</button>` : ''}
  </div>`;
}

export function buildSadaqahEditor(state) {
  const lang = state.settings.language;
  // (v5.17.305) A mount render carries the filter that is on screen. Without
  // this, re-opening the editor while a filter is typed paints the full list
  // under a box that still shows the query — the one path where the list is
  // not re-rendered by a handler and therefore cannot consult the input itself.
  const liveFilter =
    typeof document === 'undefined'
      ? ''
      : (document.querySelector('[data-bind="sadaqah-history-filter"]')?.value ?? '');
  return `
  <div class="sadaqah-editor">
    <h2 id="modal-title-sadaqah">${t('worship.sadaqahEditor', lang)}</h2>
    <form class="editor-form" data-form="sadaqah-entry">
      <label class="field">${escapeHTML(t('worship.sadaqahAmount', lang))}<input class="input" type="number" min="0" step="any" inputmode="decimal" dir="ltr" name="amount" placeholder="0.00" /></label>
      <label class="field">${escapeHTML(t('worship.sadaqahNote', lang))}<input class="input" name="note" maxlength="200" placeholder="${escapeHTML(t('worship.sadaqahNotePlaceholder', lang))}" /></label>
      <div class="editor-form__actions">
        <button type="button" class="btn btn--ghost" data-action="modal-close">${t('editor.cancel', lang)}</button>
        <button type="submit" class="btn btn--primary" disabled>${t('editor.save', lang)}</button>
      </div>
    </form>
    <div class="panel__header panel__header--sub"><h3>${t('worship.sadaqahHistory', lang)}</h3></div>
    <label class="field">${t('list.filterGifts', lang)}<input type="search" class="input" data-bind="sadaqah-history-filter" aria-label="${t('list.filterGifts', lang)}" value="${escapeHTML(liveFilter)}" /></label>
    ${sadaqahHistoryHTML(state, liveFilter)}
  </div>`;
}
