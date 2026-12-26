/**
 * tests/occasionContent.test.js — the occasions content file can only speak
 * about days the calendar computes, and can only quote the corpus.
 *
 * Two rules, and both exist because of a defect found on 2026-12-26:
 *
 *  1. THE KEY. calendar.js decides which days exist. A content entry keyed to a
 *     day nobody computes is a dangling key — a surface that never appears, or
 *     worse, appears on the wrong date. So the key set is derived from the
 *     calendar's own two lists, and validateEntries names anything outside it.
 *
 *  2. THE BYTES. Three sources in the first draft of the occasions content cited
 *     a sunnah.com number against our Abd al-Baqi corpus and quoted a DIFFERENT
 *     hadith — 742 characters of Arabic against a 483-character row, different
 *     isnad. Nothing in the draft could have caught that by reading it; the
 *     check is mechanical, so it is a test rather than a review. Same shape as
 *     the font sha256 assertion: the artifact carries the number, the test
 *     re-derives the bytes.
 */
import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

import {
  EVENT_LABELS,
  islamicEventsForYear,
  occasionSpansForYear,
  daysInHijriMonth,
  toHijri,
} from '../js/domain/calendar.js';
import { hijriInviteState } from '../js/domain/homeInvitations.js';
import {
  SPAN_KEYS,
  occasionKeys,
  occasionContentFor,
  validateEntries,
  derivedContested,
  verifySourceArabic,
} from '../js/domain/occasionContent.js';

const ROOT = new URL('..', import.meta.url).pathname;

/** Corpus rows as `${collection}|${n}` → arabic, straight from the shipped files. */
function corpusRows(collections = ['bukhari', 'muslim', 'abudawud', 'tirmidhi', 'ibnmajah']) {
  const rows = {};
  for (const collection of collections) {
    const path = join(ROOT, 'data/hadith', `${collection}.json`);
    if (!existsSync(path)) continue;
    const doc = JSON.parse(readFileSync(path, 'utf8'));
    for (const row of doc.hadiths || []) rows[`${collection}|${row.n}`] = row.ar || '';
  }
  return rows;
}

describe('the spans: arithmetic lives with the module that knows the month length', () => {
  test('the last ten nights are as long as the month allows, never a written ten', () => {
    for (const year of [2026, 2027, 2028]) {
      for (const span of occasionSpansForYear(year).filter((s) => s.key === 'lastTenNights')) {
        const length = daysInHijriMonth(span.hijri.year, 9);
        assert.equal(
          span.days,
          length - 20,
          `${year}: ${length}-day Ramadan → ${length - 20} nights`
        );
        // 29-day Ramadan gives nine nights, which is the case a written ten gets wrong.
        assert.ok(span.days === 9 || span.days === 10, `${year}: ${span.days} nights`);
      }
    }
  });

  test('the day of doubt fires only in a 30-day Sha’ban — and this engine never has one', () => {
    // The rule is right and the branch is dead, which is worth knowing rather
    // than hiding: js/domain/calendar.js is a tabular calendar with FIXED month
    // lengths (odd 30, even 29, Dhu al-Hijjah varying), so Sha'ban is 29 days in
    // every year and 30 Sha'ban never arrives. The span code asks
    // daysInHijriMonth rather than assuming, so the day it models a 30-day
    // Sha'ban the entry starts rendering with no code change — and this
    // assertion reddens, which is the prompt to revisit whether a caution day
    // belongs on a surface built for occasions.
    const years = [];
    for (let year = 2020; year <= 2040; year += 1) years.push(year);
    const doubtYears = years.filter((year) =>
      occasionSpansForYear(year).some((span) => span.key === 'dayOfDoubt')
    );
    assert.deepEqual(
      doubtYears,
      [],
      'this engine fixes Sha’ban at 29 days, so no day of doubt can be produced'
    );
    for (const year of years) {
      const hijriYear = toHijri(new Date(year, 5, 1)).year;
      assert.equal(daysInHijriMonth(hijriYear, 8), 29, `${year}: Sha’ban is 29 days`);
    }
  });

  test('the six of Shawwal start on the 2nd and are six days', () => {
    for (const span of occasionSpansForYear(2027).filter((s) => s.key === 'sixOfShawwal')) {
      assert.equal(span.hijri.month, 10);
      assert.equal(span.hijri.day, 2);
      assert.equal(span.days, 6);
    }
  });

  test('the calendar view’s own event list is untouched by the spans export', () => {
    // The spans are a second export, not a second calendar: islamicEventsForYear
    // must still return exactly its nine single days.
    for (const event of islamicEventsForYear(2027)) {
      assert.ok(Object.hasOwn(EVENT_LABELS, event.key), `${event.key} is a labelled day`);
      assert.ok(!SPAN_KEYS.includes(event.key), `${event.key} is not a span key`);
    }
  });
});

describe('the key set: content may only speak about a day the calendar computes', () => {
  test('every key is the calendar’s, and both lists are in it', () => {
    const keys = occasionKeys();
    for (const key of Object.keys(EVENT_LABELS)) assert.ok(keys.includes(key), key);
    for (const key of SPAN_KEYS) assert.ok(keys.includes(key), key);
    assert.equal(new Set(keys).size, keys.length, 'no key appears twice');
  });

  test('an entry for a day nobody computes is named, not rendered', () => {
    const problems = validateEntries({
      arafah: { ruling: { en: 'A day of fasting.', ar: 'يوم صيام.' } },
      'occ-day-of-doubt': { ruling: { en: 'x', ar: 'x' } },
      ramadanEnd: { ruling: { en: 'x', ar: 'x' } },
    });
    assert.deepEqual(
      problems.filter((p) => p.includes('produces no such day')).map((p) => p.split(':')[0]),
      ['occ-day-of-doubt', 'ramadanEnd']
    );
    assert.equal(occasionContentFor('ramadanEnd', { ramadanEnd: { ruling: {} } }), null);
  });

  test('an entry that says nothing is a problem, not an empty card', () => {
    // "Says something" is any reader-facing field, not one named field: a fast
    // note and a boundary are content for a season, a ruling for a fast, a dua
    // for Arafah. Requiring a ruling would have rejected the two fullest entries.
    const problems = validateEntries({ arafah: { sources: [] } });
    assert.ok(problems.some((p) => p.includes('carries nothing a reader could read')));
    assert.deepEqual(validateEntries({ arafah: { fast: { en: 'Ramadan applies.' } } }), []);
    assert.deepEqual(
      validateEntries({ arafah: { boundary: { ar: 'من الليلة الحادية والعشرين.' } } }),
      []
    );
  });

  test('the four occasions entries, re-keyed to the calendar, validate', () => {
    // The shape creativity's fragment becomes once its keys are the calendar's:
    // three of the four are spans, one is a single day.
    const entries = {
      dayOfDoubt: { ruling: { en: 'Not a fast day.', ar: 'ليس يوم صيام.' }, sources: [] },
      lastTenNights: {
        ruling: { en: 'Seek Laylat al-Qadr.', ar: 'التمسوا ليلة القدر.' },
        sources: [],
      },
      arafah: { dua: { arabic: 'لا إله إلا الله وحده لا شريك له' }, sources: [] },
      sixOfShawwal: {
        ruling: { en: 'Six days, any order.', ar: 'ستة أيام، بأي ترتيب.' },
        sources: [],
      },
    };
    assert.deepEqual(validateEntries(entries), []);
  });
});

describe('contested is derived from the sources, never set by hand', () => {
  test('differing printed grades make an entry contested and say which differ', () => {
    const entry = {
      sources: [
        { collection: 'abudawud', cited: '2320', grade_line: 'Sahih (Al-Albani)' },
        { collection: 'bukhari', cited: '1906', grade_line: '' },
        { collection: 'tirmidhi', cited: '688', grade_line: 'Sahih (Darussalam)' },
      ],
    };
    const verdict = derivedContested(entry);
    assert.equal(verdict.contested, true);
    assert.equal(verdict.reason.kind, 'grade');
    assert.deepEqual(verdict.reason.detail, ['Sahih (Al-Albani)', 'Sahih (Darussalam)']);
  });

  test('one grade, or none printed, is not a contest', () => {
    assert.equal(derivedContested({ sources: [{ grade_line: 'Sahih' }] }).contested, false);
    assert.equal(derivedContested({ sources: [{ grade_line: '' }, {}] }).contested, false);
    assert.equal(derivedContested({}).contested, false);
  });
});

describe('the arabic is the corpus’s own bytes', () => {
  const rows = corpusRows(['muslim']);

  test('a source that quotes the row exactly passes', () => {
    const n = Object.keys(rows).find((k) => k.startsWith('muslim|') && rows[k].length > 50);
    const arabic = rows[n];
    const entry = {
      sources: [{ collection: 'muslim', corpus_row: Number(n.split('|')[1]), arabic }],
    };
    assert.deepEqual(verifySourceArabic(entry, rows), []);
  });

  test('one changed character reddens it', () => {
    const n = Object.keys(rows).find((k) => k.startsWith('muslim|') && rows[k].length > 50);
    const arabic = rows[n].slice(0, 40) + 'X' + rows[n].slice(41);
    const entry = {
      sources: [{ collection: 'muslim', corpus_row: Number(n.split('|')[1]), arabic }],
    };
    const problems = verifySourceArabic(entry, rows);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /not the corpus row's bytes/);
  });

  test('a citation to a row that does not exist is a problem, not a pass', () => {
    // This is the defect: a sunnah.com number read against our Abd al-Baqi
    // corpus. 1164.01 is not a key in our files, so the check refuses rather
    // than comparing against a different hadith and finding it plausible.
    const entry = {
      sources: [
        { collection: 'muslim', cited: '1164.01', corpus_row: '1164.01', arabic: 'حَدَّثَنَا' },
      ],
    };
    const problems = verifySourceArabic(entry, rows);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /no such corpus row/);
  });

  test('a source with no arabic is fine — a citation-only source carries none', () => {
    const entry = { sources: [{ collection: 'muwatta', cited: '15/34', grade_line: '' }] };
    assert.deepEqual(verifySourceArabic(entry, rows), []);
  });
});

describe('the content file itself', () => {
  const path = join(ROOT, 'data/occasion-content.json');
  // Not a pass when the file is absent: this test exists to run over the file
  // the moment it lands, and it is skipped only while there is no file at all.
  // The checks above prove the instrument bites in the meantime.
  test(
    'every entry is a day the calendar computes, and every quote is the corpus’s',
    { skip: !existsSync(path) && 'data/occasion-content.json has not landed yet' },
    () => {
      const doc = JSON.parse(readFileSync(path, 'utf8'));
      const entries = doc.entries || {};
      assert.deepEqual(validateEntries(entries), [], 'key and shape problems');
      const rows = corpusRows();
      for (const [key, entry] of Object.entries(entries)) {
        assert.deepEqual(verifySourceArabic(entry, rows), [], `${key}: arabic vs corpus`);
      }
    }
  );
});

/**
 * (2026-12-26) The wiring: the invitation is where this content renders, so the
 * test drives the invitation, not the lookup. A content file whose keys no
 * surface ever asks for is dead weight however well-formed it is, and a surface
 * that asks with its own key (rather than the calendar's) would put the right
 * words on the wrong day.
 */
describe('the invitation carries the content for the day it names', () => {
  const path = join(ROOT, 'data/occasion-content.json');
  const entries = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')).entries : {};

  /** The first day in a two-year sweep whose next occasion is `key`. */
  const firstDayWith = (key) => {
    for (let d = new Date(2026, 0, 1); d < new Date(2028, 0, 1); d.setDate(d.getDate() + 1)) {
      if (hijriInviteState(new Date(d)).eventKey === key) return new Date(d);
    }
    return null;
  };

  test('a single day: the invitation carries that day’s entry', () => {
    const day = firstDayWith('arafah');
    assert.ok(day, 'the calendar names a day of Arafah inside the sweep');
    const st = hijriInviteState(day, entries);
    assert.equal(st.eventKey, 'arafah');
    assert.equal(st.content?.title, entries.arafah.title, 'the invitation carries the entry');
  });

  test('a span reaches the invitation too — the last ten nights are not dead content', () => {
    const day = firstDayWith('lastTenNights');
    assert.ok(day, 'the spans are candidates, so a span can be the next occasion');
    const st = hijriInviteState(day, entries);
    assert.equal(st.eventKey, 'lastTenNights');
    assert.equal(st.content?.title, entries.lastTenNights.title);
  });

  test('no entries: the day is still named, and nothing is invented for it', () => {
    const day = firstDayWith('arafah');
    const st = hijriInviteState(day, null);
    assert.equal(st.eventKey, 'arafah');
    assert.equal(st.content, null);
  });

  /** The first day whose Hijri date is month/day in the sweep. */
  const firstHijriDay = (month, day) => {
    for (let d = new Date(2026, 0, 1); d < new Date(2028, 0, 1); d.setDate(d.getDate() + 1)) {
      const h = toHijri(new Date(d));
      if (h.month === month && h.day === day) return new Date(d);
    }
    return null;
  };

  test('inside a span, the card names the span rather than the next day event', () => {
    // 22 Ramadan: the twenty-seventh night is five days away and Eid is eight.
    // A card that advertises Eid in the middle of the last ten nights is worse
    // than no card.
    const day = firstHijriDay(9, 22);
    assert.ok(day, 'the sweep reaches 22 Ramadan');
    const st = hijriInviteState(day, entries);
    assert.equal(st.eventKey, 'lastTenNights');
    assert.deepEqual(st.active, { day: 2, days: 10 });
    assert.equal(st.content?.title, entries.lastTenNights.title);
  });

  test('the span holds through its last day and is gone the day after', () => {
    const first = firstHijriDay(9, 21);
    assert.ok(first, 'the sweep reaches 21 Ramadan');
    // The day it starts is still "begins": the span is not yet running.
    assert.equal(hijriInviteState(first, entries).active, null);
    assert.equal(hijriInviteState(first, entries).eventKey, 'lastTenNights');
    const last = new Date(first.getFullYear(), first.getMonth(), first.getDate() + 9);
    const st = hijriInviteState(last, entries);
    assert.equal(st.eventKey, 'lastTenNights', 'the tenth night still holds the card');
    assert.equal(st.active?.day, 10);
    const after = new Date(first.getFullYear(), first.getMonth(), first.getDate() + 10);
    const gone = hijriInviteState(after, entries);
    assert.notEqual(gone.eventKey, 'lastTenNights', 'Eid is not inside the span');
    assert.equal(gone.active, null);
    assert.equal(gone.eventKey, 'eidFitr');
  });

  test('entries for other days: the invitation shows nothing rather than a neighbour’s words', () => {
    const day = firstDayWith('sixOfShawwal');
    assert.ok(day, 'the six of Shawwal is a day the calendar can name');
    const st = hijriInviteState(day, { arafah: entries.arafah });
    assert.equal(st.eventKey, 'sixOfShawwal');
    assert.equal(st.content, null, 'a missing entry is a silent card, not the wrong one');
  });
});
