# What may legitimately be Latin in the Arabic interface

For B2, the rendered-language assertion. The hard part is not detecting Latin,
it is the allow-list, because a check that cries wolf gets switched off and then
the class is unguarded again. This is the list, with the reason each entry
earns its place.

## The assertion

For each route rendered in Arabic, walk visible text nodes and the `title`,
`aria-label`, `alt` and `placeholder` attributes. Flag an item when either:

- it contains three or more consecutive Latin letters, or
- it contains an ASCII digit (`0`-`9`) that is not covered below.

**Attributes are in from the start.** An earlier version of this note kept them
out: they are invisible, they were said to have their own parity test, and
including them doubles the false-positive surface. C89 killed that reasoning.
Half of the counts the app composes for the reader live in `title` and
`aria-label` and nowhere else — `js/views/checklist.js:48` renders «ح: 0/8» into
both on every day of the week strip — so a text-node-only sweep is blind to
exactly the half a screen-reader user always hears. The parity test they were
said to have is a string-layer test, and a count with no key is not in the
string layer.

**Latin digits are the same class one layer down.** The app composes a number,
does not pass it through `digits(n, lang)`, and the reader gets `0/5` inside an
Arabic sentence. The helper exists (`js/core/i18n/plural.js:39`) and is used
correctly two lines below one of the bugs (`js/views/home.js:154-155`). What
failed was never the capability; it was the rule that a number the app composes
for the reader belongs inside the string layer.

## How it is turned on

In the order C87 used, because it worked: run in report mode, fix what it names,
then enforce. Not assertion and fix in one commit — a false positive and a real
finding look identical when they arrive together.

## Allowed, with reasons

**Keys and references.** Ayah references (`2:255`), hadith numbers, a page
number inside a jump input, book ids in a URL, deep-link targets. This is N1's
key half: a reference a reader copies out to match somewhere else stays Latin,
and the app is right to render it that way in Arabic. The digits inside a key
stay Latin for the same reason, so a reference is one exception covering both
halves of the check.

**Keyboard shortcuts.** `Ctrl+K`, `Enter`, `Esc`, `Space`. A key name is what is
printed on the keyboard: a reader told «Ctrl+K» looks down and finds those two
keys, and a transliterated name finds nothing. The app already does this — the
Arabic string is `'palette.open': 'بحث سريع (Ctrl+K)'` (`js/core/i18n/ar.js:288`)
— so the exception records what the interface already decided rather than
inventing a rule. A shortcut is a key reference for the same reason an ayah
reference is: it has to match something outside the app.

**Run order is not digit script.** Several of the fractions this check finds sit
inside a `dir="ltr"` wrapper (`checklist.js:68`, `offline.js:184`,
`ambient.js:170`). That wrapper is about the order of the run, not which digits
are used: «٠/٨» inside `dir="ltr"` is still correct and the wrapper is still
doing its job. Converting the digits does not make the wrapper redundant, and
removing it to "fix" the direction would reverse the fraction.

**Form field values.** A value inside an input, above all a `type="number"`:
the gold and silver price fields (`js/views/zakat.js:68,71`), a jump-to-page
box, an amount. The control's value is machine-facing — the reader types digits
and the app parses them back — so it stays Latin and `dir="ltr"` while the
label beside it is Arabic. Converting what a control displays risks the field
for nothing. This is also why a release note cannot claim that prices read in
Arabic digits: the field is exactly where a reader would go to check, and they
would find Latin there.

**Version and build identifiers.** `v5.17.310`, and anything shown in About that
identifies the build. A version is a key.

**URLs, domains and licence names.** `sunnah.com`, `quran.com`, the repository
link, `CC0`, `Unlicense`. The provenance section exists to be checkable, and a
reader who wants to check it needs the Latin form.

**Proper nouns the styleguide already exempts.** Transliteration and proper
nouns are the documented exception — `Nūr al-Dhikr` on the certificate,
reciter names, `English` as the language's own name in the picker. The rule is
in §i18n and this list follows it rather than deciding it again.

**Content the reader asked for in another language.** If a translation toggle is
on, or the reader is viewing an English translation of a hadith, Latin is the
answer to their request. The sweep should render routes in the app's default
Arabic state and not toggle these, but the exception belongs on the list so
nobody "fixes" a translation later.

**Export artefacts.** Backup filenames, CSV headers, a share filename. These are
file names, not sentences.

**Device diagnostics.** The measurement values in Statistics
(`.statistics-details[data-gap-telemetry] .ranked-row__value`: `p95 41 ms`,
`p50 32 ms · max 42 ms`, `3 · 724 ms`) stay Latin in the Arabic interface. These
are developer diagnostics wearing Latin metric names and a Latin unit;
converting the digits while leaving `p95` and `ms` Latin would produce a mixed
string that reads worse than either choice. The split that is actually happening
on that screen is the principle, and it is worth naming: **the number a reader
can act on is in Arabic, the diagnostic is not.** The sample count beside them
is already Arabic (`٤٢ عيّنةً`), because a count is a thing the reader can act
on. This is a permanent allow-list entry, not an exemption with a clearer.

## Named temporary exemptions

An exemption is not an allow-list entry. An allow-list entry says the Latin form
is right. A temporary exemption says the Arabic form is right and the app does
not produce it yet. Each one is named, carries the thing that will clear it, and
comes off when that thing ships — otherwise it hardens into an allow-list entry
by habit and the defect becomes the specification.

**The Hijri date.** `js/views/home.js:1036`, `js/views/ramadan.js:325` and
`js/ui/calendarModals.js:105` interpolate `hijri.day` and `hijri.year` raw, so
the Arabic home reads «9 رجب 1448 هـ» in Latin digits. Two of the three also
hard-code the Latin `AH` where the key already exists — `'home.hijriOn'` is `'AH'`
in `en.js:1968` and `'هـ'` in `ar.js:1866`, and `home.js:1036` uses it correctly
while `ramadan.js:325` and `calendarModals.js:105` write `AH` as a literal. The
correct form is not in doubt: the same file that gets the digits wrong at :1036
passes `digits(hijri.day, lang)` at :1267, and `ramadan.js:372` has the same raw
`${hijri.day} / ${total}` problem in its countdown.

Cleared by: the dates batch (C84). Not fixed inside C89. While the exemption
stands the assertion should still report it, and the report line should say
"cleared by C84" so the finding count does not drift into looking like an
accepted shape.

## Never allowed

Interface labels, section and chapter names, counts and their units, dates,
empty states, toasts, error messages, button text, headings. Every one of those
is a sentence the app is writing in Arabic, and a Latin word inside it is the
defect this assertion exists to catch — the hadith section names were exactly
this, and they sat on a screen for months.

## Shape of the allow-list in code

Three patterns and one short literal list, rather than a growing set of strings:

- a reference pattern: digits with a separator (`\d+[:.]\d+`), a bare number in a
  jump context, an id-shaped token
- a URL pattern: a scheme, or a known domain, or a `something.tld` shape
- a version pattern: `v\d+\.\d+\.\d+`
- a literal list for proper nouns and licence names, each with the reason in a
  comment beside it

Anything else that turns up red is either a defect or a new exception that needs
a reason written next to it. That is the same discipline as the count exception
list: an entry without a proof is a place to put things you did not want to fix.

Temporary exemptions are a separate, short, named list — not patterns — because
each one has an expiry and a clearer. A pattern cannot carry "comes off when
C84 ships".
