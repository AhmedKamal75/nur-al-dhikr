/**
 * duaJournal.js (v4.4)
 * Private dua journal + weekly reflection prompts. Everything stays on the
 * device (this app's whole privacy model); export is a plain-text download
 * the user owns.
 *
 * Storage:
 *   state.duaJournal — [{ id, ts, date, text, answered, answeredTs }] capped.
 *   state.reflections — [{ id, ts, week, promptId, text }] capped.
 *
 * The weekly reflection nudge: a rotating prompt, deterministic by ISO
 * week, shown in-app every Friday (and optionally pushed as a notification
 * — see the synthesized-reminder wiring in boot.js).
 */

import { dateLocale } from '../core/i18n.js';

export const DUA_JOURNAL_CAP = 1000;
export const REFLECTIONS_CAP = 500;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * (v5.2.75, UP-12) this month's dua footprint for the journal footer:
 * { total, answered } over entries dated in the current month. Pure over
 * the entry list; hostile rows never count.
 */
export function duaMonthStats(entries, now = new Date()) {
  const list = Array.isArray(entries) ? entries : [];
  const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthOf = (ms) => {
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  let total = 0;
  let answered = 0;
  for (const e of list) {
    if (!e || typeof e !== 'object') continue;
    // (2027-01-01) THE TWO NUMBERS COUNT TWO DIFFERENT EVENTS, WHICH IS WHAT THEIR LABELS SAY.
    // Both were filtered by `date` - the day the dua was WRITTEN - so a dua written in November
    // and answered on 1 January read "Entries: 0 - answered: 0 this month" beside its own
    // "Answered" badge, and a December answer counted as January. The entry count keeps the
    // written date; the answered count uses the answer's own timestamp. A row that predates
    // answeredTs has no answer date to read, so it is counted in the month it was written rather
    // than dropped - the only timestamp it has.
    if (typeof e.date === 'string' && e.date.startsWith(prefix)) total += 1;
    if (e.answered !== true) continue;
    const answeredMonth = Number.isFinite(e.answeredTs) ? monthOf(e.answeredTs) : '';
    const month = answeredMonth || (typeof e.date === 'string' ? e.date.slice(0, 7) : '');
    if (month === prefix) answered += 1;
  }
  return { total, answered };
}

/** Defensively coerce a restored/imported dua journal. */
export function sanitizeDuaJournal(raw, cap = DUA_JOURNAL_CAP) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((e) =>
      e && typeof e === 'object' && !Array.isArray(e) && typeof e.text === 'string'
        ? {
            id: typeof e.id === 'string' && e.id ? e.id : `dua-${e.ts ?? Date.now()}`,
            ts: Number.isFinite(e.ts) ? e.ts : 0,
            date: typeof e.date === 'string' && DATE_RE.test(e.date) ? e.date : '',
            text: e.text.slice(0, 4000),
            answered: e.answered === true,
            answeredTs: Number.isFinite(e.answeredTs) ? e.answeredTs : null,
          }
        : null
    )
    .filter((e) => e && e.ts > 0 && e.text.trim())
    .sort((a, b) => b.ts - a.ts)
    .slice(0, cap);
}

/** Defensively coerce a restored/imported reflections journal. */
export function sanitizeReflections(raw, cap = REFLECTIONS_CAP) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((e) =>
      e && typeof e === 'object' && !Array.isArray(e) && typeof e.text === 'string'
        ? {
            id: typeof e.id === 'string' && e.id ? e.id : `refl-${e.ts ?? Date.now()}`,
            ts: Number.isFinite(e.ts) ? e.ts : 0,
            week: typeof e.week === 'string' ? e.week.slice(0, 10) : '',
            promptId: typeof e.promptId === 'string' ? e.promptId.slice(0, 40) : '',
            text: e.text.slice(0, 8000),
          }
        : null
    )
    .filter((e) => e && e.ts > 0 && e.text.trim())
    .sort((a, b) => b.ts - a.ts)
    .slice(0, cap);
}

/** ISO week key like '2026-W35' — the reflection prompt's rotation unit. */
export function isoWeekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** The Monday of the ISO week a date falls in, in local time (the day the
 *  reader's own calendar shows). */
function isoWeekStart(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay() || 7;
  d.setDate(d.getDate() - (day - 1));
  return d;
}

/** A stored '2026-W52' back to the Monday it names, or null for a key that is
 *  not one (an old or imported record can carry anything). */
function isoWeekStartFromKey(key) {
  const m = /^(\d{4})-W(\d{2})$/.exec(String(key || ''));
  if (!m) return null;
  const week = Number(m[2]);
  if (week < 1 || week > 53) return null;
  const start = isoWeekStart(new Date(Number(m[1]), 0, 4));
  start.setDate(start.getDate() + (week - 1) * 7);
  return isoWeekKey(start) === key ? start : null;
}

/**
 * (5.17.337) The week's date span, for a reader: "21–27 December" /
 * «٢١–٢٧ ديسمبر», and "28 December – 3 January" when the week crosses a month
 * or a year.
 *
 * isoWeekKey above is the rotation unit, the storage key and the search
 * filter — it is not a label. A panel headed "This week's reflection" that
 * then shows "2026-W52" tells the reader a convention the app never states,
 * in digits they do not read. The month is written once when both ends share
 * it, the dash is the en dash journal.pageStatus already uses, and the
 * formatting goes through dateLocale (C84) so the digits are the interface's
 * own. English is en-GB so both languages lead with the day and the header
 * does not change shape between them.
 */
export function weekRangeLabel(date = new Date(), lang = 'en') {
  const at = date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();
  const start = isoWeekStart(at);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  const locale = dateLocale(lang, 'en-GB');
  const sameMonth =
    start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  const startText = start.toLocaleDateString(
    locale,
    sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'long' }
  );
  const endText = end.toLocaleDateString(locale, { day: 'numeric', month: 'long' });
  return sameMonth ? `${startText}\u2013${endText}` : `${startText} \u2013 ${endText}`;
}

/**
 * (5.17.337) The date a saved reflection is filed under, for the reader:
 * "Friday 25 December" / «الجمعة، ٢٥ ديسمبر». The row keeps its ISO week in
 * <time datetime> — that is the machine's copy, where Latin is right — and
 * shows a date a person can read. A record saved before `ts` existed falls
 * back to its week's span, so it still says something.
 */
export function reflectionDateLabel(entry, lang = 'en') {
  const ts = Number(entry?.ts);
  const when = new Date(ts);
  if (Number.isFinite(ts) && ts > 0 && Number.isFinite(when.getTime())) {
    return when.toLocaleDateString(dateLocale(lang, 'en-GB'), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }
  const start = isoWeekStartFromKey(entry?.week);
  return start ? weekRangeLabel(start, lang) : '';
}

/**
 * The rotating reflection prompts. i18n lives at the call site; this is the
 * canonical prompt id list (12 = one quarter of Fridays; the rotation
 * repeats, which is fine — reflection questions are evergreen).
 */
export const REFLECTION_PROMPTS = Object.freeze([
  'gratitude',
  'patience',
  'istighfar',
  'knowledge',
  'family',
  'salah',
  'quran',
  'charity',
  'character',
  'health',
  'time',
  'hope',
]);

/** The prompt id for a given date (deterministic, ISO-week rotation). */
export function promptForDate(date = new Date()) {
  const key = isoWeekKey(date);
  const weekNum = parseInt(key.slice(key.indexOf('W') + 1), 10) || 1;
  return REFLECTION_PROMPTS[weekNum % REFLECTION_PROMPTS.length];
}

/** Local YYYY-MM-DD for a timestamp (the export must agree with the UI,
 *  which renders local days — toISOString would stamp yesterday near
 *  midnight east of Greenwich). */
export function localDayKey(ts) {
  const d = new Date(ts);
  if (!Number.isFinite(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Plain-text export of the journals (the user owns their words). */
export function journalExportText({ duas = [], reflections = [] } = {}) {
  const lines = ['Nur al-Dhikr — Journal export', ''];
  if (duas.length) {
    lines.push('== My duas ==', '');
    for (const d of duas) {
      lines.push(`[${d.date || localDayKey(d.ts)}]${d.answered ? ' ✓' : ''}`);
      lines.push(d.text.trim(), '');
    }
  }
  if (reflections.length) {
    lines.push('== Reflections ==', '');
    for (const r of reflections) {
      lines.push(`[${r.date || localDayKey(r.ts)}]`);
      lines.push(r.text.trim(), '');
    }
  }
  return lines.join('\n');
}
