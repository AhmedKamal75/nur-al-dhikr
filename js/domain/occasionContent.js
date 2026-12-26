/**
 * domain/occasionContent.js — (2026-12-26) the content for the days the calendar
 * already computes.
 *
 * ONE SOURCE OF DAYS. js/domain/calendar.js decides which days exist
 * (islamicEventsForYear for single days, occasionSpansForYear for the three that
 * are spans) and owns every date and every Hijri number. This module owns none
 * of that: it looks up what the app should SAY about a day, keyed by the key the
 * calendar produces.
 *
 * Why the split matters, in this repo's own history: two sources of one fact
 * drift, and nobody can say which is authoritative. So an entry keyed to a day
 * nobody computes cannot render — occasionContentFor returns null for it, and
 * validateEntries names it so the gate fails rather than the reader finding a
 * day that never arrives. There is no date, no Hijri month, no month length and
 * no "how many nights" in the content file.
 *
 * WHAT THE CONTENT FILE CARRIES: the ruling, the dua where a day has one, the
 * sources, and notes. Not `contested` — that is derived here from the sources
 * themselves, because a field a human has to remember to set is a field that
 * will be wrong. Not `surface_rules` — that is rendering instruction and lives
 * in the view next to the thing it governs.
 *
 * THE BYTES. Every source may carry `arabic`, and when it does it must be the
 * corpus row's own bytes: verifySourceArabic compares it to
 * data/hadith/<collection>.json's row `n == corpus_row` character for
 * character. It exists because three sources in the first occasions draft cited
 * a sunnah.com number against our Abd al-Baqi corpus and quoted a different
 * hadith entirely; nothing in the draft could have told anyone that, and a
 * reader would have been shown a report the citation did not name.
 */
import { EVENT_LABELS, occasionSpansForYear } from './calendar.js';

/** The three occasion keys that are a span of days rather than a day. */
export const SPAN_KEYS = Object.freeze(['dayOfDoubt', 'lastTenNights', 'sixOfShawwal']);

/**
 * The corpus row a source points at. `corpus_key` is the field the content
 * carries (the row's own `n`); `corpus_row` is accepted as the older name so a
 * file written before the rename is checked rather than silently skipped.
 */
function corpusKeyOf(source) {
  const value = source && (source.corpus_key ?? source.corpus_row);
  return value == null || value === '' ? null : String(value);
}

/** Every key content may be attached to: the calendar's own two lists. */
export function occasionKeys() {
  // A span key may also carry a label (the two that ship do), so the union is
  // deduped: one key, one entry, one name.
  return [...new Set([...Object.keys(EVENT_LABELS), ...SPAN_KEYS])];
}

export function isOccasionKey(key) {
  return typeof key === 'string' && occasionKeys().includes(key);
}

/**
 * The entry for a day, or null. A key the calendar does not produce gets null —
 * the loader's refusal at render, so a dangling entry is invisible rather than
 * shown on the wrong day.
 */
export function occasionContentFor(key, entries) {
  if (!isOccasionKey(key)) return null;
  const entry = entries && typeof entries === 'object' ? entries[key] : null;
  return entry && typeof entry === 'object' ? entry : null;
}

/**
 * The gate's side of the same rule: every key in the file must be a key the
 * calendar produces, and every entry must say something. Returns the problems
 * rather than throwing, so a test can print all of them at once.
 */
export function validateEntries(entries) {
  const problems = [];
  if (!entries || typeof entries !== 'object') return ['entries is not an object'];
  const known = new Set(occasionKeys());
  for (const [key, entry] of Object.entries(entries)) {
    if (!known.has(key)) {
      problems.push(`${key}: the calendar produces no such day or span`);
      continue;
    }
    if (!entry || typeof entry !== 'object') {
      problems.push(`${key}: entry is not an object`);
      continue;
    }
    // An entry has to SAY something. Which field it says it in depends on the
    // day: a ruling for a fast, a dua for Arafah, a fast note and a boundary for
    // a season. Requiring a ruling would have rejected the two entries that
    // carry the most content, which is the kind of rule that gets worked around.
    const said = ['ruling', 'dua', 'fast', 'boundary', 'grading'].some((field) => {
      const value = entry[field];
      if (!value) return false;
      if (typeof value === 'string') return value.trim().length > 0;
      return Boolean(value.en || value.ar || value.arabic);
    });
    if (!said) problems.push(`${key}: carries nothing a reader could read`);
    for (const source of entry.sources || []) {
      if (!source || !source.collection) problems.push(`${key}: a source with no collection`);
      else if (corpusKeyOf(source) === null && source.arabic)
        problems.push(`${key}: ${source.collection} carries arabic but names no corpus row`);
    }
  }
  return problems;
}

/**
 * Whether the sources disagree, and why. Derived, never stored: a differing
 * printed grade line between two sources for the same day is a real contest a
 * reader should see named, and the reason comes back with it so the surface can
 * say which sources differ instead of printing a badge.
 */
export function derivedContested(entry) {
  const sources = (entry && entry.sources) || [];
  const grades = sources
    .map((s) => (s && typeof s.grade_line === 'string' ? s.grade_line.trim() : ''))
    .filter(Boolean);
  const distinct = [...new Set(grades)];
  if (distinct.length > 1) {
    return { contested: true, reason: { kind: 'grade', detail: distinct } };
  }
  return { contested: false, reason: null };
}

/**
 * Every source's arabic must be the corpus row's own bytes, or absent.
 *
 * `rows` maps `${collection}|${n}` to the row's `ar` string — built from
 * data/hadith by the caller, so this function has no file access and can be
 * proved to bite in a test.
 */
export function verifySourceArabic(entry, rows) {
  const problems = [];
  for (const source of (entry && entry.sources) || []) {
    const arabic = source && typeof source.arabic === 'string' ? source.arabic.trim() : '';
    if (!arabic) continue;
    const key = `${source.collection}|${corpusKeyOf(source)}`;
    if (!Object.hasOwn(rows, key)) {
      problems.push(`${key}: no such corpus row, so the arabic cannot be checked`);
      continue;
    }
    if (rows[key] !== arabic) {
      problems.push(`${key}: the arabic is not the corpus row's bytes`);
    }
  }
  return problems;
}
