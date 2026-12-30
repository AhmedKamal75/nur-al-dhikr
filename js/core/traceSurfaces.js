/**
 * js/core/traceSurfaces.js — which surfaces and channels the instrument covers.
 *
 * (2026-12-30, Main's scope, twice in ten minutes) The timing log was built for the
 * mushaf because that is where the complaint was, and he said what that was: «انت كنت
 * مفكر انا عاوزه في المصحف بس؟ ... انا عاوزه في كل مكان في البرنامج» - did you think I
 * wanted it in the mushaf only? I want it everywhere - and then, five minutes later, that
 * a worker or a background job he cannot see has to be in it too.
 *
 * A LOG THAT SHOWS NOTHING ON A SURFACE READS AS NOTHING HAPPENING THERE. That is the
 * whole reason this file exists: the panel can only be honest about a surface it has no
 * lines for if it knows whether that surface is traced at all. So the registry is the
 * list, `traced` is a fact about the code rather than a hope, and a test compares this
 * list to the trace calls actually present in js/ so a surface cannot be wrapped and
 * left out, or declared and never wrapped.
 *
 * THE TWO KINDS ARE NOT THE SAME ABSENCE:
 *   - traced and quiet: nothing happened there yet. Silence means the surface did no
 *     work, which is exactly what a reader wants to see.
 *   - not traced: silence means nothing, and the panel says so in words.
 *
 * THIS HEAD COVERS THE SCREENS. The channels - the service worker, storage, the network
 * and background work - are declared here as not traced so the panel can say it out
 * loud instead of showing a clean page. They are the next head, and until then the panel
 * names them.
 */

/**
 * The screens that do real work, and whether a trace line is written on them.
 *
 * `signal` is how a line for that surface is recognised: the name prefix a wrapper
 * writes, or the `screen` field it carries. `views/library.js` renders the adhkar
 * browser, so the adhkar screen is covered by `library` rather than a surface of its own.
 */
export const SURFACES = [
  {
    id: 'mushaf',
    traced: true,
    // Lines that belong to this surface. `mushaf.page.*` and `route.*` are derived names
    // written through a variable, so they attribute lines here but cannot witness a wrapper.
    signal: ['mushafSwipe.', 'mushaf.page.', 'route.'],
    wrapped: ['mushafSwipe.'],
  },
  { id: 'tasbih', traced: true, signal: ['render.tasbih'], wrapped: ['render.tasbih'] },
  { id: 'search', traced: true, signal: ['render.search'], wrapped: ['render.search'] },
  { id: 'library', traced: true, signal: ['render.library'], wrapped: ['render.library'] },
  { id: 'download', traced: true, signal: ['offline.batch'], wrapped: ['offline.batch'] },
  {
    id: 'settings',
    traced: false,
    signal: ['render.settings'],
    wrapped: ['render.settings'],
  },
  { id: 'hadith', traced: false, signal: ['render.hadith'], wrapped: ['render.hadith'] },
  { id: 'reader', traced: false, signal: ['render.reader'], wrapped: ['render.reader'] },
  { id: 'calendar', traced: false, signal: ['render.calendar'], wrapped: ['render.calendar'] },
];

/**
 * The work that has no screen. A worker's work is invisible to a main-thread trace,
 * which is the blind spot he named; until it reports into the same ring, the panel says
 * it does not.
 */
export const CHANNELS = [
  { id: 'service worker', traced: false, wrapped: ['sw.'] },
  { id: 'storage', traced: false, wrapped: ['storage.'] },
  { id: 'network', traced: false, wrapped: ['fetch.'] },
  { id: 'background work', traced: false, wrapped: ['timer.'] },
];

/** Which surface one trace entry belongs to. Unknown lines belong to the app itself. */
export function surfaceOf(entry) {
  const name = String((entry && entry.name) || '');
  if (!name) return 'app';
  for (const surface of SURFACES) {
    if (surface.signal.some((prefix) => name.startsWith(prefix))) return surface.id;
  }
  const screen = entry && entry.screen;
  if (typeof screen === 'string' && SURFACES.some((s) => s.id === screen)) return screen;
  return 'app';
}

/** The surfaces with no lines in this snapshot, split into the two kinds of silence. */
export function coverage(snapshot) {
  const entries = Array.isArray(snapshot && snapshot.entries) ? snapshot.entries : [];
  const seen = new Set();
  for (const entry of entries) {
    if (entry && entry.source === 'harness') continue;
    seen.add(surfaceOf(entry));
  }
  const quiet = SURFACES.filter((s) => s.traced && !seen.has(s.id)).map((s) => s.id);
  const untraced = SURFACES.filter((s) => !s.traced).map((s) => s.id);
  const untracedChannels = CHANNELS.filter((c) => !c.traced).map((c) => c.id);
  return { quiet, untraced, untracedChannels };
}
