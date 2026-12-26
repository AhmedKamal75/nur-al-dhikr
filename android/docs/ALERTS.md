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

| call | never early | worst case |
| --- | --- | --- |
| `set()` | yes | within **one hour** on Android 12+, longer under battery saver or Doze |
| `setWindow()` | yes | inside the window; the window is clipped to at least **10 minutes** on Android 12+, and the system may add 10 more |
| `setAndAllowWhileIdle()` | yes | fires during Doze, throttled; in low-power idle the interval "may be significantly longer, such as **15 minutes**" |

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
