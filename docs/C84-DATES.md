# C84 — the dates batch: the census

The dates were the last exemption on the rendered-language allow-list. Twenty-nine
places ask the platform to format a date; twenty-five of them now ask for Arabic
digits explicitly, and four are pinned Latin with a reason written here.

## Why the calls change at all

`toLocaleDateString('ar')` does not promise Arabic-Indic digits. It leaves the
numbering system to the platform's ICU data, and that has been Latin on some
builds — so the same code renders «٢٠ ديسمبر» on one machine and «20 ديسمبر» on
another. A date is not the place to discover which one the browser picked. Every
changing call now goes through one helper, `dateLocale` (`js/core/i18n.js`), which
returns `ar-u-nu-arab` for Arabic and the call site's own English locale
otherwise. The English locale stays the caller's choice, because `en-US` and
`en-GB` order the day and month differently and that is not this batch's business.

## The 25 that change

Each line is `file:line` and what it renders.

| Where                            | What                                        |
| -------------------------------- | ------------------------------------------- |
| `js/ui/calendarModals.js:98`     | the day label in a calendar event's dialog  |
| `js/views/zakat.js:197`          | the date on a zakat note                    |
| `js/views/checklist.js:20`       | the weekday letter above a day column       |
| `js/views/ambient.js:144`        | the ambient screen's date line              |
| `js/views/offline.js:18`         | "downloaded on" in the offline panel        |
| `js/views/ramadan.js:387`        | the Ramadan day rows                        |
| `js/views/khatma.js:26`          | the khatma plan's start and end dates       |
| `js/views/statistics.js:359`     | a day label in the review calendar          |
| `js/views/statistics.js:362`     | the full day label for the same day         |
| `js/views/statistics.js:382`     | a day label in the focus calendar           |
| `js/views/statistics.js:393`     | the focus month label                       |
| `js/views/prayer.js:256`         | the aria-label on a week-strip day          |
| `js/views/prayer.js:257`         | the visible week-strip letter               |
| `js/views/prayer.js:275`         | the prayer log's month label                |
| `js/views/prayer.js:289`         | a day label in the prayer log               |
| `js/views/prayer.js:305`         | the date above the prayer log               |
| `js/views/prayer.js:666`         | the month name in the printed timetable     |
| `js/views/calendar.js:227`       | a day label in the Hijri/Gregorian grid     |
| `js/views/calendar.js:243`       | the calendar's month label                  |
| `js/views/calendar.js:271`       | today's Gregorian line under the Hijri date |
| `js/views/calendar.js:306`       | an event row's date                         |
| `js/views/home.js:1040`          | a saved event's date on Home                |
| `js/views/home.js:1644`          | the hadith review chip's due date           |
| `js/views/quran.js:121`          | a memorisation item's due date              |
| `js/app/handlers/worship.js:383` | the worship log's month label               |

## The 4 that stay Latin, and why

A pinned call with no reason is indistinguishable from a missed one, so each of
these says why it is pinned, in the code as well as here.

1. **`js/views/calendar.js:74`** — an upcoming event's date, inside a
   `dir="ltr"` span beside the event's clock time. The whole run reads
   left-to-right as one line; Arabic-Indic digits inside it would put the digits
   in one direction and their separators in the other.
2. **`js/views/calendar.js:88`** — the recurrence row on the same card, same
   `dir="ltr"` run and same reason.
3. **`js/views/statistics.js:216`** — the review window's "since" date. The
   streak and total cards beside it still print Western numerals in both
   languages: `reviewStatCard` renders `${Number(n) || 0}`, a raw JS number that
   never went through the count formatter 5.17.313 introduced. So this date
   matches its neighbours, and the pin's reason still holds as written.

   Re-checked from the tree rather than from the S11 decision record, because
   5.17.313 converted the app's own counts and the sweep came back clean. Both
   are true at once, and this is why: the review block only renders when there
   is review data, and the sweep walks a fresh profile, so it has never seen
   those cards. The result is a real inconsistency that is invisible to the
   gate: on a device with practice data, an Arabic reader sees «٢٠ ديسمبر ٢٠٢٦»
   as the window's start and Latin streak numbers in the cards beside it.
   Converting `reviewStatCard` is a counts change, not a date change, so it is
   recorded here rather than folded into this batch.

4. **`js/views/home.js:1564`** — the hadith review chip's due date, pinned for
   the same reason as the statistics date it sits beside (B82).

One adjacent pin is not a date and is unchanged: `js/views/qibla.js:56` formats a
distance in kilometres and miles with `numberingSystem: 'latn'`, because the
numbers sit inside `dir="ltr"` with their unit abbreviations.

## The era suffix

Two places wrote `AH` into a string by hand: `js/views/ramadan.js:325` and
`js/ui/calendarModals.js:105`. Both now use the key the calendar and the home hero
already use, `calendar.ah` («هـ» / "AH"), so the era follows the interface
language instead of the source file. That is a word, not a format: an Arabic
reader expects «هـ» after a Hijri year and a Latin reader expects "AH", and
neither should appear in the other's interface.

## Not in this batch

- `js/views/favorites.js:53` picks a collation locale for `localeCompare`, not a
  date. No digits are involved.
- `js/domain/timezone.js` formats with a fixed `en-US` because it is reading an
  offset, not showing a date to a reader.
- `js/views/studyTray.js` and `js/views/tafsirPanel.js` use `'ar'`/`'en'` as
  dictionary keys for an iʿrāb line, not as locales.
