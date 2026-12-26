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

adb shell rm -f /data/local/tmp/alert-proof-at.txt || true
./gradlew :app:connectedDebugAndroidTest --no-daemon --stacktrace \
  -Pandroid.testInstrumentationRunnerArguments.class=com.nuraldhikr.app.AlertDeliveryProofTest \
  -Pandroid.testInstrumentationRunnerArguments.proof=1

AT="$(adb shell cat /data/local/tmp/alert-proof-at.txt | tr -d '\r')"
if [ -z "$AT" ]; then
  echo "::error::the test never armed an alert (no /data/local/tmp/alert-proof-at.txt)"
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
