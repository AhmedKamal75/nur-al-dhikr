/**
 * tests/gharib-keys.test.js — a gloss belongs to the ayah whose words it quotes,
 * and an ayah that is glossed must keep an entry of its own.
 *
 * (2026-12-31) Two faults in data/tafsir/gharib/, found by reading the files:
 *
 * 1. ENTRIES FILED ONE AYAH EARLY. 56:92's entry glosses فَنُزُلٌ and حَمِيمٌ, both
 *    of which are words of 56:93, and 56.json had no key 93 at all. Same shape at
 *    5:112 (مِنَ الشَّاهِدِينَ is 5:113's last phrase) and 30:49 (بَعْدَ مَوْتِهَا is
 *    30:50's). A reader on those ayahs got nothing, and the gloss he did get sat on
 *    the ayah before.
 *
 * 2. A SEGMENT THAT QUOTES ANOTHER AYAH. 53:19's entry carries «الثَّالِثَةَ الأُخْرَىٰ»,
 *    which exists only in 53:20, and the entries for 19 and 20 were byte-identical.
 *    An exemption written on the shape of the FIRST segment (a segment that spans two
 *    ayahs) hid every segment beside it.
 *
 * So the rule is per segment, never per entry, and there are two checks:
 *
 *   CONTAINMENT — every quoted segment's words occur in the ayah its key names,
 *   except a segment that genuinely spans that ayah and its neighbour (exempt on its
 *   own, and only when the keyed ayah is one of the two it covers), and except a
 *   segment that is a CROSS-REFERENCE, which is a quotation inside another segment's
 *   gloss ("... وهو نظير قوله تعالى: ﴿...﴾") and is not claiming to gloss this ayah.
 *
 *   COVERAGE — for every segment, find the ayah whose words it quotes; that ayah must
 *   have a key in the same file. This is the check a containment guard cannot make:
 *   deleting an entry leaves no segment behind to test, and the ayah it used to gloss
 *   goes bare without anything failing.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const GHARIB = join(ROOT, 'data/tafsir/gharib');
const MUSHAF = join(ROOT, 'data/mushaf');

/** The marks, the vowel signs and the tatweel go; the letters stay as the print has them. */
const MARKS =
  /[\u064B-\u065F\u0670\u06D6-\u06ED\u08F0-\u08FF\u0610-\u061A\u0640\u06E1\u06E2\u06E5-\u06E8\u06EA-\u06EF]/g;
const INVISIBLE = /[\u200A-\u200F\u2060\u00A0\uFEFF]/g;

export function skeleton(text) {
  let s = String(text).replace(INVISIBLE, '').replace(MARKS, '');
  s = s.replace(/[۞۩]/g, ' ');
  s = s
    .replace(/ٱ/g, 'ا')
    .replace(/[أإآٲٳ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي');
  // Whitespace-insensitive: the print and the source split words differently
  // («أَوَ لَمْ يَرَوْا» against «أولم يروا», «بِهِمْ ذَرْعًا» against «بِهِمْذَرْعًا»).
  return s.replace(/\s+/g, '');
}

/** Every ayah of the mushaf, keyed `surah:ayah`, in the print's own text. */
function ayahs() {
  const map = new Map();
  for (const file of readdirSync(MUSHAF)) {
    if (!file.endsWith('.json')) continue;
    const page = JSON.parse(readFileSync(join(MUSHAF, file), 'utf8'));
    for (const chapter of page.chapters || []) {
      for (const verse of chapter.verses || []) {
        map.set(`${chapter.number}:${verse.number}`, verse.text);
      }
    }
  }
  return map;
}

/** The quoted segments of one entry, in the order they are written. */
function segments(entry) {
  return String(entry)
    .split('\n\n')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part, index, all) => {
      const match = part.match(/^﴿(.+?)﴾/);
      if (!match) return null;
      const before = index ? all[index - 1] : '';
      return { quote: match[1], raw: part, before };
    })
    .filter(Boolean);
}

/**
 * A CROSS-REFERENCE IS A SHAPE, NOT A SENTENCE. (2026-12-31, the reviewer's hole.)
 *
 * The first version exempted a segment when the gloss before it ended with a colon or named
 * «قوله» / «نظير». The reviewer put an entry at 56:92 whose first segment quotes 92's own words
 * and ends with a colon, followed by a segment quoting فَنُزُلٌ - a word of 93, which has a key -
 * and all three tests passed: the original fault, reintroduced, green. Any gloss ending in a
 * colon exempted whatever followed it, and nothing asked why the exempt segment was absent from
 * the ayah it sat under.
 *
 * So the exemption is the absence itself: a segment is a cross-reference when its words appear in
 * neither the keyed ayah nor either immediate neighbour. A neighbour shift is DEFINED by the quote
 * being in the neighbour, so it can never be exempt, whatever prose precedes it - the hole closes
 * by construction rather than by a better-written pattern.
 *
 * The cost, named: a genuine cross-reference to a verse that happens to be adjacent now fails
 * containment. That is a visible false positive that gets looked at, against an invisible false
 * negative that sits in the corpus being wrong.
 */
function isCrossReference(quote, here, next, previous) {
  return !here.includes(quote) && !next.includes(quote) && !previous.includes(quote);
}

/** Can `quote` be split into two parts that land in the keyed ayah and one neighbour? */
function spansNeighbour(quote, here, next, previous) {
  // A quote that is exactly this ayah and the one after it, or the one before and this
  // ayah, is a span however short the ayahs are - 42:1 is «حم» and 42:2 is «عسق».
  if (here && next && quote === here + next) return true;
  if (here && previous && quote === previous + here) return true;
  for (let cut = 1; cut < quote.length; cut += 1) {
    const left = quote.slice(0, cut);
    const right = quote.slice(cut);
    if (left.length < 4 || right.length < 4) continue;
    if (here.includes(left) && next.includes(right)) return true;
    if (previous.includes(left) && here.includes(right)) return true;
  }
  return false;
}

/**
 * Where does this quote actually belong? Only the ayahs around the one it was filed
 * under, and only when the quote is long enough to be a claim rather than a particle:
 * a two-letter word occurs in half the surah and proves nothing.
 */
function homeOf(quote, surah, ayah, ayahMap) {
  if (quote.length < 3) return [];
  const hits = [];
  // THE WHOLE SURAH, not a window around the key. (2026-12-31, the reviewer's M4.) A four-ayah
  // window could never contradict the exemption: 56:95's segment filed under 56:89 is six ayahs
  // from home, so it was exempt by absence, and coverage never looked far enough to notice that
  // its home was keyed. A search over the surah is what lets coverage disagree with the exemption,
  // and a check that cannot disagree is not a check. The two live cross-references resolve to
  // other surahs entirely (35:10 to 8:30, 73:18 to 25:25), so they stay exempt.
  for (let other = 1; other <= 286; other += 1) {
    const text = ayahMap.get(`${surah}:${other}`);
    if (!text) continue;
    // skeleton() ON BOTH SIDES, as the four-ayah version had it. When this loop was widened to the
    // surah the call was dropped by mistake, and for the length of one commit a skeletonised quote
    // was compared against the print's own marks and matched nothing. That slip was mine, in the
    // same commit that claimed a defect in the version before it - and the reviewer's test on
    // 678c0f4d settled it: the four-ayah version found a home through a mark difference, so it was
    // never blind, and the widening alone was the whole change.
    if (other !== ayah && skeleton(text).includes(quote)) hits.push(other);
  }
  return hits;
}

const AYAHS = ayahs();

function gharibFiles() {
  return readdirSync(GHARIB)
    .filter((file) => file.endsWith('.json'))
    .map((file) => ({ surah: Number(file.replace('.json', '')), path: join(GHARIB, file) }))
    .filter((entry) => Number.isFinite(entry.surah));
}

test('gharib: every quoted segment belongs to the ayah its key names', () => {
  const failures = [];
  for (const { surah, path } of gharibFiles()) {
    const entries = JSON.parse(readFileSync(path, 'utf8'));
    for (const [key, entry] of Object.entries(entries)) {
      const ayah = Number(key);
      const here = skeleton(AYAHS.get(`${surah}:${ayah}`) || '');
      const next = skeleton(AYAHS.get(`${surah}:${ayah + 1}`) || '');
      const previous = skeleton(AYAHS.get(`${surah}:${ayah - 1}`) || '');
      for (const segment of segments(entry)) {
        const quote = skeleton(segment.quote);
        if (!quote || here.includes(quote)) continue;
        if (spansNeighbour(quote, here, next, previous)) continue;
        if (isCrossReference(quote, here, next, previous)) continue;
        failures.push(`${surah}:${ayah} quotes ${segment.quote} — ${segment.raw.slice(0, 60)}`);
      }
    }
  }
  assert.deepEqual(
    failures,
    [],
    `segments quoting words that are not in their ayah:\n${failures.join('\n')}`
  );
});

test('gharib: an ayah whose words are glossed keeps an entry of its own', () => {
  const failures = [];
  for (const { surah, path } of gharibFiles()) {
    const entries = JSON.parse(readFileSync(path, 'utf8'));
    const keys = new Set(Object.keys(entries));
    for (const [key, entry] of Object.entries(entries)) {
      const own = skeleton(AYAHS.get(`${surah}:${Number(key)}`) || '');
      for (const segment of segments(entry)) {
        const quote = skeleton(segment.quote);
        if (!quote) continue;
        // A segment that is in its own ayah resolves to its own key, which exists by
        // definition. Coverage is about the segment that is somewhere else.
        if (own.includes(quote)) continue;
        for (const home of homeOf(quote, surah, Number(key), AYAHS)) {
          // The segment's words belong to another ayah of this surah, so the segment is under the
          // wrong key whether or not that ayah is keyed. 56:95's segment filed at 56:89 passed
          // every check before this line existed: the exemption called the distance a
          // cross-reference, and coverage only asked about ayahs that had no key at all.
          failures.push(
            `${surah}:${home} is glossed by the entry at ${surah}:${key}, which is not its ayah`
          );
          if (!keys.has(String(home))) {
            failures.push(
              `${surah}:${home} is glossed by the entry at ${surah}:${key} but has no key of its own`
            );
          }
        }
      }
    }
  }
  assert.deepEqual(
    [...new Set(failures)],
    [],
    `segments under the wrong key, and ayahs left bare:\n${[...new Set(failures)].join('\n')}`
  );
});

test('gharib: the two files this guard was written for are still on disk', () => {
  for (const surah of [56, 5, 30, 53, 10]) {
    assert.ok(
      existsSync(join(GHARIB, `${surah}.json`)),
      `data/tafsir/gharib/${surah}.json is missing`
    );
  }
});
