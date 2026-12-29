/**
 * tests/e2e/_language.js — the rendered-language probe the sweep shares.
 *
 * One copy, in one module, for the same reason `_geometry.js` exists: a probe
 * that lives inside a single spec gets called from a single spec. The
 * bilingual sweep measures Arabic layout and this one measures Arabic words,
 * and both are rules that are cheap to run only while they live in one place.
 *
 * WHAT IS A DEFECT. In the Arabic interface, a rendered string is the app
 * writing Arabic. Latin letters inside it, or Latin digits where the reader
 * expects Arabic-Indic ones, mean the app wrote that string in the wrong
 * language. The hadith section names sat on a screen for months this way and
 * no gate could see them, because a count with no key is invisible to a
 * key-parity test and a title attribute is invisible to a body-text sweep.
 *
 * WHAT IS NOT. The allow-list below, and only the allow-list. Every entry
 * carries its reason beside it: an entry without a reason is a place to put
 * things you did not want to fix.
 *
 * ENFORCING. It shipped in report mode for the first releases, measured 1018
 * findings on 37 routes, and they were triaged before the verdict was turned
 * on: counts converted, two key leaks fixed, the allow-list widened where the
 * Latin was right, and the dates named as a temporary exemption with C84 as
 * their clearer. What is left finding-free is the exemption alone.
 *
 * Report mode is still one flag away, and the measurement is identical either
 * way — only the verdict differs:
 *
 *     LANGUAGE_ENFORCE=0 npx playwright test rendered-language --project=chromium
 */

export const ENFORCING = process.env.LANGUAGE_ENFORCE !== '0';

/** Latin letters and Latin digits, the two scripts the assertion owns. */
const LETTER_RUN = /[A-Za-z]{3,}/g;
const DIGIT_RUN = /[0-9]+/g;

/**
 * The allow-list: three patterns and one literal list, rather than a growing
 * set of strings. Each pattern is anchored to a shape, so a new instance of
 * the shape needs no edit here and a new *kind* of Latin does.
 */
export const ALLOW = [
  {
    // (B170) Named for the shape it matches, not for the idea: a bare
    // dot-separated version ("5.17.313") is a build key with no Arabic form,
    // and it is a different shape from the `v`-prefixed one below. Two rules
    // called `version` meant the allow-list test checked only the first and
    // reported the second as missing — the instrument's own test caught it.
    name: 'version-bare',
    // (B170, 2026-12-20) VERSIONS ONLY. This entry used to be named
    // `reference` and read /\b\d{1,3}[:.]\d{1,3}(?:\.\d{1,3})?\b/g, which
    // strips any `d:dd` or `d.d` shape before the digit check runs. That
    // swallowed every clock in the app — the prayer page's "5:20", the
    // Ramadan iftar time, the qibla countdown — so no time on any route had
    // ever been visible to this sweep, and a measurement with a decimal point
    // ("12.4 MB") was never checked either. It was written to let an ayah
    // reference (2:255) and a hadith number (2855.2) stay Latin, which is a
    // real policy; what it cost was every clock and every decimal in the
    // product, silently, for the life of the rule. A bare `d:dd` is a time,
    // not a reference, and a single decimal is a measurement, not a key.
    // Only the version shape stays: three or more dot-separated numbers is a
    // version, and Latin digits there are correct in both languages.
    pattern: /\b\d+(?:\.\d+){2,}\b/g,
  },
  {
    name: 'timezone',
    // (v5.17.318) An IANA zone id ("Africa/Cairo", "America/New_York") is a
    // key: the reader matches it against the zone their own device shows, and
    // it has no Arabic form. The prayer card and its clock-difference note
    // print the same id, and both are correct to.
    pattern: /\b[A-Z][A-Za-z]+\/[A-Z][A-Za-z_+-]+\b/g,
  },
  {
    name: 'url',
    // A reader who wants to check the provenance needs the Latin form.
    pattern: /(?:[a-z][a-z0-9+.-]*:\/\/\S*|www\.\S*|\b[a-z0-9-]+\.(?:com|org|net|io|dev)\b)/gi,
  },
  {
    name: 'range',
    // A citation range the reader matches against the printed page: «تحفة
    // الأطفال 35-41». Short parts on both sides and no digit or hyphen
    // touching the match, so an ISO date (2026-12-19) is not swallowed and
    // called a citation — a date is on the never-allowed list and stays a
    // finding.
    pattern: /(?<![\d-])\d{1,3}[\u2013-]\d{1,3}(?![\d-])(?!\s*(?:من|of)\s)/g,
  },
  {
    name: 'version',
    // A version is a key: v5.17.312 identifies the build and has no Arabic.
    pattern: /\bv\d+(?:\.(?:\d+|x))*\b/gi,
  },
  {
    name: 'keyboard-shortcut',
    // A key name is what is printed on the keyboard. «Ctrl+K» translated into
    // Arabic would tell the reader to press something their machine does not
    // have. This is why it is its own category rather than folded into
    // version strings: the reason is different, and the next reader needs the
    // real one.
    pattern: /\b(?:Ctrl|Alt|Shift|Cmd|Meta|Option)\+[A-Z0-9]\b|\b(?:Enter|Esc|Space|Tab)\b/g,
  },
  {
    name: 'filename',
    // A backup file, a CSV export, a shared PDF: a file name, not a sentence.
    pattern: /\b(?:[\w-]+\/)*[\w-]+\.(?:json|csv|txt|zip|pdf|html|mp3|md)\b|\.ics\b/gi,
  },
];

/** Literal proper nouns and licence names, each with the reason it is here. */
export const ALLOW_LITERALS = [
  { text: 'Nūr al-Dhikr', reason: 'the app’s own name, exempt as a proper noun (§i18n)' },
  { text: 'CC0', reason: 'a licence identifier the reader may want to look up' },
  { text: 'Unlicense', reason: 'a licence identifier the reader may want to look up' },
  { text: 'Arabic101', reason: 'an organisation’s own name, printed in Latin by its owner' },
  { text: 'HTML', reason: 'a technology’s own name' },
  { text: 'CSS', reason: 'a technology’s own name' },
  { text: 'JavaScript', reason: 'a technology’s own name' },
  { text: 'hadith-api', reason: 'a dataset’s own name, cited in the provenance' },
  {
    text: 'Quranic Arabic Corpus',
    reason:
      'the corpus’s own name, printed in Latin by its owner, cited beside its Arabic name in the About provenance line (about.quranCorpus). Same shape as Arabic101 and hadith-api: a proper noun the reader may want to look up, and translating it would make it unlookupable.',
  },
  {
    text: 'تذكير زكاة الفطر (28 رمضان)',
    reason:
      'static Arabic copy in js/core/i18n/ar.js carries a Latin day number. This is a translation edit, not a formatting one: the string is a sentence with a date inside it, so the fix belongs in the copy and clears when the reminder text is re-translated. Listed by its exact text rather than by selector so the exemption cannot swallow the toggle row it sits in.',
  },
  {
    text: 'بدل 2026-12-20',
    reason:
      'the release note for v5.17.316 quotes the old ISO form beside the new written-out one, which is the whole point of the sentence: a before/after pair. The quoted before cannot be Arabicised without deleting the contrast. Masked as the phrase rather than as the bare date so the allowance cannot cover an ISO date that appears in a note for any other reason. Clears at v5.17.320: the generator keeps five releases, so 5.17.316 is the sixth once three more ship after it and this note stops being generated. At that point the mask matches nothing and can be deleted; a stale literal is harmless, which is why this one can expire on its own.',
  },
  {
    text: '«Import Backup»',
    reason:
      'the release note for v5.17.317 quotes the English label a screen reader used to read on an Arabic page, and the sentence is a before/after pair: the quoted before cannot be Arabicised without deleting the contrast it exists for. Masked as the quoted phrase rather than as the bare word, so the allowance cannot cover an English label appearing in a note for any other reason. Clears at v5.17.321: the generator keeps five releases, so 5.17.317 is the sixth once three more ship after it. At that point the mask matches nothing and can be deleted; a stale literal is harmless, which is why this one can expire on its own.',
  },
  {
    text: 'يُطلق مرة صباح 28 رمضان من كل عام.',
    reason:
      'the same reminder’s supporting line, same cause and same clearer: a Latin day number inside static Arabic copy.',
  },
  {
    text: 'QUL',
    reason:
      'the Quranic Universal Library’s own name, printed in Latin by its owner and cited in the Sources row for the Madinah mushaf’s page and line division. Same shape as Arabic101 and hadith-api: a proper noun the reader may want to look up, and transliterating it would make it unlookupable.',
  },
  {
    text: 'Tanzil',
    reason:
      'a translation provider’s own name, cited in the Sources row for the Urdu, French and Turkish translations. Same shape as QUL: a proper noun the reader may want to look up.',
  },
  {
    text: 'quranenc',
    reason:
      'a translation provider’s own name, cited beside Tanzil in the same Sources row. Printed in Latin by its owner.',
  },
  {
    text: 'Kais Dukes et al.',
    reason:
      'the authors of the Quranic Arabic Corpus, cited as a citation in the Sources row for the grammar and morphology. A citation names its authors as they published them.',
  },
  {
    text: 'cpfair/quran-tajweed',
    reason:
      'a repository’s own name, cited as the source of the tajweed rules in the Sources row. A repository name is a locator: the reader can search it and an Arabicised form would not resolve.',
  },
  {
    text: 'Amiri Quran',
    reason:
      'a typeface’s own family name, printed in Latin in the Sources row for the fonts. Listed separately from Amiri because the longer name is the one that appears in the row.',
  },
  {
    text: 'Regular',
    reason:
      'a font weight’s own name, printed in Latin beside the family in the Sources row: “Amiri (Regular وBold وAmiri Quran)”. A weight name is not a translated word - the face calls itself Regular in every language, and inventing an Arabic word for it would name a weight the font does not have.',
  },
  {
    text: 'Bold',
    reason: 'the other weight name in the same Sources row, for the same reason.',
  },
  {
    text: 'Amiri',
    reason:
      'a typeface’s own name, printed in Latin in the Sources row for the fonts, as Scheherazade New already is.',
  },
  {
    text: 'SIL OFL 1.1',
    reason: 'a licence identifier the reader may want to look up, like CC0 and Unlicense above.',
  },
  {
    text: 'CC BY 4.0',
    reason:
      'a licence identifier the reader may want to look up, like CC0 and Unlicense above. The version is part of the identifier.',
  },
  {
    text: 'CC BY 3.0',
    reason: 'the same licence identifier at the version Tanzil publishes under.',
  },
  {
    text: 'Scheherazade New',
    reason:
      'a typeface’s own name, printed in Latin in the Arabic release note for v5.17.344. Transliterating it would hand the reader a word they cannot search for and a name the licence file does not use, which is the same rule already applied to the licence identifiers and to the prayer-method names (MWL, FCNA) in the country notes. Masked as the full name rather than as the bare word, so it cannot cover a different Latin word appearing in a note. It clears when that release note drops out of the five the What’s new generator keeps, at which point the mask matches nothing and can be deleted; a stale literal is harmless, which is why it can expire on its own.',
  },
];

/**
 * Reciter names, built from the corpus rather than typed out: the styleguide's
 * transliteration exception names them explicitly, and a hand-kept list of 300
 * names is a list that goes stale the next time a reciter is added. Longest
 * first, so "Abdullah Ali Jabir" is stripped before "Abdullah" leaves the rest
 * of the name behind as a finding.
 */
export function editionLiterals(editions) {
  const seen = new Set();
  const out = [];
  for (const e of editions) {
    for (const text of [e.native, e.author]) {
      const t = (text || '').trim();
      if (!t || seen.has(t)) continue;
      seen.add(t);
      out.push({
        text: t,
        reason: 'a translation edition’s own name or its translator — proper nouns (§i18n)',
      });
    }
  }
  return out.sort((a, b) => b.text.length - a.text.length);
}

export function reciterLiterals(reciters) {
  const seen = new Set();
  const out = [];
  for (const r of reciters) {
    const name = (r.nameEn || '').trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push({
      text: name,
      reason: 'reciter name — the transliteration exception the styleguide names (§i18n)',
    });
  }
  return out.sort((a, b) => b.text.length - a.text.length);
}

/**
 * Allowed by category, matched by where they are rather than by shape. These
 * are not exemptions: the Latin is right here, and the reason is written
 * beside each one.
 */
// (C84) Some entries here protect a state the sweep never renders: a row behind a
// closed disclosure, a panel behind a toggle. Those entries are still correct and
// still needed, because the alternative is a red the moment a fixture opens the
// lid, but they are not exercised by the run. So "0 findings, 0 exempted" is not
// evidence that the state behind them was checked, and each such entry says so in
// its own reason rather than relying on this note.
export const ALLOW_SELECTORS = [
  {
    selector: '.mushaf-sura-cartouche',
    reason:
      'the composed surah-name cartouche in the printed page\u2019s band. Its text content is the chapter number, zero-padded, which the surah-name face composes into the name itself through its liga feature - the reader never sees a digit, because the span only becomes visible once that face is confirmed and the digits are what the face consumes. When the face is not confirmed the span stays hidden and the plain name in the same cell is what shows, so there is no state where a Latin digit reaches the reader from here.',
  },
  {
    selector: '.hadith-narrator-row .disclosure__def',
    reason:
      'the narrator\u2019s name, which the dataset carries only in transliteration (\u2018Aisha, Said bin Jubair, Abu Hurayrah). The Arabic name is a corpus change, not a formatter, and it is with the owner; when the data lands this mask goes in the same release that adds the names. Masked at the row rather than the panel, so the hadith reference beside it stays a finding under its own rule.',
  },
  {
    selector: '.ayah-card__translation',
    reason:
      'the reader\u2019s chosen translation edition, rendered verse by verse. It is corpus content with no Arabic in the data: an English translation on an Arabic page is the edition the reader picked, not chrome that failed to translate. The selector is the element that holds the edition and nothing else, so the mask blinds the sweep to exactly the thing it should not read.',
  },
  {
    selector:
      '.ayah-card__badge, .quran-reader__eyebrow, .quran-reader__meta, .hadith-card__number, .hadith-reference-row .disclosure__def',
    reason:
      'a reference number: the ayah number, the surah number, the verse window and the hadith number. The app\u2019s own policy is that the work\u2019s numbering stays Latin in the reader in both languages (js/views/quran.js:409 says so in the render that produces it), for the same reason the two citation selectors below do \u2014 it is a number the reader matches against a printed page or the mushaf, not a count the app formatted.',
  },
  {
    selector: '.source-list li, .source-list',
    reason:
      'a provenance entry: it cites works and hadith numbers the reader matches elsewhere, which are keys and stay Latin.',
  },
  {
    selector: '.taj-course__rule-src, .taj-course__session-src, .taj-course__spread-src',
    reason:
      'a citation: a matn line or chapter number the reader matches against the printed page. The work’s own numbering stays Latin for the same reason an ayah reference does.',
  },
  {
    selector: '.statistics-details[data-gap-telemetry] .ranked-row__value',
    reason:
      'the device-measurement values (p95 41 ms, p50 32 ms · max 42 ms) are developer diagnostics wearing Latin metric names and a Latin unit. The split on that screen is the principle: the number a reader can act on is in Arabic («٤٢ عيّنةً»), the diagnostic is not. Converting the digits while leaving "p95" and "ms" Latin would make a mixed string that reads worse than either choice. NOTE: the sweep renders this row CLOSED, so this entry protects the opened state without being exercised by the run: "77 exempted, 0 findings" is not evidence that the opened state was checked.',
  },
  {
    selector: '.drill__translation',
    reason:
      'a verse translation the reader turned on — the allow-list’s “content the reader asked for in another language”. The Arabic verse is rendered beside it; this is not a verse missing its Arabic. NOTE: the sweep walks a fresh profile with translation off, so it does not render this state either; the entry protects the reader who turns it on without being exercised by the run.',
  },
];

/**
 * Named temporary exemptions: Latin that is real, known, and not this
 * release's to fix. Each names what clears it. An exemption with a named
 * clearer is debt; one without is a hiding place.
 */
export const EXEMPTIONS = [
  // (v5.17.316, C84) Empty on purpose. Every entry here named the dates batch
  // as its clearer, and the dates batch has shipped, so the surfaces are back
  // under the rule: if one of them still renders Latin digits, that is a
  // finding now, not an exemption. A new entry needs a reason and a clearer in
  // the same breath - one without either is indistinguishable from a miss.
];

/**
 * The probe. Runs inside the page; self-contained, because Playwright
 * serialises it to source and anything it needs must arrive as an argument.
 */
export function languageProbe(opts) {
  const allow = opts.allow;
  const literals = opts.literals;
  const exemptions = opts.exemptions;
  const allowSelectors = opts.allowSelectors || [];
  const letterRun = new RegExp(opts.letterRun);
  const digitRun = new RegExp(opts.digitRun);

  const strip = (s) => {
    let out = s;
    // source and flags travel separately: concatenating them builds a pattern
    // whose tail is the flag letters, which silently stops matching.
    for (const rule of allow) out = out.replace(new RegExp(rule.source, rule.flags), ' ');
    for (const lit of literals) out = out.split(lit.text).join(' ');
    return out;
  };

  const visible = (el) => {
    if (!el) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };

  const where = (el) => {
    const parts = [];
    let n = el;
    for (let i = 0; i < 4 && n && n.nodeType === 1; i++) {
      let s = n.tagName.toLowerCase();
      if (n.id) s += '#' + n.id;
      else if (typeof n.className === 'string' && n.className.trim())
        s += '.' + n.className.trim().split(/\s+/).slice(0, 2).join('.');
      parts.unshift(s);
      n = n.parentElement;
    }
    return parts.join(' > ');
  };

  const exemptFor = (el) => {
    for (const ex of exemptions) if (el.closest(ex.selector)) return ex;
    return null;
  };

  /**
   * A bare number that IS a navigation target is a key, not a count: the
   * reader clicks it to go somewhere, and the number is what they would have
   * to match against the destination. Decided by structure, not by a list of
   * numbers: the number must appear in the destination the element navigates
   * to. A number with no destination behind it — "0/5", "0 / 6236" — is a
   * count, which is what this sweep exists to catch.
   */
  const isNavigationKey = (el, raw) => {
    const text = raw.trim();
    if (!/^\d{1,4}$/.test(text)) return false;
    const target = el.closest('a[href], button, [role="button"], [data-route], [data-href]');
    if (!target) return false;
    const haystack = [target.getAttribute('href') || ''];
    for (const attr of target.getAttributeNames()) {
      if (attr !== 'href') haystack.push(target.getAttribute(attr) || '');
    }
    return haystack.some((v) => new RegExp('(^|[^0-9])' + text + '([^0-9]|$)').test(v));
  };

  const found = [];
  const exempted = [];

  const consider = (kind, el, raw) => {
    if (kind === 'text' && isNavigationKey(el, raw)) return;
    for (const a of allowSelectors) if (el.closest(a.selector)) return;
    const rest = strip(raw);
    const letters = rest.match(letterRun) || [];
    const digits = rest.match(digitRun) || [];
    if (!letters.length && !digits.length) return;
    const record = {
      kind,
      where: where(el),
      text: raw.trim().replace(/\s+/g, ' ').slice(0, 120),
      latin: [...letters, ...digits].join(', '),
    };
    const ex = exemptFor(el);
    if (ex) exempted.push({ ...record, exemption: ex.selector, clearsWhen: ex.clearsWhen });
    else found.push(record);
  };

  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const el = node.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    consider('text', el, node.nodeValue || '');
  }

  // A form control's value and placeholder are machine-facing: the reader
  // types digits and the app parses them, so the field shows what the keyboard
  // produced. aria-valuenow, min and max are the same kind of thing on a
  // range or a progress element.
  const isFormValue = (el, attr) => {
    const tag = el.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') {
      return attr === 'placeholder' || attr === 'value';
    }
    return attr === 'aria-valuenow' || attr === 'min' || attr === 'max';
  };

  for (const el of document.querySelectorAll('[title], [aria-label], [alt], [placeholder]')) {
    if (!visible(el)) continue;
    for (const attr of ['title', 'aria-label', 'alt', 'placeholder']) {
      if (isFormValue(el, attr)) continue;
      const v = el.getAttribute(attr);
      if (v) consider(attr, el, v);
    }
  }

  return { findings: found, exempted };
}

/** One line per finding, for the runner log. */
export function formatFindings(findings) {
  return findings
    .map((f) => `  ${f.kind.padEnd(11)} ${f.where}\n    “${f.text}”  →  ${f.latin}`)
    .join('\n');
}

/**
 * The verdict. Report mode always passes and prints; enforcing mode fails on
 * any non-exempt finding. Exempted findings never fail, and are printed
 * separately so the debt stays visible instead of silently tolerated.
 */
export function verdict(findings, { route, lang }) {
  if (!findings.length) return { ok: true, message: '' };
  const message =
    `rendered-language: ${findings.length} finding(s) on ${route} in ${lang}\n` +
    formatFindings(findings);
  return { ok: !ENFORCING, message };
}
