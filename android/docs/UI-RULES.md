# Two rules this project learned the hard way

Both were found by looking at a still, after the code looked right. They are written
here because the next screen will be built by someone who reaches for the same
obvious thing.

## 1. A choice the reader makes speaks their language, from the app's own words

An Arabic settings page was showing "Muslim World League" and "Islamic Society of
North America" on the chips that ask the reader to pick a calculation method. That
is the same fault as an English book name inside an Arabic citation: two scripts in
one line, on the screen where the reader is being asked to trust the app.

The rule: **anything the reader chooses from takes its label from the app's own
localised strings, never from a library's identifier.** The method chips use the web
app's `prayer.methodRegion.*` words; the citation map supplies the collection and
grade words; the surah names come from the app's own table. A `displayName` field on
a data class is a developer label until it has been through that.

Check it in both languages, because the fault only appears in one of them.

## 2. Style the viewport, not the thing that scrolls

A fade was added to the end of a horizontally scrolling chip row so a cut chip would
read as "there is more". It never appeared. The reason: a Row inside
`horizontalScroll` is measured at its **content** width, not the window's, so a
gradient placed on the Row lands past the last chip, off screen. The Box that holds
the Row is the viewport; the fade belongs there.

The general form: the thing you decorate is not always the thing the reader sees.
Measure from the window when the property is about the window.

## 3. A still must be able to fail, and must render the state it names

Two captures of the same layout at different widths came back byte-identical - the
narrow still was the wide picture under another name, and nothing complained because
the required-stills list only checked that a file existed. So:

- a still that claims a property asserts it (the narrow capture asserts the window is
  ~360dp, and the job asserts narrow != wide and Arabic != English);
- a check that cannot fail is worse than no check, and a metric the defect can
  satisfy is not a metric.

THE HARDER HALF IS THE SILENT ONE: a still must render the state it names. Two of
tonight's captures were taken through a harness that passed the composable its own
arguments, so the state being claimed - "no city set", "narrow width" - was never on
screen, and both looked like passes. The defence is that every capture passes the
state it is named for rather than whatever the composable defaults to, and that the
name is checked against what the picture can show.

## 4. A picker's chosen option must be on screen, and two swatches that look alike are a recorded cost

The palette row was a horizontally scrolling row. Eleven 44dp squares do not fit one
phone width, so the last of them sat past the right edge - and the still for True
Black, which is the eleventh palette, came back with no ring anywhere. The selected
state existed, was drawn in the right colour, and was invisible, because a picker
whose chosen option is off screen hides its own answer.

The web wraps that row instead (`.swatch-row { display: flex; flex-wrap: wrap }`,
`assets/css/components.css:3131-3135`), so all eleven are visible at once. The app now
uses a `FlowRow` for the same reason, and `PaletteRowTest` asserts the property rather
than the still: with each of the eleven chosen in turn, every swatch must be inside
the screen. A still claiming a property does not assert it - rule 3, in a row.

RECORDED, NOT FIXED. Emerald and True Black are filled with the same teal: both
palettes have `primary` #0F766E (the `PALETTES` array in `js/core/config/views.js`), and the web fills
each swatch with its primary alone (`js/views/settings.js:470`, `--sw-color:${p.primary}`).
Two of the eleven swatches are therefore identical squares, and the thing that
separates them - pure-black ground - is the one thing the swatch does not show. That is
the reference's design, so copying it is the safe default and this branch does neither
invent a two-colour swatch nor a visible name.

It is a real cost and it is the same class as the one that made the ring necessary: a
reader cannot tell two options apart by looking. It goes to the council with the other
design differences rather than into a palette branch. It is not urgent now that all
eleven are on screen: the cost is one tap, a reader who picks True Black sees the black
immediately and can pick again, which is a discoverable difference rather than a hidden
one.

## 5. A failure message is read through a logger that truncates it

Gradle's test logger prints the first two lines of an assertion's message and stops. A
diagnostic that threw a hundred and thirty lines of measurement on 1 January came back as
the header and one line (run 53107909607, `java.lang.AssertionError: DIAGNOSTIC` followed
by a single `DIAG palette=emerald root=411x707dp`), and nothing said the rest had been cut.

That cost a wrong conclusion the night before: a guard that looped over the eleven palettes
named three off-screen swatches for the first one, the log showed one entry, and the loop
was read as having stopped measuring when it had been reporting all along. The lesson is not
"print less" - it is that a check's evidence arrives through something that edits it, so:

- the first line of a failure message carries the whole finding, because the second line is
  the last one anybody is guaranteed to see;
- a set is summarised on line one, not listed down the page;
- and before concluding that a check did not report something, check whether the message
  was cut. "It did not say" and "it was not shown" are different findings.
