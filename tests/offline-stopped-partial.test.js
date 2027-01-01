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
import { reduce } from '../js/core/state/reducer.js';
import { actions } from '../js/core/state/actions.js';
import { batchFinalProgress } from '../js/app/offlineJobs.js';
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
  const html = renderOffline(state({ done: 207, total: 722, stopped: true }));
  assert.match(html, /Stopped at 207 of 722\./, 'the reader is told where it stopped');
  assert.match(
    html,
    /What is already on your device stays, and downloading picks up from there\./,
    'and that the files stay and the next download resumes'
  );
});

test('a FINISHED batch is not a stopped one', () => {
  // (2027-01-01, Main) This case exists because the head it replaces decided the sentence from
  // done > 0, which is true after every batch that finished: a reader whose 722 files all downloaded
  // was told "Stopped at 722 of 722", and a repair that found everything already on the device
  // printed it too. The flag is what makes the sentence true, so the finished batch is the case that
  // proves it.
  const finished = renderOffline(state({ done: 722, total: 722, stopped: false }));
  assert.doesNotMatch(finished, /Stopped at/, 'a batch that completed is not a batch that stopped');
  const repaired = renderOffline(state({ done: 722, total: 722, stopped: false }));
  assert.doesNotMatch(
    repaired,
    /Stopped at/,
    'a repair that found everything is not a stop either'
  );
});

test('the line does not appear when nothing was downloaded or a batch is running', () => {
  assert.doesNotMatch(renderOffline(state({ done: 0, total: 0, stopped: true })), /Stopped at/);
  const running = renderOffline(state({ done: 207, total: 722, running: true, stopped: true }));
  // This documents the surrounding branch rather than the line: the arm that renders the stopped
  // line is only reached when no batch is running, so this assertion cannot fail on its own.
  assert.doesNotMatch(running, /Stopped at/, 'a running batch shows the progress bar instead');
  assert.match(running, /207 \/ 722/, 'the progress line is the running batch’s');
});

test('the flag survives the reducer, which is where it is stored', () => {
  // The two cases above build the state directly, so they cannot see the reducer: a reducer that
  // always wrote stopped: true would leave them green. This one goes through OFFLINE_PROGRESS_SET.
  const finished = reduce(
    initialState(),
    actions.setOfflineProgress({
      running: false,
      group: null,
      done: 722,
      total: 722,
      failed: 0,
      stopped: false,
    })
  );
  assert.equal(finished.offlineJobs.stopped, false, 'a finished batch is not stored as stopped');
  assert.doesNotMatch(renderOffline(finished), /Stopped at/);

  const stopped = reduce(
    initialState(),
    actions.setOfflineProgress({
      running: false,
      group: null,
      done: 207,
      total: 722,
      failed: 0,
      stopped: true,
    })
  );
  assert.equal(stopped.offlineJobs.stopped, true, 'a cancelled batch is stored as stopped');
  assert.match(renderOffline(stopped), /Stopped at 207 of 722/);
});

test('the producer of the flag writes true only for a cancelled batch', () => {
  // The producer, not the renderer. Every other case here builds state directly, so a call site that
  // read the runtime flag after clearing it wrote stopped: false on every path and none of them could
  // see it. This is the seam that makes that visible.
  const stopped = batchFinalProgress({ cancelled: true, done: 207, total: 722, failed: 0 });
  assert.deepEqual(stopped, {
    running: false,
    group: null,
    done: 207,
    total: 722,
    failed: 0,
    stopped: true,
  });
  for (const cancelled of [false, undefined, null, 0, 'yes']) {
    assert.equal(
      batchFinalProgress({ cancelled, done: 722, total: 722, failed: 0 }).stopped,
      false,
      `only a literal true is a stop: ${String(cancelled)}`
    );
  }
  // And the object it produces renders the sentence, so the producer and the view agree.
  const rendered = reduce(initialState(), actions.setOfflineProgress(stopped));
  assert.match(renderOffline(rendered), /Stopped at 207 of 722/);
});

test('the Arabic sentence is the one Main wrote, with the same two figures', () => {
  const html = renderOffline(state({ done: 207, total: 722, stopped: true }, 'ar'));
  assert.match(html, /توقّف عند/, 'the Arabic line renders');
  assert.match(html, /207/, 'the figures are interpolated, not printed as placeholders');
  assert.doesNotMatch(html, /\{done\}|\{total\}/, 'no placeholder survives to the reader');
});
