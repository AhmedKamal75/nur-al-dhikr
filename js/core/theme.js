/**
 * theme.js
 * Applies the current settings (palette, shape, theme mode, font scale,
 * language direction, accessibility flags) to <html> as data-attributes and
 * CSS custom properties. CSS in variables.css reacts to these attributes —
 * this module never writes raw color values, only selects a palette id.
 */

import { ARABIC_TEXT_FONTS, PALETTES, QURAN_TEXT_FONTS, SHAPES } from './config.js';
import { isRTL, t } from './i18n.js';

let mediaQuery = null;

function resolveMode(mode) {
  if (mode === 'auto') {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  return mode;
}

/**
 * (v5.17.385) The surface colour a reader sees behind the browser chrome, as a
 * pure function of the settings - the same cascade variables.css applies, in the
 * same order: the palette's True Black room wins, then high contrast, then the
 * mode. Kept beside applyTheme rather than read from the DOM because the read was
 * the hang; tests/theme-bg-matches-css.test.js parses variables.css and fails the
 * build if these values and the CSS ever disagree.
 */
const THEME_BG = { light: '#f7f1e2', dark: '#141109', contrastLight: '#ffffff', black: '#000000' };

export function themeBg(settings, effectiveMode) {
  if (settings.palette === 'amoled') return THEME_BG.black;
  if (settings.highContrast) {
    return effectiveMode === 'dark' ? THEME_BG.black : THEME_BG.contrastLight;
  }
  return effectiveMode === 'dark' ? THEME_BG.dark : THEME_BG.light;
}

export function applyTheme(settings) {
  const root = document.documentElement;
  const resolvedMode = resolveMode(settings.themeMode);
  // (v5.2.75, UX-06) the True Black palette owns its surfaces: selecting
  // it forces dark mode (a pure-black room under light chrome would be
  // absurd, and the palette would stay undiscoverable otherwise).
  const effectiveMode = settings.palette === 'amoled' ? 'dark' : resolvedMode;

  root.setAttribute('data-theme', effectiveMode);
  root.setAttribute('data-palette', settings.palette);
  root.setAttribute('data-shape', settings.shape);
  root.setAttribute('data-reduce-motion', String(!!settings.reduceMotion));
  root.setAttribute('data-high-contrast', String(!!settings.highContrast));
  // (v5.2.59) reading-comfort flags ride the same attribute pipeline.
  // OS prefers-contrast / prefers-reduced-transparency need no JS: pure
  // CSS media queries in accessibility.css answer them live.
  root.setAttribute('data-dyslexia', String(!!settings.dyslexiaFriendly));
  root.setAttribute('data-roomy', String(!!settings.roomySpacing));
  // (v5.17.16) The Arabic reading-text typeface rides the same attribute
  // pipeline, and CSS keys the override off it. Guarded against the id set
  // here as well as in the sanitizer: theme.js runs on every state change, so
  // an unexpected value must degrade to the default rather than leave the
  // root element pointing at a family that does not exist.
  const arabicFontId = ARABIC_TEXT_FONTS.some((f) => f.id === settings.arabicFont)
    ? settings.arabicFont
    : 'amiri';
  root.setAttribute('data-arabic-font', arabicFontId);
  // The Qur'an reader's own row. Same guard, narrower set: a value outside
  // QURAN_TEXT_FONTS degrades to the default rather than leaving the reader on
  // a family nobody measured against the corpus.
  const quranFontId = QURAN_TEXT_FONTS.some((f) => f.id === settings.quranFont)
    ? settings.quranFont
    : 'amiri';
  root.setAttribute('data-quran-font', quranFontId);
  root.setAttribute('lang', settings.language);
  root.setAttribute('dir', isRTL(settings.language) ? 'rtl' : 'ltr');

  // (v4.3) the static index.html landmarks were English-only: the skip
  // link ("Skip to content") and the bottom-nav aria-label ("Primary")
  // both have dictionary keys that nothing ever applied — Arabic keyboard
  // and screen-reader users got English chrome on every launch.
  const skip = document.querySelector('.skip-link');
  if (skip) skip.textContent = t('common.skipToContent', settings.language);
  const nav = document.getElementById('bottomnav');
  if (nav) nav.setAttribute('aria-label', t('a11y.mainNav', settings.language));

  // (v5.17.317) the three programmatic file inputs are static English in
  // index.html, and their localization used to live at the END of a render
  // (renderer.js), so on a cold start in Arabic the document announced ar
  // while the hidden inputs still announced English. Measured on 2026-12-20:
  // lang=ar at 2.2s and the labels at 4.0s under load, and the
  // rendered-language sweep read the three English labels on a loaded runner.
  // They follow the language here, in the same call that sets it, so the
  // announcement can never lag the document it belongs to.
  const fileInputLabels = {
    'backup-file-input': 'settings.importBackup',
    'plan-file-input': 'settings.importPlan',
    'adhan-file-input': 'prayer.adhanImport',
  };
  for (const [id, key] of Object.entries(fileInputLabels)) {
    document.getElementById(id)?.setAttribute('aria-label', t(key, settings.language));
  }
  document
    .getElementById('file-imports')
    ?.setAttribute('aria-label', t('a11y.fileImports', settings.language));

  root.style.setProperty('--font-scale', settings.fontScale ?? 1);
  root.style.setProperty('--arabic-font-scale', settings.arabicFontScale ?? 1);

  const palette = PALETTES.find((p) => p.id === settings.palette) || PALETTES[0];
  const shape = SHAPES.find((s) => s.id === settings.shape) || SHAPES[1];
  root.style.setProperty('--color-primary-raw', palette.primary);
  root.style.setProperty('--color-accent-raw', palette.accent);
  root.style.setProperty('--radius-card', shape.radius);

  // Update the theme-color meta tag so mobile browser chrome matches the
  // surface. v4.0 hardcoded #FFFFFF/#0B0F0E here while index.html,
  // manifest.json and variables.css all said #faf9f5/#0c0f0d — the chrome
  // visibly jumped a shade on every launch and the install splash never
  // matched.
  //
  // (v5.17.385) THE COLOUR COMES FROM STATE, NOT FROM THE DOCUMENT. This used to
  // read `getComputedStyle(documentElement).getPropertyValue('--color-bg')`, and
  // a computed-style read flushes every pending style change in the document:
  // applyTheme runs on EVERY store notification (app/stateSub.js), so every tap,
  // page turn and keystroke restyled the whole page to learn one colour. The
  // value is a pure function of (mode, high contrast, palette) and the CSS that
  // decides it is variables.css; THEME_BG mirrors those declarations and
  // tests/theme-bg-matches-css.test.js reads the CSS and fails if they drift.
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', themeBg(settings, effectiveMode));
}

/** Watch the OS color-scheme preference so 'auto' mode stays live. */
export function watchSystemTheme(onChange) {
  if (!window.matchMedia) return () => {};
  mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const handler = () => onChange();
  mediaQuery.addEventListener
    ? mediaQuery.addEventListener('change', handler)
    : mediaQuery.addListener(handler);
  return () => {
    mediaQuery.removeEventListener
      ? mediaQuery.removeEventListener('change', handler)
      : mediaQuery.removeListener(handler);
  };
}
