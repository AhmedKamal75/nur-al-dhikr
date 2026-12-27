/**
 * scripts/verify-qpc-parity.mjs — does the claim the attribution page makes
 * about our Qur'an text survive being recomputed?
 *
 * (v5.17.371, reviewer) The page said our text "agrees with the Complex's
 * digital edition in 6,234 of 6,236 verses, and they differ in two verses by
 * one mark each". The reviewer went looking for the comparison and found only
 * the sentence: no script, no test, and no reference text in the repository -
 * data/qpc/qpc-v2-15-lines.db carries page-line rows and no verse text. A page
 * whose whole purpose is to let a reader check where the text came from carried
 * its most quantitative sentence as an assertion nobody could reproduce.
 *
 * So the reference text is now in the repository (data/qpc/qpc-hafs-ayah-by-
 * ayah.json, fetched once from the Quran.com API's qpc_hafs edition, with its
 * URL, fetch date, byte count and hash recorded inside the file), and this
 * script recomputes the comparison from it and from data/quran.
 *
 * WHAT IS COMPARED. The two texts are the same edition written for two
 * consumers: ours is per-surah JSON without the ayah marker, the reference
 * carries the ayah number at the end of each verse. Normalisation is therefore
 * explicit and minimal, and every step is a formatting difference rather than a
 * rasm one:
 *   - the trailing ayah-number marker and the space before it;
 *   - tatweel (U+0640), which is elongation, not a letter;
 *   - the rub-el-hizb mark (U+06DE), which ours attaches to the following word
 *     and the reference separates;
 *   - all whitespace, because word spacing is layout and this comparison is
 *     about the letters and their marks.
 * Nothing else is normalised. Marks, hamza forms, dagger alefs and the order of
 * marks are compared as they are, which is why the two verses that differ show
 * up as a single character each.
 *
 * RUN: node scripts/verify-qpc-parity.mjs [--json]
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const ARABIC_DIGITS = /[\u0660-\u0669]/;

/** The reference verse without its ayah marker, tatweel, hizb mark or spaces. */
export function normalizeReference(text) {
  let s = String(text || '').replace(/\s+$/, '');
  let end = s.length;
  while (end > 0 && (ARABIC_DIGITS.test(s[end - 1]) || /\s/.test(s[end - 1]))) end -= 1;
  return s
    .slice(0, end)
    .replace(/\u0640/g, '')
    .replace(/\u06DE/g, '')
    .replace(/\s+/g, '');
}

/** Our verse, normalised the same way minus the ayah marker we do not carry. */
export function normalizeOurs(text) {
  return String(text || '')
    .replace(/\u0640/g, '')
    .replace(/\u06DE/g, '')
    .replace(/\s+/g, '');
}

/** Every verse of our corpus, keyed surah:ayah. */
export function ourVerses() {
  const out = new Map();
  for (const file of readdirSync(join(ROOT, 'data/quran'))) {
    if (!file.endsWith('.json') || file.endsWith('.gz')) continue;
    const doc = JSON.parse(readFileSync(join(ROOT, 'data/quran', file), 'utf8'));
    for (const ayah of doc.ayahs || []) out.set(`${doc.number}:${ayah.number}`, ayah.text);
  }
  return out;
}

export function referenceDoc() {
  return JSON.parse(readFileSync(join(ROOT, 'data/qpc/qpc-hafs-ayah-by-ayah.json'), 'utf8'));
}

/**
 * The comparison itself. Returns the counts and, for every verse that differs,
 * the first character that differs on each side, with its codepoint - because a
 * count nobody can break down is the fault this script exists to end.
 */
export function compare() {
  const ref = referenceDoc();
  const ours = ourVerses();
  const differing = [];
  let agree = 0;
  for (const [key, text] of Object.entries(ref.verses)) {
    const a = normalizeOurs(ours.get(key) ?? '');
    const b = normalizeReference(text);
    if (a === b) {
      agree += 1;
      continue;
    }
    let i = 0;
    while (i < Math.min(a.length, b.length) && a[i] === b[i]) i += 1;
    differing.push({
      verse: key,
      ours:
        i < a.length
          ? { char: a[i], codepoint: `U+${a[i].codePointAt(0).toString(16).toUpperCase()}` }
          : null,
      reference:
        i < b.length
          ? { char: b[i], codepoint: `U+${b[i].codePointAt(0).toString(16).toUpperCase()}` }
          : null,
      context: {
        ours: a.slice(Math.max(0, i - 6), i + 6),
        reference: b.slice(Math.max(0, i - 6), i + 6),
      },
    });
  }
  return { total: Object.keys(ref.verses).length, agree, differing, reference: ref };
}

if (process.argv[1] && process.argv[1].endsWith('verify-qpc-parity.mjs')) {
  const result = compare();
  if (process.argv.includes('--json')) {
    console.log(
      JSON.stringify(
        { total: result.total, agree: result.agree, differing: result.differing },
        null,
        2
      )
    );
  } else {
    console.log(
      `qpc parity: ${result.agree} of ${result.total} verses are the same text after normalising the ayah marker, tatweel, the hizb mark and whitespace`
    );
    if (!result.differing.length) console.log('qpc parity: no verse differs');
    for (const d of result.differing) {
      console.log(
        `  ${d.verse}: ours ${d.ours ? `${d.ours.codepoint} ${d.ours.char}` : '(ends)'} against the reference's ${d.reference ? `${d.reference.codepoint} ${d.reference.char}` : '(ends)'}`
      );
      console.log(`    ours: ${d.context.ours}`);
      console.log(`    ref : ${d.context.reference}`);
    }
    console.log(
      `qpc parity: reference ${result.reference.source}, fetched ${result.reference.fetched_at}`
    );
  }
}
