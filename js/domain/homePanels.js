/**
 * domain/homePanels.js — Home panel order + visibility. Pure helpers over
 * the persisted `settings.homeOrder` (array of panel ids, or null for the
 * book order) and `settings.hiddenHome` ({ [id]: true }). Unknown/stale
 * ids degrade to the default position or visible — a backup from a newer
 * version can never blank the home screen.
 */

export const HOME_PANEL_IDS = Object.freeze([
  'ramadan',
  'checklist',
  'continue',
  'progress',
  'verse',
  'hadith',
  'hifz',
  // (v5.17.215, C32) the memorized-hadith due list: the hifz card's
  // pattern over the shared SRS ladder, opt-in like every optional panel.
  'hadithreview',
  // (v5.6.0, B-1) one daily "due for review" nudge aggregating the three
  // persisted memories (hifz lapses, quiz misses, tajweed weak rules).
  'review',
  'worship',
  'recent',
  'favorites',
  'collections',
]);

/**
 * (UX-1) fresh-install density cap. Hero + prayer strip + quick actions
 * + nudge + onboarding are chrome (always rendered); of the 11 content
 * panels only the next action (continue), today (progress), and two
 * daily highlights (verse, hadith) show until the person opts in via the
 * existing per-panel Settings toggles. Ramadan stays visible — it
 * renders nothing off-season and must be there in-season. Stored
 * settings always win (existing users keep exactly what they have).
 */
export const HOME_DEFAULT_VISIBLE = Object.freeze(['continue', 'progress']);

/** Panels that form Home's fixed argument before reflective/exploratory content.
 * Saved customization may reorder the lower tier, but never lifts reflections
 * above the daily action/progress block. */
export const HOME_PRIMARY_PANEL_IDS = Object.freeze(['continue', 'progress']);
export const HOME_HIGHLIGHT_PANEL_IDS = Object.freeze(['verse', 'hadith', 'review']);

/** hiddenHome for a fresh install: everything outside the default set. */
export function defaultHiddenHome() {
  const out = {};
  for (const id of HOME_PANEL_IDS) {
    if (!HOME_DEFAULT_VISIBLE.includes(id)) out[id] = true;
  }
  return out;
}

/** Effective panel order: saved order first (known ids only), then any
 *  missing panels in book order, minus hidden ones. */
export function resolveHomePanels(order, hidden) {
  const hide = hidden && typeof hidden === 'object' ? hidden : {};
  const seen = new Set();
  const out = [];
  const push = (id) => {
    if (HOME_PANEL_IDS.includes(id) && !seen.has(id) && hide[id] !== true) {
      seen.add(id);
      out.push(id);
    }
  };
  // Home has a stable editorial argument: resume/progress first. Optional
  // panels are never auto-inserted; they appear only when explicitly enabled
  // through a saved order. This prevents old panel registries from turning
  // Home back into an accidental dashboard.
  for (const id of HOME_PRIMARY_PANEL_IDS) push(id);
  if (Array.isArray(order)) for (const id of order) push(id);
  return out;
}

/** Move one panel up (-1) or down (+1) inside an explicit order list.
 *  Starts from the book order when none is saved yet. */
export function moveHomePanel(order, id, dir) {
  const base = Array.isArray(order)
    ? order.filter((x) => HOME_PANEL_IDS.includes(x))
    : [...HOME_PANEL_IDS];
  for (const missing of HOME_PANEL_IDS) if (!base.includes(missing)) base.push(missing);
  const i = base.indexOf(id);
  const j = i + (dir > 0 ? 1 : -1);
  if (i < 0 || j < 0 || j >= base.length) return base;
  [base[i], base[j]] = [base[j], base[i]];
  return base;
}
