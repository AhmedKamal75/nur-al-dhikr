#!/usr/bin/env bash
#
# The tablet pass: the same app on an 800dp-wide screen, with the stills that show
# what the page and the chip rows do at that width.
#
# It is a separate script from emulator-tests.sh because it is a separate job with a
# different device: the phone pass is the gate on every build, this one runs on
# release builds (and on a manual dispatch) because it is slow and the surface it
# covers changes rarely.
set -euo pipefail

: "${RUNNER_TEMP:=/tmp}"
stills="$RUNNER_TEMP/screenshots"
rm -rf "$stills"

adb shell settings put secure lockscreen.disabled 1 || true
adb shell wm dismiss-keyguard || true
adb shell input keyevent KEYCODE_WAKEUP || true
adb shell settings put system screen_off_timeout 2147483647 || true

# 1200x1920 at 240dpi is 800x1280dp: the size MushafViewportTest measures in the JVM
# suite, on hardware, which is the point of this job.
#
# It used to ask for 1600x2560 at 320dpi - also 800x1280dp - and the device answered
# 1600x1920, so the job ran at 800x876dp for its whole life and nobody knew: every
# still came out 1600x1752 and the page's frame was below the fold because a
# print-proportioned page is 1078dp tall at 764dp wide. The numbers are read back and
# the job fails if the device did not take them, because a size the script assumes and
# a size the device has are two different numbers until something checks.
adb shell wm size 1200x1920 || true
adb shell wm density 240 || true
got_size="$(adb shell wm size | tr -d '\r' | tr '\n' ' ')"
got_density="$(adb shell wm density | tr -d '\r' | tr '\n' ' ')"
echo "wm size: $got_size"
echo "wm density: $got_density"
case "$got_size" in
  *1200x1920*) : ;;
  *) echo "::error::the device did not take 1200x1920 (800x1280dp): $got_size"; exit 1 ;;
esac
case "$got_density" in
  *240*) : ;;
  *) echo "::error::the device did not take density 240: $got_density"; exit 1 ;;
esac

rc=0
./gradlew :app:connectedDebugAndroidTest --no-daemon --stacktrace \
  -Pandroid.testInstrumentationRunnerArguments.class=com.nuraldhikr.app.ScreenshotTest \
  || rc=$?

# WHAT WINDOW THE STILLS CAME FROM, in numbers. The first tablet run's stills were
# all 1600x1752 - 800x876dp - on a device this script had just set to 800x1280dp, and
# nothing in the artifact said which of the two was real. A still whose window size is
# unknown cannot be judged against a width the tests claim.
{
  echo "wm size: $(adb shell wm size | tr -d '\r')"
  echo "wm density: $(adb shell wm density | tr -d '\r')"
  echo "--- dumpsys window displays (geometry)"
  adb shell dumpsys window displays 2>/dev/null | grep -E 'init=|cur=|app=|density' | head -20 || true
  echo "--- focus"
  adb shell dumpsys window 2>/dev/null | grep -E 'mCurrentFocus|mFocusedApp' || true
  echo "--- fit measurements"
  adb logcat -d -s SCREENSHOT:* 2>/dev/null | grep -E 'fit |face ' || true
} > "$RUNNER_TEMP/tablet-focus.txt" 2>&1 || true
cat "$RUNNER_TEMP/tablet-focus.txt"
adb pull /sdcard/Pictures/NurAlDhikr "$stills" || true
ls -la "$stills" || true

# The stills that have to exist at this width. Named rather than counted, because a
# count is a number the harness can invalidate.
#
# This list names only stills ScreenshotTest writes, and the loop below proves it
# against that file's source. The first version listed adhkar-chips-360-ar, which
# NarrowAdhkarScreenshotTest writes on a device whose window really is 360dp - this
# job runs at 800dp and never runs that class, so the requirement could not be met
# and the job failed for a still it was never going to produce.
missing=""
for name in mushaf-534-dark mushaf-grid-451 adhkar-screen settings-ar occasions-ar; do
  # Strip the language suffix and any trailing number before grepping: the class builds
  # some of these names by interpolation ("mushaf-grid-$page"), and a literal grep
  # rejected a still the class does write.
  stem="${name%-ar}"; stem="${stem%-en}"; stem="${stem%-[0-9]*}"
  if ! grep -qF "$stem" app/src/androidTest/java/com/nuraldhikr/app/ScreenshotTest.kt; then
    echo "::error::the tablet list names $name, which ScreenshotTest does not write"
    exit 1
  fi
  if [ ! -s "$stills/$name.png" ]; then
    missing="$missing $name.png"
  fi
done
if [ -n "$missing" ]; then
  echo "::error::tablet stills missing:$missing"
  echo "the instrumented run exited with rc=$rc"
  exit 1
fi
echo "tablet stills pulled: $(find "$stills" -name '*.png' | wc -l)"

exit "$rc"
