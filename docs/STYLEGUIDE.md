# STYLEGUIDE.md — how code should look here

The short version: **match the file you are in**. This file explains the rules
that are not obvious from any single file, and the ones that exist because
something went wrong the hard way.

## Layering

```
core/      no imports from app/ or views/ — the foundation
domain/    pure logic; may import core/
services/  may import core/ + domain/; no view imports
ui/        presentation primitives; no state, no handlers
views/     pure state → HTML; no listeners, no direct data fetching
app/       composition, handlers, wiring — the only place that knows about all of it
```

Enforced by `eslint.config.js` restricted imports. If you need to break a layer,
that is an architectural conversation, not a lint suppression.

Two sanctioned exceptions exist and are annotated in place: `ui/card.js` reading
locale and completion domain helpers, and `ui/` reading pure grade helpers. Do
not add a third silently.

## Comments

Comments explain **why a non-obvious decision was made**, never what the next
line does.

```js
// Bad — says what the code says
// Loop over the items
for (const item of items) {

// Good — says why this is not the obvious thing
// The EFFECTIVE item target is authoritative: a counter record left stale by
// an older build must not quietly shrink the target the person set.
const target = item.repetitions || counter?.target || 1;
```

Version-tagged comments (`(v5.x.y)`) are used when a comment records _why_
something odd is still there. Use them sparingly and keep the version honest.

## Naming

- Files are kebab-case; the only exception is the two letter-prefixed i18n files
  (`en.js`, `ar.js`).
- Functions are camelCase; exported constants are SCREAMING_SNAKE when they are
  frozen data.
- `data-action` names are kebab-case verbs: `counter-tap`, `open-focus`,
  `content-hide-item`.
- i18n keys are dotted and namespaced by surface: `backup.invalidJson`,
  `mushaf.bookmarked`.

## CSS

- Logical properties only: `inline-size`, `margin-inline-start`,
  `padding-block`, `border-block-start`. Physical properties are banned except
  inside a documented exemption (a small allowlist exists in the RTL test).
- Every `var(--token)` must resolve, or `tests/cssDesign.test.js` fails. Define
  the token or use an existing one — do not inline a colour.
- `rem` for type, logical units for spacing, `dvh` for full-height scrollers.
- Respect `prefers-reduced-motion`. The player idle fade and the celebration
  blooms both honour it, and their reduced-motion behaviour is pinned.
- No `!important` except in the print stylesheet.

## i18n

- Every user-facing string in **both** languages, always. A missing language is a
  failing gate, not a nit.
- Never concatenate sentence fragments across languages; use a placeholder in a
  single string.
- Transliteration and translation never render in the Arabic UI. Proper nouns
  (surah, reciter names) are the deliberate exception.
- When a screen shows one language, the string layer is not the suspect. Both
  dictionaries are checked for exact key parity, so a screen rendering one
  language is either a data field that carries only one — `sections[].name` in
  the hadith corpus was English-only in all 338 sections — or a literal typed
  into a view. Look there first: auditing dictionaries for a bug that cannot be
  there takes time from the file that has it.

## Direction and chevrons

The glyph follows the medium, not the locale. Two named rules, and a control must declare which one it follows.

- **UX-4 — Quranic sequence does not mirror.** Anything that pages the mushaf itself keeps mushaf order in both languages: previous is the right chevron, next is the left. That covers mushaf pages, ayahs, the reciter transport, ambient mode and the Study Mode step row, because the swipe already follows the physical book (domain/gestures.js) and a locale flip would contradict it.
- **U7 — chrome mirrors with the UI language.** Anything that pages the interface's own sequence follows the document direction: months, list and result pagination, adjacent list items, back links, form steps.

A UX-4 control in a non-RTL language appends `mushaf.bookOrderNote` to its accessible name, in `aria-label` and never in `title`, so a screen-reader user hears the rule once instead of reverse-engineering the glyph. RTL readers need no note. The note is for controls that move the reader somewhere the glyph cannot show them. A control whose destination is already visible in its own order does not carry it, because a sentence announced on every focus makes the interface slower for the person it was meant to help.

Back is not previous: a back link is U7 whatever it sits next to.

## Rendered from what the reader typed

A value the reader typed, and that the app renders from, belongs in the render
state. Restoring it into the DOM after a patch is not the same as rendering
from it, and the difference is invisible because the restore makes the control
look correct.

v5.17.305 exists because of it. The gift-list filter was a one-off DOM patch
guarded by an awaited import, an `isConnected` check and a captured-value
re-check; any of the three failing left the list showing its old rows. The
second path was worse: the editor's own render painted the list with no query,
and the renderer's focus salvage then restored the focused input's text across
the patch. A failed run captured the result — the box held «code6» and the list
under it held forty rows, with `data-query` empty. Neither the console nor the
reader would have known.

So: if the reader can type into it and something renders from it, every render
of that something takes the value as an argument, and the control's own value
comes from the same place. A test that asserts the rendered thing carries the
query it was rendered with is cheaper than any amount of handler care.

## Data

- `escapeHTML` on every interpolated value, every time. There have been stored
  XSS findings in this codebase already, including one via a crafted backup.
  Escape at the sink, not at the source.
- Hostile input is assumed. `sanitize.js` and `restore.js` are the boundary.
- Religious data is never generated, inferred, or paraphrased. Verified source,
  or an honest empty state. See ADR 0005.

## Caps

- `js/views/mushafReader.js` stays under 800 lines.
- The renderer's static view imports are capped (currently at the cap).
- Change and input registry counts are pinned by test.

Approaching a cap is a signal to **extract a module**, not to raise the cap.

## Dependencies and build

None. No framework, no bundler, no runtime package. If a change needs a
dependency, it is the wrong change. See ADR 0002.

## Counts and numbers

Every rule here exists because the other choice shipped once and looked wrong
on a screen a reader sees first.

**N1 — A quantity is Arabic-Indic; a key stays Latin.** In Arabic, a number
read as a quantity is written in ٠١٢٣٤٥٦٧٨٩. A number the reader copies out to
match somewhere else stays Latin: an ayah reference (2:255), a page number in a
jump input, a hadith number, a book id, a URL. Reason: converting a key breaks a
reference the moment the reader pastes it into a message, and leaving a quantity
Latin reads as a foreign number inside an Arabic sentence. The same number can
take both treatments in one sentence — «يحتوي ٧٥٦٣ حديثًا — أدخل رقمًا حتى 7563» —
because one answers how many and the other answers what you may type.

**N2 — Convert a number yourself; take a date from the platform, and name its
numbering system.** A bare number is converted by us, always —
`toEasternArabicNumerals`, `toArabicDigits` or `digits()` — and never through
`toLocaleString('ar')`. Reason: the platform's digit output depends on the
browser's ICU data, so a small-ICU build renders 123 where a full-ICU build
renders ١٢٣, and one screen ends up with two digit systems.

A date is the exception, because the month names are the platform's and a
hand-rolled Arabic month table would be worse than the platform. But the
numbering system is a property of the locale and it has to be named: bare `ar`
resolves to **latn**, so a date formatted with it prints Latin digits inside an
Arabic sentence — `toLocaleDateString('ar', { day: 'numeric' })` returns «18»
and `resolvedOptions().numberingSystem` says `latn` — and no test noticed for as
long as that spelling has existed. Name it with the extension `ar-u-nu-arab`
rather than borrowing a country's default like `ar-EG`, because CLDR can move a
country's default and the extension asks for the thing itself. Naming it is
still a claim about the engine, so the output also goes through a digits
conversion that maps 0–9 and touches nothing else — no separator, no dot — and a
test pins the digits it produces, so a small-ICU build fails the test instead of
shipping Latin digits inside an Arabic sentence.

Five call sites pass `numberingSystem: 'latn'`, and each one needs a reason
rather than a shrug, because an exception list nobody can check is worse than
none. The guard scans for `numberingSystem: 'latn'` rather than for
`toLocaleDateString`: a latn pin puts Latin digits on an Arabic screen whether it
formats a date or a distance, and a guard that only saw dates would never see
qibla.

- `views/calendar.js:74` and `:88` — the fasting rows, where the Gregorian date
  sits beside a Hijri day interpolated raw, so both numbers in the row are Latin
  and stay Latin. Deliberate and permanent.
- `views/qibla.js:56` — a `latn` pin on the distance in km and miles (used at
  `:114`), not a date at all, pinned to match the bearing, accuracy and countdown
  on the same screen, which are always Western `String()`. Debt: it clears when
  that measurement class converts, in the units wave.
- `views/home.js:1558` and `views/statistics.js:205` — long dates pinned to
  match Latin neighbours on the same card. Debt of the same shape, and it clears
  when those neighbours convert, in the units wave.

The line numbers are the call sites, not the option lines: `home.js` carries the
option at `:1562` and `statistics.js` at `:216`, and a reader who greps the
option line lands mid-object.

**N3 — The medium decides for a number that is both.** A page number inside the
mushaf's own display is Arabic-Indic; as a reference outside it — the jump
input, a copied link, a deep-link target — it is Latin. Reason: it is a quantity
on the page and a key in the URL, and N1 cannot answer without knowing which one
the reader is looking at.

**N4 — A count never reaches a string alone.** Use `countedPhrase` or the named
helper. A bare `{n}` beside a noun in a sentence is a bug waiting for n = 1 or
n = 2. Reason: the dual. A helper with only 3-10 and 11+ renders «٢ يومًا» where
Arabic wants «يومان», and two of anything is one of the most visible small
numbers there is.

**N5 — Four buckets, and only two of them care about case.** 1, 2, 3-10, 11+.
In every slot 3-10 is the genitive plural and 11+ the accusative singular, so
the case argument is ignored for both; only the one and two forms vary — one
takes nominative, accusative and genitive, two takes a nominative and one
oblique that serves both remaining cases. Reason: passing a case where it cannot
change anything makes a call site look like it is deciding something it is not,
and assuming a single form for the one or two bucket is wrong the moment the
phrase is an object or follows a preposition: «سورة واحدة» becomes «سورةً واحدةً»
and «سورتان» becomes «سورتين».

**N6 — Tanwīn only where it distinguishes.** The 11+ accusative keeps its
fatḥatayn, and so do the accusative and genitive one-forms. The nominative
one-form and the 3-10 genitive plural do not. Reason: a mark that separates two
readings earns its place; one that repeats what position already says only makes
the sentence heavier. Either choice is correct Arabic — but one table cannot
hold both, and the mix is the only version that is wrong.

**N7 — When nothing can agree, label it.** A definite noun, a colon, then the
number: «صفحات اليوم: {n}», «الجذور: {n} · المواضع: {m}». In a tight row, a
parenthetical: «عثراتي ({n})». Reason: after a colon nothing agrees with
anything, so the sentence cannot be wrong, and it keeps the noun — which a bare
«{n} اليوم» drops, leaving a screen reader with a number and no subject.

**N8 — A masdar frame takes the genitive.** A masdar standing as a label annexes
its object — «تحميل الملف», «إظهار التفاصيل» — so a counted phrase in that slot is
مضاف إليه and genitive. It governs an accusative object only when it is annexed
to something else: «أعجبني إظهارُك آيةً واحدةً». Reason: one construction, one
case. Accusative in a label puts «إظهار آيةً واحدةً» beside «تحميل سورةً واحدةً» —
the same shape in two cases, in one release.

**N9 — A decimal takes no phrase, and a bound is not a count.** A rate like 2.5
pages a day keeps a bare number: no counted form exists for it, and a fixed noun
breaks the integer case, where «٢٫٥ صفحة» is right and «٣ صفحة» is not. Its
digits come from `toArabicDigits`, not `digits()`: `digits()` and
`toEasternArabicNumerals` convert 0–9 only and leave an ASCII dot between
Arabic-Indic digits, printing «٢.٥» where the reader expects «٢٫٥». A ceiling —
the highest number a reader may type — is named `{max}` and formatted as a key.
Reason: an honest divergence beats forced agreement, a phrase must never be
fillable into a bound, and a decimal is exactly where the digit helper does the
wrong thing without failing.

**N10 — Zero is a form, not a fallback.** Only a noun with a
`count.<noun>.zero` string uses it; every other noun falls back to the 11+ form.
Reason: «٠ صفحات» is not idiomatic where «لا صفحات» is, but zero is sometimes a
real value worth printing, so the choice belongs to the noun rather than to the
helper.

**N11 — English needs all of this too.** The default locale is English, and a
plural noun after `{n}` prints "1 pages" the first time a count is one. Route
English through the same rows; its buckets are one and many. Reason: Arabic was
given a mechanism while the default language was left without one, and the
reader who meets the app first is the one who concludes it is unfinished.

**N12 — A count with no key is invisible.** Every sweep for stray numbers looks
for keys and call sites, so a count built by direct interpolation escapes all of
them. Reason: a release shipped one Latin progress line four lines above an
Arabic-Indic chip, because the line had no key. If a surface genuinely cannot
take the helper it belongs in the exception list the guard test reads, with the
proof beside it — that list is what makes this rule enforceable rather than
aspirational.

## Units and measurements

**U1 — A unit is Arabic, or it is a neutral symbol.** A unit made of Latin
letters cannot follow an Arabic-Indic number in an RTL paragraph without an
isolation wrapper: the number is an Arabic-number run and the Latin unit is a
strong-LTR run, so the unit renders on the wrong side of the number. ° and ٪ are
neutral characters and are safe; `km`, `mi`, `ms`, `min` and `s` are not. This
is why `units.h` and `units.m` are «س» and «د», and why a hard-coded «min» in an
Arabic sentence was wrong.

**U2 — The slot decides the register, not the unit.** A value in a card, chip or
detail row takes the number plus an abbreviation — «١٢ د»، «١ س ٥ د»، «٤٥ كم» —
because an abbreviation does not inflect: «١ كم»، «٣ كم» and «١١ كم» are one
shape, where the spelled-out noun would need four counted forms and a case for
two of them. A sentence takes the counted phrase the table already supplies:
«قرأت ١٢ دقيقة»، «القبلة على بعد ٤٧ درجة». A clock keeps `units.h` and `units.m`.
A diagnostics panel keeps its Latin value isolated, with the reason in the
exception list.

**U3 — The number comes first, in both languages.** Arabic puts the number and
then its unit, as English does, so no string reorders. What changes is the
digits and the unit's own language.

**U4 — A decimal takes no phrase, and its digits come from `toArabicDigits`.**
A rate like 2.5 pages a day keeps a bare number: no counted form exists for it,
and a fixed noun breaks the integer case, where «٢٫٥ صفحة» is right and «٣ صفحة»
is not. `digits()` and `toEasternArabicNumerals` convert 0–9 only and leave an
ASCII dot between Arabic-Indic digits, printing «٢.٥» where the reader expects
«٢٫٥».

**U5 — A bound is not a count.** A ceiling — the highest number a reader may
type — is named `{max}` and formatted as a key.

**U6 — The row exists so the shape is decided once.** `units.h`, `units.m`,
`units.percent`, `units.deg`, `units.km`, `units.metre`, and the duration set
`units.durationS` / `durationM` / `durationHM`. `formatBytes` is the model for
the whole family: per-locale unit words, `toArabicDigits` for the digits, and a
decimal dropped when it is a zero. The duration set is separate from `units.h`
and `units.m` because English writes "12 min" for a duration and "12m" for a
clock, while Arabic uses «د» for both.

## Release notes

Every rule here exists because a note shipped wrong first. The note is the only
part of a release most readers ever see, it is written at the end of a long day
by whoever shipped, and five of the notes in one week were wrong in five
different ways before they were right.

**R1 — The facts that must survive go in the first two sentences.** The in-app
list takes sentence one, adds sentence two only if sentence one is under ninety
characters, then cuts at 280 and marks the cut with an ellipsis. So a long
opening silently deletes the tail, and the tail is usually the exception. 280 is
where the container cuts, not a length to write to. Know which of your facts is
the exception, because that is the one truncation eats.

**R2 — Arabic is not capped; English is.** The Arabic line renders whole, so it
can carry every fact. The English cannot. Write the Arabic for the full claim
and make the English's first two sentences carry what must survive — not the
same words, the same facts.

**R3 — A note is checked against the served build, not against the branch.** A
note is a claim about what a reader will meet, so it is verified the way any
other claim about a screen is verified: on the served app. A note reasoned from
the migration describes the change; a note reasoned from the screen describes
what the reader gets, and those are not always the same sentence.

**R4 — Scope goes in the sentence, not in a list of screens.** «في الواجهة
الإنجليزية», «أحاديث البخاري», «عند أكبر حجم للخط» — from the first words. A
screen list is a promise to update it whenever a surface is added, and a claim
wider than its list has to be rebuilt: one note said «على كل الشاشات» and the
served sweep found fifty-three places still Latin.

**R5 — Carry only what the screen cannot show.** A number the reader can already
see is a claim that has to stay true, and the screen states it better than a
sentence can. The note's job is what the screen cannot say: that something was
misfiled, that it moved, that nothing else about it changed.

**R6 — No number the reader cannot see.** "200 percent" was the sweep's unit;
the control is a slider with no readout, and what a reader does is push it to
the end. Say it the way the reader meets it — and when the Arabic shows the
English is quoting a measurement rather than a setting, change the English too.

**R7 — A word with a job is not free to reuse.** «المصدر» means the collection
being cited, so a sentence about provenance cannot borrow it without implying
the printed edition. «العناوين» has meant hadith chapter titles since the
chapter release, so it cannot also mean a chip's label. Check what the last few
releases taught the reader before giving a word a second job.

**R8 — Both locales claim the same things.** No fact in one that the other
lacks, no number in one that the other omits. Where the container forces a
difference, R1 and R2 decide what the English keeps.

**R9 — Tell them what changed, not how it worked.** A reader whose label stopped
mid-thought does not need to be told the ellipsis did it. A note describes the
difference the reader meets.

## End-to-end specs

A spec that asserts a position, a rect, a count or an existence must assert
against something the page determines, not a number someone picked when the
layout was different — and it must poll when the value arrives late instead of
reading it once. `tests/e2e/_settle.js` is one instance of that rule; a spec that
waits for its own precondition is another.

This was audited on 2026-12-18, after four legs in one night reddened on
measurements rather than on defects. The audit found five instances, all five
fixed: `mushaf-memorize-layout`, `recovery-gift-lists`, `study-open-in-mushaf`
and `repeat-nav-ayah`, plus `mushaf-reveal-contract`'s single read after a forced
re-render. A loose scan (any measurement within eight lines of a state change,
unguarded) matched 115 lines; a strict one (read assigned and asserted directly)
matched 9; the shape that actually bit — a read through a local helper, asserted
immediately — matched 10, of which 8 were locator reads needing no guard.

The conclusion was that a lint-shaped check is not worth its noise: making one
useful needs an allowlist of helpers that count as measurements, and that list
rots. The rules above are the durable answer. Re-run the audit as a report, not
as a gate.
