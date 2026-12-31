#!/usr/bin/env node
/**
 * scripts/clean-dua-notes.mjs — take our working notes off the du'a cards.
 *
 * (v5.17.373) WHAT THIS FIXES. reference.notes is printed on the card face
 * (js/ui/card.js), in focus mode (js/views/focus.js) and in reading mode's
 * Details. The field had accumulated our own changelog: "Citation corrected 27
 * Dec 2026: ... It previously cited Sunan Ibn Majah 3465", "Flagged 27 Dec 2026:
 * this is a fragment of narration". A reader reading a du'a saw our corrections
 * log above the virtue.
 *
 * WHAT A NOTE MAY SAY. What the words are - a variant reading, a composite, a
 * practice rather than a saying - and where they are. Nothing about when we
 * checked, what the card used to cite, or that a citation was corrected: the
 * corrected citation is the citation, and the reader needs the reference, not
 * its history.
 *
 * HOW. A note is split into sentences. A sentence that is only history is
 * dropped. A sentence that carries history and a citation keeps the citation:
 * "Citation corrected 27 Dec 2026: the card's words are Hisn al-Muslim 179
 * (verified at the entry)" becomes "The words are Hisn al-Muslim 179."
 * Substance is never dropped to make a count reach zero - a note that says "a
 * variant" is the field working.
 *
 * Usage: node scripts/clean-dua-notes.mjs [--write]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = join(ROOT, 'data', 'duas.json');
const WRITE = process.argv.includes('--write');

const EN_DATE =
  /\b(20\d{2})\b|\b\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}\b|\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b/;
const EN_HIST =
  /\b(previously cited|previously said|citation corrected|number corrected|corrected\b|flagged\b|verified at|verified against|we (checked|verified|corrected)|our (check|correction)|has been (corrected|changed|fixed)|no longer cites|used to cite|it previously|already right|was the wrong word|the field read|awaiting a decision|removed on|which I read|editorial claim|^this is not |different defect|it sits in a library|and now cite|\bI (searched|did not|found|could not)\b|removed (English|Arabic) read|previously recorded as|editorial (claim|sentences)|^no home found|content words verified|was removed|were removed|was cited|were cited)\b/i;
const AR_DATE =
  /٢٠[٠-٩]{2}|\b[٠-٩]{1,2}\s*(ديسمبر|نوفمبر|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر)/;
const AR_HIST = /أُزيلت|صُحّحت|صُحح|سابقًا|سابقا|تحقّقنا|تحققنا|أُضيفت|حُذفت|راجعناه|مراجعتنا/;

/** Split on sentence ends, keeping the delimiter out of the pieces. */
function sentences(text) {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z"'«])|\s*\|\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * A history sentence reduced to the fact a reader needs, or '' if it has none.
 * Two shapes carry a citation inside an account of our correction: "Citation
 * corrected <date>: the words are at X", and "Book derived <date> from X".
 */
function reduceHistory(sentence) {
  const derived = sentence.match(/^book derived[^:]*?from\s+(.+?)\.?$/i);
  if (derived) return `Book from ${derived[1].replace(/\.$/, '')}.`;

  // Strip the correction label, then judge what is left on its own.
  const stripped = sentence.replace(
    /^(?:citation|number|reference|book|book label|virtues line)?(?: and book)?\s*(?:corrected|completed|derived|removed)\b[^:]*:\s*/i,
    ''
  );
  if (stripped === sentence) return '';

  const words = stripped.match(/^the (?:card's )?words (?:are|sit) (?:at |on )?(.+)$/i);
  const body = words ? `The words are ${words[1]}` : stripped;
  const tidied0 = body
    .replace(/\s*\((?:[^)]*verified[^)]*)\)/gi, '')
    .replace(/,\s*verified at the (?:page|entry)/gi, '')
    .replace(/,\s*which I read/gi, '')
    .replace(/\s+and now cite[s]? the Qur'an/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/,\s*[^,]*verified[^,]*$/i, '')
    .replace(/[.,;]$/, '');
  const tidied = tidied0;
  // If what is left still reads as history, the sentence had no fact to keep.
  if (EN_DATE.test(tidied) || EN_HIST.test(tidied)) return '';
  if (tidied.length < 12) return '';
  return `${tidied[0].toUpperCase()}${tidied.slice(1)}.`;
}

function clean(text, isArabic) {
  const date = isArabic ? AR_DATE : EN_DATE;
  const hist = isArabic ? AR_HIST : EN_HIST;
  const parts = sentences(text);
  const kept = [];
  for (const part of parts) {
    if (!date.test(part) && !hist.test(part)) {
      kept.push(part);
      continue;
    }
    const reduced = isArabic ? '' : reduceHistory(part);
    if (reduced) kept.push(reduced);
  }
  // A quoted fragment left by a dropped "the removed English read: ..." is not
  // a statement: drop trailing pieces until the quotes balance again.
  while (kept.length) {
    const text = kept.join(' ').replace(/\s+/g, ' ').trim();
    const quotes = (text.match(/"/g) || []).length;
    if (quotes % 2 === 0) return text;
    kept.pop();
  }
  return '';
}

const doc = JSON.parse(readFileSync(FILE, 'utf8'));
const items = [];
const walk = (node) => {
  if (Array.isArray(node)) return node.forEach(walk);
  if (node && typeof node === 'object') {
    if (node.arabic || node.reference) items.push(node);
    Object.values(node).forEach(walk);
  }
};
walk(doc);

const changes = [];
for (const item of items) {
  const fields = [
    ['notes', item.notes, false],
    ['reference.notes', item.reference?.notes, false],
    // The Arabic reference sits inside reference, not beside it.
    ['reference.reference_ar.notes', item.reference?.reference_ar?.notes, true],
  ];
  for (const [where, value, isArabic] of fields) {
    if (!value || !value.trim()) continue;
    const after = clean(value, isArabic || where.endsWith('_ar.notes'));
    if (after === value.trim()) continue;
    changes.push({ id: item.id, where, before: value.trim(), after });
    if (where === 'notes') item.notes = after;
    else if (where === 'reference.notes') item.reference.notes = after;
    else item.reference.reference_ar.notes = after;
  }
}

const emptied = changes.filter((c) => !c.after).length;
console.log(`clean-dua-notes: ${changes.length} notes changed, ${emptied} became empty`);
for (const c of changes) {
  console.log(`\n--- ${c.id} [${c.where}]`);
  console.log(`BEFORE: ${c.before}`);
  console.log(`AFTER : ${c.after || '(empty)'}`);
}

if (WRITE) {
  writeFileSync(FILE, `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
  console.log('\nclean-dua-notes: written');
}
