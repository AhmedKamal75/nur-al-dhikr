# Real-device test checklist (30 minutes)

These behaviors have no headless equivalent — a simulator cannot produce
touch gestures, sensors, haptics, or OS audio policy. Run this pass on one
physical phone before any release claim. Check off with date + device.

## What the headless gate can and cannot see (C94, 2026-12-20)

The engine leg runs chromium, firefox and webkit in `check.yml`; the four
viewport tiers run in the matrix leg. Three engine behaviours are recorded
here because no headless spec can measure them, and the next person should
start from the evidence rather than from an afternoon on the modal runtime:

- **Firefox leaves native fullscreen on a tap inside the page** — its own escape
  hatch. Proven three ways on 2026-12-20, all on Firefox: the app never calls
  `document.exitFullscreen`; wiping `#modal-root` by hand leaves fullscreen up;
  and a tap near the top of the page still exits fullscreen with the close
  button's `data-action` removed, so `closeModal` never runs. The tap that
  leaves fullscreen is consumed, so the sheet it was aimed at stays open and
  needs one more tap. The reader's way back — the fullscreen toggle, present
  and hit-testable after the exit — is asserted in
  `tests/e2e/mushaf-zoom.spec.js`, which skips on Firefox because every control
  its contract needs sits inside the surface the browser is leaving. On Firefox
  the cost is one extra tap: the tap the escape hatch consumes is the one aimed
  at the sheet, so the sheet takes two taps to close while fullscreen is up.
  This bullet read "Firefox and WebKit" until 2026-12-20. Only Firefox was ever
  measured; WebKit was inferred from a red that both engines shared. That is not
  a measurement — the same red on two engines can be two different causes. What
  WebKit does at the fullscreen controls is its own open question, and the note
  should not answer it until something has measured it.
- **`context.setOffline(true)` is not "the network is gone" on WebKit** — measured
  2026-12-20 with a server the probe owned on an ephemeral port. WebKit, corpus
  warm: with `setOffline` the Qur'an route renders the app's own "Couldn't load
  this. Check your connection" state, 0 word-tap nodes. Same page, same corpus,
  with that server closed, its connections dropped and a self-fetch confirming
  ECONNREFUSED: 19 word-tap nodes, no error, exactly what chromium and firefox
  give in both arms. So WebKit serves the cached corpus and does not honour the
  emulation. Any offline claim measured on WebKit through `setOffline` is a
  claim about Playwright. (Firefox leaked 4 requests to the server during the
  emulated arm and still rendered from cache, so the count is worth taking on
  every engine, not only the one that fails.)
- **`env(safe-area-inset-*)` resolves to 0 on every headless runner**, in both
  engines, and the harness has no inset emulation. A WebKit spec for the insets
  would always pass, which is worse than a gap: check them here, on a phone.
- **`@font-face` prefers `local('Amiri')`**, so a machine with the font
  installed measures differently from CI, where both engines load the same
  woff2. A metric difference on a developer's machine is not an engine defect.

## Setup

- [ ] Serve over HTTP on LAN (`python3 -m http.server 8080`), open on the
      phone, install as PWA (Add to Home Screen), then go offline and
      relaunch — app must boot fully offline.

## Touch & gestures (Mushaf)

- [ ] Pinch-zoom vs swipe-turn arbitration: two-finger pinch scales text,
      one-finger swipe turns pages; a pinch never triggers a page turn.
- [ ] Edge tap zones in TRUE fullscreen turn pages; controls auto-fade
      after ~3s idle and wake on tap.

## Background & alerts (Prayer / Ramadan)

- [ ] Wake lock re-arms after tab switch back to the Mushaf/Ambient view.
- [ ] Adhan audio fires audibly at a prayer time with the tab open (after
      one prior tap — autoplay policy); with the tab closed, only the
      plain system notification arrives (documented limitation).
- [ ] Haptics: counter taps vibrate; milestone taps buzz stronger.

## Sensors (Qibla)

- [ ] Compass settles to a stable bearing outdoors; the uncorrected-magnetic
      hint shows where expected; denying sensor permission degrades honestly.

## Offline honesty

- [ ] Cold-cache offline start of a never-opened Mushaf page shows the 503
      error state with a working Retry (never a blank page or stuck
      skeleton).

## Install path (v5.17.31 — BLOCKED:device, no headless equivalent)

- [ ] Android/Chrome: the onboarding step offers Install; accepting the
      real browser dialog installs and completes the step, dismissing it
      hides the offer and stamps the deferral (re-offered after 7 days).
- [ ] "Not now" defers without consuming the dialog; "Show install again"
      resurfaces it after the cooldown.
- [ ] iPhone/iPad: the iOS Share → Add to Home Screen steps end on the
      home screen; airplane-mode relaunch from the icon boots fully
      offline with the offline-ready badge shown.

## Sign-off

Date: ________ Device: ________ OS/browser: ________ Tester: ________
