/**
 * tests/dua-notes.test.js — a du'a card's note tells the reader about the words,
 * not about our corrections log.
 *
 * (v5.17.373) reference.notes is printed on the card face (js/ui/card.js), in
 * focus mode (js/views/focus.js) and in reading mode's Details. By 5.17.372 the
 * field carried our working record: "Citation corrected 27 Dec 2026: the words
 * are at Sahih al-Bukhari 5046, verified at the page. It previously cited Sunan
 * Ibn Majah 3465." A reader reading a du'a saw that above the virtue.
 *
 * What a note may say: what the words are - a variant, a composite, a practice
 * rather than a saying - and where they are. What it may not say: a date, a
 * previous citation, or an account of our checks.
 *
 * No test looked at note content before this one; the two files that touched
 * reference notes pinned the field's presence, which stays green through any
 * amount of history leaking onto a card.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const doc = JSON.parse(readFileSync(join(ROOT, 'data/duas.json'), 'utf8'));

const items = [];
const walk = (node) => {
  if (Array.isArray(node)) return node.forEach(walk);
  if (node && typeof node === 'object') {
    if (node.arabic || node.reference) items.push(node);
    Object.values(node).forEach(walk);
  }
};
walk(doc);

/** Every note on every card, with where it lives. */
const notes = [];
for (const item of items) {
  for (const [where, value] of [
    ['notes', item.notes],
    ['reference.notes', item.reference?.notes],
    ['reference.reference_ar.notes', item.reference?.reference_ar?.notes],
  ]) {
    if (value && value.trim()) notes.push({ id: item.id, where, text: value.trim() });
  }
}

/**
 * (v5.17.373, reviewer) THE MATCHING IS AN ALLOW-LIST OF SHAPES, NOT A LIST OF
 * FORBIDDEN WORDS.
 *
 * The first version of this file denied phrasings: it failed a note that
 * contained أُزيلت, صُحّحت, سابقًا, تحقّقنا or a date. Three Arabic notes walked
 * through it in the same hour it was written - «كان حقل النص يحمل اسم السورة
 * وحده», an account of a previous state of our data, printed on the reader's
 * card - because a deny-list can always be walked through by a phrasing nobody
 * anticipated.
 *
 * So a note must now be one of a small closed set of shapes, and anything that
 * is none of them fails. A fourth Arabic phrasing needs no anticipation,
 * because it is not a permitted shape in the first place.
 */
const DATE =
  /\b20\d{2}\b|\b\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b|\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b|٢٠[٠-٩]{2}|\b[٠-٩]{1,2}\s*(ديسمبر|نوفمبر|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر)/;

const SHAPES = [
  {
    // (v5.17.374, reviewer) A REFERENCE NOTE IS A REFERENCE, NOT A NOTE THAT
    // MENTIONS ONE. This shape used to match any note containing a collection
    // name, which let "It was briefly cited to Qur'an 2:128 on 27 Dec; that was
    // wrong" through: the sentence has a citation in it, so the note passed.
    // Now it must BE the reference - one sentence, nothing after it, in the
    // shape the sweep writes.
    // A reference note speaks about the words rather than about us: no first
    // person, and no date. A note that narrates what we checked fails here even
    // when it contains a citation, which is how "It was briefly cited to Qur'an
    // 2:128" got in - and the date rule beside it catches the same note again.
    // A sentence cap was tried and removed: notes that carry a reference and a
    // variant are two sentences and are the field working.
    name: 'a reference: where the words are',
    en: /(Bukhari|Muslim|Abu Dawud|Abi Dawud|Tirmidhi|Nasa'i|Nasai|Ibn Majah|Ahmad|Malik|Tabarani|Hakim|Ibn Hibban|Bayhaqi|Hisn al-Muslim|Mishkat|al-Albani|Qur'?an\s+(reference:\s*)?\d|sunnah\.com)/i,
    ar: /(البخاري|مسلم|أبو داود|الترمذي|النسائي|ابن ماجه|أحمد|مالك|الطبراني|الحاكم|ابن حبان|البيقهي|حصن المسلم|مشكاة|الألباني|القرآن \d|sunnah\.com)/,
    // Additional conditions for this shape only.
    extra: (text) => !/\b(we|our|I)\b|\b(نحن|تحققنا|راجعنا)\b/.test(text) && !DATE.test(text),
  },
  {
    name: 'the occasion it is said on, or who reported it',
    en: /(^Narrated (by|from)|^(Umm|Abu|Ibn|Anas|Aisha|Jabir|Aws)\b|reported the Prophet|told his companions|taught her|said it when|Said (when|by|at|on)|when (rising|ascending|descending|dividing|praying)|sought rain|at the (maghrib|fajr|khutbah))/i,
    ar: /(^رواه|يُقال|قاله|قالت|علّمها|عند)/,
  },
  {
    name: 'its grade, where the source states one',
    en: /\bGraded\b|\bgrade\b/i,
    ar: /(درجته|الدرجة)/,
  },
  {
    name: 'what it is when no source states one',
    en: /(no narration is cited|carries no collection|scholarly recommendation|no citation is stated)/i,
    ar: /(لا رواية|لا إحالة|لا ترد في)/,
  },
  {
    name: 'how it is used, where the words need one',
    en: /(^Name the|in place of|fill in)/i,
    ar: /(يُسمّى|مكان|سمِّ|موضع)/,
  },
  {
    name: 'where the English came from',
    en: /(translation this app already carries|not written here|English from)/i,
    ar: /(الترجمة|نقلنا)/,
  },
  {
    name: 'a variant or a second wording',
    en: /\b(variant|wording|verbatim|shorter form|different form|also in|also reported|also (Tirmidhi|Muslim|Bukhari))\b/i,
    ar: /(رواية أخرى|صيغة|لفظ|أقصر|أيضًا|أيضا)/,
  },
  {
    name: 'a composite, or several narrations joined',
    en: /\b(composite|joins|compiles|two narrations|several narrations|two things)\b/i,
    ar: /(جمع|مركّبة|مركبة|روايتان|روايات)/,
  },
  {
    name: 'a practice rather than a saying',
    en: /\b(practice|not a du'a|not a supplication|method|instruction)\b/i,
    ar: /(عمل|بطاقة عمل|ليست دعاء|ليس دعاء|طريقة|إرشاد)/,
  },
  {
    name: 'who narrated it',
    en: /^Narrated by /,
    ar: /^رواه /,
  },
  {
    name: 'what the card is',
    en: /^The card is\b/i,
    ar: /^البطاقة\b/,
  },
  {
    name: 'what the card is, when it is not a du’a',
    en: /\b(fragment of narration|editorial note|not a du'a|no citation is stated)\b/i,
    ar: /(جزء من رواية|ملاحظة تحريرية|لا إحالة)/,
  },
];

// A note passes if it matches a permitted shape in EITHER language: a note that
// quotes Arabic inside an English sentence is still an English note, and an
// Arabic note naming a collection in Latin is still an Arabic one.
const permitted = (text) =>
  SHAPES.some(
    (shape) =>
      (shape.en.test(text) || shape.ar.test(text)) && (shape.extra ? shape.extra(text) : true)
  );

describe('a du’a card’s note carries the words, not our changelog', () => {
  // (v5.17.374, reviewer) THE DATE RULE IS BACK, AS ITS OWN TEST. The allow-list
  // replaced it and should have sat beside it: glm-ram-014 and glm-jum-017 both
  // passed the reference shape while carrying "It was briefly cited to Qur'an
  // 2:128 on 27 Dec; that was wrong" on the card face. A date is never a
  // permitted shape, whatever else the sentence contains.
  test('no note carries a date', () => {
    const dated = notes.filter((n) => DATE.test(n.text));
    assert.deepEqual(
      dated.map((n) => `${n.id} [${n.where}] ${n.text.slice(0, 90)}`),
      [],
      'a date in a note is our record, not the reader’s'
    );
  });

  test('every note is one of the permitted shapes', () => {
    const outside = notes.filter((n) => !permitted(n.text));
    assert.deepEqual(
      outside.map((n) => `${n.id} [${n.where}] ${n.text.slice(0, 110)}`),
      [],
      'a note that is not a reference, a variant, a composite, a practice, an attribution or a statement of what the card is: ' +
        'that is the shape a working note takes, and anything else is our record on a reader’s card'
    );
  });

  test('a note that survives is a whole statement, not a fragment left by the sweep', () => {
    // "Narrated by Aisha." and "Also Tirmidhi 3444" are whole notes and are
    // meant to be short. What must not survive is a piece of a sentence: the
    // sweep cuts sentences, so a cut that left half a clause is the failure.
    const fragments = notes.filter(
      (n) => !/[.!?»)\p{L}\p{N}]$/u.test(n.text) || n.text.split(/\s+/).length < 2
    );
    assert.deepEqual(
      fragments.map((n) => `${n.id} [${n.where}] ${n.text}`),
      [],
      'a note must end as a statement and say more than one word'
    );
  });

  test('the sweep did not empty the field: the cards that explain their words still do', () => {
    const cardsWithNotes = new Set(notes.map((n) => n.id));
    // Measured after the sweep: 191 of 329 cards carry at least one note. The
    // floor is a guard against "clean" meaning "deleted": a note that says the
    // words are a variant or a practice is the field working.
    assert.ok(
      cardsWithNotes.size >= 170,
      `only ${cardsWithNotes.size} cards still carry a note; the sweep removed substance rather than history`
    );
  });
});
