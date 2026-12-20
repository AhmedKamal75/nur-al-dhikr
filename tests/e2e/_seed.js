/**
 * e2e/_seed.js — state both sweeps seed before the app boots.
 *
 * The sweeps walk the route census on a fresh profile, so every surface that
 * needs something from the reader renders its empty half: no location, no
 * practice data, no notes. That is the right default for "does this page
 * overflow", and it is the wrong default for "are the numbers right", because
 * the empty state is the only state the gate has ever seen.
 *
 * One located profile is enough to turn the five prayer surfaces (home ribbon,
 * prayer, qibla, ramadan, ambient) from their empty variants into their real
 * ones. Cairo, because the app ships it as a preset and these are the preset's
 * own coordinates, not invented here.
 *
 * The field names are `settings.prayer`'s, read from `js/core/config/views.js`
 * and from `profileToPrayerPatch` in `js/domain/locations.js`.
 * `state.locationProfiles` is a different shape (named snapshots); the ACTIVE
 * location has always lived in `settings.prayer` (`js/core/state/initial.js`).
 */
import { t } from '../../js/core/i18n.js';
import { CITY_PRESETS } from '../../js/domain/locations.js';

export function locatedPrayer(lang) {
  // The name is the reader's own, because that is what the app stores: the
  // city handler writes the preset's name in the CURRENT language plus the
  // preset id (`js/app/handlers/location.js:136`). Seeding the Latin name on
  // an Arabic page would manufacture a finding — and did, on qibla and
  // ambient, which print the stored name while the prayer hero re-localizes
  // through prayerPlaceName(). That difference is a real defect for a reader
  // who switches language later; it is recorded in the backlog and it is not
  // what this seed is for.
  const preset = CITY_PRESETS.find((city) => city.id === 'cairo');
  return {
    method: 'MWL',
    asr: 'Standard',
    latitude: preset.lat,
    longitude: preset.lng,
    timezone: 'Africa/Cairo',
    locationName: lang === 'ar' ? preset.ar : preset.en,
    cityId: preset.id,
  };
}

/**
 * The located state as the reader sees it, for proving a seed took.
 *
 * A seed that silently does not take turns a sweep into a measurement of the
 * empty state it was written to replace, and reports clean while doing it. So
 * the proof is rendered text, not a key in storage: the empty state's own
 * words are absent, and a clock time that only exists once the times are
 * computed is present.
 */
/** The empty state's own sentence, resolved in Node where the dictionary lives. */
export function emptyStateWords(lang) {
  return t('prayer.locationNeeded', lang);
}

/**
 * The located state as the reader sees it, for proving a seed took.
 *
 * A seed that silently does not take turns a sweep into a measurement of the
 * empty state it was written to replace, and reports clean while doing it. So
 * the proof is rendered text, not a key in storage: the empty state's own
 * sentence is absent, and a clock that only the located state computes is
 * present.
 *
 * `words` is passed in because this body runs INSIDE the page, where the
 * dictionary import does not exist. Same trap as the literal storage key in
 * offline-essentials.spec.js, and it reads as "the seed did not take" when it
 * is really a ReferenceError.
 */
export function locatedStateProbe(words) {
  const text = document.getElementById('main')?.innerText || '';
  return {
    emptyState: text.includes(String(words).slice(0, 30)),
    // Latin or Arabic-Indic digits: each prayer surface prints the reader's own
    // numerals, and a clock is something only the located state can produce.
    hasClock: /[0-9\u0660-\u0669]{1,2}[:\u2236][0-9\u0660-\u0669]{2}/.test(text),
    sample: text.slice(0, 140).replace(/\s+/g, ' '),
  };
}
