# Where the native app's content comes from

Every content file the app ships that was not written here is listed with its
provenance, its terms and the hash of the bytes we hold. A file with no entry is
a file nobody can trace, and this app's content is the Quran.

## Mushaf page lines — `app/src/main/assets/mushaf/lines.json`

**What it is.** Which words sit on which of the fifteen ruled lines of each of
the 604 pages of the Madinah mushaf: the line number, its type (`ayah`,
`surah` or `basmala`), whether the print centres it, and — for a line of verse —
the word ranges it carries, expressed as ranges into our own verse text. It is
line boundaries only. **No text is taken from it**: the app's Quran text is our
own and is not changed by this file.

**Which edition, and how that was established.** The KFGQPC V1 layout, the
1405H print. It was chosen by measurement, not by name. Running each candidate
edition's page boundaries against our 604 pages in `data/mushaf/`:

| Edition           | Pages that differ from ours |
| ----------------- | --------------------------- |
| KFGQPC V1 (1405H) | 0 of 604                    |
| KFGQPC V2 (1421H) | 36 of 604                   |

Our pagination is Tanzil's, page for page (0 of 604 differ against
`tanzil.net/res/text/metadata/quran-data.js`), and the 1405H print agrees with
it everywhere. The V2 result is reported alongside because a zero on its own
would not have shown that the comparison can tell two editions apart.

**Where the bytes came from.** QUL (the Quranic Universal Library,
<https://qul.tarteel.ai/>) publishes the layout as a SQLite file at
<https://qul.tarteel.ai/resources/mushaf-layout/kfgqpc-v1-layout-1405h-print>,
schema `pages(page_number, line_number, line_type, is_centered, first_word_id,
last_word_id, surah_number)`. Its download is behind an account: the URL
redirects to a sign-in page, and QUL's API is marked "coming soon". The file we
hold came from a public mirror instead —
<https://github.com/blueheron786/quranic-universal-library-mushaf-layouts>,
file `qpc-v1-15-lines.db.zip`, dated May 2025 — so it is a mirror of QUL's data
and not QUL's own bytes. The hashes record that honestly:

| Bytes                  | MD5                                |
| ---------------------- | ---------------------------------- |
| the mirror's SQLite    | `d43cf1cfc2c860b59b863ef313f12ed5` |
| QUL's published SQLite | `08dfa14d1099bcd0591925309234fbdc` |

They differ, which means QUL has either republished the file since the mirror
was taken or the mirror re-exported it. The content still passes the acceptance
test (0 of 604 pages differ). QUL's own file, obtained with an account, remains
the preferred provenance and would replace the mirror's bytes if it ever
arrives; nothing in the app depends on which copy was used, because the
committed `lines.json` is what the app reads.

**Terms.** The QUL resource page states the licence as **CC BY 4.0**. That is
what QUL publishes and it is what we rely on, with attribution to QUL and the
King Fahad Glorious Quran Printing Complex. It is recorded here with its
uncertainty rather than as settled fact: two open issues on QUL's own
repository ask whether that licence covers use inside an app and what credit
text they want, and both are unanswered as of 24 December 2026 —
[#1199](https://github.com/TarteelAI/quranic-universal-library/issues/1199)
(5 December 2026, which reports the same resources' licence field reading "Not
yet confirmed" at that time) and
[#1222](https://github.com/TarteelAI/quranic-universal-library/issues/1222)
(11 December 2026). If QUL answers, this entry is updated then.

**What we do not take.** The per-page glyph fonts (QPC V1, V2, V4) are separate
QUL resources with their own terms, and they are the part of this family whose
licensing is genuinely unsettled — #1222 asks whether the King Fahd Complex's
own permission is needed for them. The app renders Unicode text in its own
typeface, so it takes none of them.

**Regenerating it.** The conversion is `android/scripts/build-mushaf-lines.py`,
run against the layout SQLite and our `data/mushaf/*.json`. The committed file
is generated, so it is excluded from the format gate by path and its property
is tested instead: `tests/mushaf-lines.test.js` asserts that all 604 pages carry
the print's line count and that every word of every verse on a page sits on
exactly one line.

**One placement grouping.** Our text splits إِلْ يَاسِينَ (37:130) into two
tokens where the print counts one word. For line placement only, those two
tokens are one unit, recorded in the file's `groups` map. The text is not
changed and neither is its rendering; the line break lands where the print puts
it, on page 451, line 2.
