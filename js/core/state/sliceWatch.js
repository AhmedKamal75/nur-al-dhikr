/**
 * state/sliceWatch.js — the development-only check that keeps the render key honest.
 *
 * (2026-12-31, Main) The mushaf render key caches each slice's hash by OBJECT IDENTITY, which is
 * sound only because every reducer replaces the slice it changes instead of mutating it. Nothing
 * enforced that: the reviewer walked shell.js, quran.js and library.js and found no Object.assign,
 * reverse, fill, pop or shift, but a future in-place mutation would be invisible to the cache and the
 * unnamed-field test would not catch it, because that test adds a field to a new object.
 *
 * So this watches the slices the key hashes. If a slice keeps its identity across a dispatch, its
 * contents must be identical; if they are not, the reducer mutated in place and the key is now lying.
 * It is off unless the timing log is on (perfVerbose), so a production dispatch pays one map lookup
 * per watched slice and nothing else.
 */
import { perfVerbose } from '../perf.js';

/** The slices mushafRenderKey hashes, by the path a reader of the key would name. */
const SLICES = [
  ['settings', (s) => s?.settings],
  ['player', (s) => s?.player],
  ['ui', (s) => s?.ui],
  ['quran.meta', (s) => s?.quran?.meta],
  ['mushaf.lines', (s) => s?.mushaf?.lines],
  ['mushafFullscreen', (s) => s?.mushafFullscreen],
  ['loadErrors', (s) => s?.loadErrors],
  ['surahPlayback', (s) => s?.surahPlayback],
  ['studyTray', (s) => s?.studyTray],
  ['hifzSession', (s) => s?.hifzSession],
  ['ayahBookmarks', (s) => s?.ayahBookmarks],
];

const seen = new Map();

function stableJSON(value) {
  try {
    return JSON.stringify(value, (key, val) => {
      if (val && typeof val === 'object' && !Array.isArray(val)) {
        const out = {};
        for (const name of Object.keys(val).sort()) out[name] = val[name];
        return out;
      }
      return val;
    });
  } catch {
    return 'unserialisable';
  }
}

/**
 * Compare every watched slice with what was last seen. Returns the names that kept their identity
 * while their contents changed - an in-place mutation the identity cache cannot see.
 *
 * (2026-12-31, Main, on the reviewer's NO on 9e136a56) THE REPORT NAMES THE ACTION THAT CARRIED IT.
 * The dispatch has the action in hand and this function does not, so the caller passes its type: a
 * developer reading "settings mutated during UPDATE_SETTINGS" knows where to look, and one reading
 * "settings mutated" knows only that something is wrong. A dispatch with no action type - a test
 * harness calling this directly - still reports, with no "during" clause rather than a guessed name.
 */
export function checkSlices(state, actionType = null) {
  if (!perfVerbose()) return [];
  const mutated = [];
  for (const [name, pick] of SLICES) {
    const obj = pick(state);
    const now = stableJSON(obj);
    const last = seen.get(name);
    // The same object with different contents is the mutation this exists to find. A new object is
    // the reducer doing it right; its hash is recorded so the next dispatch has something to compare.
    if (last && last.obj === obj && last.json !== now) mutated.push(name);
    seen.set(name, { obj, json: now });
  }
  if (mutated.length) {
    const during = actionType ? ` during ${actionType}` : '';
    console.error(
      `[state] in-place mutation of ${mutated.join(', ')}${during} - the render key caches these slices by identity and cannot see this`
    );
  }
  return mutated;
}

/** Tests and dev tooling: forget what was seen, so a fresh state starts clean. */
export function resetSliceWatch() {
  seen.clear();
}
