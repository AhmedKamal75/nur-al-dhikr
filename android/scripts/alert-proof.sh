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
echo "notification grant: $(adb shell dumpsys package "$PKG" | grep -c 'POST_NOTIFICATIONS: granted=true' || true)"
echo "exact alarm appop:  $(adb shell appops get "$PKG" SCHEDULE_EXACT_ALARM | tr -d '\r')"

adb shell run-as "$PKG" rm -f files/alert-proof-at.txt || true
./gradlew :app:connectedDebugAndroidTest --no-daemon --stacktrace \
  -Pandroid.testInstrumentationRunnerArguments.class=com.nuraldhikr.app.AlertDeliveryProofTest \
  -Pandroid.testInstrumentationRunnerArguments.proof=1 2>&1 | tee "$OUT/arm.log"
# THE TWO FAILURES ARE DIFFERENT AND MUST NOT LOOK ALIKE. A test that skipped because
# the argument never reached it reports one test started and one finished, with no
# failure anywhere - which is what happened the first time this ran, and it took
# reading the log to tell it apart from an app that failed to arm.
if ! grep -q "armed delivery-proof for" "$OUT/arm.log"; then
  echo "::error::the proof test did not arm anything: it skipped, or the proof argument never reached the runner. See arm.log."
  exit 1
fi

AT="$(adb shell run-as "$PKG" cat files/alert-proof-at.txt 2>/dev/null | tr -d '\r')"
if [ -z "$AT" ]; then
  echo "::error::no armed time from the test: either the proof argument never reached the runner, or the test skipped. It writes files/alert-proof-at.txt only when it really armed an alarm."
  adb shell run-as "$PKG" ls -l files 2>&1 | head -20 || true
  exit 1
fi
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
if ! grep -q "$PKG" "$OUT/alarm-after-kill.txt"; then
  echo "::error::no alarm registered for $PKG after the kill"
  exit 1
fi
echo "alarm still registered with the app dead: $(grep -c "$PKG" "$OUT/alarm-after-kill.txt") line(s)"

# Wait past the trigger, then read the notification out of the system.
NOW_MS=$(( $(adb shell date +%s | tr -d '\r') * 1000 ))
WAIT_MS=$(( AT + 15000 - NOW_MS ))
if [ "$WAIT_MS" -gt 0 ]; then sleep $(( WAIT_MS / 1000 )); fi
sleep 5

adb shell dumpsys notification --noredact > "$OUT/notification.txt"
if ! grep -q "$PKG" "$OUT/notification.txt"; then
  echo "::error::no notification from $PKG after the alert was due"
  adb shell dumpsys alarm | grep -A3 "$PKG" | head -20 || true
  exit 1
fi
echo "notification found:"
grep -A12 "pkg=$PKG" "$OUT/notification.txt" | head -30 || true

# THE PICTURE. The shade, expanded, with the notification in it.
adb shell cmd statusbar expand-notifications || true
sleep 3
adb exec-out screencap -p > "$OUT/alert-shade.png"
adb shell cmd statusbar collapse || true
echo "shade screenshot: $OUT/alert-shade.png ($(stat -c%s "$OUT/alert-shade.png") bytes)"

# And the process is still dead at the moment the notification exists.
if adb shell pidof "$PKG" | tr -d '\r' | grep -q .; then
  echo "::error::the app started itself to show the notification; the proof is weaker than claimed"
  exit 1
fi
echo "app process still dead when the notification was read: confirmed"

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
adb shell run-as "$PKG" rm -f files/alert-proof-at.txt || true
./gradlew :app:connectedDebugAndroidTest --no-daemon --stacktrace \
  -Pandroid.testInstrumentationRunnerArguments.class=com.nuraldhikr.app.AlertDeliveryProofTest \
  -Pandroid.testInstrumentationRunnerArguments.proof=1 \
  -Pandroid.testInstrumentationRunnerArguments.lead=240
AT2="$(adb shell run-as "$PKG" cat files/alert-proof-at.txt 2>/dev/null | tr -d '\r')"
if [ -z "$AT2" ]; then
  echo "::error::the reboot scenario never armed an alert: files/alert-proof-at.txt missing after the second run"
  exit 1
fi
echo "reboot scenario: armed for $AT2 (epoch ms)"

adb reboot || true
adb wait-for-device
for _ in $(seq 1 60); do
  if [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; then break; fi
  sleep 3
done
echo "boot completed: $(adb shell getprop sys.boot_completed | tr -d '\r')"
# The device has just booted; give the receiver a moment to run.
sleep 20
adb shell dumpsys alarm > "$OUT/alarm-after-reboot.txt"
if ! grep -q "$PKG" "$OUT/alarm-after-reboot.txt"; then
  echo "::error::after a reboot the app holds no alarm: a reader who restarts their phone would get nothing until they open the app"
  exit 1
fi
echo "alarm re-armed after reboot: $(grep -c "$PKG" "$OUT/alarm-after-reboot.txt") line(s)"

NOW2_MS=$(( $(adb shell date +%s | tr -d '\r') * 1000 ))
WAIT2_MS=$(( AT2 + 15000 - NOW2_MS ))
if [ "$WAIT2_MS" -gt 0 ]; then sleep $(( WAIT2_MS / 1000 )); fi
sleep 5
adb shell dumpsys notification --noredact > "$OUT/notification-after-reboot.txt"
if ! grep -q "$PKG" "$OUT/notification-after-reboot.txt"; then
  echo "::error::no notification after the reboot scenario"
  exit 1
fi
echo "notification after reboot: found"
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
