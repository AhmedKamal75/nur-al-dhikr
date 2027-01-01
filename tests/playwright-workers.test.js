/**
 * tests/playwright-workers.test.js - how many browsers this machine can run, and whether the
 * config actually asks.
 *
 * (2027-01-01, Main) The default was the literal 4, so a one-core box started four browsers and the
 * contention reds on 31 December were read as suite faults. scripts/playwright-workers.mjs now
 * derives the number; these cases pin the derivation AND the call site, because a test that pins
 * only the helper cannot see a config that stopped calling it - reverting playwright.config.js to
 * `Number(process.env.PW_WORKERS || 4)` leaves every unit case green while the app goes back to
 * starting four browsers on one core. The last case here reads the resolved config out of the
 * config file itself, so that revert reddens.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

import {
  machine,
  resolveWorkers,
  MB_PER_WORKER,
  SERVER_CEILING,
} from '../scripts/playwright-workers.mjs';

const root = resolve(import.meta.dirname, '..');

/** The config as node resolves it, in a child process, with the env the run would have. */
function configWorkers(env = {}) {
  const out = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "const m = await import('./playwright.config.js'); console.log(JSON.stringify(m.default.workers));",
    ],
    { cwd: root, env: { ...process.env, PW_WORKERS: '', ...env }, encoding: 'utf8' }
  );
  assert.equal(out.status, 0, `config failed to load: ${out.stderr}`);
  return Number(JSON.parse(out.stdout.trim().split('\n').pop()));
}

test('one core is one worker, whatever the memory says', () => {
  const { workers, why } = resolveWorkers({ cpus: 1, availableMb: 64000 });
  assert.equal(workers, 1);
  assert.match(why, /1 core/);
});

test('a memory-starved box is bound by memory, not by cores', () => {
  const starved = MB_PER_WORKER - 1;
  const { workers, why } = resolveWorkers({ cpus: 8, availableMb: starved });
  assert.equal(workers, 1);
  assert.match(why, new RegExp(`${starved} MB`));
  assert.equal(resolveWorkers({ cpus: 8, availableMb: MB_PER_WORKER * 3 }).workers, 3);
});

test('the server ceiling caps a big machine at four', () => {
  const { workers, why } = resolveWorkers({ cpus: 32, availableMb: 128000 });
  assert.equal(workers, SERVER_CEILING);
  assert.match(why, /ceiling/);
});

test('an explicit PW_WORKERS wins over both, and an empty one is not an override', () => {
  assert.equal(resolveWorkers({ cpus: 1, availableMb: 200, override: '3' }).workers, 3);
  assert.equal(resolveWorkers({ cpus: 1, availableMb: 200, override: 2 }).workers, 2);
  // The evidence-matrix dispatch input arrives as an empty string, and Number('') is 0, which
  // Playwright reads as "no limit" - so empty must fall through to the derived value.
  assert.equal(resolveWorkers({ cpus: 2, availableMb: 64000, override: '' }).workers, 2);
  assert.equal(resolveWorkers({ cpus: 2, availableMb: 64000, override: '0' }).workers, 2);
});

test('an unreadable memory figure is one browser, and the label says so', () => {
  for (const box of [{ cpus: 8, availableMb: 0 }, { cpus: 8 }]) {
    const { workers, why } = resolveWorkers(box);
    assert.equal(
      workers,
      1,
      `no memory reading must not resolve to the maximum: ${JSON.stringify(box)}`
    );
    assert.match(why, /free-memory reading failed/, why);
  }
});

test('the two numbers that stopped the contention reds are pinned as literals', () => {
  // Asserted against themselves they cannot go red when they change: setting the ceiling to 8 or
  // the per-worker figure to 50 left the suite green. "Never more than four" is the number that
  // matters, so it is written here once, as a number.
  assert.equal(SERVER_CEILING, 4);
  assert.equal(MB_PER_WORKER, 500);
});

test('the config asks for the derived number, and reports it', () => {
  const box = machine();
  const derived = resolveWorkers({ ...box, override: '' }).workers;
  assert.equal(
    configWorkers(),
    derived,
    'playwright.config.js is not using the derived worker count'
  );
  assert.equal(configWorkers({ PW_WORKERS: '2' }), 2, 'PW_WORKERS no longer reaches the config');
});
