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
