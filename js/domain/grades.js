/**
 * domain/grades.js — (DATA-01) honest grade presentation.
 *
 * Content carries `grade` values from a closed vocabulary (GRADES in
 * core/config/views.js). 22 records are explicitly `Unknown` (20 du'as, one
 * daily-sunnah entry, one reflection) and no record carries an empty grade. The UI must never
 * render a specific grading claim where the source is absent, and must
 * never echo a malformed/raw string as if it were a scholarly verdict.
 *
 * Four states, one contract:
 *   valid     — canonical grade (case-insensitive match) → authoritative chip
 *   unknown   — explicit `Unknown` → the absence chip (No grade given/بدون حكم)
 *   missing   — null/undefined/'' → no chip at all
 *   malformed — anything else → no chip at all (never echo raw text)
 */
import { GRADE_LABELS } from '../core/config.js';
import { escapeHTML, pickLocale } from '../core/utils.js';

const CANONICAL = Object.keys(GRADE_LABELS);
const BY_LOWER = new Map(CANONICAL.map((c) => [c.toLowerCase(), c]));

/** Canonical grade name, or null when there is nothing source-backed to show. */
export function normalizeGrade(grade) {
  if (typeof grade !== 'string') return null;
  const t = grade.trim();
  if (!t) return null;
  return BY_LOWER.get(t.toLowerCase()) || null;
}

/** One of 'valid' | 'unknown' | 'missing' | 'malformed'. Exported for tests/audits. */
export function gradeStateOf(grade) {
  if (grade == null || (typeof grade === 'string' && grade.trim() === '')) return 'missing';
  const c = normalizeGrade(grade);
  if (!c) return 'malformed';
  return c === 'Unknown' ? 'unknown' : 'valid';
}

/**
 * Honest grade chip HTML. Returns '' unless the record carries a
 * source-backed grading value. `Unknown` renders the intentionally
 * absence chip, "No grade given"; malformed values render nothing. The words
 * describe our record, not the narration: a card with no grade is not a du'a
 * in doubt, and the earlier wording ("Unverified") said otherwise.
 *
 * (v5.17.53, merged-plan item 6) the Unknown chip rides the ONE missing-data
 * pattern via the shared hook classes (dashed warm-gray, calm). Its words
 * stay GRADE_LABELS.Unknown — the mirror of `missingData.grade-unknown`,
 * named here per rule 6 (a static pin names the source it mirrors).
 */
export function gradeChipHTML(grade, lang = 'en') {
  const canonical = normalizeGrade(grade);
  if (!canonical) return '';
  const label = pickLocale(GRADE_LABELS[canonical], lang);
  const uncertain =
    canonical === 'Unknown' ? ' chip--grade-unknown missing-data missing-data--grade-unknown' : '';
  return `<span class="chip chip--grade chip--grade-${escapeHTML(canonical.toLowerCase())}${uncertain}">${escapeHTML(label)}</span>`;
}
