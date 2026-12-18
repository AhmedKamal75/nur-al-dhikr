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
