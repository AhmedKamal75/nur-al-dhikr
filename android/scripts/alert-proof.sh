#!/usr/bin/env bash
#
# DOES A PRAYER ALERT ACTUALLY ARRIVE WITH THE APP DEAD?
#
# The todo exists because nobody had proved it. This script proves it on a clean
# emulator install and leaves three artefacts: the armed alarm in `dumpsys alarm`
# while the app process is gone, the notification in `dumpsys notification`, and a
# screenshot of the shade showing it.
#
# The sequence matters. The alert is armed by an instrumentation test that runs
# INSIDE the app process; the script then force-stops that process, so what fires is
# the alarm and the manifest receiver, with no activity and no app code running. If
# the notification appears after that, it arrived with the app dead.
set -euo pipefail

: "${RUNNER_TEMP:=/tmp}"
PKG=com.nuraldhikr.app.debug
OUT="$RUNNER_TEMP/alert-proof"
rm -rf "$OUT"; mkdir -p "$OUT"

adb shell input keyevent KEYCODE_WAKEUP || true
adb shell wm dismiss-keyguard || true
adb shell settings put secure lockscreen.disabled 1 || true

# INSTALL FIRST. A grant needs the app's UID to exist, and on a clean emulator it does
# not: the first run of this script died with "No UID for com.nuraldhikr.app.debug in
# user 0" because it tried to grant a permission to an app that was not installed yet.
./gradlew :app:installDebug --no-daemon

# THE TWO GRANTS, made the way a reader makes them, from the outside: the runtime
# notification permission and the exact-alarm app-op that Android 14 denies by
# default to a freshly installed app.
adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS
adb shell appops set "$PKG" SCHEDULE_EXACT_ALARM allow
# THE PERMISSION, BY ITS FULL NAME. "granted=true" appears for many permissions in a
# package dump; the line has to be this one.
echo "notification grant: $(adb shell dumpsys package "$PKG" | grep -c 'android.permission.POST_NOTIFICATIONS: granted=true' || true)"
echo "exact alarm appop:  $(adb shell appops get "$PKG" SCHEDULE_EXACT_ALARM | tr -d '\r')"

# THE ALARM'S TAG IS THE INTENT ACTION, NOT THE PACKAGE NAME.
#
# `dumpsys alarm` tags a PendingIntent alarm with its intent's action, so ours reads
# `tag=*walarm*:com.nuraldhikr.app.alerts.FIRE`. That string carries the APP ID, which
# does not have the `.debug` suffix, so a tag built from $PKG does not exist. A run
# that built it that way failed with "no alarm with our tag" while the dump three lines
# below held the alarm, exact, at the armed time - the check could not tell its target
# from a correctly-named neighbour, which is the seventh shape in HARNESS.md.
#
# The action is asserted against the source so this cannot drift: if the constant is
# renamed, the script says so instead of grepping for a string nothing writes.
TAG_ACTION=com.nuraldhikr.app.alerts.FIRE
# THE ALERT AND THE NOTICE ARE DIFFERENT NOTIFICATIONS AND MUST BE TOLD APART. After a
# reboot the app now also posts a notice that the promise is degraded, on its own
# channel. A check that only names the package would call that notice the prayer
# alert - a false pass on the exact claim this proof exists to make.
CHANNEL_ALERT=prayer_alerts
CHANNEL_NOTICE=alert_status
if ! grep -q "ACTION_FIRE = \"$TAG_ACTION\"" app/src/main/java/com/nuraldhikr/app/alerts/AlertScheduler.kt; then
  echo "::error::AlertScheduler declares no ACTION_FIRE of \"$TAG_ACTION\"; the alarm tag this script greps for is not the one the app writes"
  grep -n "ACTION_FIRE" app/src/main/java/com/nuraldhikr/app/alerts/AlertScheduler.kt | head -3 || true
  exit 1
fi
echo "alarm tag under test: *walarm*:$TAG_ACTION"

# THE TEST RUNS THROUGH `am instrument`, NOT THE GRADLE CONNECTED TASK.
#
# `connectedDebugAndroidTest` UNINSTALLS the app when it finishes. That cancels the
# alarm and deletes the app's files, so a proof built on it can never work - and the
# symptom is a puzzle until you know it: the test reported one started and one
# finished, and the next command said "run-as: unknown package". The app was gone.
#
# So: build both APKs, install them by hand, run the one test method with the
# runner's own command, and the app stays installed with its alarm armed.
./gradlew :app:assembleDebug :app:assembleDebugAndroidTest --no-daemon --stacktrace
adb install -r -t app/build/outputs/apk/debug/app-debug.apk
adb install -r -t app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
# The reinstall above can reset the grants, so they are made again here. Idempotent,
# and cheap: a proof of an alert that arrives because a permission was quietly lost
# is not a proof of anything.
adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS || true
adb shell appops set "$PKG" SCHEDULE_EXACT_ALARM allow || true
RUNNER="$(adb shell pm list instrumentation | tr -d '\r' | grep "$PKG" | head -1 | sed 's/^instrumentation://' | awk '{print $1}')"
if [ -z "$RUNNER" ]; then
  echo "::error::no instrumentation runner for $PKG after installing the test APK"
  adb shell pm list instrumentation | tr -d '\r' | head -10 || true
  exit 1
fi
echo "runner: $RUNNER"

# THE ARMED TIME COMES OUT OF LOGCAT, because logcat outlives the process. The
# first two versions handed it over in a file - through a shell command that was
# closed before it wrote, then into the app's own directory - and both failed for
# different reasons. A log line is the one channel here that has been seen to work.
adb logcat -c || true
adb shell am instrument -w -e class com.nuraldhikr.app.AlertDeliveryProofTest#armOneExactAlertForTheRunner "$RUNNER" 2>&1 | tee "$OUT/arm.log"
AT="$(adb logcat -d -s AlertProof:I | tr -d '\r' | grep -o 'armed at [0-9]*' | tail -1 | awk '{print $3}' || true)"
# AN EMPTY READ THAT CONTINUES IS THE SAME FAULT AS A SKIP REPORTED AS A PASS, so the
# line has to be there AND be a number before the scenario goes on.
case "$AT" in
  ''|*[!0-9]*)
  echo "::error::the proof test did not arm an alarm: no numeric 'armed at' line in logcat (read: '$AT'). The test skips unless the class filter names it."
  echo "the test's own output:"
  tail -40 "$OUT/arm.log" 2>/dev/null || true
  exit 1
  ;;
esac
echo "the test armed an alert for $AT (epoch ms)"

# THE APP DIES HERE. Everything after this line is the system's work, not the app's.
#
# `am kill`, NOT `am force-stop`: force-stop puts the package in the stopped state and
# the platform CANCELS its alarms, which is not the condition a reader is in - the
# reader's app was killed by the system for memory, or swiped away. `am kill` takes the
# process without touching the alarms, which is the thing this proof is about. The
# first version used force-stop and the job failed with "no alarm registered after the
# kill" for exactly that reason.
adb shell am kill "$PKG" || true
sleep 3
if adb shell pidof "$PKG" | tr -d '\r' | grep -q .; then
  echo "::error::the app process is still alive after force-stop; the proof would be worthless"
  exit 1
fi
echo "app process: dead (pidof returned nothing)"

adb shell dumpsys alarm > "$OUT/alarm-after-kill.txt"
# OUR ALARM, NOT OUR PACKAGE NAME SOMEWHERE IN THE DUMP. `dumpsys alarm` mentions the
# package in stats, history and pending-intent sections whether or not an alarm is
# registered, so the check names the alarm's own tag and the time it was armed for.
if ! grep -q "tag=\*walarm\*:$TAG_ACTION" "$OUT/alarm-after-kill.txt"; then
  echo "::error::no alarm with our tag in dumpsys alarm after the kill - the package name appears in the dump, the alarm does not"
  echo "the tags our package does own in this dump:"
  grep -n "tag=\*walarm\*" "$OUT/alarm-after-kill.txt" | head -5 || true
  grep -n "$PKG" "$OUT/alarm-after-kill.txt" | head -5 || true
  exit 1
fi
if ! grep -q "origWhen $AT" "$OUT/alarm-after-kill.txt"; then
  echo "::error::an alarm is registered but not for the time the test armed ($AT)"
  grep -B2 -A4 "tag=\*walarm\*:$TAG_ACTION" "$OUT/alarm-after-kill.txt" | head -20 || true
  exit 1
fi
echo "alarm still registered with the app dead, for the armed time: $(grep -c "tag=\*walarm\*:$TAG_ACTION" "$OUT/alarm-after-kill.txt") line(s)"

# THE CLAIM IS THAT NOTHING WAS RUNNING WHEN THE ALARM WAS DUE, and that has to be
# measured BEFORE the fire rather than after it. Android starts an app's process to
# run the broadcast receiver that posts the notification, so a process necessarily
# exists at the moment the notification does - that is the platform delivering an
# alarm, not a reader opening the app. The first version checked the process after
# the notification and failed itself for doing exactly what an alarm is supposed to
# do; this checks the moment that decides the question.
NOW_MS=$(( $(adb shell date +%s | tr -d '\r') * 1000 ))
PRE_MS=$(( AT - 3000 ))
if [ "$PRE_MS" -gt "$NOW_MS" ]; then sleep $(( (PRE_MS - NOW_MS) / 1000 )); fi
if adb shell pidof "$PKG" | tr -d '\r' | grep -q .; then
  echo "::error::the app was running again three seconds before the alarm was due; the proof would be worthless"
  exit 1
fi
echo "app process: still dead three seconds before the alarm was due"

# Then wait past the trigger and read the notification out of the system.
NOW_MS=$(( $(adb shell date +%s | tr -d '\r') * 1000 ))
WAIT_MS=$(( AT + 15000 - NOW_MS ))
if [ "$WAIT_MS" -gt 0 ]; then sleep $(( WAIT_MS / 1000 )); fi
sleep 5

adb shell dumpsys notification --noredact > "$OUT/notification.txt"
adb logcat -d -v time > "$OUT/logcat-after-fire.txt" || true
# A NOTIFICATION RECORD, NOT THE PACKAGE NAME ANYWHERE IN THE DUMP. The previous
# check asked whether the package appeared in `dumpsys notification` at all, and it
# does - in the channel listing and the app's settings block - so it reported a
# notification that the shade screenshot shows was never there. A check that
# matches its target's name rather than the target is the worst kind of pass.
if ! grep -qE "NotificationRecord\(.*pkg=$PKG.*channel=$CHANNEL_ALERT" "$OUT/notification.txt"; then
  echo "::error::no notification RECORD for $PKG after the alert was due - the package name appears in the dump, a posted notification does not"
  adb shell dumpsys alarm | grep -A3 "$PKG" | head -20 || true
  echo "the app's own log lines:"
  grep -iE "AlertReceiver|AlertNotifier|AlertProof|nuraldhikr" "$OUT/logcat-after-fire.txt" | tail -30 || true
  exit 1
fi
# WHAT THE DEVICE WOULD HAVE DONE WITH IT, recorded because a notification that
# arrives silently is half an alert: the ringer and DND state decide whether the
# shade files it under "Silent", and the channel decides whether it makes a sound
# at all. Both are facts the run should carry rather than leave to a guess.
{
  echo "zen_mode: $(adb shell settings get global zen_mode | tr -d '\r')"
  echo "ringer:"
  adb shell dumpsys audio | grep -iE "ringer mode|mRingerMode|mode: " | head -5 || true
  # THE SHADE FILES A NOTIFICATION UNDER "Silent" WHEN IT MAKES NO SOUND, and the
  # screenshot cannot say whether that was the app or the emulator's audio. The
  # stream's own volume and mute state are the facts that separate them.
  echo "notification stream:"
  adb shell dumpsys audio | grep -iE "STREAM_NOTIFICATION|streamVolume" | head -5 || true
  adb shell settings get system volume_ring 2>/dev/null | sed 's/^/volume_ring: /' || true
  adb shell settings get system volume_notification 2>/dev/null | sed 's/^/volume_notification: /' || true
  # THE LAST CANDIDATE FOR A SHADE THAT FILES AN ALERT UNDER "Silent". The channel's
  # sound is set and the notification stream is not muted, so what is left is the
  # emulator's audio device: AVDs are built with ro.audio.silent=1, and when the
  # platform reports the device silent it marks the notification silent with it.
  echo "audio device silent flag: $(adb shell getprop ro.audio.silent | tr -d '\r')"
  adb shell getprop | grep -i "audio.silent\|audio.primary" | head -3 || true
  echo "channel:"
  grep -o "NotificationChannel{mId='prayer_alerts'[^}]*}" "$OUT/notification.txt" | head -2 || true
} > "$OUT/device-state.txt" 2>&1 || true
cat "$OUT/device-state.txt" || true

echo "notification record:"
grep -E "NotificationRecord\(.*pkg=$PKG.*channel=$CHANNEL_ALERT" "$OUT/notification.txt" | head -3 || true

# DID IT ALERT AT ALL, OR ONLY APPEAR? The shade files it under "Silent" and this
# emulator does not report itself silent (ro.audio.silent is empty), so the sound
# question is open. Vibration is the other half and it is recorded by the platform
# rather than heard by a person: if our package has a vibration in the system's own
# history, the alert reached the reader's pocket even where no audio device exists.
{
  echo "vibration history for our package:"
  adb shell dumpsys vibrator_manager 2>/dev/null | grep -iE "nuraldhikr|Vibration\{" | tail -5 || true
  adb shell dumpsys vibrator 2>/dev/null | grep -iE "nuraldhikr" | tail -5 || true
} > "$OUT/vibration.txt" 2>&1 || true
cat "$OUT/vibration.txt" || true

# THE PICTURE. The shade, expanded, with the notification in it.
adb shell cmd statusbar expand-notifications || true
sleep 3
adb exec-out screencap -p > "$OUT/alert-shade.png"
adb shell cmd statusbar collapse || true
echo "shade screenshot: $OUT/alert-shade.png ($(stat -c%s "$OUT/alert-shade.png") bytes)"

# WHAT THE PROCESS LOOKS LIKE AFTERWARDS, recorded rather than asserted: the
# receiver ran, so a process exists now, and the artifact says when it appeared so
# a reader can see it was the alarm that woke it and not a person.
{
  echo "pid now: $(adb shell pidof "$PKG" | tr -d '\r')"
  adb shell dumpsys activity processes | grep -A4 "$PKG" | head -12 || true
} > "$OUT/process-after-fire.txt" 2>&1 || true
echo "process after the fire (started by the broadcast, not by a reader):"
head -4 "$OUT/process-after-fire.txt" || true

# ---------------------------------------------------------------------------
# WHY THIS JOB IS DISPATCHED AND NOT PUSHED, AND WHY IT IS DISPATCHED AFTER THE
# PUSH RUN HAS FINISHED. A workflow_dispatch that lands while another run on the
# same ref is queued is dropped when a newer run enters the concurrency group -
# silently, with no failing check anywhere, which is how one round produced no
# alert proof at all and looked like a green-ish day. So: push, wait for that
# run to complete, then dispatch. The proof job itself is gated on inputs.alert,
# so a push never runs it.
#
# ---------------------------------------------------------------------------
# THE SECOND SCENARIO: A REBOOT. Every alarm Android holds is deleted when the
# device shuts down, so this is the path that decides whether a reader who restarts
# their phone still gets an alert - and the app claims it re-arms on BOOT_COMPLETED.
# The alert is armed four minutes out so the phone has time to boot and the receiver
# has time to re-arm before the time arrives.
adb shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS || true
adb shell appops set "$PKG" SCHEDULE_EXACT_ALARM allow || true
adb logcat -c || true
adb shell am instrument -w -e class com.nuraldhikr.app.AlertDeliveryProofTest#armOneExactAlertAcrossAReboot "$RUNNER" 2>&1 | tee "$OUT/arm-reboot.log"
AT2="$(adb logcat -d -s AlertProof:I | tr -d '\r' | grep -o 'armed at [0-9]*' | tail -1 | awk '{print $3}' || true)"
case "$AT2" in
  ''|*[!0-9]*)
  echo "::error::the reboot scenario never armed an alert: no numeric 'armed at' line in logcat after the second run (read: '$AT2')"
  tail -40 "$OUT/arm-reboot.log" 2>/dev/null || true
  exit 1
  ;;
esac
echo "reboot scenario: armed for $AT2 (epoch ms)"

# THE EXACT-ALARM GRANT, RECORDED BEFORE AND AFTER THE REBOOT. The run that found
# the reboot half undelivered also found why: the alarm re-armed with
# window=+2m35s instead of window=0 exactAllowReason=permission, so the app had
# fallen back to its windowed promise - the degraded path, working as designed, but
# not the path this proof claims to test. Whether the app-op survives a reboot is
# the fact that decides it, so it is recorded rather than inferred.
GRANT_BEFORE="$(adb shell appops get "$PKG" SCHEDULE_EXACT_ALARM | tr -d '\r')"
echo "exact grant before reboot: $GRANT_BEFORE"
adb reboot || true
adb wait-for-device
for _ in $(seq 1 60); do
  if [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; then break; fi
  sleep 3
done
echo "boot completed: $(adb shell getprop sys.boot_completed | tr -d '\r')"
GRANT_AFTER="$(adb shell appops get "$PKG" SCHEDULE_EXACT_ALARM | tr -d '\r')"
echo "exact grant after reboot: $GRANT_AFTER"
# The device has just booted; give the receiver a moment to run.
sleep 20
adb shell dumpsys alarm > "$OUT/alarm-after-reboot.txt"
adb shell dumpsys notification --noredact > "$OUT/notification-after-boot.txt"

# DID THE APP TELL THE READER? A reboot resets the exact-alarm app-op to default on
# Android 14, so the app holds a promise that is worse than the reader asked for. It
# must say so once, with an action that opens the system page, and it must not stay
# quiet. This is checked here rather than assumed, because "the app degrades honestly"
# is a claim about what the reader was shown.
BOOT_PROMISE_LINE="$(adb logcat -d -s AlertScheduler:I | tr -d '\r' | grep -o 'promise=[A-Z_]*' | head -1 || true)"
if grep -qE "NotificationRecord\(.*pkg=$PKG.*channel=$CHANNEL_NOTICE" "$OUT/notification-after-boot.txt"; then
  echo "promise notice: present after the reboot (boot promise ${BOOT_PROMISE_LINE:-unknown})"
  grep -E "NotificationRecord\(.*pkg=$PKG.*channel=$CHANNEL_NOTICE" "$OUT/notification-after-boot.txt" | head -1 || true
elif [ "$BOOT_PROMISE_LINE" = "promise=EXACT" ]; then
  echo "promise notice: absent, and correctly so - the boot promise was exact"
else
  echo "::error::the app took ${BOOT_PROMISE_LINE:-an unknown promise} after the reboot and told the reader nothing: a reader who restarts their phone would believe they have exact prayer alerts when they do not"
  exit 1
fi

# THE PROMISE THE APP TOOK AT BOOT, AND THE ONE IT TOOK LATER.
#
# The boot path can read the exact-alarm app-op before the platform has restored it,
# so its first arm may be windowed on a device that grants exact alarms. The app
# answers that with a second pass a minute after boot. Each arm writes the promise it
# took, so the two records answer "did the grant survive" without inference.
#
# THE SECOND PASS IS AN INEXACT ALARM AND MAY LAND MINUTES LATER, so this does not
# wait a fixed ninety seconds for it and call the absence a finding: the records are
# read at boot here and again once the alert has actually fired, which is minutes
# later and always after the second pass had its chance.
echo "the app's own arm records after the reboot (boot pass):"
adb logcat -d -s AlertScheduler:I | tr -d '\r' | grep -o "armed id=[^ ]* at=[0-9]* promise=[A-Z_]* window=[0-9a-zA-Z ]*" | tail -6 || true

if ! grep -q "tag=\*walarm\*:$TAG_ACTION" "$OUT/alarm-after-reboot.txt"; then
  echo "::error::after a reboot the app holds no alarm with our tag: a reader who restarts their phone would get nothing until they open the app"
  grep -n "$PKG" "$OUT/alarm-after-reboot.txt" | head -5 || true
  exit 1
fi
if ! grep -q "origWhen $AT2" "$OUT/alarm-after-reboot.txt"; then
  echo "::error::after the reboot an alarm exists but not for the time the test armed ($AT2)"
  grep -B2 -A4 "tag=\*walarm\*:$TAG_ACTION" "$OUT/alarm-after-reboot.txt" | head -20 || true
  exit 1
fi
echo "alarm re-armed after reboot, for the armed time: $(grep -c "tag=\*walarm\*:$TAG_ACTION" "$OUT/alarm-after-reboot.txt") line(s)"
# THE WINDOW IS THE PROMISE. window=0 with exactAllowReason=permission is an exact
# alarm; a window is the app having fallen back to its degraded promise, which can
# be up to fifteen minutes late - and a proof that waits fifteen seconds cannot see
# it. Printed here so a failure names which promise the app made.
grep -A2 "tag=\*walarm\*:$TAG_ACTION" "$OUT/alarm-after-reboot.txt" | grep -E "origWhen=|window=" | head -2 || true

# AND NOW KILL IT AGAIN. The boot receiver has just run, so the app's process
# exists - not because a reader opened it, but because Android started it to deliver
# BOOT_COMPLETED. Asserting "not running" without taking it down again failed a
# correct build, so the reboot scenario repeats the kill: the claim is that an alarm
# re-armed across a reboot survives the process being taken away a second time.
adb shell am kill "$PKG" || true
sleep 3
if adb shell pidof "$PKG" | tr -d '\r' | grep -q .; then
  echo "::error::the app is still running after the post-boot kill; the reboot proof would be worthless"
  exit 1
fi
echo "app process: dead again after the reboot (pidof returned nothing)"

NOW2_MS=$(( $(adb shell date +%s | tr -d '\r') * 1000 ))
PRE2_MS=$(( AT2 - 3000 ))
if [ "$PRE2_MS" -gt "$NOW2_MS" ]; then sleep $(( (PRE2_MS - NOW2_MS) / 1000 )); fi
# NOT "NO PROCESS", BECAUSE THE PLATFORM STARTS ONE ON PURPOSE. The second pass is an
# alarm of the app's own, so a minute after boot Android starts the process to run the
# receiver - correct behaviour that would fail a process-absence check. What must be
# true is that no READER opened the app: no activity of ours is resumed, and nothing
# of ours is in the foreground. The pid is recorded so the artifact shows which start
# it was.
echo "process state three seconds before the rebooted alarm was due: pid=$(adb shell pidof "$PKG" | tr -d '\r')"
if adb shell dumpsys activity activities | grep -qE "ResumedActivity.*$PKG|mFocusedApp.*$PKG"; then
  echo "::error::after the reboot an activity of the app was in front three seconds before the alarm was due; a reader opening the app would make the proof worthless"
  adb shell dumpsys activity activities | grep -E "ResumedActivity|mFocusedApp" | head -3 || true
  exit 1
fi
echo "no activity of ours in front three seconds before the rebooted alarm was due"
NOW2_MS=$(( $(adb shell date +%s | tr -d '\r') * 1000 ))
WAIT2_MS=$(( AT2 + 15000 - NOW2_MS ))
if [ "$WAIT2_MS" -gt 0 ]; then sleep $(( WAIT2_MS / 1000 )); fi
sleep 5
# WAIT WITHIN THE PROMISE THE APP TOOK, NOT WITHIN FIFTEEN SECONDS. After a reboot the
# app may have fallen back to its windowed promise, and the platform may then hold the
# alarm for up to fifteen minutes. The first version of this waited fifteen seconds and
# failed a correct app for having degraded honestly - a check accusing the thing it was
# protecting. The wait follows the documented window and records how long it took.
NOTIF_WAIT_MAX=960
NOTIF_ELAPSED=0
while [ "$NOTIF_ELAPSED" -lt "$NOTIF_WAIT_MAX" ]; do
  adb shell dumpsys notification --noredact > "$OUT/notification-after-reboot.txt"
  # THE LOOP MUST ASK FOR THE SAME THING THE CHECK AFTER IT DOES. It waited on any
  # notification of ours, and the promise notice from the reboot satisfied that at
  # once - so the loop broke at zero seconds and the check that followed correctly
  # found no prayer alert. A wait that accepts the wrong record ends the wait early
  # and blames the app for the time it did not give it.
  if grep -qE "NotificationRecord\(.*pkg=$PKG.*channel=$CHANNEL_ALERT" "$OUT/notification-after-reboot.txt"; then break; fi
  sleep 10
  NOTIF_ELAPSED=$((NOTIF_ELAPSED + 10))
done
echo "notification after reboot: waited ${NOTIF_ELAPSED}s of a possible ${NOTIF_WAIT_MAX}s (a windowed promise may take up to 15 minutes)"
adb logcat -d -v time > "$OUT/logcat-after-reboot.txt" || true
# THE SAME CHECK AS THE KILL SCENARIO, and it was not there before: this branch kept
# the loose `grep "$PKG"`, which passes on the channel listing alone. The run that
# "passed" the reboot had an empty shade - no prayer notification at all - and this
# check called it green. A loose check in one branch of a proof is a hole in the
# whole proof.
if ! grep -qE "NotificationRecord\(.*pkg=$PKG.*channel=$CHANNEL_ALERT" "$OUT/notification-after-reboot.txt"; then
  echo "::error::no PRAYER notification record (channel=$CHANNEL_ALERT) for $PKG after the reboot scenario, after waiting ${NOTIF_ELAPSED}s - the shade may be empty even though the package name appears in the dump"
  echo "what the app did post after the reboot:"
  grep -E "NotificationRecord\(.*pkg=$PKG" "$OUT/notification-after-reboot.txt" | head -5 || true
  adb shell dumpsys alarm | grep -A3 "$PKG" | head -20 || true
  echo "the app's own log lines:"
  grep -iE "AlertReceiver|AlertNotifier|AlertProof|nuraldhikr" "$OUT/logcat-after-reboot.txt" | tail -30 || true
  exit 1
fi
echo "notification after reboot: record found"
grep -E "NotificationRecord\(.*pkg=$PKG.*channel=$CHANNEL_ALERT" "$OUT/notification-after-reboot.txt" | head -2 || true

# NOW THE SECOND PASS HAS CERTAINLY HAD ITS CHANCE, so the records can be read again
# and the question answered from them rather than from a dumpsys timed by guesswork.
arm_records() { adb logcat -d -s AlertScheduler:I | tr -d '\r' | grep -o "armed id=[^ ]* at=[0-9]* promise=[A-Z_]* window=[0-9a-zA-Z ]*" || true; }
echo "the app's own arm records once the alert had fired:"
arm_records | tail -6 || true
ARMS="$(arm_records | wc -l | tr -d ' ')"
BOOT_PROMISE="$(arm_records | head -1 | grep -o 'promise=[A-Z_]*' || true)"
LATE_PROMISE="$(arm_records | tail -1 | grep -o 'promise=[A-Z_]*' || true)"
echo "arm records: $ARMS (boot pass: ${BOOT_PROMISE:-none}; latest: ${LATE_PROMISE:-none})"
if [ "${ARMS:-0}" -lt 2 ]; then
  echo "VERDICT: only $ARMS arm record after the reboot. That is a TIMEOUT - the second pass never ran inside this window - and it is not the same finding as a degraded grant."
elif [ "$LATE_PROMISE" = "promise=EXACT" ] && [ "$BOOT_PROMISE" != "promise=EXACT" ]; then
  echo "VERDICT: the race is proven. The boot pass took ${BOOT_PROMISE}, the second pass took promise=EXACT - the app-op was restored after the boot read, and the app corrected itself with no reader involved."
elif [ "$LATE_PROMISE" = "promise=EXACT" ]; then
  echo "VERDICT: exact at both arms. The grant was already there when the boot pass read it; there was no race to win."
elif [ "$GRANT_BEFORE" != "$GRANT_AFTER" ]; then
  echo "VERDICT: the reboot changed the app-op ($GRANT_BEFORE -> $GRANT_AFTER), and both arms took ${LATE_PROMISE}. The app degraded honestly and the second pass had nothing to catch up to: the grant is gone rather than late. The reader has to be told - no further pass can fix this."
else
  echo "VERDICT: both arms took ${LATE_PROMISE} and the app-op read the same before and after the reboot ($GRANT_AFTER). Either the app cannot see a grant it holds or the op is not what it appears; the appops lines above are the evidence."
fi
adb shell cmd statusbar expand-notifications || true
sleep 3
adb exec-out screencap -p > "$OUT/alert-shade-after-reboot.png"
adb shell cmd statusbar collapse || true
echo "reboot shade screenshot: $OUT/alert-shade-after-reboot.png"

# ---------------------------------------------------------------------------
# WHY THERE IS NO SWIPE-FROM-RECENTS SCENARIO. The reader's real action is swiping
# the card out of recents, and that removal is performed by the system UI, not by a
# shell verb: `am` has no task-remove command on this API level. Driving it with
# injected swipes across the recents screen would pass or fail on animation timing
# rather than on the app, which is the exact shape of bug this file exists to avoid.
# The two help dumps below are the evidence for that claim, so a later run can check
# it instead of taking my word.
adb shell am help > "$OUT/am-help.txt" 2>&1 || true
adb shell cmd activity help > "$OUT/cmd-activity-help.txt" 2>&1 || true
echo "task removal: no shell verb, see am-help.txt and cmd-activity-help.txt"
