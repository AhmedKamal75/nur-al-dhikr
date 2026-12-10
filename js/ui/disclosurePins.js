/**
 * ui/disclosurePins.js — (B159) session pins for state-owned disclosures.
 *
 * A `data-open-controlled` <details> is patched from the render on every pass,
 * which is right for a panel whose open state IS state. It is wrong for a panel
 * whose open state is derived from something else — the nav doors derive it
 * from the active view — because then a person's own open has nothing standing
 * behind it and the next render takes it away.
 *
 * A pin is that standing: written by the gesture, in the same task as the tap,
 * read by the render. Session-only and in memory on purpose — this is chrome
 * state, not a preference, so a reload returns to the derived answer instead of
 * carrying a stale panel open forever. It is not persisted and it is not part
 * of the store's payload, so it can never leak into a backup or a restore.
 *
 * The reader is `pinnedOpen(key)`: `undefined` means "no pin, use the derived
 * state", which is why the return is not a boolean.
 */

const pins = new Map();

/** Record what the person just did to this disclosure. */
export function pinDisclosure(key, open) {
  if (!key) return;
  pins.set(key, open === true);
}

/** The pin for this disclosure, or `undefined` when nobody has pinned it. */
export function pinnedDisclosure(key) {
  return pins.has(key) ? pins.get(key) : undefined;
}

/** Test hook: drop every pin, as a fresh page load would. */
export function clearDisclosurePins() {
  pins.clear();
}
