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

# THE STILLS CARRY THE COMMIT THEY WERE BUILT FROM - <name>-<sha>.png - so a still
# is found by its prefix. The first version of this check named exact files and
# failed a run that had produced every one of them, which is the same shape as the
# other harness bugs today: a check that is wrong about a right answer.
still_for() {
  for f in "$stills/$1"*.png; do
    if [ -s "$f" ]; then printf '%s' "$f"; return 0; fi
  done
  return 1
}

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
  if [ -z "$(still_for "$name")" ]; then
    missing="$missing $name.png"
  fi
done
if [ -n "$missing" ]; then
  echo "::error::tablet stills missing:$missing"
  echo "the instrumented run exited with rc=$rc"
  exit 1
fi
# A STILL MUST BE THE SIZE OF THE WINDOW IT CAME FROM.
#
# Tonight's cut page came from a capture that was a different size than the job
# believed: the stills were 1600x1752 on a window the script had asked to be
# 1600x2560, and nothing compared the two, so the picture was of a window that was not
# the one the job described. The width must match the window exactly; the height is the
# app area, which is the window less the system bars, so it must be most of the window.
win_w="$(echo "$got_size" | sed -n 's/.*Override size: *\([0-9]*\)x\([0-9]*\).*/\1/p')"
win_h="$(echo "$got_size" | sed -n 's/.*Override size: *\([0-9]*\)x\([0-9]*\).*/\2/p')"
if [ -z "$win_w" ] || [ -z "$win_h" ]; then
  echo "::error::could not read the window size from: $got_size"
  exit 1
fi
echo "window: ${win_w}x${win_h}px"
python3 - "$stills" "$win_w" "$win_h" <<'PYEOF'
import struct, sys, glob, os
stills, win_w, win_h = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
bad = []
for path in sorted(glob.glob(os.path.join(stills, '*.png'))):
    with open(path, 'rb') as f:
        head = f.read(33)
    w, h = struct.unpack('>II', head[16:24])
    name = os.path.basename(path)
    if w != win_w:
        bad.append(f"{name}: {w}px wide on a {win_w}px window")
    elif not (0.80 * win_h <= h <= win_h):
        bad.append(f"{name}: {h}px tall on a {win_h}px window (app area expected)")
    else:
        print(f"  {name}: {w}x{h}px on a {win_w}x{win_h}px window")
if bad:
    print("::error::stills do not match the window they came from")
    for line in bad:
        print("  " + line)
    sys.exit(1)
PYEOF

echo "tablet stills pulled: $(find "$stills" -name '*.png' | wc -l)"

exit "$rc"
