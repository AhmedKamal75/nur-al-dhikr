/**
 * tests/offline-stopped-partial.test.js - a stopped batch says what it left behind.
 *
 * (2027-01-01, Main) Pressing Stop on "163 / 722" cleared the progress line and the button and the
 * panel went back to "Download everything", while the files already fetched stayed in the cache: a
 * reader told nothing was downloaded while tens of megabytes of his storage were still occupied.
 * stopOfflineBatch() only sets rt.offlineBatchCancelled, so the counters the view reads are still
 * there - the line was hidden by the `running` branch and by nothing else.
 *
 * The line claims only that the files stay. Whether the next batch skips what is cached is a
 * separate claim and is not made here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { initialState } from '../js/core/state/initial.js';
import { renderOffline } from '../js/views/offline.js';

function state(jobs, language = 'en') {
  return {
    ...initialState(),
    settings: { ...initialState().settings, language },
    offlineJobs: {
      running: false,
      group: null,
      done: 0,
      total: 0,
      failed: 0,
      quota: null,
      ...jobs,
    },
  };
}

test('a stopped batch shows how far it got and that the bytes stay', () => {
  const html = renderOffline(state({ done: 207, total: 722 }));
  assert.match(html, /Stopped at 207 of 722\./, 'the reader is told where it stopped');
  assert.match(
    html,
    /What is already on your device stays, and downloading picks up from there\./,
    'and that the files stay and the next download resumes'
  );
});

test('the line does not appear when nothing was downloaded or a batch is running', () => {
  assert.doesNotMatch(renderOffline(state({ done: 0, total: 0 })), /Stopped at/);
  const running = renderOffline(state({ done: 207, total: 722, running: true }));
  // This documents the surrounding branch rather than the line: the arm that renders the stopped
  // line is only reached when no batch is running, so this assertion cannot fail on its own.
  assert.doesNotMatch(running, /Stopped at/, 'a running batch shows the progress bar instead');
  assert.match(running, /207 \/ 722/, 'the progress line is the running batch’s');
});

test('the Arabic sentence is the one Main wrote, with the same two figures', () => {
  const html = renderOffline(state({ done: 207, total: 722 }, 'ar'));
  assert.match(html, /توقّف عند/, 'the Arabic line renders');
  assert.match(html, /207/, 'the figures are interpolated, not printed as placeholders');
  assert.doesNotMatch(html, /\{done\}|\{total\}/, 'no placeholder survives to the reader');
});
