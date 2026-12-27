/**
 * app/handlers — feature-scoped controller modules. Each exports a
 * partial click-handler map (pure (dataset, element, event) functions);
 * app/events.js merges them into the single delegation table.
 */

import { startCompassIfNeeded } from '../compassRuntime.js';
import { locationPermissionGuidanceHTML, manualLocationFormHTML } from '../forms.js';
import { t } from '../../core/i18n.js';
import { actions, store } from '../../core/state.js';
import { closeModal, isModalOpen, openModal } from '../../ui/modal.js';
import { showToast } from '../../ui/toast.js';
import * as compass from '../../domain/compass.js';
import { CITY_PRESETS } from '../../domain/locations.js';

/**
 * (C90a) one fix in flight at a time. The action is shared by five surfaces
 * (Home's card, the Prayer view, onboarding, Qibla, Ramadan, the view
 * sheet), none of which had a busy state, so a double tap fired two
 * getCurrentPosition calls and let the second fix overwrite the first.
 */
let locating = false;

/**
 * (v5.17.369, red on main) The browser's own answer about geolocation, kept
 * where it can be read WITHOUT an await.
 *
 * Two facts pull against each other. A permission prompt is only answered when
 * the request leaves on the reader's own tap, so nothing may be awaited between
 * the tap and getCurrentPosition - that await is what made the Prayer tab's one
 * control a dead loop. And a site whose permission is already refused must not
 * be asked again: the call cannot succeed, and the reader belongs in the
 * unblock steps instead.
 *
 * Reading the state at the tap cannot satisfy both, because reading it is the
 * await. So it is read where the answer is cheap - at boot, on returning to the
 * tab, and after every failure - and the tap consults the cached answer
 * synchronously. Denied short-circuits without a call; prompt or unknown goes
 * out on the gesture exactly as before.
 */
let geoPermission = null;

/** (v5.17.370) The read in flight, so a tap that arrives before the first
 *  answer can WAIT for it instead of guessing. `null` in the cache means "not
 *  known yet", and not known yet must not mean "ask the browser": a tap in the
 *  first milliseconds of boot used to see null, treat it as permission to call,
 *  and fire getCurrentPosition at a site that had already refused. */
let geoPermissionPending = null;

export function refreshGeoPermission() {
  const query = navigator.permissions?.query?.({ name: 'geolocation' });
  if (!query || typeof query.then !== 'function') return;
  geoPermissionPending = query
    .then((status) => {
      geoPermission = status?.state ?? null;
      // (v5.17.370, reviewer) THE EVENT, NOT A RE-READ. A reader who grants
      // permission in another window or in desktop site settings and comes
      // straight back used to be told to unblock what he had already granted,
      // because the cache was only refreshed on visibilitychange and that never
      // fires when the tab stayed visible. The browser tells us when its own
      // answer changes; this costs nothing and spends no gesture.
      if (status && typeof status.onchange === 'function' && !status.__nurWatched) {
        status.__nurWatched = true;
        status.onchange = () => {
          geoPermission = status.state ?? null;
        };
      }
      return geoPermission;
    })
    .catch(() => {
      geoPermission = null;
      return null;
    });
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refreshGeoPermission();
  });
}

export const clickHandlers = {
  'prayer-request-location': async (_ds, _event, element) => {
    const lang = store.getState().settings.language;
    if (!navigator.geolocation) {
      showToast(t('prayer.locationUnavailable', lang));
      return;
    }
    if (locating) return;
    locating = true;

    // Busy: disable and relabel in place. The label is captured rather than
    // assumed, because this button says three different things depending on
    // where it is rendered ("Enable Location" on the Prayer view, Qibla,
    // Ramadan and the view sheet; "Use my location" on Home's card). It is
    // innerHTML, not textContent, so the location icon those buttons carry
    // survives the round trip.
    const button = element && element.tagName === 'BUTTON' ? element : null;
    const label = button ? button.innerHTML : '';
    if (button) {
      button.disabled = true;
      button.textContent = t('home.locating', lang);
    }
    const restore = () => {
      locating = false;
      if (!button) return;
      button.disabled = false;
      button.innerHTML = label;
    };

    // (v5.17.369) A refused site is answered from the cached state, before any
    // call goes out. This is the invariant the first fix traded away: the old
    // code awaited the same query here, which spent the tap; the cache spends
    // nothing and still refuses to ask a browser that has already said no.
    // (v5.17.370) A tap that arrives before the first answer waits for it: the
    // read is already in flight and it costs no gesture to let it land, while
    // guessing "ask" is the one thing the invariant forbids. This only happens
    // in the first milliseconds of a boot, where no permission prompt could be
    // raised on this gesture anyway.
    if (geoPermission === null && geoPermissionPending) {
      await geoPermissionPending;
    }
    if (geoPermission === 'denied') {
      restore();
      openModal(locationPermissionGuidanceHTML(lang), {
        labelledBy: 'modal-title-location-help',
      });
      return;
    }

    // (v5.17.366, video walk) Two things stopped this request reaching the
    // browser, and between them the whole Prayer tab was unreachable on a
    // phone. First, the button that starts it sits inside a sheet, and a
    // browser will not raise its permission prompt over an overlay the page
    // is holding open: Chrome answers "This site can't ask for your
    // permission. Close any bubbles or overlays from other apps", which tells
    // the reader to close something the app itself put there. The sheet has
    // done its job by the time the button is pressed, so it closes first.
    // Second, the refused-permission pre-check used to be awaited BEFORE the
    // request, which put an await between the tap and the call. A permission
    // prompt belongs to the reader's own gesture, so the request now goes out
    // synchronously from the tap and the pre-check has moved to the failure
    // path, where it decides what to tell the reader rather than whether to
    // ask at all. Measured in Chromium: with the pre-check in place the call
    // was made while the sheet was still open (modal-open on the body, overlay
    // in the DOM); with it gone the sheet is closed by then. The activation
    // itself still read active in both builds, so the sheet is the part this
    // measurement proves - see the release note for what is not proven.
    if (isModalOpen()) closeModal({ force: true });

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        restore();
        store.dispatch(
          actions.updatePrayerSettings({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            locationName: '',
            // GPS is no preset: drop any stored city link.
            cityId: null,
            // (v5.2.77, UP-03) keep the fix accuracy so Qibla can show an
            // honest ±m badge; sanitizer clamps junk to null.
            locationAccuracy:
              Number.isFinite(pos.coords.accuracy) && pos.coords.accuracy >= 0
                ? Math.round(pos.coords.accuracy)
                : null,
          })
        );
      },
      async (err) => {
        restore();
        // (C90a) Branch on WHY. A timeout (3) or an unavailable position (2)
        // is not a permission problem, and showing "Location access was
        // blocked" with four steps to unblock it sent the reader to fix
        // something that was never broken.
        if (err && err.code === 1) {
          // (v5.17.366) Code 1 covers two different situations and they need
          // opposite advice. Ask the browser what it actually holds: a real
          // denial reads 'denied', and the unblock steps are the answer. A
          // request that never reached the browser also fails with code 1
          // while the answer is still 'prompt' - and telling that reader to
          // open site information sends them to a setting that already says
          // Ask, so the next attempt deadlocks the same way. That reader gets
          // the sheet that works: cities first, coordinates below them.
          let state = null;
          try {
            state = (await navigator.permissions?.query({ name: 'geolocation' }))?.state ?? null;
          } catch {
            state = null;
          }
          geoPermission = state;
          if (state === 'denied') {
            openModal(locationPermissionGuidanceHTML(lang), {
              labelledBy: 'modal-title-location-help',
            });
          } else {
            showToast(t('home.locationFailed', lang));
            openModal(manualLocationFormHTML(lang, store.getState().settings.prayer), {
              labelledBy: 'modal-title-location',
            });
          }
        } else {
          showToast(t('home.locationFailed', lang));
        }
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  },

  'prayer-manual-location': () => {
    const lang = store.getState().settings.language;
    const p = store.getState().settings.prayer;
    openModal(manualLocationFormHTML(lang, p), { labelledBy: 'modal-title-location' });
  },

  // (v5.14.0, V2) one-tap city preset: city-center coordinates, honest
  // approximate. Manual entry + GPS remain; this only unlocks the times.
  'prayer-use-city': (ds) => {
    const lang = store.getState().settings.language;
    const cityId = String(ds.cityId || '');
    const preset = cityId ? CITY_PRESETS.find((city) => city.id === cityId) : null;
    if (cityId && !preset) return;
    const lat = preset ? preset.lat : Number(ds.lat);
    const lng = preset ? preset.lng : Number(ds.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90) return;
    if (lng < -180 || lng > 180) return;
    store.dispatch(
      actions.updatePrayerSettings({
        latitude: lat,
        longitude: lng,
        timezone: preset?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        locationName: (preset
          ? lang === 'ar'
            ? preset.ar
            : preset.en
          : String(ds.name || '')
        ).slice(0, 80),
        // (v5.17.144) keep the preset link so the hero re-localizes the
        // name when the app language changes.
        cityId: preset ? preset.id : null,
        locationAccuracy: null,
      })
    );
    showToast(t('prayer.locationSet', lang));
  },

  'qibla-enable-compass': async () => {
    const granted = await compass.requestPermission();
    const lang = store.getState().settings.language;
    if (granted) {
      startCompassIfNeeded();
    } else {
      showToast(t('qibla.permissionDenied', lang));
    }
  },
};

export const changeHandlers = [
  {
    sel: 'select[name="cityPreset"]',
    run: (_ds, element) => {
      const form = element.closest?.('form');
      if (!form) return;
      const city = CITY_PRESETS.find((entry) => entry.id === element.value);
      if (!city) return;
      const lang = store.getState().settings.language;
      const set = (name, value) => {
        const field = form.querySelector(`[name="${name}"]`);
        if (field) field.value = value;
      };
      set('latitude', String(city.lat));
      set('longitude', String(city.lng));
      set('locationName', lang === 'ar' ? city.ar : city.en);
    },
  },
];
