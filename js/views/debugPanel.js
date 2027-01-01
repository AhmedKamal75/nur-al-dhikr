/**
 * js/views/debugPanel.js — the panel the reader opens on his own phone.
 *
 * THE PANEL IS FOR A READER, NOT AN ENGINEER. It shows one line per number with
 * its unit, the name of the operation that took the time, and the one line that
 * answers the question he actually asked: which part of the gesture took the
 * time. The export is the raw record and stays raw; the panel does not.
 *
 * Labels arrive as an object so the Arabic chrome is supplied by the person who
 * writes Arabic copy - this file never invents a reader-facing word. Missing
 * labels fall back to the English they were written with, which is visible and
 * wrong on purpose rather than silently absent.
 */
import { perfSnapshot, perfExport } from '../core/perf.js';
import { surfaceOf, coverage, CHANNELS, SURFACES } from '../core/traceSurfaces.js';
import { prefetchPlan } from '../core/fontPrefetch.js';
import { reportFitAudit } from '../domain/mushafFitAudit.js';
import {
  mushafPitchSubstitutions,
  mushafPitchTrace,
  mushafPitchTraces,
} from '../domain/mushafFit.js';

/** The gesture names the app records, in the order a reader feels them. */
export const GESTURE_ROWS = [
  { key: 'mushafSwipe.firstMove', labelKey: 'firstMove', unit: 'ms' },
  { key: 'mushafSwipe.surfaces', labelKey: 'surfaces', unit: 'ms' },
  { key: 'mushafSwipe.paint', labelKey: 'drag', unit: 'ms' },
  // (2026-12-30, verdict on acc8819d) THE SLIDE AND THE COMMIT ARE TWO NUMBERS.
  // The commit used to include the settle animation, so a row labelled "until
  // the page appears" reported 183ms of slide against a 4ms render.
  { key: 'mushafSwipe.settle', labelKey: 'settle', unit: 'ms' },
  { key: 'mushafSwipe.commit', labelKey: 'commit', unit: 'ms' },
];

const DEFAULT_LABELS = {
  title: 'Timing',
  fitAudit: 'Pages on screen without their own pitch',
  fitAuditOk: 'Every page on screen carries its own pitch',
  fitAuditBorrowed: 'Pages that borrowed a neighbour pitch',
  slowest: 'Slowest',
  kept: 'Kept',
  firstMove: 'Touch to first movement',
  surfaces: 'Building the page',
  drag: 'Drag',
  commit: 'Page commit',
  settle: 'The page sliding into place',
  empty: 'No gesture recorded yet',
  units: 'Times in milliseconds',
  page: 'page',
  methods: 'Methods this session, slowest in bold',
  surfaceApp: 'The app itself',
  lastTurn: 'Last turn first',
  channelHeading: 'What we measure and what is not yet',
  channelArrived: 'arrived',
  channelWiredQuiet: 'wired, nothing yet',
  channelUnwired: 'not wired',
  channelCaveat:
    'Not arrived does not mean slow. What is not wired we do not measure at all, and what is wired and has not arrived has not passed through here.',
  send: 'Send the log',
  clear: 'Clear',
};

const label = (labels, key) => {
  const value = labels && labels[key];
  return typeof value === 'string' && value.trim() ? value : DEFAULT_LABELS[key] || key;
};

/** Arabic-Indic digits in Arabic chrome, Latin digits everywhere else. */
export function digits(value, lang) {
  const text = String(value);
  if (lang !== 'ar') return text;
  return text.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

const ms = (value, lang, unit) => `${digits(Math.round(value), lang)} ${unit}`;

/**
 * The one line that matters: which part of the gesture took the time.
 *
 * Returns null when nothing has been recorded, so the panel can say so in its
 * own words rather than showing a zero that looks like a measurement.
 */
export function gestureSummary(snapshot = perfSnapshot()) {
  // The reader's evidence is his: a harness mark is tagged and kept out of the
  // panel and the summary, and only appears in the raw export.
  const entries = (Array.isArray(snapshot.entries) ? snapshot.entries : []).filter(
    (entry) => entry.source !== 'harness'
  );
  const seen = new Map();
  for (const entry of entries) {
    if (!GESTURE_ROWS.some((row) => row.key === entry.name)) continue;
    const current = seen.get(entry.name);
    if (!current || entry.ms > current.ms) seen.set(entry.name, entry);
  }
  if (!seen.size) return null;
  let worst = null;
  for (const [name, entry] of seen) {
    if (!worst || entry.ms > worst.entry.ms) worst = { name, entry };
  }
  return {
    name: worst.name,
    ms: Math.round(worst.entry.ms),
    at: worst.entry.at,
    page: worst.entry.page ?? null,
    rows: GESTURE_ROWS.filter((row) => seen.has(row.key)).map((row) => ({
      name: row.key,
      labelKey: row.labelKey,
      ms: Math.round(seen.get(row.key).ms),
      at: seen.get(row.key).at,
      page: seen.get(row.key).page ?? null,
    })),
  };
}

/**
 * (2026-12-30) THE PAGE TRACE, IN THE PANEL.
 *
 * The [mushaf-page] lines are the evidence for the printed-page fix: `layer=glyph
 * face=absent` is the state that drew the font's inventory instead of the surah.
 * They were written to the console and the buffer, and the panel - the one place
 * a reader can look on his own phone - did not show them. English log lines by
 * design; the panel's chrome stays in the reader's language.
 */
export function pageTraceLines(snapshot = perfSnapshot(), limit = 14) {
  const entries = Array.isArray(snapshot.entries) ? snapshot.entries : [];
  return entries
    .filter((entry) => String(entry.name || '').startsWith('mushaf.page.'))
    .slice(-limit)
    .map((entry) => {
      const event = String(entry.name).slice('mushaf.page.'.length);
      const fields = [];
      if (entry.page != null) fields.push(`page=${entry.page}`);
      if (entry.face != null) fields.push(`face=${entry.face}`);
      if (entry.layer != null) fields.push(`layer=${entry.layer}`);
      if (entry.why != null) fields.push(`why=${entry.why}`);
      if (entry.bytes != null) fields.push(`bytes=${entry.bytes}`);
      fields.push(`at=${Math.round(entry.at)}`);
      return `[mushaf-page] ${event} ${fields.join(' ')}`;
    });
}

/**
 * (2026-12-30) ONE LINE PER METHOD, in the panel.
 *
 * The reader asked for print lines per method: the name, when it was called and
 * how long it took, readable on his own phone. Every `method.*` entry in the
 * stream is one call; the slowest of the lines being shown is the one marked, so
 * the mark and the durations beside it are the same measurement - it is the
 * largest `ms` in this array, not a second comparison that could disagree.
 */
export function methodLines(snapshot = perfSnapshot(), limit = 40) {
  const all = (Array.isArray(snapshot.entries) ? snapshot.entries : [])
    // The turn's own stages are recorded by the swipe module under its own
    // names (mushafSwipe.*); they are methods the reader feels, so they are
    // lines in this list too, not a second table with a second meaning.
    .filter(
      (entry) =>
        String(entry.name || '').startsWith('method.') ||
        String(entry.name || '').startsWith('mushafSwipe.')
    );
  let slowestEntry = null;
  for (const entry of all) {
    if (!slowestEntry || Number(entry.ms) > Number(slowestEntry.ms)) slowestEntry = entry;
  }
  // THE SLOWEST IS THE FIRST LINE, always, and the rest follow newest-last. The
  // list scrolls, so a slowest that happened a minute ago would sit below the
  // fold while the summary named it - two parts of one panel disagreeing.
  const entries = slowestEntry
    ? [slowestEntry, ...all.filter((entry) => entry !== slowestEntry).slice(-(limit - 1))]
    : all.slice(-limit);
  return entries.map((entry) => {
    const raw = String(entry.name);
    const name = raw.startsWith('method.') ? raw.slice('method.'.length) : raw;
    const fields = Object.entries(entry)
      .filter(([key]) => !['at', 'ms', 'name', 'source', 'stage'].includes(key))
      .map(([key, value]) => `${key}=${value}`)
      .join(' ');
    return {
      text: `[method] ${name} ${entry.stage ? 'stage' : `dur=${Number(entry.ms)}ms`}${fields ? ` ${fields}` : ''} at=${Math.round(entry.at)}`,
      slowest: entry === slowestEntry,
    };
  });
}

/** The method list as the panel renders it. */
export function methodRows(snapshot = perfSnapshot(), limit = 40) {
  return methodLines(snapshot, limit)
    .map(
      (line) =>
        `<li class="debug-panel__trace-line">${line.slowest ? `<strong>${line.text}</strong>` : line.text}</li>`
    )
    .join('');
}

/**
 * (2026-12-30, Main's scope) GROUPED BY SURFACE, LAST TURN FIRST.
 *
 * Twenty-one lines for one page turn already needed grouping; six surfaces in one flat
 * list is unusable. The group whose newest line is newest comes first, so the screen he
 * was just on is at the top of the panel rather than somewhere below the fold, and the
 * lines inside it run newest-first for the same reason.
 */
export function surfaceGroups(snapshot = perfSnapshot(), limitPerSurface = 12) {
  const entries = (Array.isArray(snapshot.entries) ? snapshot.entries : []).filter(
    (entry) => entry && entry.source !== 'harness'
  );
  const byId = new Map();
  for (const entry of entries) {
    const id = surfaceOf(entry);
    if (!byId.has(id)) byId.set(id, { id, entries: [] });
    byId.get(id).entries.push(entry);
  }
  return [...byId.values()]
    .map((group) => {
      const sorted = group.entries.slice().sort((a, b) => Number(b.at) - Number(a.at));
      return {
        id: group.id,
        newestAt: Number(sorted[0] && sorted[0].at) || 0,
        count: sorted.length,
        lines: sorted.slice(0, limitPerSurface).map((entry) => {
          const raw = String(entry.name || '');
          const name = raw.startsWith('method.') ? raw.slice('method.'.length) : raw;
          const fields = Object.entries(entry)
            .filter(([key]) => !['at', 'ms', 'name', 'source', 'stage'].includes(key))
            .map(([key, value]) => `${key}=${value}`)
            .join(' ');
          // AN EVENT HAS NO DURATION AND SAYS SO. `stage: 1` is a mark that the work reached
          // here, not a measurement; printing 0ms for it told a reader the drawing was free
          // when the cost had only been handed to the next task.
          const timing = entry.stage ? 'stage' : `dur=${Number(entry.ms)}ms`;
          return {
            text: `[${group.id}] ${name} ${timing}${fields ? ` ${fields}` : ''} at=${Math.round(entry.at)}`,
            at: Number(entry.at) || 0,
          };
        }),
      };
    })
    .sort((a, b) => b.newestAt - a.newestAt);
}

/**
 * THE SURFACES, IN THE SAME THREE WORDS AS THE CHANNELS.
 *
 * (2026-12-30, Main, reading the shot) The sheet said "Not traced yet: settings, hadith,
 * reader, calendar · tasbih, search, library, download: traced, nothing recorded yet" eight
 * lines above a list whose words were wired and arrived - two vocabularies for one question,
 * and the first one a block of prose with a colon and a middle dot doing a job the reader
 * cannot see. Same idea, same words, same shape: a name on the left, its state on the right.
 *
 * A surface that has written a line this session has arrived; one that is traced and has not
 * is wired and nothing yet; one with no trace call is not wired.
 */
export function surfaceStateRows(labels, snapshot = perfSnapshot()) {
  const state = coverage(snapshot);
  return SURFACES.map((surface) => {
    const key = state.untraced.includes(surface.id)
      ? 'channelUnwired'
      : state.quiet.includes(surface.id)
        ? 'channelWiredQuiet'
        : 'channelArrived';
    return `<li class="debug-panel__channel"><span class="debug-panel__channel-name">${surface.id}</span><span class="debug-panel__channel-state">${label(labels, key)}</span></li>`;
  }).join('');
}

export function channelRows(labels, snapshot = perfSnapshot()) {
  const state = coverage(snapshot);
  return CHANNELS.map((channel) => {
    const arrived = state.arrivedChannels.includes(channel.id);
    // (2026-12-30, verdict NO on 4491e343) THREE WORDS, NOT TWO. A channel with no wire is
    // not a channel that has been quiet; printing the same word for both made the four
    // unwired channels read as measured the moment the worker arrived.
    const key = arrived ? 'channelArrived' : channel.wired ? 'channelWiredQuiet' : 'channelUnwired';
    return `<li class="debug-panel__channel"><span class="debug-panel__channel-name">${channel.id}</span><span class="debug-panel__channel-state">${label(labels, key)}</span></li>`;
  }).join('');
}

/** The grouped trace as the panel renders it: one heading per surface, newest first. */
export function surfaceRows(labels, snapshot = perfSnapshot()) {
  const groups = surfaceGroups(snapshot);
  if (!groups.length) return '';
  return groups
    .map((group) => {
      const name = group.id === 'app' ? label(labels, 'surfaceApp') : group.id;
      const lines = group.lines
        .map((line) => `<li class="debug-panel__trace-line">${line.text}</li>`)
        .join('');
      return `<li class="debug-panel__surface"><h3 class="debug-panel__surface-title">${name} <span class="debug-panel__surface-count">${group.count}</span></h3><ul class="debug-panel__trace">${lines}</ul></li>`;
    })
    .join('');
}

/**
 * WHETHER THE LIST CONTINUES BELOW, as a fact about the box rather than a guess.
 *
 * (2026-12-31) True while there is more content under the visible part and the reader has not
 * reached the end. Two pixels of slack, because fractional layout heights round differently on
 * different phones and a fade that never goes away is a lie in the other direction.
 */
export function shouldFade({ scrollHeight, scrollTop, clientHeight }) {
  const hidden = Number(scrollHeight) - Number(scrollTop) - Number(clientHeight);
  return Number.isFinite(hidden) && hidden > 2;
}

/**
 * (2026-12-31, Main) THE HEADLINE LINE. A page on screen with no pitch of its own is drawn
 * at the print's default 8.05cqw and nothing retries it; that state has not been reproduced
 * on a desk, so the app asks the question on the device that has it. First in the panel,
 * above the numbers, because if he sends one screenshot this is the line to want on it.
 */
/**
 * (2027-01-01, the reviewer) THE WITNESS HAS TO BE IN THE FILE HE SENDS, NOT ONLY ON THE SCREEN.
 * The panel named the page and the copy he pastes did not, and the copy is what reaches me.
 * One wording, two readers: the panel line and the export line say the same thing, and the
 * word "last" is on it because the trace holds one substitution while the counter may say two.
 */
export function borrowTraceText(trace) {
  if (!trace) return '';
  return ['last', trace.page ? `page ${trace.page}` : '', trace.path, trace.pitch, trace.surface]
    .filter(Boolean)
    .join(' · ');
}

export function fitAuditRows(labels, audit) {
  if (!audit) return '';
  // (2027-01-01, Main) THE COUNTER'S WITNESS. He read "2" on this line and had nothing to
  // send with it: no entry anywhere named the page that borrowed a pitch. The trace goes
  // directly under the number it explains, built from what the substitution recorded -
  // page, which of the two paths, the value it used - and the surface only when the value
  // came from one. Nothing is printed as zero for want of a measurement.
  const trace = mushafPitchTrace();
  // (2027-01-01, Main) The recent ones, not only the last: a count and a last cannot name the
  // second page in a session, and the ring costs nothing to keep.
  const recent = mushafPitchTraces();
  const recentLines =
    recent.length > 1
      ? recent
          .map(
            (t, i) =>
              `<p class="debug-panel__line"><span class="debug-panel__label">${label(labels, 'fitAuditBorrowed')}</span><span class="debug-panel__value">${borrowTraceText({ ...t, path: `${i + 1}/${recent.length} ${t.path}` })}</span></p>`
          )
          .join('')
      : '';
  const traceLine = trace
    ? `<p class="debug-panel__line"><span class="debug-panel__label">${label(labels, 'fitAuditBorrowed')}</span><span class="debug-panel__value">${borrowTraceText(trace)}</span></p>`
    : '';
  // (2027-01-01, Main) A RING THAT DROPPED HALF ITS MARKS SAID SO UNDER THE FOLD. `kept
  // 400/400  dropped 464` was on line two of the export and nowhere in the panel, so the
  // first thing he looked at could not tell him the record was short. Printed at the top,
  // and only when something was actually dropped.
  const snapshot = perfSnapshot();
  const dropLine =
    snapshot.dropped > 0
      ? `<p class="debug-panel__line"><span class="debug-panel__value">kept ${snapshot.kept}/${snapshot.capacity} · dropped ${snapshot.dropped}</span></p>`
      : '';
  const borrowed = `${dropLine}${traceLine}${recentLines}<p class="debug-panel__line"><span class="debug-panel__label">${label(labels, 'fitAuditBorrowed')}</span><span class="debug-panel__value">${mushafPitchSubstitutions()}</span></p><p class="debug-panel__units">${label(labels, 'fitAuditHint')}</p>`;
  if (audit.ok) {
    // (2026-12-31, Main) THE COUNTER COMES FIRST. The audit asks "is a page on screen with
    // nothing" and reads ok even when a page BORROWED a pitch, because the substitution happens
    // in the template before the DOM exists. The counter is the number that would have caught
    // page 525, so it is the one he reads first, with the sentence that tells him what to do
    // with it underneath.
    return `${borrowed}<p class="debug-panel__line debug-panel__line--ok"><span class="debug-panel__label">${label(labels, 'fitAudit')}</span><span class="debug-panel__value">${label(labels, 'fitAuditOk')} (${audit.checked})</span></p>`;
  }
  // (2026-12-31, Main) THE REASON IS A SENTENCE THE READER GETS, not the engine's word for
  // it: the two reasons are different things and an Arabic reader must not be handed
  // "no inline pitch". NUMBER is where the page number goes.
  const reasonOf = (entry) =>
    label(
      labels,
      entry.why === 'wrap still settling' ? 'fitAuditSettling' : 'fitAuditNoPitch'
    ).replace('NUMBER', String(entry.page || ''));
  const pages = audit.bad
    .map(
      (entry) =>
        // (2026-12-31, Main) THE SENTENCE CARRIES THE PAGE, so there is no label beside it. A
        // label repeated the number the sentence already says, and the label was English in an
        // Arabic panel because it was never in either dictionary - dropping it is the fix, not
        // translating it.
        `<li class="debug-panel__row"><span class="debug-panel__value">${reasonOf(entry)}</span></li>`
    )
    .join('');
  return `${borrowed}<p class="debug-panel__line"><span class="debug-panel__label">${label(labels, 'fitAudit')}</span><span class="debug-panel__value">${audit.bad.length} / ${audit.checked}</span></p><ul class="debug-panel__rows">${pages}</ul>`;
}

/** The panel's HTML. Pure: it reads the buffer and returns a string. */
export function buildDebugPanelHTML(labels, lang = 'en', unit = 'ms', head = '', audit = null) {
  const snapshot = perfSnapshot();
  const summary = gestureSummary(snapshot);
  // (2026-12-30, Main) NO SECOND OPINION ABOUT THE SAME SURFACE. With no page turn the
  // panel used to say "No page turn recorded yet" while the coverage line said the mushaf
  // was traced and quiet - two statements about one surface, and a reader left to work out
  // which was authoritative. The coverage line is the one that knows the difference between
  // quiet and untraced, so it is the only one that speaks; the gesture rows appear when
  // there is a turn to report.
  const rows = summary
    ? summary.rows
        .map(
          (row) =>
            `<li class="debug-panel__row"><span class="debug-panel__label">${label(labels, row.labelKey)}</span><span class="debug-panel__value">${ms(row.ms, lang, unit)}${
              row.page != null
                ? ` <span class="debug-panel__page">${label(labels, 'page')} ${row.page}</span>`
                : ''
            }</span></li>`
        )
        .join('')
    : '';

  return `
  <section class="debug-panel" aria-labelledby="modal-title-debug">
    <div class="debug-panel__scroll">
    <!-- THE DIALOG SAYS WHAT IT IS FIRST, then how to use it, then the switch,
         then the numbers. It used to lead with the instruction, then the switch,
         and title itself third, which reads as a heading that fell down the
         page. The heading owns the id the modal is labelled by. -->
    <h2 class="debug-panel__title" id="modal-title-debug">${label(labels, 'title')}</h2>
    ${fitAuditRows(labels, audit)}
    ${head}
    <!-- THE NUMBERS FIRST. (2026-12-30, verdict YES on 6b66baf3, the reviewer's find) The
         panel opened on the coverage table: at 390x844 the scroll region is 564px against
         997px of content, so times, slowest and kept were all below the fold and a reader
         opening the panel saw no numbers at all. At 576x1280 it fitted, which is why a taller
         window never showed it. The panel's job is the numbers, so they come first; the
         coverage table follows, in one vocabulary: the screens, then the channels, each a
         name on the left and its state on the right. -->
    <!-- (2026-12-31, Main) THE MODE SITS WITH THE NUMBERS IT EXPLAINS, on a line that already
         exists: as its own row it read as a fifteenth coverage row directly under "background
         work not wired", in a grammar that table does not use, and as a row above the table it
         pushed a coverage row out of the window. Here it costs no height and cannot be mistaken
         for a surface. -->
    <p class="debug-panel__units">${label(labels, 'units')}</p>
    ${rows ? `<ul class="debug-panel__rows">${rows}</ul>` : ''}
    <p class="debug-panel__line"><span class="debug-panel__label">${label(labels, 'slowest')}</span><span class="debug-panel__value">${
      snapshot.slowest && snapshot.slowest.source !== 'harness'
        ? `${ms(snapshot.slowest.ms, lang, unit)} — ${String(snapshot.slowest.name).replace(/^method\./, '')}`
        : '—'
    }</span></p>
    <p class="debug-panel__line"><span class="debug-panel__label">${label(labels, 'kept')}</span><span class="debug-panel__value">${snapshot.kept} / ${snapshot.capacity}${
      snapshot.dropped ? ` (+${snapshot.dropped})` : ''
    }</span></p>
    <!-- (2026-12-31, Main, reading the shot) ITS OWN ROW, IN THE BLOCK'S OWN GRAMMAR. As a suffix
         on "Times in milliseconds" it wrapped mid-phrase at 390x844 - "prefetch unknown, 1" then
         "ahead" - and it made a unit label do two jobs: the unit belongs to the numbers below it,
         the mode is a fact about the instrument. Label left, value right in its own column, muted,
         no separator dot, and nothing left to wrap. -->
    <p class="debug-panel__line" data-debug-prefetch><span class="debug-panel__label">Prefetch</span><span class="debug-panel__value">${(() => {
      const plan = prefetchPlan(typeof navigator !== 'undefined' ? navigator.connection : null);
      return `${plan.reason} \u2014 ${plan.ahead} ahead`;
    })()}</span></p>
    <p class="debug-panel__units">${label(labels, 'channelHeading')} \u00b7 ${SURFACES.length + CHANNELS.length}</p>
    <ul class="debug-panel__channels" data-debug-surfaces>${surfaceStateRows(labels, snapshot)}</ul>
    <ul class="debug-panel__channels" data-debug-channels>${channelRows(labels, snapshot)}</ul>
    <p class="debug-panel__units">${label(labels, 'methods')}</p>
    <ul class="debug-panel__groups" data-debug-methods>${surfaceRows(labels, snapshot) || `<li class="debug-panel__trace-line">${label(labels, 'empty')}</li>`}</ul>
    <ul class="debug-panel__trace">${pageTraceLines(snapshot)
      .map((line) => `<li class="debug-panel__trace-line">${line}</li>`)
      .join('')}</ul>
    </div>
    <p class="debug-panel__caveat">${label(labels, 'channelCaveat')}</p>
    <div class="debug-panel__actions">
      <button type="button" class="btn btn--primary" data-action="debug-export">${label(labels, 'send')}</button>
      <button type="button" class="btn" data-action="debug-clear">${label(labels, 'clear')}</button>
    </div>
  </section>`;
}

/**
 * The text the export button hands over.
 *
 * (2026-12-30, verdict on acc8819d) THIS HAS TO BE WHAT HE READ. The export used
 * to be `perfExport()` alone: the raw ring, with no gesture summary, no page
 * lines, and a slowest line that did not exclude the harness the way the panel's
 * does. One snapshot, so the numbers agreed, but the file he sends could name a
 * different slowest from the panel he looked at - and the file is the thing I
 * read. So the export starts with the panel's own rows, rendered from the same
 * functions, and the raw ring follows underneath for detail.
 */
export function debugExportText(labels, lang = 'en', unit = 'ms') {
  const snapshot = perfSnapshot();
  const summary = gestureSummary(snapshot);
  const lines = [];
  lines.push(label(labels, 'title'));
  if (summary) {
    for (const row of summary.rows) {
      lines.push(
        `${label(labels, row.labelKey)}: ${digits(Math.round(row.ms), lang)} ${unit}${
          row.page != null ? ` — ${label(labels, 'page')} ${row.page}` : ''
        }`
      );
    }
  } else {
    lines.push(label(labels, 'empty'));
  }
  lines.push(
    `${label(labels, 'slowest')}: ${
      snapshot.slowest && snapshot.slowest.source !== 'harness'
        ? `${digits(Math.round(snapshot.slowest.ms), lang)} ${unit} — ${String(snapshot.slowest.name).replace(/^method\./, '')}`
        : '—'
    }`
  );
  lines.push(
    `${label(labels, 'kept')}: ${snapshot.kept} / ${snapshot.capacity}${snapshot.dropped ? ` (+${snapshot.dropped})` : ''}`
  );
  // (2027-01-01, the reviewer) THE COPY CARRIES THE WITNESS. The panel named the page that
  // borrowed a pitch and this file did not, and this file is what he sends: a substitution
  // recorded for page 525 left no '525' anywhere in the export. Same wording as the panel.
  const borrowTrace = borrowTraceText(mushafPitchTrace());
  lines.push(
    `${label(labels, 'fitAuditBorrowed')}: ${mushafPitchSubstitutions()}${borrowTrace ? ` — ${borrowTrace}` : ''}`
  );
  lines.push('');
  lines.push(label(labels, 'methods'));
  for (const group of surfaceGroups(snapshot)) {
    lines.push(`-- ${group.id} (${group.count})`);
    for (const line of group.lines) lines.push(line.text);
  }
  lines.push('');
  // The export and the screen say the same thing in the same words, one name per line.
  const coverState = coverage(snapshot);
  for (const surface of SURFACES) {
    const key = coverState.untraced.includes(surface.id)
      ? 'channelUnwired'
      : coverState.quiet.includes(surface.id)
        ? 'channelWiredQuiet'
        : 'channelArrived';
    lines.push(`${surface.id}: ${label(labels, key)}`);
  }
  for (const channel of CHANNELS) {
    const arrived = coverState.arrivedChannels.includes(channel.id);
    const key = arrived ? 'channelArrived' : channel.wired ? 'channelWiredQuiet' : 'channelUnwired';
    lines.push(`${channel.id}: ${label(labels, key)}`);
  }
  lines.push('');
  lines.push(label(labels, 'channelHeading'));
  for (const channel of CHANNELS) {
    const arrived = coverage(snapshot).arrivedChannels.includes(channel.id);
    const key = arrived ? 'channelArrived' : channel.wired ? 'channelWiredQuiet' : 'channelUnwired';
    lines.push(`${channel.id}: ${label(labels, key)}`);
  }
  lines.push(label(labels, 'channelCaveat'));
  lines.push('');
  lines.push('--- raw record');
  lines.push(perfExport());
  return lines.join('\n');
}
