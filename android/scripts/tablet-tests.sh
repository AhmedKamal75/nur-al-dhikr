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

# 1600x2560 at 320dpi is 800x1280dp, the width MushafViewportTest measures in the
# JVM suite - the same number, on hardware, which is the point of this job.
adb shell wm size 1600x2560 || true
adb shell wm density 320 || true

rc=0
./gradlew :app:connectedDebugAndroidTest --no-daemon --stacktrace \
  -Pandroid.testInstrumentationRunnerArguments.class=com.nuraldhikr.app.ScreenshotTest \
  || rc=$?

adb shell dumpsys window 2>/dev/null | grep -E 'mCurrentFocus|mFocusedApp' > "$RUNNER_TEMP/tablet-focus.txt" || true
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
  if ! grep -qF "${name%-ar}" app/src/androidTest/java/com/nuraldhikr/app/ScreenshotTest.kt; then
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
