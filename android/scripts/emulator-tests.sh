#!/usr/bin/env bash
#
# The whole emulator sequence, in one shell.
#
# It lives here because of two silent failures in one evening, both caused by
# `android-emulator-runner` running the `script:` block one line at a time, each
# line in its own shell:
#
#   * a failing `./gradlew` line ended the block, so the capture that was
#     supposed to follow it never ran and the artifact came back empty;
#   * `rc=$?` on one line and `exit $rc` on the next never carried the status,
#     because the second line's shell had no `rc`. A failing test could pass as
#     green.
#
# One line in the workflow calls this file. One shell, real `set -e`, real
# variables, and no way for a status to be lost between lines.
set -euo pipefail

: "${RUNNER_TEMP:=/tmp}"
stills="$RUNNER_TEMP/screenshots"
rm -rf "$stills"

# Keep the display awake for the whole run. `svc power stayon true` only holds
# while the device reports charging, which an emulator often does not; the
# screen-off timeout is the lever that actually matters.
adb shell settings put secure lockscreen.disabled 1 || true
adb shell wm dismiss-keyguard || true
adb shell input keyevent KEYCODE_WAKEUP || true
adb shell settings put system screen_off_timeout 2147483647 || true

# The default AVD is 320dp wide, so a still showed a narrow phone and invited
# judgements about cramped text that are not true of the device the app is for.
# 1080x2280 at 420dpi is about 411x869dp, which is a current phone.
adb shell wm size 1080x2280 || true
adb shell wm density 420 || true

# The gate. Its status is kept rather than thrown away, because the evidence
# below is worth collecting even when it fails.
rc=0
./gradlew :app:connectedDebugAndroidTest --no-daemon --stacktrace || rc=$?

# THE NARROW PASS, ON A REALLY NARROW DEVICE. Passing a narrow Configuration to the
# content only tells the composables they are narrow; it does not make the window
# narrow, and the first attempt at the 360dp still came back byte-identical to the
# 411dp one. Density 480 on a 1080px-wide screen is 360dp, so the window itself is
# the narrowest phone the app supports while these two stills are taken.
adb shell wm density 480 || true
./gradlew :app:connectedDebugAndroidTest --no-daemon --stacktrace \
  -Pandroid.testInstrumentationRunnerArguments.class=com.nuraldhikr.app.NarrowAdhkarScreenshotTest \
  || rc=$?
adb shell wm density 420 || true

# Evidence, always. Each line swallows its own failure so one missing file does
# not hide the rest.
adb shell dumpsys window 2>/dev/null | grep -E 'mCurrentFocus|mFocusedApp' > "$RUNNER_TEMP/focus.txt" || true
# The stills live where the app put them: its own Pictures collection, which
# adb can read and which outlives the uninstall the test task performs.
adb shell ls -la /sdcard/Pictures/NurAlDhikr > "$RUNNER_TEMP/stills-on-device.txt" 2>&1 || true
adb pull /sdcard/Pictures/NurAlDhikr "$stills" || true
adb logcat -d -v time > "$RUNNER_TEMP/logcat.txt" || true
# The instrumented process' own numbers, on stdout where the job log can see
# them. The logcat file is uploaded as an artifact, but a measurement nobody
# reads in the job log is a measurement the next reader has to go looking for:
# the fit scale is the baseline every later still is compared against.
grep -a 'SCREENSHOT' "$RUNNER_TEMP/logcat.txt" || true
ls -la "$stills" || true

# The pictures are the deliverable: a run that produced no stills has not
# delivered, whatever the tests said.
# Each still is checked by name rather than against a hardcoded total: a total
# is a number the harness can invalidate, and one already did - a run that
# produced exactly the four stills it was built to produce was marked failed for
# not producing seven.
# THE NARROW STILLS MUST NOT BE THE WIDE ONE UNDER ANOTHER NAME. A capture that
# claims a different width and comes back byte-identical is a check that cannot
# fail, and one already did. Compared here because the wide still is written by a
# different test run and this is where both exist.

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

narrow_ar="$(still_for adhkar-chips-360-ar)"
narrow_en="$(still_for adhkar-chips-360-en)"
wide_ar="$(still_for adhkar-screen)"
if [ -n "$narrow_ar" ] && [ -n "$wide_ar" ] && cmp -s "$narrow_ar" "$wide_ar"; then
  echo "::error::adhkar-chips-360-ar.png is byte-identical to adhkar-screen.png - the narrow pass did not take"
  exit 1
fi
if [ -n "$narrow_ar" ] && [ -n "$narrow_en" ] && cmp -s "$narrow_ar" "$narrow_en"; then
  echo "::error::the Arabic and English narrow stills are identical"
  exit 1
fi

# EVERY missing still is reported before the step fails, and the test result is
# printed with them. The first version exited on the first missing file, so the
# only thing a reader of the workflow saw was "mushaf-534-fitted.png did not reach
# the runner" while ten instrumented tests had failed above it - the artefact step
# hiding the failure it was supposed to evidence. A check that cannot report is
# worse than a check that fails.
missing=""
for name in home-dark-ar home-dark-en home-light-ar home-light-en bottom-dark-ar bottom-dark-en mushaf-534-dark mushaf-534-fitted mushaf-grid-451 mushaf-grid-1 mushaf-grid-2 settings-en settings-ar mushaf-paper-ivory mushaf-paper-madinah mushaf-paper-night mushaf-kashida-534 mushaf-kashida-1 adhkar-screen adhkar-chips-360-ar adhkar-chips-360-en occasions-ar occasions-en occasions-tonight-ar settings-sapphire settings-amoled-light; do
  if [ -z "$(still_for "$name")" ]; then
    missing="$missing $name.png"
  fi
done

if [ -n "$missing" ]; then
  echo "::error::stills missing from the runner:$missing"
  echo "the instrumented run exited with rc=$rc (0 means every test passed and a still was simply not written)"
  exit 1
fi
if [ "$rc" -ne 0 ]; then
  echo "::error::the instrumented tests failed (rc=$rc); every still reached the runner, so the failure is in the tests and not in the capture"
fi
echo "stills pulled from the device: $(find "$stills" -name '*.png' | wc -l)"

exit "$rc"
