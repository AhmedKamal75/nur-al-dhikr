# The alert layer: the design note before the code

ALERTS.md records what Android allows and what the app may say. This note records
the decisions that only appear once the layer is written down — the places where a
first implementation looks right and loses a prayer.

## 1. AlarmManager is not the record

Every alarm is deleted when the device shuts down, and every exact alarm is deleted
when the exact grant is revoked. So the set of alarms Android holds is not the set
of alerts the reader expects, and any code that treats `AlarmManager` as the
source of truth loses the next morning's Fajr after a reboot.

The layer therefore owns a **durable spec store**: one row per alert the app owes
the reader — id, kind, triggerAt, the content references, the promise it was
scheduled under. Scheduling is derived from the store, never the other way round.
Rescheduling is "read the store, clear our alarms, re-arm", and it is idempotent.

## 2. Five events re-arm, and each one exists because something deletes

| event                                                  | what it deletes or changes                                           |
| ------------------------------------------------------ | -------------------------------------------------------------------- |
| `BOOT_COMPLETED` (and `LOCKED_BOOT_COMPLETED`)         | every alarm                                                          |
| `ACTION_TIME_CHANGED`                                  | every trigger instant                                                |
| `ACTION_TIMEZONE_CHANGED`                              | every trigger instant, and the day's prayer times                    |
| `ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED` | every exact alarm                                                    |
| app open                                               | nothing — but it is the only recovery for a reader who never reboots |

The app-open case is not redundant. A reader who denies notifications, then grants
them, then never restarts the phone has no other path back to a scheduled alert.

## 3. What we promise is a per-alert fact, not a global setting

The scheduler picks exact, windowed or allow-while-idle per alert, at arm time, and
writes the choice into the spec store beside the alert. The UI reads that record to
say what it can honestly say. A single global "degraded" flag would be a lie the
moment the reader grants the exact permission: the old alerts were deleted, the new
ones are exact, and only the record knows which is which.

## 4. Missed alerts are dropped, not fired late

An alert whose time passed while the device was off is not delivered on wake. A
Fajr notification at 09:40 is worse than no notification: it teaches the reader
that the app's times cannot be trusted. The store keeps the miss (so the reader can
see it) and the scheduler moves on to the next one.

The exception is an alert less than one hour late, which is delivered with its
real time in the text rather than as if it were current.

## 5. The horizon, and why it is short

Prayer times are recomputed for the day at every re-arm, so the horizon is the next
seven days of the five prayers — long enough to survive a week without opening the
app, short enough that a timezone change or a settings change cannot leave a stale
week behind. Occasions are annual and are armed from their date, not from a horizon.

## 6. Snooze is a new alert, not a moved one

Snoozing a prayer creates a new spec with kind `PRAYER`, a flag marking it a snooze,
and a trigger that is capped at the next prayer's time: snoozing Asr past Maghrib is
not a snooze, it is a missed prayer. The original stays in the store as delivered.

## 7. Channels

One channel per kind (`prayer`, `occasion`), created at first arm rather than at
install, because a channel created at install with default importance cannot be
raised later by the app — only by the reader. Prayer is `IMPORTANCE_HIGH`; occasions
are `IMPORTANCE_DEFAULT`. A missing notification permission is a state the settings
screen shows, not a silent failure.

## 8. What is testable, and what only a device can show

Testable in the JVM suite, against a fake `AlarmManager`:

- the store survives a simulated reboot and re-arms every alert;
- revoking exact re-arms everything as inexact and rewrites each promise;
- an alert more than an hour late is dropped, one under an hour is delivered late;
- the source-grep guard: `AlarmManager` appears in exactly one file;
- the reader sentence is the one ALERTS.md allows, and never says "on time".

Device-only, and to be checked by hand on the emulator: that an alarm actually
fires in Doze, that the sound plays with the screen off, and that the channel
survives an app update.

## 9. Where the grants are asked, and what the screen says

Settled: in the location and alerts section of settings, not at first launch. The
reader has just chosen a place, so the sentence that follows is about their prayer
alerts rather than about the app's permissions. Coarse location only.

The section has three states and says which one it is in, in one line:

| state                       | the line                                                       |
| --------------------------- | -------------------------------------------------------------- |
| no city                     | nothing is armed; set your location and the alerts follow      |
| city, notifications refused | the alerts are scheduled and you will not see them             |
| city, exact refused         | within about fifteen minutes at best, later after a long sleep |

The method chips speak the reader's language: English uses the method's own display
name, Arabic uses the web app's `prayer.methodRegion.*` words. An Arabic settings
page showing "Muslim World League" is the same fault as an English book name inside
an Arabic citation, and this is the page that asks the reader to choose.

## 10. Open for Ahmed, not for me to decide

1. Does a prayer alert carry the adhan sound, or a silent notification with the
   hour in the text? The current reading of "put the hour in front of the reader"
   is a notification whose title is the prayer and whose body is the hour, with no
   sound. A sound is a claim about the reader's surroundings that we cannot check.
2. Is there a reminder before the time (an iqaamah offset), or only at the time?
3. Should a missed prayer appear in the app at all, given the adhkar surface
   deliberately counts nothing a reader opens?
