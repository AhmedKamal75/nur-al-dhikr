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
/**
 * `wired` is a fact about the code: is there a path by which a line written in that channel
 * can reach the page's ring at all? Only the worker has one today.
 *
 * (2026-12-30, verdict NO on 4491e343) THREE STATES, NOT TWO. With two, a channel with no
 * wire at all read the same as a wired channel that was quiet - so the moment worker said
 * arrived, the four beside it read as measured and silent, which is the two-silences
 * distinction this panel already makes for surfaces, collapsed for channels. A channel is
 * NOT WIRED, or WIRED AND NOTHING YET, or ARRIVED.
 */
export const CHANNELS = [
  { id: 'worker', wired: true },
  { id: 'service worker', wired: false },
  { id: 'storage', wired: false },
  { id: 'network', wired: false },
  { id: 'background work', wired: false },
];

/**
 * A CHANNEL IS NOT PROVABLE FROM SOURCE TEXT, and pretending otherwise is how the panel
 * would stop saying the true thing.
 *
 * Main's mutant on 045e799c: the service worker declared traced with `perfMark('sw.cache',
 * 0, {})` inside a function nothing calls, in a page module rather than in the worker. A
 * source match passes, the panel stops naming the channel, and no worker line ever appears -
 * silence reading as health, which is the one failure he told us to stop. It is worse than
 * dead code in the wrong file: sw.js does not import perf.js at all, and even if it did the
 * worker would write into its own copy of the ring while the panel reads the page's.
 *
 * So there is no `wrapped` list here on purpose. A channel becomes traced only when a test
 * shows a line written in that channel arriving in the page's snapshot; until then it stays
 * false and the panel keeps naming it. The guard fails if anyone sets one true without that
 * test, which is the one place a source match must refuse rather than pass.
 */

/** Which surface one trace entry belongs to. Unknown lines belong to the app itself. */
export function surfaceOf(entry) {
  // (2026-12-30, verdict NO on 4491e343) THE CARRIED SCREEN WINS. A line that names its own
  // surface is saying where it came from; a prefix is a guess made from the name, and the
  // guess was wrong the moment a span was written through the method wrapper and the mushaf's
  // 220-302ms draw surfaced under `app` and won the headline. Prefix first, screen second was
  // the order that let a prefix decide. Now: screen if it names a real surface, prefix only
  // for lines that carry none.
  const screen = entry && entry.screen;
  if (typeof screen === 'string' && SURFACES.some((s) => s.id === screen)) return screen;
  const name = String((entry && entry.name) || '');
  if (!name) return 'app';
  for (const surface of SURFACES) {
    if (surface.signal.some((prefix) => name.startsWith(prefix))) return surface.id;
  }
  return 'app';
}

/** The surfaces with no lines in this snapshot, split into the two kinds of silence. */
export function coverage(snapshot) {
  const entries = Array.isArray(snapshot && snapshot.entries) ? snapshot.entries : [];
  const seen = new Set();
  const arrived = new Set();
  for (const entry of entries) {
    if (entry && entry.source === 'harness') continue;
    if (entry && entry.source === 'channel' && entry.channel) {
      arrived.add(String(entry.channel));
      continue;
    }
    seen.add(surfaceOf(entry));
  }
  const quiet = SURFACES.filter((s) => s.traced && !seen.has(s.id)).map((s) => s.id);
  const untraced = SURFACES.filter((s) => !s.traced).map((s) => s.id);
  // A CHANNEL IS ARRIVED OR IT IS NOT, and there is no flag to set: the only evidence is a
  // line carrying this session's token, in this snapshot.
  const arrivedChannels = CHANNELS.filter((c) => arrived.has(c.id)).map((c) => c.id);
  // Wired and quiet is a different absence from not wired, and the panel prints them apart.
  const wiredQuietChannels = CHANNELS.filter((c) => c.wired && !arrived.has(c.id)).map((c) => c.id);
  const unwiredChannels = CHANNELS.filter((c) => !c.wired).map((c) => c.id);
  return { quiet, untraced, arrivedChannels, wiredQuietChannels, unwiredChannels };
}
