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
const ARABIC_TITLE_RE = /^\s*Arabic title:\s*(.*)$/;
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
 * long note never fills the list; the cut lands on a word. Never the whole
 * note.
 *
 * (v5.17.228) Anything left out is MARKED with an ellipsis. This used to cut
 * silently, and the cost was real: v5.17.227's English note dropped the
 * sentence that said the bug was fixed, so the in-app text described only the
 * fault and read as if it were still there, while the Arabic said both. A
 * note that stops mid-story without a mark is read as the whole note.
 */
export function firstSentences(text) {
  const flat = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!flat) return '';
  const parts = sentences(flat);
  let out = parts[0] || '';
  let shown = 1;
  let truncated = false;
  if (out.length < SHORT_FIRST_SENTENCE && parts[1]) {
    out = `${out} ${parts[1]}`;
    shown = 2;
  }
  if (out.length > MAX_SUMMARY_CHARS) {
    const cut = out.slice(0, MAX_SUMMARY_CHARS - 1);
    out = cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : cut.length).trimEnd();
    truncated = true;
  }
  if ((truncated || shown < parts.length) && !out.endsWith('…')) {
    // A mark glued to a full stop reads as a typo at 12px ("a copy.…"), so a
    // note that ends on a sentence stop keeps a space before the ellipsis.
    // (v5.17.228) It is a NO-BREAK space: at 388px a regular space let the
    // mark wrap onto a line of its own, which is the orphan this PR exists to
    // remove - a stray "…" alone under the paragraph reads as a defect. A
    // sweep of 300-430px in 2px steps found orphans at 300-310, 312, 334-336,
    // 348-354, 388 and 430 with U+0020, and none with U+00A0.
    out = /[.!?]$/.test(out) ? `${out}\u00a0…` : `${out}…`;
  }
  return out;
}

/** Newest-first entries from RELEASES.md, including the whole note body. */
function parseEntries(markdown, limit) {
  const lines = String(markdown || '').split(/\r?\n/);
  const entries = [];
  let cur = null;
  const clean = (text) =>
    String(text || '')
      .replace(/`/g, '')
      .replace(/\*\*(.+?)\*\*/g, '$1');
  const finish = () => {
    if (!cur) return;
    // (2026-12-31, Main) A RELEASE THAT CHANGED NOTHING A READER SEES PRODUCES NO CARD. A release
    // commit carries machinery as often as it carries a feature, and every heading in
    // docs/RELEASES.md became a row the app shows - so a bookkeeping release produced a card telling
    // him nothing had changed, which is worse than silence: it teaches him that opening the card is
    // not worth a tap. The note stays in the file, where the record belongs and where the version
    // guard can find it; it simply has nothing to say to a reader, and an entry with nothing in it
    // is already visibly an entry with nothing in it. Absence, not a marker: a marker is a thing
    // someone has to remember to write and a check has to be taught to read.
    if (!cur.bullets.length) return;
    // (B168) The in-app entry still carries the first bullet and one Arabic
    // line, but the entry now also carries the WHOLE block. The audit compares
    // the generated entry against these, because a check that reads the same
    // first-bullet-only parse that produced the entry can only ever agree with
    // itself: a second bullet or a second Arabic line was invisible to it and
    // could go missing without a word.
    const body = clean(cur.bullets[0]);
    const fullBody = clean(cur.bullets.join(' '));
    entries.push({
      version: cur.version,
      title: cur.title,
      titleAr: cur.titleAr,
      date: cur.date,
      // (v5.17.370) THE ENGLISH IS THE WHOLE BULLET. It used to be
      // firstSentences(body) - the first sentence, plus a second when the first
      // was short, capped at 280 and closed with a no-break space and an
      // ellipsis - so every one of the five entries the list can show was cut
      // in English while the Arabic line was stored whole: an English reader got
      // half a sentence, an Arabic reader got the thought. The sentence cut is
      // gone. What remains is the one rule this file has always had: the app
      // shows the first bullet, and when the note carries more than one the mark
      // says so rather than the text stopping without a sign.
      en: cur.bullets.length > 1 ? `${body}\u00a0\u2026` : body,
      ar: cur.ar,
      body,
      fullBody,
      fullAr: clean(cur.arLines.join(' ')),
      bulletCount: cur.bullets.length,
      arabicCount: cur.arLines.length,
    });
  };
  for (const raw of lines) {
    const heading = HEADING_RE.exec(raw);
    if (heading) {
      finish();
      if (entries.length >= limit) return entries;
      cur = {
        version: heading[1],
        title: heading[2],
        titleAr: null,
        date: null,
        ar: null,
        bullets: [],
        arLines: [],
      };
      continue;
    }
    if (!cur) continue;
    if (/^## /.test(raw)) {
      finish();
      cur = null;
      continue;
    }
    // (v5.17.327, C100) An Arabic title, on its own line. The Arabic list had no
    // titles at all because entryForLang returned '' for Arabic by construction:
    // the title field was English-only, so the reader got a date and no name.
    const arTitle = ARABIC_TITLE_RE.exec(raw);
    if (arTitle) {
      cur.titleAr = arTitle[1].trim();
      continue;
    }
    const ar = ARABIC_RE.exec(raw);
    if (ar) {
      cur.arLines.push(ar[1]);
      cur.ar = ar[1];
      continue;
    }
    const date = DATE_RE.exec(raw);
    if (date) {
      cur.date = date[1];
      continue;
    }
    // The note: the first bullet is what the app shows, and every bullet is
    // kept so the audit can see the ones the app does not show.
    const bullet = /^- (.+)$/.exec(raw);
    if (bullet) cur.bullets.push(bullet[1]);
  }
  finish();
  return entries.slice(0, limit);
}

/** Newest-first entries from RELEASES.md text: { version, title, date, en, ar }. */
export function parseReleases(markdown, limit = WHATS_NEW_COUNT) {
  return parseEntries(markdown, limit).map(({ version, title, titleAr, date, en, ar }) => ({
    version,
    title,
    titleAr,
    date,
    en,
    ar,
  }));
}

/**
 * (v5.17.228) Every in-app note must be the START of its RELEASES.md note, and
 * must say so with an ellipsis when the rest was left out. Regenerating is not
 * enough on its own: `whats-new --check` used to compare the file with a fresh
 * build from the same rule, so a rule that silently dropped the sentence
 * saying "and it is fixed now" passed with a straight face (#133's English
 * note). Returns a list of problems, empty when the document is honest.
 */
/**
 * (v5.17.327, C100) A half-written `Arabic title:` line is the state that produced
 * the missing titles in the first place, so the audit refuses it rather than
 * letting the fallback quietly paper over it.
 */
export function auditArabicTitles(markdown) {
  const problems = [];
  String(markdown || '')
    .split(/\r?\n/)
    .forEach((line, i) => {
      if (/^\s*Arabic title:\s*$/.test(line)) {
        problems.push(`line ${i + 1}: an "Arabic title:" line with nothing after it`);
      }
    });
  return problems;
}

/**
 * (2026-12-31, Main) THE GATE'S OWN BOOKKEEPING MUST NEVER REACH A READER.
 *
 * `Repaired forward: <sha> (NO <id>)` belongs in docs/RELEASES.md as a bare line, where the parser
 * ignores it. Written as a bullet it becomes note text, and if it is an entry's first bullet it
 * becomes the English a reader sees in the app - an Egyptian reader opening the release notes to a
 * line about a commit sha. The other three fields are the entry's identity rather than its prose:
 * the heading becomes the title, Date: becomes the date, and Arabic: is the Arabic body, so a sha in
 * any of them is a sha on screen.
 */
const SHA40 = /\b[0-9a-f]{40}\b/;

export function auditReleaseLines(markdown) {
  const problems = [];
  for (const raw of String(markdown || '').split(/\r?\n/)) {
    if (/^-\s+Repaired forward:/i.test(raw.trim())) {
      problems.push(
        'docs/RELEASES.md: a bullet begins "Repaired forward:". The app shows the first bullet, ' +
          'so a reader would see the gate\'s bookkeeping. Write it as a bare line, with no "- ".'
      );
    }
    const arabic = /^\s*Arabic:\s*(.*)$/.exec(raw);
    if (arabic && SHA40.test(arabic[1])) {
      problems.push(
        'docs/RELEASES.md: an Arabic: line carries a commit sha. The Arabic is reader-facing; ' +
          'the sha belongs on a bare Repaired forward: line.'
      );
    }
    const date = /^\s*Date:\s*(.*)$/.exec(raw);
    if (date && SHA40.test(date[1])) {
      problems.push('docs/RELEASES.md: a Date: line carries a commit sha.');
    }
    const heading = /^## v[\d.]+ - (.*)$/.exec(raw);
    if (heading && SHA40.test(heading[1])) {
      problems.push(
        'docs/RELEASES.md: a release heading carries a commit sha, and the heading becomes the ' +
          'title a reader sees.'
      );
    }
  }
  return problems;
}

export function auditWhatsNew(markdown, doc) {
  // Every failure says the same thing in its own way: this file is generated,
  // so hand-editing it is not a fix, it is a second divergence.
  const GENERATED = 'data/whats-new.json is generated from docs/RELEASES.md - never hand-edit it.';
  const problems = [];
  // (2026-12-31) The bookkeeping guard runs on every audit, write and check alike, and reads the
  // whole file rather than the five entries the app shows.
  problems.push(...auditReleaseLines(markdown));
  const rows = Array.isArray(doc?.releases) ? doc.releases : [];
  const entries = parseEntries(markdown, rows.length + WHATS_NEW_COUNT);
  const byVersion = new Map(entries.map((e) => [e.version, e]));
  const norm = (v) =>
    String(v ?? '')
      .replace(/\s+/g, ' ')
      .trim();
  for (const row of rows) {
    const entry = byVersion.get(row.version);
    if (!entry) {
      problems.push(
        `${row.version}: the in-app note has no entry in docs/RELEASES.md. ` +
          `Add the note there and run: npm run whats-new --write. ${GENERATED}`
      );
      continue;
    }
    // (B168) Compare against the WHOLE block, not the first bullet: the entry
    // can only show the beginning, so every bullet and every Arabic line has
    // to be accounted for here or it can vanish without a word.
    const bullet = norm(entry.fullBody);
    const en = norm(row.en);
    const shown = en.endsWith('\u2026') ? norm(en.slice(0, -1)) : en;
    if (!bullet.startsWith(shown)) {
      problems.push(
        `${row.version}: the in-app English does not begin with its docs/RELEASES.md note. ` +
          `Regenerate with: npm run whats-new --write, and check the note and the file came ` +
          `from the same RELEASES.md. ${GENERATED}`
      );
    } else if (shown.length < bullet.length && !en.endsWith('\u2026')) {
      problems.push(
        `${row.version}: the in-app English stops before the end of its docs/RELEASES.md note ` +
          `and does not say so, so a reader takes a cut note for the whole note. ` +
          `Fix: end the shortened text with an ellipsis (firstSentences), or reword the ` +
          `RELEASES.md note so the part that is shown is what you meant to say. ${GENERATED}`
      );
    }
    if (norm(entry.fullAr) !== norm(row.ar)) {
      problems.push(
        `${row.version}: the in-app Arabic line differs from the one in docs/RELEASES.md. ` +
          `Fix: edit the Arabic line in docs/RELEASES.md and run: npm run whats-new --write. ` +
          `${GENERATED}`
      );
    }
    if (entry.arabicCount > 1) {
      problems.push(
        `${row.version}: docs/RELEASES.md carries ${entry.arabicCount} Arabic lines and the in-app ` +
          `note can show one, so all but the last are lost. Put the whole Arabic body on a ` +
          `single Arabic: line; the title has its own Arabic title: line. ${GENERATED}`
      );
    }
  }
  return problems;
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
      titleAr: typeof r.titleAr === 'string' && r.titleAr ? r.titleAr : null,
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
  // (v5.17.327, C100) Arabic used to get an empty title here by construction, so
  // the list showed a date and no name. It gets the Arabic title when the entry
  // has one and the English title when it does not: a Latin name inside an Arabic
  // list reads as a name, where a blank heading reads as an unfinished app. The
  // generator prints which entries fell back, so the fallback is a safety net
  // rather than a design.
  if (lang === 'ar' && entry.ar) {
    return { text: entry.ar, english: false, title: entry.titleAr || entry.title };
  }
  return { text: entry.en, english: lang === 'ar', title: entry.title };
}
