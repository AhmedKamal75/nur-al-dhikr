# The mushaf, planned before it is coded

## THE RULE THIS PAGE IS BUILT ON: ITS NUMBERS ARE MEASURED, NEVER CARRIED

Three faults on this page were the same fault: a number true of one thing, used
as if it were true of another.

- **The stretch ceiling was 3.5em.** That is a fact about KFGQPC Uthmanic HAFS at
  40px, where a tatweel advances 0.185em and 3.5em is 18.9 tatweels. Carried to
  any other face it silently becomes a different design. The ceiling is now a
  **count of tatweels**, and the face is measured at render time.
- **The constant was named MAX_JOIN_EM**, which made an em value look like a
  decision rather than a measurement, so nobody could see the fault by reading
  it. A name that says what a number is about is part of the number being right.
- **The test counted full lines**, and the page could satisfy the count by
  stretching harder. On page 534 at 4.5em it filled ten of thirteen and looked
  like ropes pulled through words, while the page that reads as a print (451 at
  3.5em) scored lower. A measure the defect can satisfy is not a measure.

So: every number below is stated with the thing it was measured on, and anything
that travels between faces, sizes or pages is expressed in a unit the new context
also has - tatweels, not em; words, not whitespace tokens; lines accounted for,
not lines that happen to fill.

### Measure the problem, then one thing you assumed

Four separate stretch measurements were made on this page before anyone checked
whether the problem was the stretch. The type ratio, the line breaks and the page
proportion were all downstream of it, and all three went unexamined until the
stretch numbers had been tuned four times.

The habit that would have found it in the first hour: measure the thing you
believe is wrong, then measure one thing you have been taking for granted.

### A number's unit is part of the measurement

A fraction of a column is only the same quantity if it is a fraction of the same
thing. The print's longest ink run is 0.109 of the column - that is letters AND
tatweels. A tatweel allowance of 0.109 of the column therefore draws runs of
about twice the print's, because the letters in the run are still there. The
page's own letter baseline (0.060 of the column, measured on the app's own
stills) has to come out of the print's number first: 0.109 - 0.060 = 0.049 of
tatweel.

And note that the app's five is not the print's five. The print's own kashida
cannot be counted in tatweels from a photograph - a photo gives the length of a
bar in pixels, not the advance of the print's tatweel. The app's five is the
allowance that makes the app's face draw a run the same fraction of the column
as the print's longest. It is a match to a measurement, not a copy of a count.

Four faults in one day were the same fault - an em that was a fact about one
face, a per-join cap on a quantity the eye sees per run, an ink-run fraction used
as a tatweel allowance, and a count of full lines that stretching could buy. Each
was a number true of one thing used for another. So: state what a number was
measured ON and IN, and when it moves, convert it through a measurement rather
than through arithmetic.

## THE TYPE SIZE, AND THE ONE-WAY CORRECTION THAT HID IT

The app set its type as line height divided by 3.9, which is 0.222 of the line
pitch. The print's own page is at 0.296 - 21px of type on a 71px pitch. So the app
was setting type at three quarters of the print's size relative to its lines, and
every line then needed a stretch to reach an edge it could never reach. That is
why four separate stretch measurements all came back looking like a stretch
problem.

Measured on page 534, same ceiling and same line breaks, only the type changed:

|                              | lines filled | worst run |
| ---------------------------- | ------------ | --------- |
| fitted type (0.222 of pitch) | 10 of 13     | 2.69em    |
| print's proportion (0.296)   | 11 of 13     | 1.24em    |

The reason it survived so long is a design fault worth naming: **the fit could
only correct downward**. It shrank the type when the widest line overflowed and
never grew it when the page was too small, so a page set too small stayed too
small, and the widest-line fit never bound. A one-way correction cannot recover a
two-way error.

The type is now the print's proportion of the column (0.0394), with the fit kept
as a downward correction for a page that genuinely overflows.

**0.296 IS A MEASUREMENT OF THE PRINT, NOT A FREE PARAMETER.** It is 21px of type on
a 71px pitch on the page being reproduced, and it is not free to be re-derived from
the layout: any code that computes the ratio from the box it has will re-derive it
from a fit that can only shrink, and land back on 0.222 with the same four stretch
measurements looking like a stretch problem. If the print changes, measure the new
print; do not recompute the ratio from the page the app drew.

## ON A PHONE THE PAGE IS WIDTH-BOUND

A mushaf page is proportionally taller than the space a phone has under its
chrome, so fitting the page to the width always leaves vertical room over. The
only choices are where that room goes and what fills it:

- The page starts at the top of the space below the bar and the room sits below
  it, because the top of a page is where a reader's eye starts and a gap above it
  reads as a page that has slid down.
- The chrome lives in that room rather than eating the page's height. Chrome
  should occupy space the page cannot use, not space it could.

## THE READING ROUTE FLAG

The reading route opens the web app. The native mushaf is reachable from it
behind a switch that is **compiled out of release builds** (`BuildConfig.DEBUG`),
so a reader cannot land in an unfinished surface.

**Turning the flag on** needs, on a real device: page turning, last position,
surah jump and page bookmarks green, and the panel handoff landing on the same
page and verse so closing the panel returns to it.

**The flag comes off** - it does not merely become a default - when the native
screen covers what a reader actually uses on this route:

- tafsir (16 editions, 8 bundled)
- translations (5 editions)
- word study (grammar, i'rab, roots, lexicon)
- recitation audio (312 catalog voices)
- search, bookmarks by ayah and word, the khatma plan

Until then the panels are handed to the web view deliberately: a reader taps for
tafsir and lands in tafsir on the same verse, in something they can close back to
the page they were on. A navigation jump that loses the page is worse than not
having the panel, because it teaches the reader that tapping is a risk.

A flag with no removal condition is how a codebase ends up with two reading
surfaces and nobody able to say which one is real.

## WHAT FIXED MODE ACTUALLY REPRODUCES

Fixed mode reproduces **QUL's transcription of the 1405H Madinah print, not the
print**. They are different things on at least two of the twelve visible lines of
page 534, and the transcription is what ships because it is licensed and
machine-readable. The stretch fills the gap the transcription opens; it is not
compensating for a fault in our own work.

Two consequences worth stating before anyone tunes anything:

- The app's lines average 7.6 words over page 534's thirteen verse lines (8, 8,
  7, 10, 7, 9, 8, 7, 7, 8, 5, 9, 6). The page is not sparse; it is full of words.
- The print's own per-line word counts cannot be recovered from the photograph we
  have. Its words are set so tightly that the gaps between them are 6-8px and the
  gaps inside a word are 2-5px, so any threshold that separates them is a guess.
  A sharper photograph of the same page would settle it.

And the proportion that does not depend on the page's cropped edges: the print's
text block is 544 wide on a 71px line pitch, a column 7.5 pitches wide; the app's
is 848 wide on a 92px pitch, 9.2. The app's column is about 23 per cent wider
relative to its line pitch, which is why its type comes out smaller relative to
the column (0.024 of the column, against the print's 0.039) and why the stretch
has more to close.

## THE DESIGN: TWO RULES AND A SIZE

**Rule one: cap the run at the print's longest.** The ceiling is a fraction of
the text column - 0.109 - measured off page 534 of Ahmed's print: the longest
unbroken ink run on any line, against a column that is 533px wide on all
fourteen text lines of the photo, so the fraction is not distorted by
perspective. It is a ceiling a hard line may reach, not an amount each join
takes.

**Rule two: share the residual across every join the line offers.** The print's
own longest run ranges from 0.038 to 0.109 of the column across one page: it
sets the line first, then shares what is left over across whatever joins that
line has. Sharing is what produces that range. Putting the stretch in as few
joins as possible spends the whole ceiling on every line it can and gives a flat
page at the ceiling instead of the print's comb.

**And a size.** The reader turns type size, not stretch. As the size goes up,
lines fill with less stretch and fewer end short; as it goes down, more end
short. The ceiling does not move with the size, which is why the control is
smooth - a control wired to the ceiling itself sat still for three steps and
then jumped five lines at once.

Fixed mode is therefore **the print's line breaks, stretched no more than the
print stretches**. Flow mode never stretches at all. The two modes are a number
apart, not a mechanism apart.

### The numbers that were wrong, and why

These were given to Ahmed and are superseded. They are kept here rather than
deleted, because a number that quietly changes is worse than one that is
visibly dead.

- **The ladder at 2.5/3.0/3.5/4.0/4.5em** (534 filling 6, 5, 5, 5, then 10
  lines) counted AYAH NUMBERS, not lines. The line plans were held in a map
  keyed by the ayah number, and a long ayah occupies several lines that all
  carry the same number, so the map kept only the last plan of each ayah. Every
  count from that page counted ayahs, and every earlier line of a multi-line
  ayah was DRAWN WITH A NEIGHBOUR'S PLAN. Dead.
- **"18 tatweels per join, 6.05em worst"** measured a cap on joins when the eye
  sees runs: two adjacent join points in one word merge into a single run, so
  the drawn run could be twice the budget. Dead.
- **"The app draws 0.228 of the column against the print's 0.109"** was measured
  on stills drawn under the map bug. The direction (the app stretches about
  twice as far as the print) is probably still right; the numbers are not. Dead
  pending re-measurement.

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

## Two surfaces, and the second one already exists

Ahmed's answer - "make the text flow right and keep the fixed form as a default"

- describes exactly what the web app already has, in two views. So the native
  build copies both rather than inventing a second one.

**The fixed page (default).** `js/views/mushafReader.js`: 604 pages from
`data/mushaf/N.json`, fitted by the engine described above, with the paper
themes, the surah frames, the ayah rosettes, jump, bookmarks, page find and the
player.

**The flow view.** `js/views/quran.js` (768 lines): the surah list of all 114,
and a per-surah reading view whose verses are an `ayah-list` - reflowed text,
not a fixed page. It carries the bismillah, per-ayah audio, tafsir, word-by-word
study, tajweed colouring and a chrome-free immersive mode
(`quran-toggle-immersive`). It is a full reading surface in its own right, not a
fallback.

**Switching between them is a control, not a setting:** `quran.viewInMushaf` in
the surah view opens the same surah in the fixed page
(`mushaf-open-at-surah`, `js/app/handlers/quran.js:515`), and the home screen's
continue card uses the same action. That resolves the two questions that were
open, and both answers are facts about the web app rather than choices:

- **Does the flow view share the fit engine? No.** The fit key belongs to the
  fixed page: it is the page box and the reader's font scale against a committed
  scale. The flow view reflows by layout and has no scale at all. In the native
  build the flow surface uses the text layout, not the fit engine, and the fit
  key stays attached to the fixed page where it belongs.
- **Does the reader's place carry across? At surah granularity, not verse.**
  The switch resolves the surah to its first page through `mushaf-meta.json`'s
  `surahFirstPage` map. A reader on verse 68 of Ar-Rahman lands on the page that
  begins Ar-Rahman. That is the behaviour to copy; improving it to verse
  granularity would be a change, not a copy, and would need its own decision.

  **What that costs the reader, stated plainly:** someone reading Ar-Rahman,
  stops at verse 68, switches to the fixed page, and is put back at verse 1 of
  the same surah. They then have to find their place by eye in a page of Arabic
  they were in the middle of. The web app does this today, so the native app
  does it too - it is a copy, and this note is here so nobody later mistakes it
  for a bug to fix quietly, or for something the port introduced.

## What the fixed page has to reproduce

1. The pagination, from the same 604 files - one page, one screen, the same
   verses on it as the web app puts there. This is data, and it is the part that
   must be byte-identical in content: no re-derivation, no re-splitting.
2. The fit. Text sized to the page box, with the reader's font scale honoured and
   the same "auto" and "manual" behaviour the web app offers, including what
   happens on a page turn: the last committed scale stays on screen until the new
   page is measured, which is what stops a page turn from flashing.
3. The paper, and the gold that shifts with it. `MUSHAF_PAPERS` in
   `js/core/config/views.js` holds **eleven** papers - ivory, sepia, parchment,
   white, madinah, cream, royal-black, mint, rose, night, amoled - each with a
   ground, an ink and a border. `--mushaf-gold` is paper-scoped, not one colour
   (`assets/css/quran.css:705-734`): **#a8823a** on the light papers,
   **#d4bd77** on night, amoled and royal-black, **#1e7a5a** on madinah - the
   printed Madinah edition rules its margins in green, not gold - and **#8f6b1d**
   on cream, the Indo-Pak print. The frame, the corner flourishes, the margin
   medallions and the surah cartouche all read it, so a port with one gold value
   ships a gold-framed Madinah page, and the Madinah frame is the one Ahmed
   pointed at.
4. The furniture: surah header between chapters, ayah markers (the verse numbers
   are data, the rosette is drawing), the juz and page furniture, and the
   bismillah rule for a chapter that starts on the page.
5. The type, as a reader setting rather than a fixed face. The web app serves Amiri,
   `assets/fonts/`, and the mushaf page reads `--mushaf-font-family` falling back
   to `--font-arabic`. The native build needs the same faces bundled, with the
   same fallback order, or the page will fit differently for the same text.

## Decided, not open: the page is fitted, not a facsimile

A true facsimile of the printed page - the Madinah edition's own line breaks,
row by row - is **rejected**, and not because it is hard. Line data now exists:
`android/app/src/main/assets/mushaf/lines.json` carries, for every page, which
words of our own text sit on which of the print's fifteen lines, and the build
draws on it. What it does not carry, and what no public source carries, is
**where those lines sit** - there are no positions - and the page fonts do not
carry the print's line widths either: on ten pages measured in their own fonts
the widest and narrowest line of a full page differ by 17% to 34%. So a
facsimile would be a page whose line breaks are the print's and whose
justification is ours, which is an invented printed page wearing this app's
name. The page is justified by us, and it is called an approximation.

The web app's promise is a fixed pagination with the page fitted at render
time, and copying the web app is the whole brief. **The two sides are different
mechanisms serving the same mushaf**: the web flows its own data and fits the
page at render time, while the native page draws on the print's grid - fifteen
lines, eight on the first two pages - and fills each line with kashida. A port
that assumes one model is the other is the mistake to watch for, and the
inventory already caught it once in `docs/FEATURES.md`'s D-04 note.

So the native build reproduces, exactly: the same pagination from the same 604
files; the same fit, including the committed scale held across a page turn; the
same eleven paper themes, with the four paper-scoped golds (#a8823a on the light
papers, #d4bd77 on night/amoled/royal-black, #1e7a5a on madinah, #8f6b1d on
cream); the same three faces as reader choices (Amiri, AmiriQuran,
Scheherazade New), because the fit is metric-dependent and swapping a face
silently moves where a page breaks - with the page itself set in the Complex's
Uthmanic text font, chosen for the print's letterforms and for a tatweel that
kashida can use, and recorded with its terms in [SOURCES.md](SOURCES.md);
and the same surah headers and ayah rosettes, with the numbers from data and the
rosettes drawn.

What is still open is narrow: what the fit does at the extremes (a very short
page, and a page that overflows at the reader's maximum scale), and whether a
reference still of page 534 exists from the web app to port from rather than
from CSS.

The typeface is not open. `MUSHAF_FONTS` in `js/core/config/views.js` is a reader
setting with four choices, each a family stack with a name in both languages:
`amiriQuran` (Amiri Quran, Amiri, Traditional Arabic, serif), `scheherazade`
(Scheherazade New, Amiri Quran, ...), `amiri` (Amiri, Traditional Arabic, serif)
and `system` (the device's own Arabic font). The page carries the choice as
`--mushaf-font-family` and as `data-mushaf-font`, with a line scale clamped to
0.85-1.3, so the native build needs all three bundled faces plus the same
fallback order and the same clamp.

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
6. The flow view as its own cut, after the fixed page: it is a different surface
   with different behaviour (reflow, per-ayah audio and tafsir, word-by-word
   study, tajweed), and it shares no fit with the page above.

## What this note is not

It is not a plan of record. The plan of record is `docs/FEATURES.md` once it
lands in the repository, and this note is subordinate to it: if the inventory
says something different about S10, the inventory wins and this file gets
corrected. It exists so the mushaf does not arrive at the end of a build order
having never been thought about, which is what Ahmed's message asked for.

## Where this note was wrong, and which document wins

Two facts in the first version of this note were wrong, and wrong in the way that ships: they would have produced a page that looks finished and is not what the web app draws.

- It said "five paper themes". There are eleven (MUSHAF_PAPERS, js/core/config/views.js). A port built from that sentence ships five and drops six.
- It said "the same gold", with two values. There are four, scoped per paper (assets/css/quran.css:705-734), and on the Madinah paper the gold is not gold at all - it is green #1e7a5a, which is the frame Ahmed pointed at when he sent page 534.

Both came from reading the CSS by eye instead of the data. The correction came from the inventory, checked against the tree, and the inventory wins: where this note and docs/FEATURES.md disagree, the document is the authority and this note is corrected, not the other way round. Until the document carries the paper and gold tables, the tree is the authority for any styling fact and this note is not.

## The page is the print's, and the text is never touched

The mushaf page is drawn on the 1405H print's line grid: fifteen ruled lines to
the page, eight on pages 1 and 2, each line running the width of the page, with
the surah name and the bismillah occupying two of the fifteen and centred. The
grid comes from QUL's KFGQPC V1 layout, which agrees with our pagination on all
604 pages (V2 disagrees on 36, so the edition was chosen by measurement rather
than by name). `android/docs/SOURCES.md` records where those bytes came from and
on what terms.

**The page fills its lines with kashida, and the stored text never changes.** A
printed line reaches both edges by elongating the join between two letters; the
app does the same by inserting U+0640 at legal points - between a letter that
connects forward and one that connects backward, never through a mark, never
after a letter that ends the stroke - capped at three tatweels per join so the
stretch stays invisible. **Those tatweels exist only in the string drawn on
screen: the corpus in `assets/mushaf/` is untouched, and a reader who copies a
verse gets exactly the bytes they would have got before.** A line that cannot
reach the width inside the cap is centred and left short rather than dragged by
one long stroke, because a line slightly short is invisible and a strained line
is the first thing the eye finds.

The page keeps the print's proportions - about 17 by 24 - and is centred in the
surface rather than stretched to it. On a phone that means the page is shorter
than the screen and the type is small (6.8sp at 297dp, about 9sp at 393dp),
which is geometry rather than a fault: the print's page is 41 em wide whatever
the device. That is why the page pinches to zoom and why the classic reader
exists - the page is for recognising the page, the reader is for reading.

## What the page fonts give, and what they do not

The King Fahad Complex publishes a page font per mushaf page (QCF_P001 ...
QCF_P604), and every word carries a glyph code that only that page's font
draws. Together they give the print's **letterforms, roundels and word shapes** -
the things a reader recognises at a glance.

**They do not give the print's line widths, so the page still has to be
justified.** Measured on ten pages spanning the book (10, 50, 100, 200, 300,
400, 500, 550, 600, 604), each page's words taken from the same distribution as
its font and grouped by the line numbers that distribution returns, then summed
in that page's own font: the widest and narrowest line on a full page differ by
**17% to 34%**. A page whose lines differ by a quarter of their width is not the
print, and no arrangement of the glyphs makes it so.

**Kashida cannot close that gap on the glyph route.** A word glyph in
QCF_P534 is 124.6 wide at size 100; the same glyph followed by U+0640 TATWEEL is
173.0, and the difference is the font's fallback glyph for a character it does
not contain - inserting a tatweel draws a missing-glyph box inside the line, not
a stretch. The only way to fill a glyph line is space between the words, and the
font's own space is 4px at size 100: closing a 25% gap needs each gap grown to
about forty times the font's space. That is the "uneven word spacing" that makes
apps turn justification off for these fonts, and it is why the glyph route is
not the better page.

**Per-line glyph positions do not exist in any public source**, so a true
facsimile - every line placed where the print places it - is closed as
unavailable. Checked and closed: QUL's layout carries page, line, type, centring
and first/last word ids and no coordinates; quran.ws's bundles carry per-ayah
glyph strings; quran.com's API carries per-word glyph codes and line numbers.
None carries an x position. This is recorded so nobody spends another evening
looking.

**So the page is an approximation, and it is called one everywhere.** The
mushaf draws the 1405H print's fifteen lines from QUL's layout, in our own text,
filled by kashida at legal joins - the print's own mechanism - with the reader's
own typeface. The page fonts remain the one thing that would make it exact, and
they cannot, for the reason above.

## The glyph route, recorded as failed for three reasons

The route that would have set each page in its own QCF page font is closed, and
it failed for three separate reasons rather than one. All three are recorded so
nobody reopens it on the strength of the first alone.

1. **There are no per-line positions.** QUL's layout carries page, line, type,
   centring and first/last word ids; quran.ws's bundles carry per-ayah glyph
   strings; quran.com's API carries per-word codes and line numbers. None
   carries an x position, so the print's own line placement cannot be rebuilt.
2. **The page fonts do not give the print's line widths.** Ten pages, each in
   its own font with its own codes: 17% to 34% spread between the widest and
   narrowest line on a full page.
3. **Its line division was not the layout's either.** On page 534 the glyph data
   splits one word differently from the layout at three boundaries (lines 4/5,
   9/10 and 14/15). The totals agree - 126 glyphs for 126 layout words, because
   the layout counts some joined words as two - so this is a boundary
   disagreement, not lost text.

**On lost text, which is the failure this feature cannot survive.** Two checks
answer it, and both are cheap:

- The fifteen line ranges cover every word of every verse on the page: 99 of 99
  words on page 534. A page's lines either cover its text completely or the
  generator refuses to write the page.
- The line generator compares its own word count with the layout's per page and
  refuses any page where they disagree. On the 1405H layout, 0 of 604 pages
  disagree.

A short line is therefore a justification outcome, never a sign that words fell
out. That distinction is worth keeping in front of anyone who reads a still at
a size where a word cannot be made out.

<!-- ci retrigger after dependency resolution failure -->

## THE BUILD'S DEPENDENCY SET IS NOT RELIABLY REACHABLE

Recorded on 2026-12-25, because it blocks anyone building this on a new machine
and it should not be discovered on the day someone tries.

Clean builds of `android/` failed on **dependency resolution**, before compiling
anything, in three separate runs:

| run         | head    | what failed                                                                                                                     |
| ----------- | ------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 51783201064 | 9474a0f | `org.jetbrains.kotlin:kotlin-reflect:1.9.22` (configuring the project)                                                          |
| 51792152693 | 0eb6dd9 | `kotlin-reflect:1.9.22` and `org.jetbrains:annotations:13.0` (emulator job), plus a Robolectric `android-all` fetch (build job) |
| 51783091443 | d409155 | `kotlin-reflect:1.9.22` in the Build job while the Emulator job, with a warm Gradle cache, succeeded                            |

The same coordinates returned 200 from Maven Central minutes after the failures,
and a clean build at 504a5fb resolved them. So this is not a withdrawn version -
it is the reachability of the repository from the runner: different artifacts, at
different points, minutes apart.

What that means:

- **A warm Gradle cache hides it.** The emulator job succeeding while the clean
  build failed is the proof; a new machine, or a runner with no cache, meets the
  failure with no explanation.
- **Do not fix it with a cache-restore step.** That hides the same fault the warm
  cache was hiding.
- **Do not pin one artifact.** Three different ones failed; a pin would fix the
  first and leave the rest.
- The next step, if a third distinct artifact fails, is a CI infrastructure
  question - whether the runner's egress to Maven Central is proxied,
  rate-limited, or retried at all - not a dependency question.

A clean-room build with the cache removed, once the app is nearer shipping, is
what proves the whole dependency set rather than the one artifact that happened to
fail first.

## The folio is not settled

The page number sits inside the frame at the foot, in the same cartouche the
print uses. The web page is about to move its folio below the frame and drop its
chrome pills, and when that lands the native page follows it. Until then this
position is the current one, not the agreed one: do not build around it, and do
not treat a still that shows it as a decision.
