# One alert layer, and what it may honestly promise

Every reminder the app delivers — prayer times, Islamic occasions, anything added
later — goes through **one** scheduler. The reason is not tidiness: if prayer
alerts have their own scheduling code and occasions have theirs, then one of them
will be the one that forgot the exact-alarm check, and it will be the prayer
alert.

## The two grants, and the one we may not have

- **POST_NOTIFICATIONS** (Android 13+) is a runtime permission. Without it nothing
  is shown, silently.
- **SCHEDULE_EXACT_ALARM** (Android 12+) is denied by default on Android 14+ for
  newly installed apps that target 13+. `setExact`, `setExactAndAllowWhileIdle`
  and `setAlarmClock` throw without it. Check `canScheduleExactAlarms()`, request
  through `ACTION_REQUEST_SCHEDULE_EXACT_ALARM`, and listen for
  `ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED`.
- **USE_EXACT_ALARM is not available to us.** Play restricts it to apps whose core
  function is an alarm, timer or calendar; prayer is none of those, and the
  documentation states apps declaring it outside those criteria will be
  disallowed from publishing. Do not add it as a shortcut.

## What is true without the exact grant

From Android's own documentation, not from estimate:

| call                     | never early | worst case                                                                                                         |
| ------------------------ | ----------- | ------------------------------------------------------------------------------------------------------------------ |
| `set()`                  | yes         | within **one hour** on Android 12+, longer under battery saver or Doze                                             |
| `setWindow()`            | yes         | inside the window; the window is clipped to at least **10 minutes** on Android 12+, and the system may add 10 more |
| `setAndAllowWhileIdle()` | yes         | fires during Doze, throttled; in low-power idle the interval "may be significantly longer, such as **15 minutes**" |

So **fifteen minutes is the normal idle worst case, and it is not a guarantee.**

### Two facts that change the code rather than the wording

1. **Revoking the grant deletes exact alarms; it does not degrade them.** Every
   alarm set with `setExact`, `setExactAndAllowWhileIdle` and `setAlarmClock` is
   removed when the grant goes away — `setAlarmClock` included, so the status-bar
   alarm behaviour is not a fallback. On
   `ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED` everything must be
   rescheduled as inexact. A silent gap after a revoke is how a reader misses a
   prayer and stops trusting the app.
2. **All alarms are cancelled at shutdown.** Without a boot receiver nothing fires
   the next morning, and a phone restarting overnight is the ordinary case.

### The Doze contradiction, and how to read it

Google's alarms guide says alarms do not fire in Doze, on the same page that
documents `setAndAllowWhileIdle` as the way to fire during Doze. The synthesis:
ordinary alarms defer until Doze ends; the allow-while-idle variants fire during
it, at the throttle above.

## The sentence the app may say

When the grant is refused, the app says — in the reader's language:

> Prayer alerts arrive within about fifteen minutes of the time, and can be later
> when the phone is idle, in battery saver, or after a restart, and the app
> schedules them again whenever it opens.

It may claim three things and no more: never early, fifteen minutes as the normal
idle worst case, and later or missed in Doze, battery saver or after a reboot
until the app runs. It must never say "on time", and never a number tighter than
ten minutes.

## The shape

- One `AlertScheduler` owns `AlarmManager`. Nothing else in the app touches it,
  and a source-grep test keeps that true — the same shape as the
  scripture-literal test, because a rule nobody can break silently is the only
  kind that holds.
- One `AlertSpec`: id, triggerAt, kind (`PRAYER`, `OCCASION`, `OTHER`), content
  references, snooze policy. Prayer times and occasions both produce this type;
  no feature gets its own scheduling path.
- The scheduler chooses exact, windowed or allow-while-idle from the grants,
  **records what it actually promised for each alert**, and exposes that state so
  the UI can say it in the reader's words. The app never shows an alarm icon for
  an alert it cannot deliver.
- One `AlertPermissions` state (notifications granted? exact granted?) read by the
  setup flow. Both asks live inside prayer-times setup, where the reason is
  obvious — not at first launch, where a permission dialog is a stranger asking
  for something.
- Boot, time change, timezone change and the permission-state broadcast all
  reschedule through the scheduler, never through feature code.

## The shape of this defect family

Three defects, three layers, one sentence: the app must not say something is true
that is not written down.

1. **The scheduler believed itself.** `arm()` recorded an alert only when the
   device's promise differed from the spec's, so arming an exact alert on a device
   that allows exact alarms left no record. The alarm fired, the receiver looked
   the id up, found nothing and returned: an alarm into silence, no error anywhere.
2. **The proof believed a name.** It asked whether the package appeared anywhere in
   `dumpsys notification`, which it does in the channel listing, and reported a
   notification that was never posted.
3. **The store believed the flush would happen.** It wrote with `apply()`, which
   returns before the bytes reach disk. A process killed sixteen milliseconds later
   lost the record, and the alarm fired on time with nothing to show.

Every one of them is a claim about the world that only exists in memory. The rule
that follows: at each layer, ask what is actually written down, and make the
failure say what it saw.

## Repeat-until-dismissed, and why it is not "a longer pattern"

The prayer channel vibrates once, for two seconds. That is the floor, not the
answer: a sleeping reader misses one pulse, and the deaf reader who reported a
competitor's single buzz is describing exactly that.

What is wanted is pulses that repeat until the reader dismisses the alert, and
that is a different piece of work with two failure modes that decide whether it
is usable:

- **The dismissal has to cancel the repeats.** If it does not, a reader who has
  already prayed gets buzzed every half minute until the alert's own window runs
  out. That is worse than silence, and it is how a reader ends up turning the
  whole channel off - which costs every later prayer, not just this one.
- **The repeats outlive the process, so the cancel has to reach them from both
  directions.** Dismissing from the notification action and opening the app must
  land on the same cancel. One cancel that only works while the app is running is
  a cancel that does not work, because the whole point is that the app is not
  running.

A "longer vibration pattern" satisfies neither of these and looks like the
feature is done. It is not.

## The late limit is a placeholder, and this is what it gets wrong

`LATE_LIMIT_MILLIS` is sixty minutes for every prayer (`AlertScheduler.kt`, `LATE_LIMIT_MILLIS`).
It is not a considered rule. It is the number that was easy to justify, and it
was written before anyone measured a window.

The app already knows when each window closes, because it computes the timetable
that closes it. `DaySchedule.instantOf(Prayer.Sunrise)` ends Fajr, and the next
prayer's instant ends each of the others; `PrayerSchedule.next()` already walks
that order (`PrayerSchedule.kt`, `DaySchedule.instantOf` and `PrayerSchedule.next`). So the rule the constant should
express is available in the tree and unused. What is missing is only the carrier:
an `AlertSpec` does not hold its window's end, so `reschedule()` cannot compare
against it.

Measured with the app's own engine (MWL, standard Asr, 2026) by
`PrayerWindowProbeTest`, which fails if these claims stop being true:

| place            | shortest Fajr → sunrise in 2026 | on     | what a 60-minute limit does                        |
| ---------------- | ------------------------------- | ------ | -------------------------------------------------- |
| Alexandria 31.2N | 80 min                          | 21 Feb | nothing wrong; 60 min always lands before sunrise  |
| Cairo 30.0N      | 79 min                          | 22 Feb | same                                               |
| Istanbul 41.0N   | 91 min                          | 19 Feb | same                                               |
| London 51.5N     | 63 min                          | 11 Jun | lands 3 minutes before sunrise: passes, barely     |
| Oslo 59.9N       | 44 min                          | 15 Jun | delivers a Fajr alert **16 minutes after sunrise** |

Note the date: the shortest Fajr window is in February, not at the solstice. The
angle Fajr is computed at and the rate the sun rises move in opposite directions,
so the intuition "worst at midsummer" is wrong for Fajr at this latitude. The
table is why the intuition does not get to decide.

The constant errs the other way too. Dhuhr's window is Dhuhr → Asr, 184 to 281
minutes at these places; Maghrib's is Maghrib → Isha, 44 to 135 minutes; Isha's
is the whole night to Fajr. A Dhuhr alert two hours late is still inside its
window and still useful, and the constant drops it as missed. Maghrib at Oslo on
21 June has the same 44-minute window as Fajr there, so the same defect reaches
it by the same arithmetic.

**Decision, recorded rather than built** (the release gate comes first): the late
limit becomes the alert's own window boundary. An alert may be delivered late
only while its own window is open; past the boundary it is not shown. The
optional before-reminder closes at its prayer, not at the prayer's window end,
because "Dhuhr in twenty minutes" after Dhuhr has begun is worse than nothing.
Until that lands, the constant stands, and this section is why it stands: it is a
placeholder with a named failure, not a rule.

### The alert layer does not decide that a prayer was missed

When the boundary drops an alert, the alert layer's record ends at three facts:
**not delivered**, **why**, and **the time the window closed**. It stops there on
purpose.

Whether a prayer was _missed_ is not the alert layer's question and must not
become its second, quieter opinion. The prayer log owns it, because the prayer
log is the only place that can say a prayer was not owed - it is already working
through excused days and qada, and a reader who is travelling, ill or excused is
owed nothing. An alert layer writing "missed" would disagree with the prayer log
the first time a reader is excused, and it would be the layer with the louder
voice and the weaker claim.

So the alert layer reports the fact and the prayer log applies the rule. The
same fact, read by the part that is allowed to interpret it.

## Whether an alert makes a sound is unproven, and that is the honest status

Every proof in this file was taken on an Android emulator. The shade files the
prayer alert under "Silent" there, and the app is not the reason: the channel's
`mSound` is the system default, its vibration is enabled with the shipped pattern,
and the proof records `volume_notification: 5` - the stream is not muted.

The remaining candidate is the device. Emulator images are built with
`ro.audio.silent=1`, and a platform that reports itself silent marks its
notifications silent with them. If that is what the artifact shows, it explains the
run and proves nothing about a phone.

So the sentence to ship with, until a physical device is in the loop:

**A prayer alert has been shown to arrive, with the app dead and after a reboot. It
has not been shown to make a sound on real hardware.**

That is worth writing down rather than passing off a quiet emulator as a working
adhan. The next step that changes it is a phone, not another flag.

WHAT THE PLATFORM DOES RECORD is vibration, and the proof now reads it. After the
alert fired with the app dead, the system's own vibration history for the package
shows one entry: 2401 ms, segments of 600/300/600/300/600 - the channel's pattern,
note for note. So the alert did not merely appear in the shade: it reached the
device's vibration motor, which is the half a reader in a pocket actually feels. On
a phone the sound is the other half, and it is still the untested one.

The "Silent" section is therefore about sound and not about the app: the shade files
a notification there when it cannot alert audibly, and this device has no audio to
alert with. The emulator does not even set `ro.audio.silent`; it simply has no
output, and a notification with a channel sound and a recorded vibration still lands
under "Silent" there. That is why the vibration record, not the section header, is
the evidence.
