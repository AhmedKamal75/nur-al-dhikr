/**
 * tests/e2e/c42-probe.js — B167 probe for the timing-shaped C42 spec.
 *
 * `listening-resume-c42` reddened two main builds on two different trees with
 * the same shape: the surah-play tap leaves the listening stamp at
 * `null:null`. The tap path awaits metadata fetches before it writes the
 * stamp, so the question the probe answers is narrow and factual: at the
 * moment of the assertion, is the stamp still behind a fetch that has not
 * settled, and was that fetch one the spec's route abort can leave hanging?
 *
 * It records and prints; it asserts nothing and changes no product code.
 * Every run prints a line, green or red, so a green run shows how close the
 * fetch was to the deadline rather than only the failing runs speaking.
 */

/** Install the fetch recorder. Call before `page.goto`. */
export async function installC42Probe(page) {
  await page.addInitScript(() => {
    const probe = { seq: 0, pending: new Map(), aborted: [], failed: [], settled: 0 };
    const now = () => Math.round(performance.now());
    const origFetch = window.fetch;
    window.fetch = function (input, init) {
      const url = typeof input === 'string' ? input : (input && input.url) || String(input);
      const id = ++probe.seq;
      probe.pending.set(id, { url, at: now() });
      const settle = (how, detail) => {
        const rec = probe.pending.get(id);
        probe.pending.delete(id);
        if (!rec) return;
        if (how === 'ok') probe.settled++;
        else if (how === 'abort') probe.aborted.push({ url: rec.url, ms: now() - rec.at });
        else probe.failed.push({ url: rec.url, ms: now() - rec.at, error: detail });
      };
      return origFetch.call(this, input, init).then(
        (res) => {
          settle('ok');
          return res;
        },
        (err) => {
          const aborted = !!err && (err.name === 'AbortError' || err.name === 'TimeoutError');
          settle(aborted ? 'abort' : 'error', String((err && err.message) || err));
          throw err;
        }
      );
    };
    window.__c42Probe = {
      dump(extra) {
        const at = now();
        return {
          at,
          ...(extra || {}),
          started: probe.seq,
          settled: probe.settled,
          aborted: probe.aborted.slice(-8),
          failed: probe.failed.slice(-8),
          pending: [...probe.pending.values()].map((p) => ({ url: p.url, ms: at - p.at })),
        };
      },
    };
  });
}

/**
 * Print and attach one probe line. `label` says where in the test it was taken.
 * Returns the record so a test can act on it (the spec does not).
 */
export async function reportC42Probe(page, testInfo, label) {
  let store = { error: 'unreadable' };
  try {
    store = await page.evaluate(async () => {
      const { store: s } = await import('/js/core/state.js');
      const st = s.getState();
      return {
        surah: st.surahPlayback?.surah ?? null,
        ayah: st.surahPlayback?.ayah ?? null,
        active: st.surahPlayback?.active === true,
        quranMeta: !!st.quran?.meta,
        mushafMeta: !!st.mushaf?.meta,
        sinceTapMs: window.__c42TapAt ? Math.round(performance.now() - window.__c42TapAt) : null,
      };
    });
  } catch (err) {
    store = { error: String((err && err.message) || err) };
  }
  const dump = await page.evaluate(
    (extra) => (window.__c42Probe ? window.__c42Probe.dump(extra) : null),
    {
      store,
    }
  );
  // The question the probe exists to answer: is the missing stamp sitting
  // behind a fetch that has not settled, on a corpus/meta URL the route abort
  // can leave hanging?
  const behindPendingFetch =
    !!dump &&
    store.surah == null &&
    dump.pending.some((p) => /quran-meta|mushaf-meta|data\/|\.json/.test(p.url));
  const line =
    `[c42-probe] ${label} stamp=${store.surah}:${store.ayah} active=${store.active} ` +
    `meta=${store.quranMeta}/${store.mushafMeta} sinceTapMs=${store.sinceTapMs} ` +
    `pending=${dump ? dump.pending.length : 'n/a'} aborted=${dump ? dump.aborted.length : 'n/a'} ` +
    `failed=${dump ? dump.failed.length : 'n/a'} settled=${dump ? dump.settled : 'n/a'} ` +
    `behindPendingFetch=${behindPendingFetch}`;
  console.log(line);
  await testInfo.attach('c42-probe.json', {
    body: JSON.stringify({ line, behindPendingFetch, ...(dump || {}), store }, null, 2),
    contentType: 'application/json',
  });
  return { line, behindPendingFetch, store, dump };
}

/** Stamp the tap time so the probe can report how long the stamp took. */
export async function markTap(page) {
  await page.evaluate(() => {
    window.__c42TapAt = performance.now();
  });
}

/**
 * Start recording the listening stamp, so a test can ask what the stamp ever
 * was rather than what it happens to be at one instant.
 *
 * The session legitimately ends within a few hundred milliseconds of starting
 * in this spec — the audio CDN is aborted on purpose, and the engine tears the
 * session down when the source errors — so a snapshot poll can miss the window
 * entirely. This samples every 40 ms and keeps every distinct value in order.
 * Call it immediately before the tap.
 */
export async function startStampHistory(page, { everyMs = 40, keepMs = 4000 } = {}) {
  await page.evaluate(
    async ({ everyMs, keepMs }) => {
      const { store } = await import('/js/core/state.js');
      const history = [];
      const read = () => {
        const sp = store.getState().surahPlayback || {};
        // surah:ayah:active — the stamp AND whether the session was live, so a
        // test can assert both without two passes over the same window.
        return `${sp.surah}:${sp.ayah}:${sp.active === true}`;
      };
      const push = () => {
        const v = read();
        if (history[history.length - 1] !== v) history.push(v);
      };
      push();
      const timer = setInterval(push, everyMs);
      setTimeout(() => clearInterval(timer), keepMs);
      window.__c42History = history;
      window.__c42HistoryRead = read;
    },
    { everyMs, keepMs }
  );
}

/** The recorded stamp values, oldest first. Empty when nothing was recorded. */
export async function stampHistory(page) {
  return page.evaluate(() =>
    Array.isArray(window.__c42History) ? window.__c42History.slice() : []
  );
}
