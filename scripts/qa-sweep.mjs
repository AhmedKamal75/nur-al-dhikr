#!/usr/bin/env node
/**
 * scripts/qa-sweep.mjs — full-app visual QA sweep with a committed fingerprint baseline.
 *
 * Walks every route from evidence/overhaul-e2e/route-census.json at a viewport,
 * screenshots each state, and fingerprints it: final dimensions, mean brightness
 * and a 16x16 grayscale perceptual hash (256-bit average hash, hex). The baseline
 * is kilobyte-scale JSON under qa/baseline/, so it survives a sandbox reset and
 * reviews in a diff, unlike a directory of PNGs.
 *
 * Usage:
 *   node scripts/qa-sweep.mjs --viewport desktop --write-baseline
 *   node scripts/qa-sweep.mjs --viewport desktop [--baseline qa/baseline/v234-desktop.json]
 *   node scripts/qa-sweep.mjs --all --write-baseline
 *
 * Diff mode fails the run only on hard failures: a state that did not render, a
 * blank frame, a console error, or a missing or empty baseline under
 * --require-baseline or when CI is set. A new state, a missing state and a state over the
 * grid-distance threshold are reported as "changed (report only)" and never set
 * the exit code - see the two-verdicts comment below and B149. The per-state
 * numbers go to the log and to /tmp/qa-sweep/summary.json, which nothing
 * uploads; the contact sheets this comment used to promise are not produced on
 * the runner (B145).
 *
 * What this sweep does not cover:
 *   - State that only exists after interaction. It does not drive the app: it
 *     opens each route and fingerprints the frame it lands on. The home state is
 *     fresh, so the continue-reading card and anything else that appears only
 *     after reading or listening is not covered.
 *   - Transient chrome, hidden before the fingerprint on purpose so a banner that
 *     comes and goes cannot move a state's grid (see the #toast-root note below).
 *   - Anything below the fold: one viewport-sized frame per route, not a full-page
 *     capture, and a change smaller than the grid-distance threshold is reported as
 *     changed but never fails the run (B149).
 *
 * Expects a static server; --base sets it (default http://127.0.0.1:8099/).
 */
import { chromium } from '@playwright/test';
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  existsSync,
  appendFileSync,
} from 'node:fs';
import { execSync } from 'node:child_process';
import { inflateSync } from 'node:zlib';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
  'phone-landscape': { width: 844, height: 390 },
  tablet: { width: 1024, height: 768 },
};
const HASH_GRID = 16;
const GRID_DISTANCE_LIMIT = 8; // cells out of 256

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const value = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
};

const BASE = value('base', 'http://127.0.0.1:8099/');
const OUT = value('out', '/tmp/qa-sweep');
const BASELINE_DIR = join(ROOT, 'qa', 'baseline');
const writeBaseline = flag('write-baseline');
const all = flag('all');
const vpNames = all ? Object.keys(VIEWPORTS) : [value('viewport', 'desktop')];
for (const vp of vpNames) if (!VIEWPORTS[vp]) throw new Error(`unknown viewport: ${vp}`);

const version = (readFileSync(join(ROOT, 'js/core/config.js'), 'utf8').match(
  /APP_VERSION = '([^']+)'/
) || [])[1];
const sha = execSync(`git -C ${ROOT} rev-parse --short HEAD`).toString().trim();
const census = JSON.parse(
  readFileSync(join(ROOT, 'evidence/overhaul-e2e/route-census.json'), 'utf8')
);
const routes = census.routes;

/** Minimal PNG reader: 8-bit RGB/RGBA, no interlace (what Playwright emits). */
function decodePng(buffer) {
  if (buffer.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let pos = 8;
  let width = 0;
  let height = 0;
  let colorType = 6;
  const idat = [];
  while (pos < buffer.length) {
    const len = buffer.readUInt32BE(pos);
    const type = buffer.toString('ascii', pos + 4, pos + 8);
    const data = buffer.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      const bitDepth = data.readUInt8(8);
      colorType = data.readUInt8(9);
      if (bitDepth !== 8 || data.readUInt8(12) !== 0) throw new Error('unsupported PNG');
      // Only truecolour (2) and truecolour+alpha (6). Playwright emits 6. An
      // 8-bit grayscale (0) frame would otherwise decode to ~0.004 mean and a
      // palette (3) to ~0.022 - a decoder bug reported as a blank screen, which
      // would hard-fail the job for the wrong reason. Reject loudly instead.
      if (colorType !== 2 && colorType !== 6)
        throw new Error(`unsupported PNG colour type ${colorType}`);
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const out = Buffer.alloc(height * stride);
  const paeth = (a, b, c) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride);
    const cur = out.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev ? prev[x] : 0;
      const c = prev && x >= bpp ? prev[x - bpp] : 0;
      let v = line[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) v += paeth(a, b, c);
      cur[x] = v & 0xff;
    }
  }
  return { width, height, bpp, data: out };
}

/** Mean brightness (0-1) and a 16x16 average hash over the whole image. */
function fingerprint(buffer) {
  const { width, height, bpp, data } = decodePng(buffer);
  let sum = 0;
  const cells = new Float64Array(HASH_GRID * HASH_GRID);
  const counts = new Float64Array(HASH_GRID * HASH_GRID);
  for (let y = 0; y < height; y++) {
    const cy = Math.min(HASH_GRID - 1, Math.floor((y * HASH_GRID) / height));
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * bpp;
      const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      sum += lum;
      const ci = cy * HASH_GRID + Math.min(HASH_GRID - 1, Math.floor((x * HASH_GRID) / width));
      cells[ci] += lum;
      counts[ci]++;
    }
  }
  const means = Array.from(cells, (v, i) => (counts[i] ? v / counts[i] : 0));
  // A blank frame is ONE FLAT COLOUR, so the verdict is variance, not mean. The
  // mean cannot tell "painted nothing" from "painted a light screen": the app's
  // own AMBIENT (Nightstand) screen measures mean 0.9753, and a mean ceiling of
  // 0.98 would have declared a legitimate page blank. It also cannot see a blank
  // content area at all, because the shell always paints. Variance across the
  // 16x16 grid is near zero for a flat colour and large for any real screen.
  const variance =
    means.reduce((a, m) => a + (m - means.reduce((x, y) => x + y, 0) / means.length) ** 2, 0) /
    means.length;
  // 16x16 grid of 16 brightness levels, one hex digit per cell. Do NOT "improve"
  // this back into an average hash: an aHash thresholds every cell against the
  // image mean, and this UI is flat enough that nearly every cell lands on the
  // same side of it. The first run of this tool produced HOME = 00000000000007fc
  // (one nibble of signal in 64) - a hash that would call two different screens
  // identical. The quantised grid keeps a cell-by-cell distance a diff can use.
  const grid = means
    .map((m) => Math.min(15, Math.max(0, Math.round(m / 17))).toString(16))
    .join('');
  const mean = Number((sum / (width * height * 255)).toFixed(4));
  // A state that painted nothing is a hard failure, not a threshold question.
  // mean is reported for the reader; it is not the verdict.
  return { mean, grid, blank: variance < 4 };
}

/** Cells whose brightness level moved by more than one step. */
const gridDistance = (a, b) => {
  if (!a || !b || a.length !== b.length) return Infinity;
  let d = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(parseInt(a[i], 16) - parseInt(b[i], 16)) > 1) d++;
  return d;
};

/** Highest-versioned baseline file for a viewport, unless one is named. */
function baselinePath(vp) {
  const explicit = value('baseline');
  // An absolute path is the caller's path. join(ROOT, ...) turns /tmp/x.json
  // into <repo>/tmp/x.json, which then reports "no baseline exists" - a wrong
  // path wearing a missing baseline's clothes, and a verification run spent on
  // it. Relative paths stay relative to the repo, as documented.
  if (explicit) return isAbsolute(explicit) ? explicit : join(ROOT, explicit);
  if (!existsSync(BASELINE_DIR)) return null;
  const files = readdirSync(BASELINE_DIR)
    .filter((f) => f.endsWith(`-${vp}.json`))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  return files.length ? join(BASELINE_DIR, files[files.length - 1]) : null;
}

const browser = await chromium.launch();
let failures = 0;
let changedTotal = 0;
const summary = [];

for (const vp of vpNames) {
  const viewport = VIEWPORTS[vp];
  const dir = join(OUT, vp);
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const states = {};
  let i = 0;
  for (const r of routes) {
    i++;
    const file = join(dir, `${String(i).padStart(2, '0')}-${r.key.toLowerCase()}.png`);
    const errors = [];
    const onConsole = (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 300));
    };
    page.on('console', onConsole);
    let state = 'ok';
    let error;
    try {
      await page.goto(BASE + r.path, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForFunction(
        () => {
          const m = document.querySelector('#main');
          return m && m.textContent.trim().length > 0;
        },
        { timeout: 12000 }
      );
      // Transient chrome must not be part of a state's fingerprint. The offline
      // download banner ("Downloading 721 files - keep this tab open.") is up or
      // not depending on timing, and two back-to-back runs of the same head
      // differed by 33 grid cells on GARDEN and 32 on TAJWEED_COURSE, all in the
      // rows that banner occupies. `visibility: hidden` keeps its layout box, so
      // hiding it cannot reflow the page and change the very geometry we measure.
      // This sweep fingerprints LAYOUT, not transient chrome: a banner that comes
      // and goes must not be able to change a state's grid. If an overlay ever
      // deserves coverage, give it its own explicit state rather than letting it
      // appear at random.
      //
      // Only #toast-root: that is where the banner lives, and it holds nothing
      // else. An earlier selector also hid [role="status"] and [role="alert"],
      // which is how the app marks its own live regions all over its screens -
      // AUDIO's "Showing 60 of 312", TASBIH's "Off for this session",
      // MUTASHABIHAT's "0 / 0". Hiding those blanked real content, and because
      // visibility keeps the layout box a regression inside them produced no
      // grid change and no failure. Transient chrome is the banner, nothing more.
      await page
        .addStyleTag({
          content: '#toast-root { visibility: hidden !important; }',
        })
        .catch(() => {});
      await page.waitForTimeout(400);
    } catch (err) {
      state = 'failed';
      error = String(err.message || err).slice(0, 200);
    }
    // Decode inside the per-state guard: one unreadable frame must become THAT
    // state's hard failure, not the loss of every other state's report.
    let fp = { mean: 0, grid: '0'.repeat(256), blank: true };
    try {
      const shot = await page.screenshot({ path: file });
      fp = fingerprint(shot);
    } catch (err) {
      state = 'failed';
      error = `screenshot/decode: ${String(err.message || err).slice(0, 160)}`;
    }
    page.off('console', onConsole);
    states[r.key] = {
      route: r.path,
      viewport: vp,
      dimensions: `${viewport.width}x${viewport.height}`,
      state,
      ...(error ? { error } : {}),
      mean: fp.mean,
      grid: fp.grid,
      blank: fp.blank,
      ...(errors.length ? { consoleErrors: errors } : {}),
    };
  }
  await ctx.close();

  const target = writeBaseline ? join(BASELINE_DIR, `v${version}-${vp}.json`) : baselinePath(vp);
  const current = {
    version,
    sha,
    viewport: vp,
    generatedAt: new Date().toISOString(),
    routeCount: routes.length,
    states,
  };

  if (writeBaseline) {
    // Baselines are regenerated on the runner that compares them, and on each
    // version bump as part of the release checklist - the printed version and
    // sha in every file are the baseline's age signal, which is why the name
    // keeps the version. A baseline captured somewhere else (different font
    // stack, different device pixel ratio) reports states as changed forever,
    // and a gate whose reference is machine-specific is worse than no gate.
    mkdirSync(BASELINE_DIR, { recursive: true });
    writeFileSync(target, JSON.stringify(current, null, 2) + '\n');
    console.log(
      `qa-sweep ${vp}: wrote baseline ${target} (${routes.length} states, v${version} @ ${sha})`
    );
    summary.push({ viewport: vp, states: routes.length, baseline: target, changed: 0 });
    continue;
  }

  if (!target || !existsSync(target)) {
    // A missing baseline must never look like a clean run: deleting or renaming
    // one would switch the gate off and nothing would say so.
    const msg = `qa-sweep ${vp}: no baseline at ${target || '(none found)'} - run with --write-baseline, or --require-baseline to make this fatal`;
    console.log(msg);
    if (process.env.GITHUB_STEP_SUMMARY)
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- ${msg}\n`);
    if (flag('require-baseline') || process.env.CI) {
      console.error(`qa-sweep ${vp}: failing because no baseline exists`);
      failures += 1;
    }
    summary.push({
      viewport: vp,
      states: routes.length,
      baseline: null,
      changed: 0,
      missingBaseline: true,
    });
    continue;
  }
  const base = JSON.parse(readFileSync(target, 'utf8'));
  // An emptied baseline is the missing baseline's twin: with no states to compare
  // against, every state reports as "new state", nothing fails, and the gate is
  // off while the run looks clean. Same shape as the missing-file branch above.
  if (!base.states || Object.keys(base.states).length === 0) {
    const msg = `qa-sweep ${vp}: baseline at ${target} has no states - an emptied baseline would report every state as new and pass`;
    console.log(msg);
    if (process.env.GITHUB_STEP_SUMMARY)
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- ${msg}\n`);
    if (flag('require-baseline') || process.env.CI) {
      console.error(`qa-sweep ${vp}: failing because the baseline has no states`);
      failures += 1;
    }
    summary.push({
      viewport: vp,
      states: routes.length,
      baseline: target,
      changed: 0,
      emptyBaseline: true,
    });
    continue;
  }
  const changed = [];
  for (const [key, now] of Object.entries(states)) {
    const before = base.states?.[key];
    if (!before) changed.push({ key, why: 'new state' });
    else if (now.state !== before.state)
      changed.push({ key, why: `${before.state} -> ${now.state}` });
    else {
      const d = gridDistance(now.grid, before.grid);
      if (d > GRID_DISTANCE_LIMIT)
        changed.push({ key, why: `grid distance ${d} cells`, mean: [before.mean, now.mean] });
      else if (Math.abs(now.mean - before.mean) > 0.02)
        changed.push({ key, why: `brightness ${before.mean} -> ${now.mean}` });
    }
  }
  for (const key of Object.keys(base.states || {}))
    if (!states[key]) changed.push({ key, why: 'missing state' });
  // Two verdicts, deliberately not one switch. A state that did not render, a
  // blank frame, or a console error is a defect no matter what the threshold is
  // set to, so it fails the run from day one. A grid distance on a state that
  // DID render is report-only until the numbers have a few clean runs behind
  // them: a perceptual threshold picked before it has any history would go red
  // on runner-image noise and teach everyone to ignore the leg.
  const failedStates = Object.entries(states).filter(([, s]) => s.state === 'failed');
  const blankStates = Object.entries(states).filter(([, s]) => s.state === 'ok' && s.blank);
  const consoleStates = Object.entries(states).filter(([, s]) => s.consoleErrors?.length);
  const hardFailures = failedStates.length + blankStates.length + consoleStates.length;
  failures += hardFailures;
  changedTotal += changed.length;
  const line = `qa-sweep ${vp}: ${routes.length} states, ${hardFailures} hard failures, ${changed.length} changed vs ${target} (v${base.version} @ ${base.sha})`;
  console.log(line);
  for (const [key, s] of failedStates)
    console.log(`  FAILED: ${key} — ${s.error || 'did not render'}`);
  for (const [key] of blankStates) console.log(`  BLANK: ${key} — painted nothing`);
  for (const [key, s] of consoleStates) console.log(`  CONSOLE: ${key} — ${s.consoleErrors[0]}`);
  for (const c of changed) console.log(`  changed (report only): ${c.key} — ${c.why}`);
  summary.push({
    viewport: vp,
    states: routes.length,
    hardFailures,
    failed: failedStates.length,
    blank: blankStates.length,
    consoleErrors: consoleStates.length,
    changed: changed.length,
    changedStates: changed,
    baseline: target,
  });
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- ${line}\n`);
}

await browser.close();
writeFileSync(
  join(OUT, 'summary.json'),
  JSON.stringify({ version, sha, generatedAt: new Date().toISOString(), summary }, null, 1)
);
// Hard failures gate. Grid drift is reported and never fails the run yet.
if (!writeBaseline && failures > 0) process.exitCode = 1;
