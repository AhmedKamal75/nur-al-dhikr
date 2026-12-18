/**
 * hifz.js
 * Hifz (memorization) support, v3.17. Two halves, both DOM-free:
 *
 *  1. A lightweight spaced-repetition scheduler over per-surah records.
 *     A surah is marked "memorized" once, then resurfaces for review on a
 *     growing interval (1, 3, 7, 14, 30, 60, 120 days). "Recalled well"
 *     climbs the ladder; "struggled" drops back to a 1-day interval. The
 *     records are persisted; due lists and khatma-based suggestions are
 *     computed on demand — no background timers, nothing at boot.
 *
 *  2. The memorize-mode cloze renderer for the classic reader: hide every
 *     word (tap-to-reveal blanks sized to the word's length) or hide the
 *     whole ayah (the translation stays visible as the recall prompt).
 *     Text is always escaped — corpus text is data, never markup.
 *
 * Deliberate residual: "hide-line" belongs to the Mushaf's line layout,
 * which is flowing text today — recorded in TODO.md, not silently dropped.
 */

import { escapeHTML, dateKey, addDays, isSafeKey } from '../core/utils.js';
import { digits } from '../core/i18n/plural.js';

/** Growing review intervals, in days. Index = record level. */
export const HIFZ_INTERVALS = [1, 3, 7, 14, 30, 60, 120];

/**
 * (v5.2.64) review grades, Anki-style, mapped onto the fixed ladder:
 *  - again: restart the ladder (level 0) + count a lapse;
 *  - hard:  hold the rung (same interval again), no lapse;
 *  - good:  climb one rung (the old 'easy' behavior, unchanged);
 *  - easy:  climb two rungs (capped) — the trivial-recall fast lane.
 */
export const HIFZ_GRADES = ['again', 'hard', 'good', 'easy'];

export function normalizeHifzGrade(grade) {
  return HIFZ_GRADES.includes(grade) ? grade : null;
}

/** Next level + lapse increment for a grade (pure, shared by all tracks). */
export function gradeStep(level, grade) {
  const top = HIFZ_INTERVALS.length - 1;
  const l = Math.min(top, Math.max(0, Math.floor(Number(level)) || 0));
  if (grade === 'again') return { level: 0, lapse: 1 };
  if (grade === 'hard') return { level: l, lapse: 0 };
  if (grade === 'easy') return { level: Math.min(top, l + 2), lapse: 0 };
  return { level: Math.min(top, l + 1), lapse: 0 }; // good
}

export const HIFZ_LEVELS = ['word', 'ayah'];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeHifzLevel(level) {
  return HIFZ_LEVELS.includes(level) ? level : 'word';
}

/** ISO day + N days, as an ISO day (noon-anchored to dodge DST edges). */
export function plusDays(iso, n) {
  if (!ISO_DATE.test(String(iso))) return null;
  return dateKey(addDays(new Date(`${iso}T12:00:00`), n));
}

/** Whole days between two ISO days (b - a). Non-negative on invalid input. */
export function diffDays(a, b) {
  if (!ISO_DATE.test(String(a)) || !ISO_DATE.test(String(b))) return 0;
  const ms = new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`);
  return Math.max(0, Math.round(ms / 86_400_000));
}

/**
 * Sanitize a restored/imported hifzRecords map. Only well-formed
 * {surah: record} entries survive; everything hostile is dropped.
 */
export function sanitizeHifzRecords(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (!/^\d{1,3}$/.test(k)) continue; // plain surah-number keys only
    const n = Number(k);
    if (!(n >= 1 && n <= 114)) continue;
    const r = v && typeof v === 'object' && !Array.isArray(v) ? v : null;
    if (!r) continue;
    const iso = (x) => (typeof x === 'string' && ISO_DATE.test(x) ? x : null);
    const since = iso(r.since);
    const due = iso(r.due) ?? since;
    if (!due) continue; // a record with no usable date is unusable
    out[k] = {
      level: Math.min(HIFZ_INTERVALS.length - 1, Math.max(0, Math.floor(Number(r.level)) || 0)),
      due,
      since: since ?? due,
      lastReviewed: iso(r.lastReviewed),
      reviews: Math.max(0, Math.floor(Number(r.reviews)) || 0),
      lapses: Math.max(0, Math.floor(Number(r.lapses)) || 0),
    };
  }
  return out;
}

/** Mark a surah memorized: level 0, first review due tomorrow. Re-marking
 *  deliberately restarts the ladder (a fresh memorization is a fresh ladder). */
export function markMemorized(records, surah, today = dateKey()) {
  const s = Math.floor(Number(surah));
  if (!(s >= 1 && s <= 114) || !ISO_DATE.test(String(today))) return records ?? {};
  return {
    ...(records ?? {}),
    [String(s)]: {
      level: 0,
      since: today,
      lastReviewed: today,
      due: plusDays(today, 1),
      reviews: 0,
      lapses: 0,
    },
  };
}

/** Log a review. Four grades (see gradeStep); unknown grade / unknown
 *  surah → records unchanged (pure no-op, never throws). */
export function logReview(records, surah, grade, today = dateKey()) {
  const key = String(Math.floor(Number(surah)));
  const rec = (records ?? {})[key];
  if (!rec || !ISO_DATE.test(String(today))) return records ?? {};
  if (!normalizeHifzGrade(grade)) return records;
  const step = gradeStep(rec.level, grade);
  return {
    ...records,
    [key]: {
      ...rec,
      level: step.level,
      lastReviewed: today,
      due: plusDays(today, HIFZ_INTERVALS[step.level]),
      reviews: rec.reviews + 1,
      lapses: rec.lapses + step.lapse,
    },
  };
}

/**
 * Key-agnostic twins of the surah ladder above (hadith memorization reuses
 * the SAME intervals/reviews math over "<bookId>:<n>" keys). `keyRe`
 * guards the key shape — anything else is a pure no-op, never stored.
 */
const MEM_KEY_RES = {
  hadith: /^[A-Za-z0-9_-]{1,40}:\d{1,6}$/,
  // Dhikr library item ids (bundled `adh-mor-001` style + user-added slugs).
  item: /^[A-Za-z0-9_-]{1,64}$/,
};

function memRecordShape(r) {
  const iso = (x) => (typeof x === 'string' && ISO_DATE.test(x) ? x : null);
  const since = iso(r.since);
  const due = iso(r.due) ?? since;
  if (!due) return null;
  return {
    level: Math.min(HIFZ_INTERVALS.length - 1, Math.max(0, Math.floor(Number(r.level)) || 0)),
    due,
    since: since ?? due,
    lastReviewed: iso(r.lastReviewed),
    reviews: Math.max(0, Math.floor(Number(r.reviews)) || 0),
    lapses: Math.max(0, Math.floor(Number(r.lapses)) || 0),
  };
}

export function sanitizeMemRecords(raw, kind = 'hadith') {
  const re = MEM_KEY_RES[kind];
  const out = {};
  if (!re || !raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (Object.keys(out).length >= 2000) break;
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    if (!re.test(k) || !isSafeKey(String(k).split(':')[0])) continue;
    const r = v && typeof v === 'object' && !Array.isArray(v) ? v : null;
    if (!r) continue;
    const shaped = memRecordShape(r);
    if (shaped) out[k] = shaped;
  }
  return out;
}

export function markMemorizedKey(records, key, kind = 'hadith', today = dateKey()) {
  const re = MEM_KEY_RES[kind];
  // (S3) the regex alone still matches `__proto__:1` — the book half must
  // also pass isSafeKey before the key ever reaches a map assignment.
  if (
    !re ||
    typeof key !== 'string' ||
    !re.test(key) ||
    !isSafeKey(key.split(':')[0]) ||
    !ISO_DATE.test(String(today))
  )
    return records ?? {};
  return {
    ...(records ?? {}),
    [key]: {
      level: 0,
      since: today,
      lastReviewed: today,
      due: plusDays(today, 1),
      reviews: 0,
      lapses: 0,
    },
  };
}

export function logReviewKey(records, key, grade, today = dateKey()) {
  const rec = (records ?? {})[typeof key === 'string' ? key : ''];
  if (!rec || !ISO_DATE.test(String(today))) return records ?? {};
  if (!normalizeHifzGrade(grade)) return records;
  const step = gradeStep(rec.level, grade);
  return {
    ...records,
    [key]: {
      ...rec,
      level: step.level,
      lastReviewed: today,
      due: plusDays(today, HIFZ_INTERVALS[step.level]),
      reviews: rec.reviews + 1,
      lapses: rec.lapses + step.lapse,
    },
  };
}

/** Records due on/before `today` (any key kind), oldest due first. */
export function dueMemRecords(records, today = dateKey()) {
  return Object.entries(records ?? {})
    .filter(([, r]) => r && typeof r === 'object' && !Array.isArray(r) && r.due <= today)
    .map(([k, r]) => ({ key: k, level: r.level, due: r.due, overdue: diffDays(r.due, today) }))
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
}

/* ------------------------------------------------------------------ */
/* Ayah-level track (v5.2.64): per-ayah SRS beside the surah ladder.  */
/* Keys are "surah:ayah" ("2:255"). Ayah ranges cap at 286 (Al-Baqarah, */
/* the longest surah) — deeper validation belongs to quran-meta, which  */
/* this pure module never imports. Lapses double as the mistake signal */
/* for the heatmap: no new fields, no second progress system.          */
/* ------------------------------------------------------------------ */

/** "s:a" with 1..114 / 1..286 ranges, or null. */
export function normalizeAyahKey(surah, ayah) {
  const s = Math.floor(Number(surah));
  const a = Math.floor(Number(ayah));
  if (
    !Number.isFinite(s) ||
    !Number.isFinite(a) ||
    !(s >= 1 && s <= 114) ||
    !(a >= 1 && a <= 286)
  ) {
    return null;
  }
  return `${s}:${a}`;
}

/** Mark one ayah memorized (level 0, due tomorrow). Re-marking restarts. */
export function markAyahMemorized(records, surah, ayah, today = dateKey()) {
  const key = normalizeAyahKey(surah, ayah);
  if (!key || !ISO_DATE.test(String(today))) return records ?? {};
  return {
    ...(records ?? {}),
    [key]: {
      level: 0,
      since: today,
      lastReviewed: today,
      due: plusDays(today, 1),
      reviews: 0,
      lapses: 0,
    },
  };
}

/** Log an ayah review (four grades, shared step math). Unknown ayah or
 *  grade → records unchanged (pure no-op, never throws). */
export function logAyahReview(records, surah, ayah, grade, today = dateKey()) {
  const key = normalizeAyahKey(surah, ayah);
  const rec = key ? (records ?? {})[key] : null;
  if (!rec || !ISO_DATE.test(String(today))) return records ?? {};
  if (!normalizeHifzGrade(grade)) return records;
  const step = gradeStep(rec.level, grade);
  return {
    ...records,
    [key]: {
      ...rec,
      level: step.level,
      lastReviewed: today,
      due: plusDays(today, HIFZ_INTERVALS[step.level]),
      reviews: rec.reviews + 1,
      lapses: rec.lapses + step.lapse,
    },
  };
}

/** Sanitize a restored/imported ayah-records map (same shape as surahs). */
export function sanitizeAyahRecords(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (typeof k !== 'string' || k === '__proto__' || k === 'constructor' || k === 'prototype') {
      continue;
    }
    const [s, a] = k.split(':');
    if (normalizeAyahKey(s, a) !== k) continue;
    const r = v && typeof v === 'object' && !Array.isArray(v) ? v : null;
    if (!r) continue;
    const iso = (x) => (typeof x === 'string' && ISO_DATE.test(x) ? x : null);
    const since = iso(r.since);
    const due = iso(r.due) ?? since;
    if (!due) continue;
    out[k] = {
      level: Math.min(HIFZ_INTERVALS.length - 1, Math.max(0, Math.floor(Number(r.level)) || 0)),
      due,
      since: since ?? due,
      lastReviewed: iso(r.lastReviewed),
      reviews: Math.max(0, Math.floor(Number(r.reviews)) || 0),
      lapses: Math.max(0, Math.floor(Number(r.lapses)) || 0),
    };
  }
  if (Object.keys(out).length > 6236) {
    // More records than ayahs exist — keep the most recently reviewed.
    const keys = Object.keys(out).sort((x, y) =>
      String(out[y].lastReviewed || '') < String(out[x].lastReviewed || '') ? -1 : 1
    );
    for (const drop of keys.slice(6236)) delete out[drop];
  }
  return out;
}

/** Ayahs due on/before `today`, oldest due first (mushaf order on ties). */
export function dueAyahs(records, today = dateKey()) {
  return Object.entries(records ?? {})
    .filter(([, r]) => r && typeof r === 'object' && !Array.isArray(r) && r.due <= today)
    .map(([k, r]) => {
      const [s, a] = String(k).split(':').map(Number);
      return {
        key: k,
        surah: s,
        ayah: a,
        level: r.level,
        due: r.due,
        overdue: diffDays(r.due, today),
      };
    })
    .sort((x, y) =>
      x.due < y.due ? -1 : x.due > y.due ? 1 : x.surah - y.surah || x.ayah - y.ayah
    );
}

/**
 * Mistake heat per ayah of one surah: { [ayah]: lapses }, seeded 0 for
 * 1..ayahCount so the strip renders every cell. Cap counts at 99 (display
 * honesty — heat buckets saturate long before that anyway).
 */
export function ayahMistakes(records, surah, ayahCount) {
  const s = Math.floor(Number(surah));
  const n = Math.floor(Number(ayahCount));
  const out = {};
  if (!(s >= 1 && s <= 114) || !(n >= 1)) return out;
  for (let a = 1; a <= n; a += 1) out[a] = 0;
  const map = records && typeof records === 'object' && !Array.isArray(records) ? records : {};
  for (const [k, r] of Object.entries(map)) {
    const [ks, ka] = String(k).split(':').map(Number);
    if (ks !== s || !Number.isInteger(ka) || ka < 1 || ka > n) continue;
    const lapses = Math.floor(Number(r?.lapses)) || 0;
    if (lapses > 0) out[ka] = Math.min(99, lapses);
  }
  return out;
}

/** Surahs due for review on/before `today`, oldest due first. Defensive
 *  against raw/hostile maps — a garbage entry degrades to "not due". */
export function dueSurahs(records, today = dateKey()) {
  return Object.entries(records ?? {})
    .filter(([, r]) => r && typeof r === 'object' && !Array.isArray(r) && r.due <= today)
    .map(([k, r]) => ({
      surah: Number(k),
      level: r.level,
      due: r.due,
      overdue: diffDays(r.due, today),
    }))
    .sort((a, b) => a.due - b.due || a.surah - b.surah);
}

export function countMemorized(records) {
  return Object.keys(records ?? {}).length;
}

/**
 * (v5.2.75, UP-05) the global "due today" digest: due surah tracks +
 * due ayah tracks, counted (not listed) for the Statistics row. Pure
 * over the two record maps; DST-safe via the shared ISO-day math.
 */
export function dueCounts(hifzRecords, hifzAyahRecords, today = dateKey()) {
  return {
    surahs: dueSurahs(hifzRecords, today).length,
    ayahs: dueAyahs(hifzAyahRecords, today).length,
  };
}

/** Mushaf page range covering a whole surah, from the ayah→page index. */
export function surahPageRange(ayahPages, surah, ayahCount) {
  if (!ayahPages || typeof ayahPages !== 'object') return null;
  const s = Math.floor(Number(surah));
  const n = Math.floor(Number(ayahCount));
  if (!(s >= 1 && s <= 114) || !(n >= 1)) return null;
  let lo = null;
  let hi = null;
  for (let a = 1; a <= n; a++) {
    const p = ayahPages[`${s}:${a}`];
    if (!Number.isInteger(p) || p < 1 || p > 604) continue;
    lo = lo == null ? p : Math.min(lo, p);
    hi = hi == null ? p : Math.max(hi, p);
  }
  return lo == null ? null : [lo, hi];
}

/**
 * Khatma-reuse hook: surahs the person has fully READ (every page in their
 * range sits in mushafPagesRead) but not yet marked memorized — the natural
 * "ready to memorize" suggestions, computed from existing progress data.
 */
export function suggestFromKhatma(records, pagesRead, ayahPages, surahMetaList, limit = 3) {
  const read = pagesRead && typeof pagesRead === 'object' ? pagesRead : {};
  const metas = Array.isArray(surahMetaList) ? surahMetaList : [];
  const out = [];
  for (const meta of metas) {
    const s = Math.floor(Number(meta?.number));
    if (!(s >= 1 && s <= 114)) continue;
    if ((records ?? {})[String(s)]) continue; // already memorized
    const range = surahPageRange(ayahPages, s, meta?.ayahCount);
    if (!range) continue;
    const [lo, hi] = range;
    let fullyRead = true;
    for (let p = lo; p <= hi; p++) {
      if (!read[String(p)]) {
        fullyRead = false;
        break;
      }
    }
    if (fullyRead) {
      out.push({ surah: s, startPage: lo, endPage: hi });
      if (out.length >= limit) break;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Memorize-mode cloze rendering                                       */
/* ------------------------------------------------------------------ */

export function clozeWords(text) {
  return String(text ?? '')
    .split(/\s+/)
    .filter(Boolean);
}

export const HIFZ_TESTS = ['firstword', 'mcq'];

export function normalizeHifzTest(test) {
  return HIFZ_TESTS.includes(test) ? test : null;
}

/**
 * Translation-matching MCQ: the given ayah's translation plus up to 3
 * distractors from sibling ayahs, shuffled. `rng` injectable for tests.
 * Returns [{ ayah, text }] (fewer when the surah is tiny) — never empty
 * when the target ayah exists in `ayahs`.
 */
export function buildMcqOptions(ayahs, ayahNumber, { count = 4, rng = Math.random } = {}) {
  const list = Array.isArray(ayahs) ? ayahs : [];
  const target = list.find((a) => Number(a?.number) === Number(ayahNumber));
  if (!target || typeof target.translation !== 'string') return [];
  const rand = typeof rng === 'function' ? rng : Math.random;
  const others = list.filter((a) => Number(a?.number) !== Number(ayahNumber));
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [others[i], others[j]] = [others[j], others[i]];
  }
  const picked = others.slice(0, Math.max(0, count - 1));
  const options = [
    { ayah: Number(target.number), text: target.translation },
    ...picked.map((a) => ({ ayah: Number(a.number), text: a.translation })),
  ];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}

/**
 * Render one ayah for memorize mode. `revealed` mirrors the session slice:
 * { all: boolean, words: { [index]: true } } | undefined. Whole-ayah level
 * with the ayah still hidden renders a single reveal button (the word count
 * is the only hint); word level renders per-word blanks sized to the word
 * via `--hifz-w` so the page keeps its shape while the letters wait.
 * `labels.reveal` is a pre-localized aria label supplied by the caller; the
 * word-count hint is the one number this function renders itself, so `lang`
 * comes in for it (v5.17.303).
 */
export function clozeAyahHTML({ text, level, ayah, revealed, labels, lang }) {
  const n = Math.floor(Number(ayah));
  const safeAyah = Number.isFinite(n) && n >= 1 ? n : 0;
  const words = clozeWords(text);
  const revealLabel = escapeHTML(labels?.reveal ?? 'reveal');

  if (normalizeHifzLevel(level) === 'ayah') {
    if (revealed?.all) {
      return words.map((w) => escapeHTML(w)).join(' ');
    }
    return `<button type="button" class="hifz-ayah-blank" data-action="hifz-reveal" data-ayah="${safeAyah}" aria-label="${revealLabel}">
      <span class="hifz-ayah-blank__dots" aria-hidden="true">\u2022 \u2022 \u2022</span>
      <span class="hifz-ayah-blank__hint" dir="ltr">${digits(words.length, lang)}</span>
    </button>`;
  }

  // word level — a revealed whole ayah shows everything; otherwise only
  // individually revealed words show.
  return words
    .map((w, i) => {
      if (revealed?.all || revealed?.words?.[i]) {
        return `<span class="hifz-word">${escapeHTML(w)}</span>`;
      }
      return `<button type="button" class="hifz-word-blank" style="--hifz-w:${Math.max(2, w.length)}ch" data-action="hifz-reveal" data-ayah="${safeAyah}" data-word="${i}" aria-label="${revealLabel}"></button>`;
    })
    .join(' ');
}
