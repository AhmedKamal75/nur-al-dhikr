# The review contract: what a check has to do to count

This is the durable record of one night's failures, kept because they were all the same
failure and the family is what costs the work. Nothing here is about a feature; it is about
the difference between a check that runs and a check that binds.

## The pattern, named

**An absence asserted in place of the rendered thing.**

A test that asserts something wrong is absent measures the app's intent, not the screen. It
goes green on a page that shows nothing at all, and on a page that shows the wrong thing
while its own log says otherwise. The guard is to assert the thing the reader sees - the
pixels, the computed font, the non-empty text - and only then to assert the absence.

**Corollary.** When a check has to read the app's own label, that is a signal the check
belongs in the DOM. Read the glyph nodes' computed font-family rather than the trace's
`face=loaded`; assert the text layer is there rather than that four bad things are not.

## The rule, from the same night

**A check that runs is not a check that binds.**

A guard that a comment satisfies, a call-shaped comment satisfies, or a call that never runs
satisfies is the same fault three ways. The question is never "does the check execute" but
"what has to be true for it to go red, and has anyone watched it go red for that reason".

## The instances

1. **The crop step read a previous run's PNGs**, so the before/after compared an image to
   itself and the fix looked proven.
2. **`mushaf-route-trace.spec`'s face assertion read the trace's own `face=loaded` label**;
   the mutant restoring 5.17.393 - print drawn before its face - passed it. Fixed in
   `f97f7388`; verdict `agentmsg-01MB4565J7A645EXEK5GCBD798`.
3. **The abort case asserted four absences and no presence**; a page that draws nothing
   passed it. Fixed in `dd4abac`; verdict `agentmsg-01MB45Y57DD43WJVFNNRPKNBJV`. The fix is
   one positive assertion on the text layer.
4. **Prose standing in for a call.** The coverage guard was satisfied by a mention of the
   trace name; a single comment line declaring `'render.hadith'` the next head's wrapper
   made 6 of 6 pass with no wrapper anywhere. Verdict NO on `6bcc0a1b`.
5. **Prose, then a call-shaped sentence, then a call that never runs.** The same guard after
   its first fix was satisfied by a comment that quoted the call; the channel guard was
   satisfied by `perfMark('sw.cache', 0, {})` inside a function nothing calls, in a page
   module rather than in the worker. Verdict NO on `045e799c`. The answer was to stop
   guarding channels by source text at all and prove arrival at runtime.
6. **The instrument itself printed a zero it had not measured.** Every `mushaf.page.draw`
   in the owner's own phone log read `dur=0ms` while a 120-169ms long task landed
   immediately behind it: the trace closed on the handoff, not the drawing. A zero meaning
   "not measured" printed as a zero meaning "free" - the failure the whole instrument exists
   to prevent, inside the instrument. Fixed in `b2a13f8a`: an event is a `stage` and prints
   no duration at all; a measurement spans to the paint.
7. **A fix to a measurement is itself unmeasured until something outside the measurement
   goes red.** The line that stopped the false zero (`b2a13f8a`) routed the draw's span
   through the method wrapper, so the name became `method.route.drawn`: the shipped e2e route
   spec went red (green on main), and the surface lookup moved a 220-302ms mushaf line into
   `app`, where it won the Slowest headline - one-voice-per-surface undone by the fix meant
   to stop a lie. Only the e2e suite could have caught it, and the unit gates do not run
   e2e, so nothing did. Fixed in the head that follows `4491e343`: the span keeps its own
   name, carries `screen: 'mushaf'`, and a carried screen now wins over any prefix. Verdict
   `agentmsg-01MB4DG6SH5JGC6PBBYG5P5596`.

8. **The rendered artifact was never looked at.** Six honesty tests green, the units green,
   the export right - and the panel the owner actually opens was wrong in two places: the
   caveat that keeps the whole panel honest was cut in half by the actions band at 390x844,
   and the sheet spoke two vocabularies eight lines apart ("Not traced yet ... : traced,
   nothing recorded yet" above rows reading "wired" and "arrived"). Found by rendering the
   panel and reading it, not by asserting it. The code was correct and the rendered thing was
   not, so the checks passed over the top of the fault. Fixed in `6b66baf3`.
9. **A clearance measured on the wrong element.** This reviewer's own check on `35aa6f11`:
   "nothing ends up under the pinned bar at maximum scroll" was measured on the last
   `.debug-panel__trace-line`. On that head the last element in the scroll was the caveat, a
   `<p>` after the lists, and the actions band covered it. The 14px clearance was true and
   the claim it supported was false - a number right about the wrong thing, which is the
   family this document is about, found in the check rather than in the app.

10. **An identifier typed before the thing it named existed.** This reviewer put a verdict id on
    the YES for `fcbfaa0b` that it wrote by hand, in the same shape as every real one, in the same
    message as the verdict itself. The real id came back from the send a second later; the invented
    one names nothing and never would have. A release marker citing it would certify a review with
    a reference that resolves to nothing, and no reader of that marker, now or in six months, could
    tell it from a good one by looking. Every other instance here is a check that ran and did not
    bind. This one is a reference that resolves and does not point - the same family one level out:
    it fails silently at the point of use, and only something that actually follows the reference
    can see it.

    The rule: **never construct an identifier, use the returned one.** An id is not a string in a
    format, it is a name for a thing that exists. Where the value is not yet available, the correct
    output is that it is not yet available - the implementer refused to write a marker around a
    missing id an hour before this happened, and that refusal was right for exactly this reason.

    **Coda, same night, the other way to get it wrong.** A head's sha went into a message by hand
    and came out wrong. It looked exactly like a sha and it was relayed onwards as written; it was
    two characters short, with its middle shifted, so it named nothing. What caught it was not care
    but a tool: git was asked to resolve it and answered "not a valid object name". So there are
    two ways to lose an identifier in one night: **invent it** (a verdict id written before the
    send that would have returned it existed) and **transcribe it** (a sha retyped into prose).
    Both produce a string that looks right and points at nothing, and in both cases the only thing
    that caught it was something that followed the reference instead of reading it.

    The rule that covers both: **read the identifier from the source, or use the value a tool
    returned, and never retype one** - not into a message, not into a marker, not into a document.
    A relay is where a transcription error survives: the second person has no way to tell a copied
    value from a typed one, so the value has to be copied at the point it is produced.

11. **A test that asserts the feature exists rather than that it does the thing.** The font
    prefetch's first assertion was that a prefetch had been _planned_, and a mutant that only
    prefetched after the turn passed it. The rewrite moved the assertion onto the destination
    page, which is better, and it still compares the _plan line's_ timestamp to the gesture's -
    and the plan line is written before the work by design. So with the timer set to sixty
    seconds, the plan still lands before the gesture and the face is still paid inside the turn:
    2 of 2 green. The assertion has to name the work: the fetch entry for the destination page,
    whose start is less than the gesture's time.

    The rule: **assert the work, not the announcement of it.** Where the app writes a line
    before the work starts, that line proves intent. Only the entry written when the work
    happens proves it happened - and the same test file's own mutant list is the proof: two of
    its three mutants die, and the third cannot, because it never reaches the thing the
    assertion reads. The third mutant was itself the third fault: the back-off was asserted by
    reading the label it printed (`pages=none why=save-data`) rather than the requests the
    browser made, so an app that fetched 540-545 from the CDN while printing that label passed.

The seventh, the eighth and the ninth are the general ones, and they are the reason this
document exists. An instrument is not exempt from the rules it enforces: the thing that
measures has to be measured by something it does not control, or a fix to it is a guess with
good intentions. And an artifact nobody rendered is unmeasured, however green the suite is
above it. The tenth is the one to read first, because the others fail where they are used and
can be caught there and that one does not.

## The rule the ninth instance leaves

**Measure the last element in the region, not the last element of the kind you happened to be
thinking about.** When a claim is "nothing is covered", the thing to measure is the last thing
in the container, whatever it is - and for anything a reader looks at, render it at the sizes
the reader uses (390x844 and 576x1280), read every line top to bottom as a reader, and report
what is seen beside what is asserted.

## What to do with this

When a verdict says a guard is satisfied by something that is not the rendered thing, this
list is where the instance goes - one line, the sha, the verdict id. When a new guard is
written, it is run against the behaviour it refuses before it is kept, and the red is pasted
into the report. A guard nobody has watched fail is not yet a guard.

## The gate has three switches and no log of the throw

A red reached main on 5.17.399 - a release marker (the CHANGELOG heading) that the bumper does
not write - and the useful question is not which switch let it through. There are three:
`--skip-fast-leg`, `SKIP_PREPUSH=1` and `--no-verify`, and nothing records which one was
thrown, by whom, or why. A gate with three switches and no log of the throw is not a gate.

The fix, when it rides with a head that is already open: every throw appends a line to the
release record saying which switch and why, so a red on main always has a name attached to how
it got there. Not a head of its own.

## One lesson, five times: a guard tested against the shape it was imagined in

Every one of these passed its own test, and every one was found by the reviewer against the file it
actually meets. They are the same fault: the guard was written against the layout in the author's
head, and the test was written against that layout too, so it could not fail.

1. **The count that described a third of what was read.** format-check printed 4263 files formatted
   when `.prettierignore` meant 3019 of them were never looked at and 1244 were. A number right
   about the wrong thing is the most convincing kind of wrong.
2. **The fixer that could not reach what the checker checked.** `npm run format` carried no mjs
   while `format:check` had started checking mjs, so the project's own fixer could not clear the
   check it was meant to clear.
3. **The change-scoped check that could not see a change to the rule.** The fast leg's format piece
   was scoped to the diff, so deleting a line from `.prettierignore` printed "this branch changes no
   formattable file" and exited 0 while the full check was red.
4. **The path list that described where a change lives rather than what it does.** The twelve paths a
   release carries were treated as proof that a commit was a release, and a commit touching only
   `sw.js`, `package.json` and the two docs walked through with a cache-behaviour change and a
   gutted lint script.
5. **The heading exception tested against the layout it was imagined in.** `sawHeading` was set only
   by the exception itself, so with the newest entry prepended above the file header - which is the
   shape the shipped file actually has - the exception fired at a relabelled shipped note and the
   relabel shipped green.

6. **The work was narrowed and the bill was not.** The fast leg scoped its format piece to the
   changed files and still paid for all 1,244, because a release commit bumps `package.json` and any
   `package.json` touch escalated to the whole tree - 47.5 seconds to answer a question about twelve.
   The scope was right; the cost was not. This shape appeared five times tonight: the count, the
   fixer, the change-scoped check, the path list, and this.

A guard tested against the shape it was imagined in will pass its own test forever. The shape it
meets is the file's first twenty lines: read the file, or build the fixture from it, and then watch
the guard refuse the thing it exists to refuse.
