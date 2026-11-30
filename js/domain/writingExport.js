/**
 * domain/writingExport.js — (v5.17.194, C26) "Export my writing": one plain
 * text file holding everything the person has written themselves, so their
 * words are theirs to keep outside the app:
 *
 *   - journal duas (with the answered mark)
 *   - weekly reflections
 *   - ayah notes      (surah name + ayah number)
 *   - hadith notes    (book + hadith number)
 *   - calendar notes  (dates)
 *
 * Pure: state in, { text, counts, empty } out. No DOM, no fetch, no storage.
 * Only the person's own words are exported. No Qur'an text, no hadith text,
 * nothing from the corpus. Names for surahs/books come from already-loaded
 * metadata and degrade to the bare reference when it is not loaded (offline
 * honesty, no fetch gate). The JSON backup is a separate path, untouched.
 */
import { localDayKey } from './duaJournal.js';

const HEADINGS = {
  en: {
    title: 'Nur al-Dhikr \u2014 My writing',
    duas: 'My duas',
    reflections: 'Reflections',
    ayah: 'Notes on ayahs',
    hadith: 'Notes on hadiths',
    calendar: 'Calendar notes',
    surah: 'Surah',
    ayahWord: 'ayah',
    comma: ', ',
    hadithNo: 'Hadith',
  },
  ar: {
    title:
      '\u0646\u0648\u0631 \u0627\u0644\u0630\u0643\u0631 \u2014 \u0645\u0627 \u0643\u062a\u0628\u062a\u0647',
    duas: '\u0623\u062f\u0639\u064a\u062a\u064a',
    reflections: '\u062a\u0623\u0645\u0644\u0627\u062a',
    ayah: '\u0645\u0644\u0627\u062d\u0638\u0627\u062a \u0639\u0644\u0649 \u0627\u0644\u0622\u064a\u0627\u062a',
    hadith:
      '\u0645\u0644\u0627\u062d\u0638\u0627\u062a \u0639\u0644\u0649 \u0627\u0644\u0623\u062d\u0627\u062f\u064a\u062b',
    calendar:
      '\u0645\u0644\u0627\u062d\u0638\u0627\u062a \u0627\u0644\u062a\u0642\u0648\u064a\u0645',
    surah: '\u0633\u0648\u0631\u0629',
    ayahWord: '\u0622\u064a\u0629',
    comma: '\u060c ',
    hadithNo: '\u062d\u062f\u064a\u062b',
  },
};

const isText = (v) => typeof v === 'string' && v.trim().length > 0;

function localized(obj, lang) {
  if (!obj) return '';
  if (typeof obj === 'string') return obj;
  return String(obj[lang] || obj.en || obj.ar || '');
}

/** "Al-Baqarah 2:255" when the surah name is known, else "Surah 2, ayah 255". */
function ayahLabel(state, surah, ayah, lang, h) {
  const meta = state?.quran?.meta?.surahs?.find((s) => s.number === surah);
  const name = meta
    ? lang === 'ar'
      ? meta.nameAr || meta.nameTransliteration || meta.nameEn
      : meta.nameTransliteration || meta.nameEn || meta.nameAr
    : '';
  return name ? `${name} ${surah}:${ayah}` : `${h.surah} ${surah}${h.comma}${h.ayahWord} ${ayah}`;
}

function bookLabel(state, bookId, lang) {
  const book = (state?.hadith?.index?.books || []).find((b) => b.id === bookId);
  return localized(book?.name, lang) || bookId;
}

/** Stable oldest-first by timestamp (missing ts keeps its place at the start). */
function oldestFirst(list) {
  return list
    .map((e, i) => [e, i])
    .sort((x, y) => (Number(x[0].ts) || 0) - (Number(y[0].ts) || 0) || y[1] - x[1])
    .map((x) => x[0]);
}

/** Ayah notes in corpus order: [{ surah, ayah, text }]. Bad keys are dropped. */
function ayahRows(notes) {
  const rows = [];
  for (const k of Object.keys(notes || {})) {
    const m = /^(\d{1,3}):(\d{1,3})$/.exec(k);
    if (!m || !isText(notes[k])) continue;
    const surah = Number(m[1]);
    const ayah = Number(m[2]);
    if (!(surah >= 1 && surah <= 114 && ayah >= 1 && ayah <= 286)) continue;
    rows.push({ surah, ayah, text: notes[k].trim() });
  }
  return rows.sort((a, b) => a.surah - b.surah || a.ayah - b.ayah);
}

/** Hadith notes grouped by book then number: [{ bookId, n, text }]. */
function hadithRows(notes) {
  const rows = [];
  for (const k of Object.keys(notes || {})) {
    const m = /^([A-Za-z0-9_-]{1,40}):(\d{1,6})$/.exec(k);
    if (!m || !isText(notes[k])) continue;
    rows.push({ bookId: m[1], n: Number(m[2]), text: notes[k].trim() });
  }
  return rows.sort((a, b) => (a.bookId < b.bookId ? -1 : a.bookId > b.bookId ? 1 : a.n - b.n));
}

function calendarRows(notes) {
  const rows = [];
  for (const n of Array.isArray(notes) ? notes : []) {
    if (!n || typeof n !== 'object') continue;
    const title = isText(n.title) ? n.title.trim() : '';
    const body = isText(n.body) ? n.body.trim() : '';
    if (!title && !body) continue;
    rows.push({
      start: typeof n.startDate === 'string' ? n.startDate : '',
      end: n.recurrence === 'range' && typeof n.endDate === 'string' ? n.endDate : '',
      title,
      body,
    });
  }
  return rows.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
}

/**
 * Build the export. `empty` is true when there is nothing the person wrote,
 * in which case the caller says so instead of downloading a header-only file.
 */
export function buildWritingExport(state, lang = 'en') {
  const h = HEADINGS[lang] || HEADINGS.en;
  // Oldest first, like the notes sections (the journal itself shows newest
  // first; a file read top to bottom reads best in the order it was written).
  const duas = oldestFirst((state?.duaJournal || []).filter((d) => d && isText(d.text)));
  const reflections = oldestFirst((state?.reflections || []).filter((r) => r && isText(r.text)));
  const ayahs = ayahRows(state?.ayahNotes);
  const hadiths = hadithRows(state?.hadithNotes);
  const cal = calendarRows(state?.calendarNotes);
  const counts = {
    duas: duas.length,
    reflections: reflections.length,
    ayahNotes: ayahs.length,
    hadithNotes: hadiths.length,
    calendarNotes: cal.length,
  };
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (!total) return { text: '', counts, empty: true };

  const lines = [h.title, ''];
  if (duas.length) {
    lines.push(`== ${h.duas} ==`, '');
    for (const d of duas) {
      const when = d.date || localDayKey(d.ts);
      // An entry with no usable date omits the date line instead of "[]".
      const head = when ? `[${when}]${d.answered ? ' \u2713' : ''}` : d.answered ? '\u2713' : '';
      if (head) lines.push(head);
      lines.push(d.text.trim(), '');
    }
  }
  if (reflections.length) {
    lines.push(`== ${h.reflections} ==`, '');
    for (const r of reflections) {
      const when = r.date || localDayKey(r.ts);
      if (when) lines.push(`[${when}]`);
      lines.push(r.text.trim(), '');
    }
  }
  if (ayahs.length) {
    lines.push(`== ${h.ayah} ==`, '');
    for (const a of ayahs) {
      lines.push(ayahLabel(state, a.surah, a.ayah, lang, h));
      lines.push(a.text, '');
    }
  }
  if (hadiths.length) {
    lines.push(`== ${h.hadith} ==`, '');
    for (const n of hadiths) {
      lines.push(`${bookLabel(state, n.bookId, lang)} \u2014 ${h.hadithNo} ${n.n}`);
      lines.push(n.text, '');
    }
  }
  if (cal.length) {
    lines.push(`== ${h.calendar} ==`, '');
    for (const c of cal) {
      const date = c.start ? (c.end ? `${c.start} \u2192 ${c.end}` : c.start) : '';
      const head = [date && `[${date}]`, c.title].filter(Boolean).join(' ');
      if (head) lines.push(head);
      if (c.body) lines.push(c.body);
      lines.push('');
    }
  }
  return { text: lines.join('\n').replace(/\n+$/, '\n'), counts, empty: false };
}
