# The harness: five ways a check lies

THE METHOD, BEFORE THE TAXONOMY: a failing check has to say what it saw. Every one
of the six below was found the same way - by making the failure print its own
evidence (the log line, the file it looked for, the bounds it measured) - and not
one of them was found by reasoning about the code. You cannot fix a check that
only knows how to be quiet, so the first property of any check here is that it
fails loudly and specifically.

Every check in this repo exists to be wrong about the app, never about itself.
That is not what happened on 26 December 2026: five checks failed on correct
builds in one afternoon, and they fell into five shapes. The sixth will be one
of these wearing a new hat, so the shapes are named here.

## 0. A check that matches its target's NAME rather than the target

The worst of the seven, and the only one that would have cost trust rather than
time. The alert proof asked whether the app's package name appeared anywhere in
`dumpsys notification`. It does - in the notification channel listing and in the
app's own settings block - so the check went green on a dump containing no posted
notification at all, and the sentence it would have put in front of Ahmed ("the
alert arrives with the app dead") was false in the one place he could not check.

The other six fail loudly or fail on something visible. This one passes, and a
check that passes for the wrong reason is worse than no check at all.

**Ask: does this check match the THING, or merely a string that appears wherever
the thing is configured?** `NotificationRecord(... pkg=ours)` is the thing.
`grep "$PKG"` is the furniture.

## 1. A check on the wrong channel

The alert proof read a custom instrumentation argument to decide whether to arm
an alarm. Gradle warns that `android.testInstrumentationRunnerArguments.*` fights
configuration caching and then does not deliver it, so the test skipped while
reporting one test started and one finished. The class filter in the same
invocation demonstrably arrived - it is what selected the class.

**Ask of a check: is the channel it reads one that has been seen to carry a
value?** If a signal has never been observed arriving, the check is a guess with
a green tick on it.

## 2. A detector that cannot tell its target from the furniture

The stills were measured by asking for a near-white pixel to find the paper. The
chrome bar's own labels are cream ink, so opening the bar moved the measured page
top from 234 px to 56 px and a correct build failed.

**Ask: what else on this screen would satisfy my test?** A detector has to tell
its target apart from everything adjacent to it, not merely find it.

## 3. A threshold that encodes one screen

The zoom still required the paper's area to grow by 20%. True of a phone, where
the page is a fifth of the screen; false of a tablet, where the page already
fills most of it and 1.16 is the ceiling. The check failed on a correct build.

**Ask: what is the claim, and what is its ceiling?** "The paper scales with its
ink" is the claim. "Twenty percent" is one device's arithmetic.

## 4. A name check that rejects the right name

The stills began carrying their commit (`adhkar-chrome-71f07a7.png`) and every
harness check that named a file exactly stopped matching, so two jobs failed runs
that had produced every still they required. This one broke because something
improved.

**Ask, when a naming convention changes: which checks name things?** The ones
that fail loudly are the lucky ones. The dangerous version is a pattern loose
enough to match something else and keep passing.

## 5. A silent death

The alert script read a file inside a command substitution under `set -e`. The
read failed, the script exited 1 at the assignment, and none of its own error
branches ever spoke: the job was red with no message in it.

**Ask: if this step fails, what does the log say?** A harness that fails silently
and one that passes silently are the same problem, and the fix is always to make
the failure say what it saw.

## 6. A check whose target the check itself destroys

The alert proof armed an alarm and then read the app's files to get the time it
was armed for. It ran the test through the gradle connected task, which
UNINSTALLS the app when it finishes - so the alarm was cancelled and the files
were gone before anything could read them. The test passed, the read failed, and
the app was never there.

**Ask: does anything in this check's own pipeline undo what the check just set
up?** A proof that tears down its own evidence looks exactly like a proof of
nothing, and it will keep looking like one until someone reads the log line that
says the package is unknown.

## What the app did while all five were red

Nothing wrong. Every one of these was a check that could not tell its own target
from something adjacent to it - or, in the sixth case, from its own teardown -
and none of them was a statement about the reader.

## The rule that follows

A check has to be able to fail, has to be able to pass, and has to be able to say
which of the two it did. Anything else is decoration with a red cross on it.

## 6. A still of a state the app never enters

The clearest instance of shape 2 the project has, and it cost two agents an hour.

The settings still showed the notification ask painted `rgb(104,103,95)` while the exact-alarm
ask beside it was painted `rgb(216,178,90)`, the theme's primary. That grey is Material's
disabled content colour exactly - `onSurface` at 38% over the surface - so the picture said
"this control is disabled" on the one control the screen asks the reader to press, and it was
read as a reader-facing fault by two agents and a reviewer.

It was not. `ScreenshotTest` hosted its content with `createComposeRule()`, which provides no
activity result registry. `rememberLauncherForActivityResult` therefore returned null,
`canAsk` was false, and the button was genuinely disabled - in the harness, never in the app.
In a host with a registry the same node is enabled and its click opens the system permission
dialog.

The log line that settled it, written immediately before the capture that produced the still:

    I/SCREENSHOT: settings-ar: notification-ask nodes=1 state=DISABLED

One line of cause: `createComposeRule()` has no activity result registry. One line of fix:
`createAndroidComposeRule<ComponentActivity>()`.

**Ask, of any still that shows something wrong: what host produced this picture, and what does
the app do?** In that order. A picture is an artefact of a harness as much as of an app, and a
harness that can photograph a disabled control on a working screen will do it again on
something that matters more than a colour.

## The compile wall is a cold start, not a hard limit

`./gradlew :app:compileDebugAndroidTestKotlin` DOES work in this environment. What fails
is starting it cold inside a single 120-second command: the daemon has to boot, and a
killed attempt leaves `app/build/tmp/kotlin-classes` locked, so the next attempt spends
its budget on the same directory and the wall looks permanent. Once the daemon is warm the
same command answers in about 75 seconds and gives real compiler errors.

That distinction is worth money. While this file said the tests could only be compiled by
CI, a single wrong `dispatchResult` signature cost three pushes, three emulator runs and
about forty minutes; the same mistake found locally costs 75 seconds.

So: expect the first compile of a session to need more than one command, retry it, and
treat a `kotlin-classes` lock as the signal to retry rather than to give up. Do not push a
new instrumented test hoping CI will tell you whether it compiles - the answer is one warm
compile away.
