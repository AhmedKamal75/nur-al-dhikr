/**
 * domain/whatsNew.js — (v5.17.224, C40) the reader-facing release notes,
 * parsed from docs/RELEASES.md. Pure: text in, entries out. The generator
 * (scripts/whats-new.mjs) writes data/whats-new.json from this, so the
 * in-app list cannot drift from the notes that are already written.
 *
 * Entry shape in RELEASES.md (newest first):
 *   ## v5.17.224 - Title
 *   - English note, one or more sentences.
 *   Arabic: one-line Arabic summary   (optional; from v5.17.224 on)
 *   Date: 2026-12-05                  (optional)
 * Older entries have neither line; the app then shows the English and says
 * so. Nothing is ever machine-translated.
 */

export const WHATS_NEW_COUNT = 5;
const MAX_SUMMARY_CHARS = 280;
const SHORT_FIRST_SENTENCE = 90;

const HEADING_RE = /^## v(\d+\.\d+\.\d+) - (.+?)\s*$/;
const ARABIC_RE = /^\s*Arabic:\s*(.+?)\s*$/;
const DATE_RE = /^\s*Date:\s*(\d{4}-\d{2}-\d{2})\s*$/;

/** Split into sentences at . ! ? followed by space and a capital/quote/paren. */
function sentences(text) {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z"“'‘(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * The first sentence, plus the second when the first is short. Capped so a
 * long note never fills the list; the cut lands on a word and gets an
 * ellipsis. Never the whole note.
 */
export function firstSentences(text) {
  const flat = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!flat) return '';
  const parts = sentences(flat);
  let out = parts[0] || '';
  if (out.length < SHORT_FIRST_SENTENCE && parts[1]) out = `${out} ${parts[1]}`;
  if (out.length > MAX_SUMMARY_CHARS) {
    const cut = out.slice(0, MAX_SUMMARY_CHARS - 1);
    out = `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : cut.length).trimEnd()}…`;
  }
  return out;
}

/** Newest-first entries from RELEASES.md text: { version, title, date, en, ar }. */
export function parseReleases(markdown, limit = WHATS_NEW_COUNT) {
  const lines = String(markdown || '').split(/\r?\n/);
  const entries = [];
  let cur = null;
  const finish = () => {
    if (!cur) return;
    const body = cur.bullets
      .join(' ')
      .replace(/`/g, '')
      .replace(/\*\*(.+?)\*\*/g, '$1');
    entries.push({
      version: cur.version,
      title: cur.title,
      date: cur.date,
      en: firstSentences(body),
      ar: cur.ar,
    });
  };
  for (const raw of lines) {
    const heading = HEADING_RE.exec(raw);
    if (heading) {
      finish();
      if (entries.length >= limit) return entries;
      cur = { version: heading[1], title: heading[2], date: null, ar: null, bullets: [] };
      continue;
    }
    if (!cur) continue;
    if (/^## /.test(raw)) {
      finish();
      cur = null;
      continue;
    }
    const ar = ARABIC_RE.exec(raw);
    if (ar) {
      cur.ar = ar[1];
      continue;
    }
    const date = DATE_RE.exec(raw);
    if (date) {
      cur.date = date[1];
      continue;
    }
    // The note: the first bullet only (later bullets are detail, never shown).
    const bullet = /^- (.+)$/.exec(raw);
    if (bullet && cur.bullets.length === 0) cur.bullets.push(bullet[1]);
  }
  finish();
  return entries.slice(0, limit);
}

/** The JSON document the generator writes and the app reads. */
export function buildWhatsNew(markdown, limit = WHATS_NEW_COUNT) {
  return { source: 'docs/RELEASES.md', releases: parseReleases(markdown, limit) };
}

/** Keep only well-formed rows from a loaded document (bundled, but be strict). */
export function cleanWhatsNew(raw) {
  const list = Array.isArray(raw?.releases) ? raw.releases : [];
  return list
    .filter((r) => r && typeof r.version === 'string' && /^\d+\.\d+\.\d+$/.test(r.version))
    .slice(0, WHATS_NEW_COUNT)
    .map((r) => ({
      version: r.version,
      title: typeof r.title === 'string' ? r.title : '',
      date: typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : null,
      en: typeof r.en === 'string' ? r.en : '',
      ar: typeof r.ar === 'string' && r.ar ? r.ar : null,
    }));
}

/**
 * What the About list shows for one entry in one language. In Arabic, the
 * Arabic line when the entry has one; otherwise the English, flagged so the
 * view can say once that older notes are in English for now.
 */
export function entryForLang(entry, lang) {
  if (lang === 'ar' && entry.ar) return { text: entry.ar, english: false, title: '' };
  return { text: entry.en, english: lang === 'ar', title: entry.title };
}
