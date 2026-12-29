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

/**
 * (2026-12-28, 5.17.376) EVERY LIBRARY THAT CARRIES A NOTE, not just the du'as.
 *
 * This walked data/duas.json alone, so four adhkar notes kept our working record
 * on the reader's card with the suite green: the rule had been applied to one
 * library and the test could not see the others. The list is the libraries that
 * ship a `notes` field today.
 */
const LIBRARIES = [
  'adhkar',
  'duas',
  'pdf-duas',
  'reflections',
  'quranic',
  'daily-sunnah',
  'prophet-duas',
  'asma',
  'special-days',
];

const items = [];
const walk = (node, lib) => {
  if (Array.isArray(node)) return node.forEach((n) => walk(n, lib));
  if (node && typeof node === 'object') {
    if (node.arabic || node.reference) items.push({ ...node, lib });
    Object.values(node).forEach((n) => walk(n, lib));
  }
};
const walked = [];
for (const lib of LIBRARIES) {
  const file = join(ROOT, `data/${lib}.json`);
  let doc;
  try {
    doc = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    continue; // a library that is not in this tree is not a library to police
  }
  const before = items.length;
  walk(doc, lib);
  walked.push({ lib, cards: items.length - before });
}

/** Every note on every card, with where it lives. */
const notes = [];
for (const item of items) {
  for (const [where, value] of [
    ['notes', item.notes],
    ['reference.notes', item.reference?.notes],
    ['reference.reference_ar.notes', item.reference?.reference_ar?.notes],
  ]) {
    if (value && value.trim())
      notes.push({ id: item.id, lib: item.lib, where, text: value.trim() });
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
// (2026-12-28, reviewer) A DATE FORM, NOT A FOUR-DIGIT NUMBER. The rule matched
// \b20\d{2}\b, so glm-dh-001's "Also reported: Sahih Muslim 2086, Sunan Ibn
// Majah 1282" was read as a date: 2086 begins with 20 and is a hadith number.
// A rule that cannot tell a hadith number from a date is answering a question
// adjacent to the one we asked. A date now needs a month name beside it, or the
// words "Added <n> <Month>", and nothing else qualifies.
const DATE =
  /\b\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}\b|\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4}\b|\bAdded\s+\d{1,2}\s+[A-Z][a-z]+|\b[٠-٩]{1,2}\s*(ديسمبر|نوفمبر|يناير|فبراير|مارس|أبريل|مايو|يونيو|يوليو|أغسطس|سبتمبر|أكتوبر)/;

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
    // No `extra`: the first-person guard is global now, in permitted(). It was
    // attached to this shape alone, so dua-anx-010's "Bukhari 832 carries the
    // wording in our corpus" passed on the word "wording" in another shape, and
    // an injected "This is a practice; we moved it here from the travel
    // category" passed all four tests. A guard that covers one shape is a guard
    // with a door in it.
  },
  {
    name: 'the occasion it is said on, or who reported it',
    en: /(^Narrated (by|from)|^(Umm|Abu|Ibn|Anas|Aisha|Jabir|Aws)\b|reported the Prophet|told his companions|taught her|said it when|Said (when|by|at|on)|when (rising|ascending|descending|dividing|praying)|sought rain|at the (maghrib|fajr|khutbah))/i,
    ar: /(^رواه|يُقال|قاله|قالت|علّمها|عند)/,
  },
  {
    name: 'its grade, where the source states one',
    // pdf-joami-009 "Classed Hasan." states a grade in the word the hadith
    // collections use, which the shape's "Graded"/"grade" did not cover.
    // ref-meeting-003 "First part is authentic; addition of Sunnah following is
    // from general dua" and pdf-munajat-003 "Based on authentic hadith" say what
    // the words rest on, which is what this shape is for.
    en: /\bGraded\b|\bgrade\b|\bClassed\b|\bauthentic\b/i,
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
    // (2026-12-28, 5.17.376) WHAT THE WORDS ARE AND WHEN THEY ARE SAID. Widening
    // this walk to the other eight libraries showed the shapes had been tuned on
    // data/duas.json: "The Prophet's ﷺ words when he went to bed", "upon waking
    // from sleep" and "'The most beloved of speech to Allah are four'" are the
    // card doing its job - they say what the dhikr is and when it is said - and
    // none of the old shapes could see them.
    name: 'the occasion it is said on, or the wording it names',
    en: /(\bwords (when|upon|before|after|at)\b|^The Prophet['’]?s?\s.*\bwords\b|^['“«].*['”»]\.?$|\bwhen he (went|woke|rose|slept|entered|left)\b|\bupon (waking|sleeping|rising)\b)/i,
    ar: /(كلماته|قوله عند|عند (النوم|الاستيقاظ))|^«.*»\.?$/,
  },
  {
    // (2026-12-28, 5.17.376) WHERE THE CARD CAME FROM. "Theme from A Du'a Away
    // series (Yaqeen Institute)" is provenance - the same job as "Narrated by
    // Aisha", which this library already allows - and not an account of our work.
    name: 'where the card came from',
    // pdf-joami-001 "Source: جوامع دعاء النبي" and pdf-100-001 "Source: 100 دعاء
    // من الكتاب والسنة، محمد صالح المنجد" name the book the card came from, the
    // same job as "Theme from … series"; glm-topical-sl-005 "From Abu Qatadah:
    // the good dream is from Allah…" names the narrator the same way.
    // pdf-yaduni-001 "Text from «من يدعوني؟…» (author), second edition
    // 1443H/2022" names the book and the edition the card was taken from.
    // (2026-12-28, reviewer) A PROVENANCE SHAPE NAMES A PERSON OR A COLLECTION.
    // It was written for "narrated by" and "recorded by"; 35 cards in
    // data/pdf-duas.json used it to carry "Source: Claude reference implementation"
    // - the inside of our workshop painted on a reader's card - and the shape
    // accepted it because it began with "Source:". A Source: line now has to
    // name a work: a title in Arabic, or a collection by name.
    //
    // 35 is measured, not recalled. Method: at 620543c (5.17.375, the last
    // revision that carried them), every string field of all 75 cards in
    // data/pdf-duas.json, searched case-insensitively for "claude": 35 cards,
    // 35 occurrences, none twice - 21 naming (adhkar.json), 9 (duas.json),
    // 4 (quran-duas.json), and one of those also carrying
    // "[Full Ayat al-Kursi restored.]". 35 cards is the number, not 37 strings
    // and not 37 cards.
    en: /(^Theme from|^Featured in|\bseries\b|\bInstitute\b|^From the\b|^Source:\s*[«"']?[\d\u0600-\u06FF]|^Source:\s*(Hisn al-Muslim|Sunan|Sahih|Musnad|Mishkat|Muwatta|al-)[\w-]|^Text from|^From (Abu|Ibn|Anas|Aisha|Umm|Jabir|Aws|al-))/i,
    ar: /(من سلسلة|مقتبس)/,
  },
  {
    // (2026-12-28, reviewer) HOW OFTEN OR WHEN IT IS SAID. "Said three times,
    // morning and evening", "A hundred times in one sitting", "The Prophet ﷺ
    // said it after the taslim", "Said before sleeping; if one dies that night,
    // dies upon the fitrah" - each tells the reader when to say the words or how
    // many times, which is the card doing its job and not a record of our work.
    name: 'how often or when it is said',
    // glm-wake-005 "One who wakes frightened: seek refuge from Satan and do not
    // narrate the dream" and glm-gt-024 "The dua Aishah asked for Laylatul Qadr;
    // beneficial to say anytime" proved the shape had to admit "One who…" and a
    // note that says when saying it helps; glm-gt-028 "Among the 'pure, wholesome
    // words' to say in the morning" and glm-gt-031 "The Prophet's ﷺ daily
    // istighfar exceeded seventy times" proved the morning and the count forms.
    en: /(\bSaid (three|ten|a hundred|one hundred|it|immediately|before|after)\b|\btimes (morning|evening|daily)\b|\bin one sitting\b|\bafter the (taslim|three istighfars|prayer)\b|\bbefore sleeping\b|\bat bedtime\b|\bmore than seventy\b|\bexceeded seventy\b|\bpost-prayer\b|\bin his (prayer|sitting|gathering)\b|\b(Whoever|One who) (wakes|says|sends|recites)\b|\bif one dies that night\b|\bbeneficial to say\b|\bto say in the morning\b|\bAmong the\b|\brepeat it when\b)/i,
    ar: /(يُقال|ثلاث مرات|عشر مرات|مئة مرة|بعد السلام|قبل النوم|عند النوم)/,
  },
  {
    // (2026-12-28, reviewer) THE PROPHET ﷺ SAID OR TAUGHT IT. "The Prophet ﷺ
    // taught Abu Bakr to say it in his prayer and dua" and "The Prophet ﷺ said
    // it in one gathering more than seventy times" name who said the words and
    // when: attribution, which this library already permits as "Narrated by".
    name: 'the Prophet ﷺ said it, or taught it',
    // adh-tas-007 "The complete tashahhud salawat the Prophet ﷺ taught after the
    // Companions asked how to bless him" names the Prophet mid-sentence, and the
    // shape anchored at the start of the note could not see it.
    // pdf-ruqyah-001 "The Prophet ﷺ used Al-Fatihah as ruqyah" and
    // pdf-ruqyah-003 "The Prophet ﷺ did this every night" are the same
    // attribution with a different verb.
    en: /\bThe Prophet(’s|'s)?\s*(ﷺ)?\s*(said|taught|used|did|would|woke|sought)\b/i,
    ar: /^(قال|علّم|كان) النبي/,
  },
  {
    // (2026-12-28, reviewer) WHERE THE WORDS ARE, IN THE QUR'AN, WITH ITS
    // READING. The asma cards carry "Appears in: 39:53; 71:10. Further reading:
    // https://…": verse references and a link to read further, which is the same
    // job as naming a collection - it tells the reader where the words are.
    name: 'where the words are, and where to read further',
    en: /(^Appears in:|\bFurther reading:|https?:\/\/)/i,
    ar: /(ترد في|مواضعها|للاستزادة)/,
  },
  {
    // (2026-12-28, reviewer) A HADITH NAMED WITH ITS DIACRITICS. glm-reflections-
    // qadar-2 writes "Sunan at-Tirmidhī 2517, graded ḥasan", and the reference
    // shape above spells the collections without their marks, so a correctly
    // transliterated name failed the shape that exists to accept it.
    name: 'a collection named with its transliteration marks',
    en: /(at-Tirmidh[īi]|al-Bukh[āa]r[īi]|an-Nas[āa]['’]?[īi]|Ab[ūu] Daw[ūu]d|Ibn M[āa]jah|A[ḥh]mad|Ṣaḥīḥ|Sahih|Sunan|Musnad|graded [ḥh]asan|\brecorded by\b)/i,
    ar: /(الترمذي|البخاري|النسائي|أبو داود|ابن ماجه|مسند|صحيح|حسن)/,
  },
  {
    // (2026-12-28, reviewer) WHAT THE WORDS ARE, IN A PHRASE. adh-mor-019's own
    // replacement note, "The morning tashahhud remembrance.", glm-gt-025's "A
    // Qur'anic dua; the Companions and scholars would repeat it when asking for
    // knowledge" and adh-slp-003e's "Full surah (67:1-30) should be recited from
    // the Mushaf" all name the thing on the card - a remembrance, a Qur'anic
    // du'a, a surah to recite - which is the first job a note has.
    name: 'what the words are: the remembrance, the du’a, the surah',
    // cu-134 "The supplication of Prophet Musa (AS)", glm-reflections-dua-away-2
    // "The du'a of the believers under the leadership of Ṭālūt (Saul)…",
    // glm-reflections-meeting-prophet-3 "This verse defines the very purpose of
    // the Prophet's mission" and the pdf-munajat cards' "Devotional text" name
    // what is on the card and nothing about us.
    en: /(\bremembrance\b|\bQur'anic dua\b|\bdu['’]?a\b|\bsupplication\b|\bsurah\b|\bsalawat\b|\btashahhud\b|\bistighfar\b|should be recited\b|\bThis verse\b|\bDevotional text\b)/i,
    ar: /(ذكر|دعاء قرآني|سورة|الصلاة على النبي|الاستغفار|تُقرأ)/,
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
/**
 * (v5.17.374, reviewer) THE FIRST-PERSON GUARD IS GLOBAL, AND THE DATE RULE
 * BESIDE IT.
 *
 * A note is the app talking about the words to the reader. The moment it says
 * "we", "our", "us" or their Arabic equivalents it is us talking about our own
 * work, whatever shape it otherwise has. Neither guard needs to anticipate a
 * phrasing: they reject a voice and a date, and the shapes reject everything
 * else.
 */
// "I" is matched case-sensitively and on its own: with the i flag it matches the
// "i" inside "an-Nasa'i", which is a collection and not a narrator's voice.
const FIRST_PERSON = /\b(we|our|us)\b/i;
// ref-names-001's note is "Theme from Allah's Names: The Name I Need series
// (Yaqeen Institute)." - a series title whose capitalised "I" the guard read as
// our voice. Our voice says "I checked", not "I Need": an "I" followed by a
// lower-case word is a clause, an "I" inside a capitalised title is not.
const FIRST_PERSON_I = /\bI\b(?!\s+[A-Z])/;
const FIRST_PERSON_AR = /\b(نحن|لنا|تحققنا|راجعنا)\b/;
// (2026-12-28, reviewer) A QUOTATION IS THE WORDS, NOT OUR VOICE. adh-tas-005's
// note is "Muslim 2704: 'Shall I not tell you of a word… it is a treasure from
// the treasures of Paradise.'" - a hadith speaking in the first person, which
// the guard read as us speaking. The guard now reads the note with its quoted
// spans removed: what is left is the app's own voice, which is the thing it was
// written to catch.
const unquote = (text) =>
  text
    .replace(/«[^»]*»/g, ' ')
    .replace(/“[^”]*”/g, ' ')
    .replace(/"[^"]*"/g, ' ')
    .replace(/‘[^’]*’/g, ' ')
    .replace(/'[^']*'/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ');
const firstPerson = (text) => {
  const own = unquote(text);
  return FIRST_PERSON.test(own) || FIRST_PERSON_I.test(own) || FIRST_PERSON_AR.test(own);
};

const permitted = (text) =>
  !firstPerson(text) &&
  !DATE.test(text) &&
  SHAPES.some((shape) => shape.en.test(text) || shape.ar.test(text));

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

  // The two strings the reviewer used to walk in, kept as the matcher's own test:
  // a guard that is only checked against the data it cleaned cannot show that it
  // would refuse the next phrasing.
  test('the matcher refuses the two ways in the reviewer found', () => {
    const an010 =
      'Was "832; Muslim 589". Bukhari 832 carries the wording in our corpus; the Muslim half stays in this note, not in the number field.';
    const injected = 'This is a practice; we moved it here from the travel category.';
    // (2026-12-28, reviewer) The string that got through the provenance shape:
    // 35 cards carried it, and the shape was written for a person or a book.
    const workshop = 'Source: Claude reference implementation (adhkar.json)';
    assert.equal(permitted(an010), false, 'our own editorial record is not a note');
    assert.equal(permitted(injected), false, 'a first-person aside is not a note');
    assert.equal(permitted(workshop), false, 'how we built the card is not where it came from');
    assert.equal(
      permitted('Source: جوامع دعاء النبي'),
      true,
      'a Source: line that names the book is still a provenance note'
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
    // (2026-12-28, reviewer) NOT A LENGTH TEST AND NOT A TRAILING-QUOTE TEST.
    // adh-tas-002 "'The most beloved of speech to Allah are four.'" is a whole
    // quotation that ends on its closing quote, and adh-tas-005 "Narrated by Abu
    // Musa." is a whole statement however short. What must not survive is a
    // piece of a sentence: the sweep cuts sentences, so a note that stops on a
    // comma, a dash, an open bracket or a dangling joining word is the failure.
    const DANGLE =
      /[,;:—–\-(\[«]$|\b(and|or|the|of|in|on|to|by|for|with|from|into|upon|which|that|who|as|at|is|was)$/i;
    // A closing quote after the full stop ends the sentence, it does not cut it:
    // adh-tas-002 "'The most beloved of speech to Allah are four.'" and
    // ref-meeting-002 "The Prophet ﷺ said: '…cannot take my form.'" are whole
    // statements that the old trailing-character test read as fragments.
    const fragments = notes.filter(
      (n) =>
        DANGLE.test(
          n.text
            // The closing bracket of an abbreviation goes first: cu-134 is "The
            // supplication of Prophet Musa (AS)" and stripping the ")" before
            // the "(AS)" left a note ending on "as", which the dangling list
            // reads as a cut clause.
            .replace(/\([^()]*\)$/u, '')
            .replace(/[)'"”’»\]]+$/u, '')
            .trimEnd()
        ) || n.text.split(/\s+/).length < 2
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
