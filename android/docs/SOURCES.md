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

**Which edition.** The shipped grid is the **KFGQPC V2 (1421H print)**
layout, published by the Quranic Universal Library (QUL) under CC BY 4.0. That
is established in this tree now, not asserted by the file's own header: the grid
is generated from `data/mushaf/division.json`, which is generated from the
layout SQLite vendored at `data/qpc/qpc-v2-15-lines.db`, whose bytes are hashed
below. The chain is three files inside the repository and no step outside it.

An earlier revision of this file said the opposite - that the shipped bytes'
print was **unestablished in this tree**, that the only builder here was
`android/scripts/build-mushaf-lines.py` reading a V1 1405H mirror, and it carried
a V1-versus-V2 comparison table whose numbers it admitted it could not reproduce.
That was true of the tree it described and none of it is true of this one: the
builder of the shipped file is `scripts/build-mushaf-lines.mjs`, the V1 Python
script remains as history and produces a different shape, and the comparison is
a test rather than a past report - `tests/mushaf-line-division.test.js` rebuilds
the grid from the division and fails if the committed file has drifted from it.

One thing the tree still reproduces, checked rather than assumed: running
`scripts/apply-mushaf-pagination.mjs` against the shipped tree moves nothing -
6,236 ayahs read, 0 moving, 0 pages touched, 604 left untouched - so the page
files agree with `data/mushaf/pagination.json`.

**Where the bytes came from.** QUL publishes the layout as a SQLite file at
<https://qul.tarteel.ai/resources/mushaf-layout/kfgqpc-v2-layout-1421h-print>,
schema `pages(page_number, line_number, line_type, is_centered, first_word_id,
last_word_id, surah_number)`: 604 pages, 9,046 line rows, and an `info` table
naming it "QCF V2 ( 1421H print )". QUL's own download sits behind an account,
so the copy we hold came from the public mirror
<https://github.com/blueheron786/quranic-universal-library-mushaf-layouts>,
file `qpc-v2-15-lines.db.zip`, a mirror of QUL's data rather than QUL's own
bytes. The hashes record that honestly:

| Bytes                               | SHA-256                                                            |
| ----------------------------------- | ------------------------------------------------------------------ |
| the mirror's zip, 99,450 bytes      | `29941fa5e8504bc50a3007e2d1ef2f65280c483ea8b465662141f2ce7cdaed3d` |
| the SQLite inside it, 241,664 bytes | `26f1afbe0417bb9a724780a5f6ffb2a19d58a442836fc74b29f88c364667d6cf` |

The second row is `data/qpc/qpc-v2-15-lines.db` byte for byte, so the vendored
file can be checked against the published one without downloading anything. An
earlier revision of this section recorded the V1 (1405H) mirror's MD5s here,
because it believed the shipped grid was V1; those hashes are of a file the app
no longer draws from.

**Terms.** The QUL resource page for this layout states the licence as
**CC BY 4.0**, re-read on 27 December 2026 (page updated 18 November 2025). That is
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
own permission is needed for them. The Android app renders Unicode text in its
own typeface, so it takes none of them.

**Regenerating it.** `node scripts/build-mushaf-lines.mjs`, or the same command
with `--check` to compare the committed files against a fresh build without
writing. It reads `data/mushaf/division.json` and the page text and writes both
copies. The build refuses to run if its id sequence is not exactly as long as
the layout's last word id: one id per printed word is the whole contract, and a
sequence of any other length reads every boundary after the first disagreement
against the wrong word without anything on screen saying so. The committed file
is generated, so it is excluded from the format gate by path;
`tests/mushaf-lines.test.js` checks its properties and
`tests/mushaf-line-division.test.js` checks that it is a fresh build of the
division.

**One placement grouping, and two numberings.** Our text splits إِلْ يَاسِينَ
(37:130) into two tokens where the print counts one word. The text is not
changed and neither is its rendering. But the layout's word **ids** count
printed words, so that verse is one id there, while the grid's **ranges** count
written tokens, so they name units 3 and 4 - the pair the renderer slices. The
two are kept apart on purpose. A build that collapses them either drops
«يَاسِينَ» from the page or moves every line boundary after page 451 by one
word; both happened here, on 26 and 27 December 2026, and the second is why
2,069 lines on 154 pages were wrong until the correction of 27 December 2026.
The line break lands where the print puts it, on page 451 line 2, and the
sequence length is asserted so the two numberings cannot drift apart again.

## The text face: KFGQPC Uthmanic Script HAFS v2.2

The page needs a text face that carries the print's letterforms and accepts
kashida at its joins. The Complex publishes one: **KFGQPC Uthmanic Script HAFS,
version 2.2**, the Uthmanic text font rather than the per-page glyph fonts.

- File: `uthmanic-hafs-v22.ttf`, 297,688 bytes, md5
  `b68500062cf1487f5ac5449774813afd`.
- Origin: `https://fonts.quran.ws/assets/fonts/uthmanic-hafs-v22.ttf`, the same
  distributor as the page fonts.
- Name table: family `kfgqpc_hafs_uthmanic_script`, version 2.2, copyright 2010
  King Fahd Glorious Quran Printing Complex, ISBN 978-603-8010-15-0, accession
  1430/7278.
- Coverage: 608 mapped characters, 1,572 glyphs, and it has U+0640 TATWEEL, so
  kashida works inside the letters the way it does in a printed line.
- Embedding flag: `fsType` 0, installable embedding with no restriction.

**Its terms are not the page fonts' terms**, so they are recorded from the font's
own licence field rather than from a website. The licence grants, free of cost,
the rights to use, copy and distribute the font to anyone who obtains a copy
accompanying the licence. It then forbids selling, modifying, altering,
translating, reverse engineering, decompiling, disassembling or reproducing the
font, and provides it as is with no warranty. The copyright field adds that the
font may not be reproduced or modified without the Complex's express written
approval.

**What that means for us.** The file ships unmodified — no subsetting, no
renaming, no conversion — the app is free so nothing is sold, and the licence
text travels with the font in the app's notices. The word "reproduced" in the
conditions sits against the granted right to copy and distribute; it is read
here as barring a derivative font product rather than a copy inside software,
and that reading was put to Ahmed's agent before the file was added.

**One known difference from the print.** U+06DF ARABIC SMALL HIGH ROUNDED
ZERO - the mark over the waw in أُو۟لَٰٓئِكَ - is drawn as a filled dot by this
face, where the print draws a small open circle. It appears 3,988 times across
573 of the 604 pages, so it is on nearly every page and it is a face decision,
not a bug: every character in the page text exists in the font, nothing falls
back to .notdef, and at reading size a filled dot and an open circle are the
same dot. It becomes visible only when the page is magnified. A face that drew
it open at the same quality would be preferred; that is a reason to prefer a
face, not a reason to delay this one.

**Status: the page's face, in the app as of `829b054`.** The two faces it was
judged against, and the counts behind the choice, are in
[MUSHAF-PLAN.md](MUSHAF-PLAN.md).
