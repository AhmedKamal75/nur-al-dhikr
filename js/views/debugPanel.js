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

/** The gesture names the app records, in the order a reader feels them. */
export const GESTURE_ROWS = [
  { key: 'mushafSwipe.firstMove', labelKey: 'firstMove', unit: 'ms' },
  { key: 'mushafSwipe.surfaces', labelKey: 'surfaces', unit: 'ms' },
  { key: 'mushafSwipe.paint', labelKey: 'drag', unit: 'ms' },
  { key: 'mushafSwipe.commit', labelKey: 'commit', unit: 'ms' },
];

const DEFAULT_LABELS = {
  title: 'Timing',
  slowest: 'Slowest',
  kept: 'Kept',
  firstMove: 'Touch to first movement',
  surfaces: 'Building the page',
  drag: 'Drag',
  commit: 'Page commit',
  empty: 'No gesture recorded yet',
  units: 'Times in milliseconds',
  page: 'page',
  methods: 'Methods this session, slowest in bold',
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
export function methodRows(snapshot = perfSnapshot(), limit = 40) {
  const all = (Array.isArray(snapshot.entries) ? snapshot.entries : [])
    // The turn's own stages are recorded by the swipe module under its own
    // names (mushafSwipe.*); they are methods the reader feels, so they are
    // lines in this list too, not a second table with a second meaning.
    .filter(
      (entry) =>
        String(entry.name || '').startsWith('method.') ||
        String(entry.name || '').startsWith('mushafSwipe.')
    );
  // THE HEADLINE AND THE LIST MUST AGREE. The panel's summary names the slowest
  // operation; the list is the newest lines, and on a long session the slowest
  // can be older than the window - so it is put at the top of the list, marked,
  // rather than left for the reader to reconcile two parts of one panel.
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
  if (!entries.length) return '';
  let slowest = -1;
  for (const entry of entries) if (Number(entry.ms) > slowest) slowest = Number(entry.ms);
  return entries
    .map((entry) => {
      const raw = String(entry.name);
      const name = raw.startsWith('method.') ? raw.slice('method.'.length) : raw;
      const fields = Object.entries(entry)
        .filter(([key]) => !['at', 'ms', 'name', 'source'].includes(key))
        .map(([key, value]) => `${key}=${value}`)
        .join(' ');
      const text = `[method] ${name} dur=${Number(entry.ms)}ms${fields ? ` ${fields}` : ''} at=${Math.round(entry.at)}`;
      const mark = Number(entry.ms) === slowest;
      return `<li class="debug-panel__trace-line">${mark ? `<strong>${text}</strong>` : text}</li>`;
    })
    .join('');
}

/** The panel's HTML. Pure: it reads the buffer and returns a string. */
export function buildDebugPanelHTML(labels, lang = 'en', unit = 'ms') {
  const snapshot = perfSnapshot();
  const summary = gestureSummary(snapshot);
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
    : `<li class="debug-panel__row debug-panel__row--empty">${label(labels, 'empty')}</li>`;

  return `
  <section class="debug-panel" aria-label="${label(labels, 'title')}">
    <p class="debug-panel__units">${label(labels, 'units')}</p>
    <ul class="debug-panel__rows">${rows}</ul>
    <p class="debug-panel__line"><span class="debug-panel__label">${label(labels, 'slowest')}</span><span class="debug-panel__value">${
      snapshot.slowest && snapshot.slowest.source !== 'harness'
        ? `${ms(snapshot.slowest.ms, lang, unit)} — ${snapshot.slowest.name}`
        : '—'
    }</span></p>
    <p class="debug-panel__line"><span class="debug-panel__label">${label(labels, 'kept')}</span><span class="debug-panel__value">${snapshot.kept} / ${snapshot.capacity}${
      snapshot.dropped ? ` (+${snapshot.dropped})` : ''
    }</span></p>
    <p class="debug-panel__units">${label(labels, 'methods')}</p>
    <ul class="debug-panel__trace" data-debug-methods>${methodRows(snapshot)}</ul>
    <ul class="debug-panel__trace">${pageTraceLines(snapshot)
      .map((line) => `<li class="debug-panel__trace-line">${line}</li>`)
      .join('')}</ul>
    <div class="debug-panel__actions">
      <button type="button" class="btn btn--primary" data-action="debug-export">${label(labels, 'send')}</button>
      <button type="button" class="btn" data-action="debug-clear">${label(labels, 'clear')}</button>
    </div>
  </section>`;
}

/** The text the export button hands over. Raw on purpose. */
export function debugExportText() {
  return perfExport();
}
