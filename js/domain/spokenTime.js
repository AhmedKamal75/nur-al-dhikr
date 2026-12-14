/**
 * domain/spokenTime.js — (C67) the elapsed time a seek slider says out loud.
 *
 * A range input announces its raw value, so a seek slider at 42% reads "42"
 * to a screen reader. This module turns a position in seconds into the same
 * fact in words, in both languages, and returns null when the duration is not
 * known: an unknown total must produce no value text at all rather than a
 * stale time or an invented "0:00".
 *
 * Digits stay Western in both languages, because the visible clocks beside
 * this slider come from formatCountdown (domain/ramadan.js), which is Western
 * in both. A spoken value that disagreed with the printed one would be worse
 * than no value at all.
 */

const EN = {
  units: [
    ['hour', 'hours'],
    ['minute', 'minutes'],
    ['second', 'seconds'],
  ],
  join: ' ',
  one: (word) => `1 ${word}`,
  many: (n, word) => `${n} ${word}`,
};

const AR = {
  // Arabic counts in three shapes, not two: a dual, a 3-10 plural, and the
  // 11-and-above singular that follows a counted noun.
  one: ['ساعة واحدة', 'دقيقة واحدة', 'ثانية واحدة'],
  two: ['ساعتان', 'دقيقتان', 'ثانيتان'],
  few: ['ساعات', 'دقائق', 'ثوانٍ'],
  many: ['ساعة', 'دقيقة', 'ثانية'],
  join: ' و',
};

const parts = (totalSeconds) => {
  const s = Math.max(0, Math.floor(totalSeconds));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
};

function arabicUnit(n, idx) {
  if (n === 1) return AR.one[idx];
  if (n === 2) return AR.two[idx];
  if (n >= 3 && n <= 10) return `${n} ${AR.few[idx]}`;
  return `${n} ${AR.many[idx]}`;
}

function englishUnit(n, idx) {
  const [one, many] = EN.units[idx];
  return n === 1 ? EN.one(one) : EN.many(n, many);
}

/**
 * Seconds as a spoken elapsed time, or null when it cannot be spoken.
 * `seconds` may be fractional; it is floored, like the visible clock.
 */
export function spokenTime(seconds, lang = 'en') {
  // null and undefined are "no time", not zero: Number(null) is 0, and a
  // slider that announced "0 seconds" for a missing value would be inventing
  // a fact rather than staying quiet.
  if (seconds === null || seconds === undefined || seconds === '') return null;
  const n = Number(seconds);
  if (!Number.isFinite(n) || n < 0) return null;
  const [h, m, s] = parts(n);
  if (lang === 'ar') {
    const spoken = [];
    if (h) spoken.push(arabicUnit(h, 0));
    if (m) spoken.push(arabicUnit(m, 1));
    // The seconds are spoken when they are the only unit, or when they follow
    // minutes. "ساعتان" alone is a complete answer; "ساعتان و0 ثانية" is not.
    if (s || (!h && !m)) spoken.push(arabicUnit(s, 2));
    return spoken.join(AR.join);
  }
  const spoken = [];
  if (h) spoken.push(englishUnit(h, 0));
  if (m) spoken.push(englishUnit(m, 1));
  if (s || (!h && !m)) spoken.push(englishUnit(s, 2));
  return spoken.join(EN.join);
}

/**
 * The aria-valuetext for a seek slider at `currentTime` out of `duration`,
 * or null when the duration is unknown, zero or non-finite — the three cases
 * where a slider must say nothing rather than something untrue.
 */
export function seekValueText(currentTime, duration, lang = 'en') {
  const dur = Number(duration);
  const cur = Number(currentTime);
  if (!Number.isFinite(dur) || dur <= 0) return null;
  if (!Number.isFinite(cur) || cur < 0) return null;
  return spokenTime(Math.min(cur, dur), lang);
}
