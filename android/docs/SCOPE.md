# Scope: what the native app does not do, and why

A surface the app does not have is not automatically a bug. This file exists so the
next person can tell a decision from an omission without asking, and so nobody builds
a thing twice or apologises for something that was settled.

## The web-only reading surfaces

**Word study, translation, tafsir and Iʿrab, and recitation are web-only.** The
native app draws the mushaf page, turns it, zooms it and carries the reader's place;
it does not open a word, does not show a translation or a tafsir, and does not play a
recitation.

This is a scope decision taken when the app was started, not an unfinished piece of
it. The native app was asked for as a native reader with its own surfaces - the
prayer countdown, the times, the adhkar, the widget, the alerts - carrying the deep
reading inside it. The reading _tools_ stayed on the web, where they already existed
and where the text, the translations and the recitation audio are maintained.

What that means in the app, so it is not discovered by surprise:

- Tapping a word in the native reader does what tapping the page does: it toggles the
  chrome. There is no per-word control, because there is nothing for one to do. This
  is deliberate. A tap that looked like it would open something and did nothing would
  be the fault HARNESS.md and UI-RULES.md describe - a control that lies.
- There is no "open in the web app" prompt from inside the reader. Sending a reader
  out of an app to a website is a worse answer than silence.

## This is debt, not settled scope

A native reader who wants word study has nowhere to go inside the app. That is a real
cost, and it is the reason this is written as debt rather than as a boundary that
will never move. Whether the native app should grow these surfaces, and in what
order, is a question for Ahmed - not for whoever is building next.

## Where the reason is recorded in code

`MainActivity.kt` carries a short comment at the points where the app hands a reading
route to the web. That comment is a pointer, not the record: this file is the record.
