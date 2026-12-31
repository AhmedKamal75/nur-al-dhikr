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
import { getFileInfo } from 'prettier';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXTENSIONS = /\.(js|mjs|cjs|css|html|json|md)$/;
const CHUNK = 400;

const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
  .split('\n')
  .filter((path) => path && EXTENSIONS.test(path));

/**
 * (2026-12-31, the reviewer measured it) THE COUNT WAS NOT WHAT WAS CHECKED. `.prettierignore`
 * excludes 3021 of the files this script handed to prettier, and prettier SILENTLY SKIPS an ignored
 * file even when it is passed by name - so the green line "N tracked files are formatted" described
 * a third of N. Proven three ways on 807b75c7: a four-space-indented data/manifest.json still
 * printed "All matched files use Prettier code style!", the same for docs/BACKLOG.md, and the count
 * of listed files outside the ignored prefixes was 1242 against 4263 printed.
 *
 * The list is now filtered through PRETTIER'S OWN RESOLVER rather than a copy of the ignore rules,
 * because a copy is the same disagreement one layer down. What is counted here is what is checked.
 */
const checked = [];
for (const path of tracked) {
  const info = await getFileInfo(join(ROOT, path), { ignorePath: join(ROOT, '.prettierignore') });
  if (!info.ignored) checked.push(path);
}

if (checked.length === 0) {
  console.error('format-check: no tracked file survived the ignore rules; refusing to pass blind');
  process.exit(1);
}

let failed = 0;
for (let i = 0; i < checked.length; i += CHUNK) {
  const batch = checked.slice(i, i + CHUNK);
  try {
    execFileSync('npx', ['prettier', '--check', ...batch], { cwd: ROOT, stdio: 'inherit' });
  } catch {
    failed += 1;
  }
}

if (failed) {
  console.error(
    `format-check: ${failed} batch(es) of the ${checked.length} tracked files prettier checks are not formatted. Run \`npm run format\` on the files named above.`
  );
  process.exit(1);
}
console.log(
  `format-check: ${checked.length} tracked files are formatted (${tracked.length} tracked files match the extensions, ${tracked.length - checked.length} are in .prettierignore and are not checked by anyone)`
);
