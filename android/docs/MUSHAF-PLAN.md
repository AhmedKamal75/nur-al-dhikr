# The mushaf, planned before it is coded

Ahmed asked for a native app that matches the web app, and named the mushaf page
he likes: page 534, the end of Ar-Rahman into Al-Waqi'ah, with the surah frame
between them. This note exists because the mushaf is the one screen that is a
different kind of problem from the other 48, and because the brief describes it
in a way the web app does not actually work.

Nothing here is code. It is what the web app does, verified by reading it, and
what that means for a native build.

## What the brief says, and what the web app does

The brief describes "a fixed 604-page layout with per-page line breaks". The
pagination is fixed. The line breaks are not: they are computed at render time.

`data/mushaf/N.json` for each of the 604 pages carries the page number, its juz,
and the chapters on it - each chapter with its number, English and Arabic title,
verse count, whether it starts on this page, and the verses that fall on it:

```json
{ "page": 534, "juz": 27,
  "chapters": [ { "number": 55, "titleEn": "Ar-Rahman", "titleAr": "الرحمن",
                  "verseCount": 78, "startsHere": false,
                  "verses": [ { "number": 68, "text": "فِيهِمَا فَـٰكِهَةٌ وَنَخْلٌ وَرُمَّانٌ" }, ... ] } ] }
```

There is no line, no row, no baseline and no per-line break in that file. What
the page looks like is produced by an auto-fit engine: `js/domain/mushafFit.js`
keys a committed scale by `auto|manual : fontScale : wrapWidth x wrapHeight`, and
`js/views/mushafReader.js` (798 lines) measures the page and scales it to the
surface. So the web app's promise is a fixed pagination with a fitted page, not a
stored facsimile of the printed page.

That distinction decides the native work. A native build from the stored text
reproduces the pagination and then has to fit the page itself; a native build
from a scan of the printed page would be a different app.

## What a native page has to reproduce

1. The pagination, from the same 604 files - one page, one screen, the same
   verses on it as the web app puts there. This is data, and it is the part that
   must be byte-identical in content: no re-derivation, no re-splitting.
2. The fit. Text sized to the page box, with the reader's font scale honoured and
   the same "auto" and "manual" behaviour the web app offers, including what
   happens on a page turn: the last committed scale stays on screen until the new
   page is measured, which is what stops a page turn from flashing.
3. The paper. `assets/css/quran.css` carries `--mushaf-paper-*` themes set per
   page - `night`, `amoled`, `royal-black`, `madinah` (green rules, as the
   printed Madinah edition), `cream` - and the frames, corner medallions and the
   cartouche all take `--mushaf-gold`, which is #a8823a on paper and #d4bd77 on
   the dark papers.
4. The furniture: surah header between chapters, ayah markers (the verse numbers
   are data, the rosette is drawing), the juz and page furniture, and the
   bismillah rule for a chapter that starts on the page.
5. The type. The web app serves Amiri, AmiriQuran and Scheherazade New from
   `assets/fonts/`, and the mushaf page reads `--mushaf-font-family` falling back
   to `--font-arabic`. The native build needs the same faces bundled, with the
   same fallback order, or the page will fit differently for the same text.

## Open questions to settle before the first line of mushaf code

- **Is a fitted page acceptable, or does he want the printed page's own line
  breaks?** A fitted page keeps the pagination and the look but the lines fall
  where the device puts them. A true facsimile needs per-line data that the repo
  does not have. This is his call, and it is the single decision that changes the
  size of the work.
- **Which font is the mushaf actually drawn in?** `--mushaf-font-family` is set
  somewhere; finding its value is a five-minute read and it must not be guessed,
  because the fit depends on the face's metrics.
- **What does the fit engine do at the extremes** - a very short page (the end of
  a surah) and a page whose text overflows at the reader's maximum font scale?
  The web app has an answer; the native build must copy it rather than invent one.
- **Do the 20 routes without reference stills include the mushaf?** If there is
  no captured still of page 534 from the web app, the native build is porting
  from CSS rather than from a picture, which is the case the inventory's own
  limitations warn about.

## Order I would build it in

1. The data: bundle the 604 page files and prove on the JVM that page 534 holds
   the verses the web app puts there, chapter boundaries included.
2. One static page at a fixed size, in the right font, with the surah header and
   the ayah markers - no fit, no themes. This is the picture that says whether the
   look is right, and it is the first still worth sending.
3. The fit, with the same key and the same held-scale behaviour on a page turn.
4. The papers and the gold, because they are the part he pointed at.
5. The interactions last: jump, bookmarks, page find, player - each of which is a
   screen entry in its own right in `docs/FEATURES.md`.

## What this note is not

It is not a plan of record. The plan of record is `docs/FEATURES.md` once it
lands in the repository, and this note is subordinate to it: if the inventory
says something different about S10, the inventory wins and this file gets
corrected. It exists so the mushaf does not arrive at the end of a build order
having never been thought about, which is what Ahmed's message asked for.
