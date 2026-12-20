/**
 * i18n.js
 * UI chrome translation dictionary (not content — content items are already localized).
 * Usage: import { t } from './i18n.js'; t('nav.home', state.settings.language)
 */

import { escapeHTML } from './utils.js';

import { en } from './i18n/en.js';
import { ar } from './i18n/ar.js';

// (v4.2) the dictionary moved to i18n/en.js + i18n/ar.js — this module is
// now just the loader + the t()/isRTL() helpers every module already
// imports. Both languages load synchronously: t() must never await, and a
// language switch re-renders in place with zero flash of the wrong language.
const dict = { en, ar };

/**
 * Translate a key for a given language, with optional {placeholder} interpolation.
 *
 * (v4.2) interpolated vars are HTML-escaped here, at the boundary: call sites
 * pass counts and names today, but `roots.empty` interpolates the raw search
 * query — a reflected XSS when the query contains markup. Escaping centrally
 * also fixes the silent `$&`/`$1` replacement-pattern bug: the function form
 * of replace() returns the literal string. Dictionary values themselves stay
 * untouched (translations may legitimately contain quotes/apostrophes).
 */
export function t(key, lang = 'en', vars = null) {
  const table = dict[lang] || dict.en;
  let str = table[key] ?? dict.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), () => escapeHTML(String(v ?? '')));
    }
  }
  return str;
}

/**
 * (C84) The locale for a formatted DATE.
 *
 * Arabic asks for Arabic-Indic digits explicitly. Bare 'ar' leaves the
 * numbering system to the platform's ICU data, and that has been Latin on some
 * builds: a date is not the place to discover which one the browser picked.
 * The Latin side keeps whatever English locale the call site already used,
 * because en-US and en-GB order the day and month differently and that is the
 * caller's business, not this helper's.
 */
export const dateLocale = (lang, latin = 'en-US') => (lang === 'ar' ? 'ar-u-nu-arab' : latin);

export function availableLanguages() {
  return Object.keys(dict);
}

/**
 * (v5.2.0) Native label for a language code, for the Settings switcher.
 * New languages add one entry here (and in docs/ADD-LANGUAGE.md) — the
 * switcher, t() fallback and parity gate all key off this registry.
 */
export const LANGUAGE_LABELS = Object.freeze({ en: 'English', ar: 'العربية' });

export function languageLabel(code) {
  return LANGUAGE_LABELS[code] || code;
}

export function isRTL(lang) {
  return lang === 'ar';
}
