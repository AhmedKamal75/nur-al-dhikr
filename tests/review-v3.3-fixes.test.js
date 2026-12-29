/**
 * tests/review-v3.3-fixes.test.js
 * Regression tests for the v3.3.0 adversarial-review fixes (see
 * REVIEW-v3.3.0.md): settings sanitization, zakat symbol escaping,
 * router malformed-hash resilience, and the service-worker precache
 * completeness check that guards the offline-install promise.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, readdirSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

import { sanitizeSettings, sanitizeMushafPrefs, DEFAULT_SETTINGS } from '../js/core/config.js';
import { formatAmount } from '../js/domain/zakat.js';
import { safeDecode } from '../js/core/router.js';
import { renderSettings } from '../js/views/settings.js';
import { initialState } from '../js/core/state/initial.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/* ------------------------------------------------------------------ */
/* sanitizeSettings — hostile payloads (review B1/B4/B5)               */
/* ------------------------------------------------------------------ */

test('sanitizeSettings neutralizes a crafted mushafPrefs XSS payload', () => {
  const hostile = sanitizeSettings({
    mushafPrefs: {
      fontScale: '1" onmouseover="window.__xss=1;//',
      lineSpacing: '"><img src=x onerror=alert(1)>',
    },
  });
  // Numeric slots coerce to clamped numbers — never strings.
  assert.equal(typeof hostile.mushafPrefs.fontScale, 'number');
  assert.equal(typeof hostile.mushafPrefs.lineSpacing, 'number');
  assert.ok(!String(hostile.mushafPrefs.fontScale).includes('onmouseover'));
  assert.ok(!String(hostile.mushafPrefs.lineSpacing).includes('<img'));
});

test('sanitizeSettings deep-merges defaults so partial payloads keep features on', () => {
  const restored = sanitizeSettings({ mushafPrefs: { font: 'amiri' } });
  assert.equal(
    restored.mushafPrefs.wordByWordStudy,
    true,
    'missing keys must fall back to defaults'
  );
  assert.equal(restored.mushafPrefs.font, 'amiri');
  assert.equal(restored.mushafPrefs.paper, DEFAULT_SETTINGS.mushafPrefs.paper);
  // Nested prayer/audio objects also survive a partial payload.
  assert.equal(restored.prayer.method, DEFAULT_SETTINGS.prayer.method);
  assert.equal(restored.audio.rate, DEFAULT_SETTINGS.audio.rate);
});

test('sanitizeSettings clamps numeric settings into their slider ranges', () => {
  const s = sanitizeSettings({ fontScale: 99, arabicFontScale: 'not-a-number', dailyGoal: -5 });
  // 2.0, not the old 1.4: WCAG 1.4.4 asks for 200% text resizing, and a
  // slider that stops at 140% pushes a low-vision reader to browser zoom.
  assert.ok(s.fontScale <= 2 && s.fontScale >= 0.85);
  assert.equal(s.fontScale, 2, 'a hostile 99 clamps to the new ceiling, not past it');
  assert.equal(s.arabicFontScale, DEFAULT_SETTINGS.arabicFontScale);
  assert.equal(s.dailyGoal, 1);
});

test('the in-app type scale can actually reach WCAG 200%', () => {
  // The gap the audit called out: the CEILING was fine, the SLIDER was not.
  const at200 = sanitizeSettings({ fontScale: 2 });
  assert.equal(at200.fontScale, 2, 'sanitizer keeps 200%');
  const base = initialState();
  const settings = renderSettings({ ...base, settings: { ...base.settings, fontScale: 2 } });
  const slider = (settings.match(/<input[^>]*data-bind="fontScale"[^>]*>/) || [''])[0];
  assert.match(slider, /max="2"/, 'the slider offers 200% in-app, so nobody needs browser zoom');
  assert.match(slider, /value="2"/, 'and the chosen scale is reflected back');
});

test('sanitizeSettings validates enum-ish fields', () => {
  const s = sanitizeSettings({
    language: 'fr',
    themeMode: 'neon',
    palette: 'hotpink',
    shape: 'wavy',
  });
  assert.equal(s.language, 'en');
  assert.equal(s.themeMode, DEFAULT_SETTINGS.themeMode);
  assert.equal(s.palette, DEFAULT_SETTINGS.palette);
  assert.equal(s.shape, DEFAULT_SETTINGS.shape);
});

test('sanitizeSettings survives null/undefined/garbage input wholesale', () => {
  for (const garbage of [null, undefined, 42, 'string', [], [{ a: 1 }]]) {
    const s = sanitizeSettings(garbage);
    assert.deepEqual(Object.keys(s).sort(), Object.keys(DEFAULT_SETTINGS).sort());
    assert.equal(s.mushafPrefs.wordByWordStudy, true);
  }
});

test('sanitizeMushafPrefs accepts valid values unchanged', () => {
  const p = sanitizeMushafPrefs({
    font: 'amiri',
    paper: 'sepia',
    fontScale: 1.2,
    lineSpacing: 1.1,
    pageFlipAnimation: false,
    wordByWordStudy: false,
    wordUnderline: true,
    defaultTafsir: 'jalalayn',
    translationPanel: true,
    spread: false,
  });
  // v3.5.0 added tajweedColoring (default false) to the mushaf prefs —
  // the merged sanitizer keeps that key with a safe boolean default.
  // v3.7 adds bismillahStyle (enum, default 'auto') to the sanitized prefs shape.
  // v4.4 adds translationPanel (boolean, default false) — the translation
  // tray under the Mushaf page.
  // v4.5 adds spread (boolean, default true) — the two-page facing layout
  // on wide viewports — and widens fontScale's clamp to 0.6–2.2 so the
  // pinch-zoom/ctrl+wheel gestures share the slider's range.
  // v5.9.0 adds autoFit (boolean, default true) — fullscreen auto-fill
  // vs manual zoom.
  // v5.10.0 adds tajweedUnderlines (boolean, default true) — the
  // per-family tajweed underline cue toggle.
  // v5.17.377 adds kashida (boolean, default true) — the print's own
  // justification, which spends a line's slack on the joins rather than on
  // the spaces. A stored choice is kept; the shape gains the key.
  assert.deepEqual(p, {
    font: 'amiri',
    paper: 'sepia',
    fontScale: 1.2,
    lineSpacing: 1.1,
    pageFlipAnimation: false,
    wordByWordStudy: false,
    wordUnderline: true,
    tajweedColoring: false,
    tajweedUnderlines: true,
    bismillahStyle: 'auto',
    defaultTafsir: 'jalalayn',
    translationPanel: true,
    spread: false,
    autoFit: true,
    kashida: true,
  });
});

test('sanitizeMushafPrefs clamps the v4.5 zoom range and defaults spread on', () => {
  const p = sanitizeMushafPrefs({
    fontScale: 9,
    spread: 'yes',
  });
  assert.equal(p.fontScale, 2.2);
  assert.equal(p.spread, true);
  const low = sanitizeMushafPrefs({ fontScale: 0 });
  assert.equal(low.fontScale, 0.6);
});

test('(v5.9.0) autoFit defaults true, keeps false, drops hostile', () => {
  assert.equal(sanitizeMushafPrefs({}).autoFit, true);
  assert.equal(sanitizeMushafPrefs({ autoFit: false }).autoFit, false);
  assert.equal(sanitizeMushafPrefs({ autoFit: 'yes' }).autoFit, true);
  assert.equal(DEFAULT_SETTINGS.mushafPrefs.autoFit, true);
});

test('sanitizeMushafPrefs rejects hostile values for the v3.7 fields', () => {
  const p = sanitizeMushafPrefs({
    bismillahStyle: '"><script>alert(1)</script>',
  });
  assert.equal(p.bismillahStyle, 'auto');
  assert.equal('tajweedInspector' in p, false);
});

/* ------------------------------------------------------------------ */
/* formatAmount — currency symbol escaping (review B2)                 */
/* ------------------------------------------------------------------ */

test('formatAmount escapes a hostile currency symbol', () => {
  const out = formatAmount(100, 'USD"><img src=x onerror=alert(1)>');
  assert.ok(!out.includes('<img'));
  assert.ok(out.includes('&lt;img'));
  assert.ok(out.startsWith('100'));
});

test('formatAmount keeps normal symbols and plain numbers working', () => {
  assert.equal(formatAmount(6800, 'USD'), '6,800 USD');
  assert.equal(formatAmount(12.5, '€'), '12.50 €');
  assert.equal(formatAmount(1000), '1,000');
});

/* ------------------------------------------------------------------ */
/* router.safeDecode — malformed deep links (review B3)                */
/* ------------------------------------------------------------------ */

test('safeDecode returns raw text for malformed percent sequences', () => {
  assert.equal(safeDecode('%C3'), '%C3');
  assert.equal(safeDecode('%E0%A4%A'), '%E0%A4%A');
  assert.equal(safeDecode('%'), '%');
});

test('safeDecode still decodes valid sequences', () => {
  assert.equal(safeDecode('morning%20adhkar'), 'morning adhkar');
  assert.equal(safeDecode('%D9%85'), 'م');
});

/* ------------------------------------------------------------------ */
/* Service-worker precache completeness (review A4)                    */
/* ------------------------------------------------------------------ */

test('every ES module imported by the app is in the SW precache list', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const match = sw.match(/const APP_SHELL = \[(.*?)\];/s);
  assert.ok(match, 'APP_SHELL list must exist in sw.js');
  const precache = new Set([...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]));

  // Walk the local import graph starting from js/app.js.
  const imported = new Set();
  const queue = ['js/app.js'];
  const seen = new Set(queue);
  while (queue.length) {
    const file = queue.pop();
    let src;
    try {
      src = readFileSync(join(ROOT, file), 'utf8');
    } catch {
      continue; // non-existent file: other tests cover data integrity
    }
    for (const m of src.matchAll(/from\s+'(\.[^']+)'/g)) {
      const dep = normalize(join(dirname(file), m[1])).replace(/\\/g, '/');
      imported.add(dep);
      if (!seen.has(dep)) {
        seen.add(dep);
        queue.push(dep);
      }
    }
  }

  const missing = [...imported].filter((f) => !precache.has(f));
  assert.deepEqual(
    missing,
    [],
    `These modules are imported but NOT precached — a first-visit offline install would fail to boot: ${missing.join(', ')}`
  );
});

/* ------------------------------------------------------------------ */
/* v5.10.2 — full-tree precache gate: the import-graph walk above only */
/* sees static from-edges from js/app.js, so a lazy view's own static  */
/* imports (and dynamic handler chunks) slipped through —              */
/* domain/ambient.js + domain/tajweedLessons.js shipped unprecached    */
/* and would 404 on first offline use. Every file under js/ must be    */
/* listed, full stop.                                                  */
/* ------------------------------------------------------------------ */

function allJsFiles(dir, out = []) {
  for (const f of readdirSync(join(ROOT, dir))) {
    const p = join(dir, f);
    if (statSync(join(ROOT, p)).isDirectory()) allJsFiles(p, out);
    else if (f.endsWith('.js')) out.push(p.replace(/\\/g, '/'));
  }
  return out;
}

test('every js module in the tree is precached (no lazy-only gaps)', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const match = sw.match(/const APP_SHELL = \[(.*?)\];/s);
  assert.ok(match, 'APP_SHELL list must exist in sw.js');
  const precache = new Set([...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]));
  // Standalone render partials are unit-tested directly but are not runtime
  // entrypoints. The import-graph gate above is the actual offline boot
  // guarantee; only keep such files out of this full-tree inventory when they
  // are deliberately excluded from runtime reachability.
  const nonRuntimePartials = new Set(['js/views/onboardingPanel.js']);
  const missing = allJsFiles('js').filter((f) => !precache.has(f) && !nonRuntimePartials.has(f));
  assert.deepEqual(
    missing,
    [],
    `runtime js modules missing from APP_SHELL — they would 404 offline: ${missing.join(', ')}`
  );
});

/* ------------------------------------------------------------------ */
/* v4.1 — precache disk-existence gate                                */
/* ------------------------------------------------------------------ */

test('every APP_SHELL entry exists on disk (no phantom precache paths)', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const match = sw.match(/const APP_SHELL = \[(.*?)\];/s);
  assert.ok(match, 'APP_SHELL list must exist in sw.js');
  const entries = [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);

  // cache.addAll() is all-or-nothing: ONE phantom path rejects the whole
  // precache, the install handler swallows it, and the "offline-first" app
  // silently ships with an empty shell cache. (v4.0 shipped exactly two
  // phantom audioStore paths; this gate exists so that class of defect
  // can never ship again.)
  const missing = entries.filter((e) => {
    try {
      statSync(join(ROOT, e));
      return false;
    } catch {
      return true;
    }
  });
  assert.deepEqual(
    missing,
    [],
    `These APP_SHELL entries do not exist on disk — addAll() would reject and the offline shell would silently fail to install: ${missing.join(', ')}`
  );
});
