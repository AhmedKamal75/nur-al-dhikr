#!/usr/bin/env node
/**
 * scripts/playwright-workers.mjs — how many browsers this machine can actually run.
 *
 * (2027-01-01, Main) THE DEFAULT WAS THE LITERAL 4 AND IT READ NOTHING ABOUT THE MACHINE.
 * playwright.config.js had `workers: Number(process.env.PW_WORKERS || 4)`, which on a one-core
 * 2 GB box still started four browsers: the configuration that manufactured the reds on 31
 * December, on a machine where the suite could not possibly keep four walks alive. The number
 * was chosen from a measurement on one server (four is that server's honest point, six times
 * out) and then applied to every machine, including ones with a single core.
 *
 * So the default is derived, and the derivation is printed at run start - an instrument that
 * does not report its own setting is how contention reds get carried as faults for a month.
 *
 * PW_WORKERS still overrides, for CI and for a deliberate local stress run.
 */
import os from 'node:os';

/** What one browser walk needs to stay alive: measured, not guessed - the suite's own budget. */
export const MB_PER_WORKER = 500;
/** The static server's honest ceiling: six browsers queue behind it and start timing out. */
export const SERVER_CEILING = 4;

/**
 * @param {{cpus?: number, availableMb?: number, override?: string|number}} env
 * @returns {{workers: number, why: string}}
 */
export function resolveWorkers({ cpus, availableMb, override } = {}) {
  const cores = Math.max(1, Math.floor(Number(cpus) || 1));
  const mem = Math.max(0, Number(availableMb) || 0);
  const raw = override === undefined || override === null ? '' : String(override).trim();
  if (raw !== '') {
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 1) {
      return { workers: Math.floor(n), why: `PW_WORKERS=${raw}` };
    }
    // An unset dispatch input arrives as an empty string and Number('') is 0, which Playwright
    // reads as "no limit" rather than "the default". A non-positive value is not an override.
  }
  // Each bound is named with its own value, and the SMALLEST one is what binds. Picking the label
  // afterwards by comparing the final count back against each bound gets the answer wrong exactly
  // when the clamp to one fires: 8 cores with 499 MB free gives memory=0, so the count is 1 but
  // matches no bound, and the old label blamed the server's ceiling for a memory limit.
  const bounds = [
    { value: cores, label: `${cores} core(s)` },
    {
      value: mem > 0 ? Math.floor(mem / MB_PER_WORKER) : SERVER_CEILING,
      label: `${mem} MB available`,
    },
    { value: SERVER_CEILING, label: `the server's ceiling of ${SERVER_CEILING}` },
  ];
  const binding = bounds.reduce((lowest, bound) => (bound.value < lowest.value ? bound : lowest));
  const workers = Math.max(1, binding.value);
  const why =
    binding.value < 1
      ? `bound by ${binding.label}, which leaves no room for a browser, so one at minimum`
      : `bound by ${binding.label}`;
  return { workers, why };
}

/** The machine as node sees it, in the shape resolveWorkers takes. */
export function machine() {
  return {
    cpus: os.availableParallelism ? os.availableParallelism() : os.cpus().length,
    availableMb: Math.floor(os.freemem() / (1024 * 1024)),
  };
}
