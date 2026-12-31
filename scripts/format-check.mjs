#!/usr/bin/env node
/**
 * scripts/format-check.mjs — prettier, over exactly the files git tracks.
 *
 * (2026-12-31, Main) THE GATE'S TWO HALVES JUDGED DIFFERENT TREES. Preflight looked at
 * `git ls-files`; the format piece ran prettier over a glob, so it also looked at files git does
 * not track. They only differ after an interrupted run - which is exactly when someone is running
 * the gate. Proven end to end: a `verify:all` killed at 115 seconds left tests/.tmp-fast-leg-broken.js
 * behind (release-fast-leg.test.js removes it in a `finally` a killed process never reaches), and
 * the next run stopped at "verify: format FAILED" naming that file, advising `--write`, which would
 * have committed the mess instead of deleting it. The committed bytes were identical to a green run.
 *
 * The fix is here rather than in .prettierignore: adding `tests/.tmp*` would hide that instance and
 * leave the disagreement, and the next tool with a glob would reintroduce it. Everything verify:all
 * judges is now the same tree, and the tree is what git tracks.
 *
 * The glob form stays available as `npm run format:check:glob` for anyone who wants it; this is what
 * the gate and the by-hand command both run.
 */
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXTENSIONS = /\.(js|mjs|cjs|css|html|json|md)$/;
const CHUNK = 400;

const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
  .split('\n')
  .filter((path) => path && EXTENSIONS.test(path));

if (tracked.length === 0) {
  console.error('format-check: git ls-files returned no formattable files; refusing to pass blind');
  process.exit(1);
}

let failed = 0;
for (let i = 0; i < tracked.length; i += CHUNK) {
  const batch = tracked.slice(i, i + CHUNK);
  try {
    execFileSync('npx', ['prettier', '--check', ...batch], { cwd: ROOT, stdio: 'inherit' });
  } catch {
    failed += 1;
  }
}

if (failed) {
  console.error(
    `format-check: ${failed} batch(es) of ${tracked.length} tracked files are not formatted. Run \`npx prettier --write\` on the files named above.`
  );
  process.exit(1);
}
console.log(`format-check: ${tracked.length} tracked files are formatted`);
