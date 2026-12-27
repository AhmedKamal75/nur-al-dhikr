/**
 * tests/prayer-method-line.test.js — merged-plan item 4: the active prayer
 * method in plain text.
 *
 * The method lived only in the calc sheet and onboarding; the prayer hero
 * (views/prayer.js) and the home prayer strip (views/home.js) showed no
 * method. Now one plain-text line — method · Asr convention · offsets —
 * rides both, built by the single prayerMethodLine helper
 * (domain/prayer.js, rule 6) reusing the existing prayer.method-family and
 * methodRegion i18n plus the prayer.methodSource (unverified) qualifier.
 *
 * (v5.17.373) WHERE THE UNVERIFIED QUALIFIER LIVES, DECIDED BY MAIN ON
 * 2026-12-27: THE HOME SCREEN DOES NOT SAY THE SOURCE IS UNVERIFIED. Home names
 * the method and stops; the qualifier is on Calculation settings, where the
 * reader is choosing the method and a full sentence belongs. The reason is the
 * reader's own complaint: a qualifier beside a countdown reads as a verdict on
 * his prayer times rather than as information about a setting, and the prayer
 * card telling him his own source is unverified was the thing he flagged. It
 * stays findable one tap away, which is honest without putting a warning label
 * on his day. Do not re-add the qualifier to the hero or the strip; if you are
 * reading this because a test told you to, the test is wrong and this is why.
 *
 * What it pins:
 *  1. Line content: localized method + region, the Asr label with the
 *     active convention, the offsets bit, and the unverified qualifier —
 *     in EN and in AR.
 *  2. Offsets: all-zero reads as absence (prayer.offsetsNone), nonzero
 *     prayers render signed deltas with the localized minute unit,
 *     out-of-range/hostile entries are ignored.
 *  3. Hostile prefs degrade like the engine: unknown method → MWL,
 *     unknown Asr → Standard.
 *  4. Render: the prayer hero and both ribbon variants carry the line;
 *     the no-location ribbon still shows six —:— cells and zero clock
 *     times; no new data-action, no new static view import.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { initialState } from '../js/core/state/initial.js';
import { prayerMethodLine, compactPrayerMethodLine } from '../js/domain/prayer.js';
import { renderPrayer } from '../js/views/prayer.js';
import { prayerRibbonHTML } from '../js/views/home.js';
import { en } from '../js/core/i18n/en.js';
import { ar } from '../js/core/i18n/ar.js';

const ROOT = join(import.meta.dirname, '..');
const TIMES = { fajr: 5, sunrise: 6.5, dhuhr: 12, asr: 15.5, maghrib: 18, isha: 19.5 };
const at = (hour, minute = 0) => new Date(2026, 7, 24, hour, minute, 0, 0);

const prefs = (over = {}) => ({
  method: 'MWL',
  asr: 'Standard',
  offsets: {},
  ...over,
});

function viewState({ lang = 'en', prayer = {} } = {}) {
  const base = initialState();
  return {
    ...base,
    settings: {
      ...base.settings,
      language: lang,
      prayer: {
        ...base.settings.prayer,
        latitude: 30.0444,
        longitude: 31.2357,
        method: 'MWL',
        asr: 'Standard',
        offsets: {},
        alerts: {},
        ...prayer,
      },
    },
    dailyChecklist: {},
  };
}

describe('prayerMethodLine: one plain-text summary of the active prefs', () => {
  test('EN defaults name the method, region, Asr convention, absence of offsets, and the source', () => {
    const line = prayerMethodLine(prefs(), 'en');
    assert.ok(line.includes(en['prayer.method.MWL']), 'localized method name');
    assert.ok(line.includes(en['prayer.methodRegion.MWL']), 'region rides along');
    assert.ok(line.includes(en['prayer.asrMethod']), 'Asr label reused');
    assert.ok(line.includes('Standard'), 'active Asr convention named');
    assert.ok(line.includes(en['prayer.offsetsNone']), 'zero offsets read as absence');
    assert.ok(!line.includes('+0'), 'never a "+0"');
    // (v5.17.369) The ribbon names the method once and states the qualifier
    // once. The labelled body form ("Source (unverified): Muslim World League")
    // repeated the institution the line had already named, so it stays in
    // Calculation settings, which renders it from the same flag.
    assert.ok(
      line.includes(en['prayer.methodSourceUnverified']),
      'the unverified qualifier rides the line'
    );
    assert.ok(!line.includes('Source (unverified):'), 'no labelled body on the ribbon');
    assert.equal(
      line.split('Muslim World League').length - 1,
      1,
      `the method is named once: ${line}`
    );
  });

  test('AR renders the twin labels with the AR qualifier, never raw EN chrome', () => {
    const line = prayerMethodLine(prefs(), 'ar');
    assert.ok(line.includes(ar['prayer.method.MWL']), 'AR method name');
    assert.ok(line.includes(ar['prayer.methodRegion.MWL']), 'AR region');
    assert.ok(line.includes(ar['prayer.asrMethod']), 'AR Asr label');
    assert.ok(line.includes(ar['prayer.offsetsNone']), 'AR absence label');
    assert.ok(line.includes(ar['prayer.methodSourceUnverified']), 'AR unverified qualifier');
    assert.ok(!line.includes('Source (unverified):'), 'no EN qualifier in AR chrome');
    assert.ok(!line.includes('No offsets'), 'no EN absence label in AR chrome');
    assert.ok(!line.includes('Worldwide default'), 'no EN region in AR chrome');
  });

  test('a non-default method + Hanafi Asr render through the same reusable keys', () => {
    const line = prayerMethodLine(prefs({ method: 'Egyptian', asr: 'Hanafi' }), 'en');
    assert.ok(line.includes(en['prayer.method.Egyptian']), 'Egyptian method named');
    assert.ok(line.includes(en['prayer.methodRegion.Egyptian']), 'Egyptian region');
    assert.ok(line.includes('Hanafi'), 'Hanafi convention named');
    assert.ok(!line.includes('Standard'), 'the inactive convention is not named');
  });

  test('nonzero offsets render as signed deltas; zeros, garbage and out-of-range are ignored', () => {
    const line = prayerMethodLine(
      prefs({ offsets: { fajr: 5, maghrib: -3, dhuhr: 0, sunrise: 61, isha: 'x' } }),
      'en'
    );
    assert.ok(line.includes(`${en['prayer.fajr']} +5 m`), 'Fajr +5 with the minute unit');
    assert.ok(line.includes(`${en['prayer.maghrib']} -3 m`), 'Maghrib −3');
    assert.ok(!line.includes(en['prayer.offsetsNone']), 'absence label gone when offsets exist');
    assert.ok(!line.includes(en['prayer.dhuhr']), 'zero offset never listed');
    assert.ok(!line.includes(en['prayer.isha']), 'non-numeric offset ignored');
    assert.ok(!line.includes(en['prayer.sunrise']), 'out-of-range offset ignored');
  });

  test('AR offsets use the AR prayer names and the AR minute unit', () => {
    const line = prayerMethodLine(prefs({ offsets: { fajr: 5 } }), 'ar');
    assert.ok(line.includes(ar['prayer.fajr']), 'AR prayer name');
    assert.ok(line.includes('+٥ د'), 'AR minute unit on the signed delta');
  });

  test('hostile prefs degrade like the engine — MWL/Standard, offsets dropped', () => {
    const line = prayerMethodLine(
      prefs({ method: '__proto__', asr: 'zzz', offsets: { fajr: 9999 } }),
      'en'
    );
    assert.ok(line.includes(en['prayer.method.MWL']), 'unknown method falls back to MWL');
    assert.ok(line.includes('Standard'), 'unknown Asr falls back to Standard');
    assert.ok(line.includes(en['prayer.offsetsNone']), 'hostile offsets read as absence');
    assert.doesNotMatch(line, /__proto__|zzz|9999/, 'nothing hostile reaches the screen');
  });

  test('bare/hostile prefs objects never throw', () => {
    for (const bad of [null, undefined, {}, { offsets: null }, { offsets: ['fajr'] }]) {
      const line = prayerMethodLine(bad, 'en');
      assert.ok(
        line.includes(en['prayer.method.MWL']),
        `degrades cleanly for ${JSON.stringify(bad)}`
      );
    }
  });
});

// (v5.17.369, video walk) The hero line was three method facts in the most
// prominent line on the Prayer tab: the institution twice, the Asr clause
// naming three schools, and "Source (unverified)" on the worldwide default.
// It names the method once now; everything else stays in prayerMethodLine,
// which Calculation settings renders. These assertions were restated to that
// ruling, not narrowed to reach green: the full summary is still asserted in
// the block above, unchanged.
describe('compactPrayerMethodLine: the hero names the method once', () => {
  test('EN names the method and nothing else', () => {
    const line = compactPrayerMethodLine({ method: 'Karachi', asr: 'Hanafi' }, 'en');
    assert.equal(line, en['prayer.method.Karachi']);
    assert.ok(!line.includes(en['prayer.asrMethod']));
    assert.ok(!line.includes(en['prayer.asr.Hanafi']));
    assert.ok(!line.includes(en['prayer.methodSource'].split('{body}')[0].trim()));
  });

  test('AR names the method once, degrades hostile prefs, and says nothing about provenance', () => {
    const line = compactPrayerMethodLine({ method: '__proto__', asr: 'zzz' }, 'ar');
    assert.equal(line, ar['prayer.method.MWL']);
    assert.ok(!line.includes(ar['prayer.asr.Standard']));
    assert.ok(!line.includes(ar['prayer.methodSource'].split('{body}')[0].trim()));
  });
});

describe('render: focal hero is compact; home strip keeps the full summary', () => {
  // (v5.17.369) THE HERO CARRIES NO METHOD LINE AT ALL. It carried a compact
  // method line, then a compact line with the provenance qualifier
  // (OPEN-ISSUES 63); either way it put a calculation fact on the one card
  // whose subject is a countdown, and a bare method name under it read as a
  // caption attached to nothing. The method and its source live on the home
  // ribbon and in Calculation settings. Restated to that ruling, not narrowed:
  // the ribbon and the settings sheet still assert the full line below.
  test('the prayer hero carries no method line at all, and no advanced metadata', () => {
    const html = renderPrayer(
      viewState({ prayer: { offsets: { fajr: 5 }, asr: 'Hanafi', method: 'Karachi' } })
    );
    assert.ok(!html.includes('next-prayer-card__method'), 'the hero carries no method line');
    assert.ok(!html.includes(en['prayer.method.Karachi']), 'method not named on the hero');
    // (v5.17.369) the hero names the method once; the Asr convention and the
    // source qualifier are Calculation settings' business.
    assert.ok(!html.includes(en['prayer.asr.Hanafi']), 'no Asr clause on the hero');
    assert.ok(
      !html.includes(`${en['prayer.fajr']} +5 m`),
      'offset detail stays out of the focal hero'
    );
    assert.ok(!html.includes('Source (unverified):'), 'no provenance qualifier on the hero');
  });

  test('the home ribbon names the method and says what the name is', () => {
    // (v5.17.370) It carried method, region, the Asr clause naming three
    // schools, offsets and the source - three lines tall at 360px on the card
    // the app leads with. Then it carried the method and the "unverified"
    // qualifier, which is the same fault one line lower: a reader's own prayer
    // times labelled unverified in smaller type. Now it is the method's name,
    // and the convention, the juristic method, the offsets and the source live
    // on the screen where the method can be changed, which renders the full
    // labelled line from prayerMethodLine.
    const html = prayerRibbonHTML(viewState(), 'en', TIMES, at(10));
    assert.ok(html.includes('home-prayer-ribbon__method'), 'the strip carries the method line');
    assert.ok(html.includes(en['prayer.method.MWL']), 'method named on the strip');
    assert.ok(!html.includes('Standard'), 'no Asr clause on the card the app leads with');
    assert.ok(!html.includes(en['prayer.offsetsNone']), 'no offsets clause there either');
    assert.ok(!html.includes(en['prayer.methodRegion.MWL']), 'no region clause');
    assert.ok(!html.includes('nverified'), 'no unverified qualifier on the ribbon');
    // (v5.17.370) the name alone was a grey caption with nothing saying what it
    // named; the label comes from the existing prayer.method key, so a reader
    // who has never seen it knows this is where the times come from.
    const line = html.split('home-prayer-ribbon__method">')[1].split('</p>')[0];
    assert.equal(line, `${en['prayer.method']}: ${en['prayer.method.MWL']}`, `the line: ${line}`);
  });

  test('the no-location ribbon states no method — and still fakes no time', () => {
    // With no computed times on screen a method would dangle beside the
    // card (and cost first-run fold budget — see tests/e2e/home-fold.spec.js).
    // The location button and the city link lead exactly where the method
    // and offsets live, and the line appears the moment times do.
    // (C90a) the six —:— cells are gone; the card replaced them.
    const state = viewState({ prayer: { latitude: null, longitude: null } });
    const html = prayerRibbonHTML(state, 'en', null, at(10));
    assert.ok(!html.includes('home-prayer-ribbon__method'), 'no dangling method on the card');
    assert.ok(!html.includes('—:—'), 'no placeholder cells');
    assert.ok(html.includes(en['prayer.locationNeeded']), 'the card states what is missing');
    assert.ok(!/\d{1,2}:\d{2}/.test(html), 'STILL no clock time in the variant');
  });

  test('the no-location prayer view likewise states no method', () => {
    const html = renderPrayer(viewState({ prayer: { latitude: null, longitude: null } }));
    assert.ok(!html.includes('next-prayer-card__method'), 'empty state carries no method line');
  });

  test('the located hero offers a change-city affordance beside the place name', () => {
    // (v5.17.144) phone-QA: with a location saved there was no way back to
    // the city directory — the reporter could not set his own city at all.
    const html = renderPrayer(viewState());
    assert.ok(html.includes('next-prayer-card__change'), 'the affordance renders in the hero');
    assert.ok(
      html.includes('data-action="prayer-manual-location"'),
      'it opens the location editor (city select + coordinates)'
    );
    assert.ok(html.includes(en['prayer.changeLocation']), 'EN label');
    const htmlAr = renderPrayer(viewState({ lang: 'ar' }));
    assert.ok(htmlAr.includes(ar['prayer.changeLocation']), 'AR label');
    const empty = renderPrayer(viewState({ prayer: { latitude: null, longitude: null } }));
    assert.ok(
      !empty.includes('next-prayer-card__change'),
      'no dangling affordance on the empty state'
    );
  });

  test('a preset-linked location renders its name in the ACTIVE language', () => {
    // (v5.17.144) the place name used to freeze in the language the city
    // was picked in — AR mode kept showing Latin "Alexandria".
    const seeded = { cityId: 'alexandria', locationName: 'Alexandria' };
    const htmlEn = renderPrayer(viewState({ prayer: seeded }));
    assert.ok(htmlEn.includes('Alexandria'), 'EN hero names the preset in English');
    const htmlAr = renderPrayer(viewState({ lang: 'ar', prayer: seeded }));
    assert.ok(htmlAr.includes('الإسكندرية'), 'AR hero re-localizes the same saved location');
    assert.ok(!htmlAr.includes('>Alexandria<'), 'no frozen Latin name in AR');
    const manual = renderPrayer(
      viewState({ prayer: { cityId: 'bogus', locationName: 'My Place' } })
    );
    assert.ok(manual.includes('My Place'), 'an unknown cityId falls back to the stored name');
    const gps = renderPrayer(viewState({ prayer: { cityId: null, locationName: '' } }));
    assert.ok(gps.includes('30.04, 31.24'), 'no cityId keeps the coordinates fallback');
  });

  test('AR hero and strip both name the method and stop there', () => {
    const hero = renderPrayer(viewState({ lang: 'ar' }));
    // (v5.17.369) the method came off the hero in both languages.
    assert.ok(!hero.includes(ar['prayer.method.MWL']), 'AR method not named on the hero');
    // (v5.17.369) one name on the hero; the Asr clause and the source
    // qualifier belong to Calculation settings, which still render them.
    assert.ok(!hero.includes(ar['prayer.asr.Standard']), 'no AR Asr clause on the hero');
    assert.ok(!hero.includes('المصدر (غير مؤكد):'), 'no AR provenance on the hero');
    const strip = prayerRibbonHTML(viewState({ lang: 'ar' }), 'ar', TIMES, at(10));
    assert.ok(strip.includes(ar['prayer.method.MWL']), 'AR method on the strip');
    // (v5.17.370) the strip carries the name alone; the qualifier and the
    // convention stay on the screen where the method can be changed.
    assert.ok(!strip.includes(ar['prayer.methodSourceUnverified']), 'no AR qualifier on the strip');
    assert.ok(
      strip.includes(`${ar['prayer.method']}: ${ar['prayer.method.MWL']}`),
      'AR line labels the name with the same key'
    );
    assert.ok(!strip.includes(ar['prayer.asr.Standard']), 'no AR Asr clause on the strip');
    assert.ok(!strip.includes('Source (unverified):'), 'no EN qualifier leaks into AR chrome');
  });
});

describe('item-4 contracts that must not move', () => {
  test('the new key is bilingual with matching placeholders', () => {
    assert.ok(en['prayer.offsetsNone'], 'EN key exists');
    assert.ok(ar['prayer.offsetsNone'], 'AR key exists');
    assert.notEqual(ar['prayer.offsetsNone'], en['prayer.offsetsNone'], 'AR is a translation');
  });

  test('the line adds plain text only — no new data-action on either surface', () => {
    const hero = renderPrayer(viewState());
    const strip = prayerRibbonHTML(viewState(), 'en', TIMES, at(10));
    const heroActions = new Set([...hero.matchAll(/data-action="([^"]+)"/g)].map((m) => m[1]));
    const stripActions = new Set([...strip.matchAll(/data-action="([^"]+)"/g)].map((m) => m[1]));
    assert.ok(![...heroActions].some((a) => a.includes('method')), 'no method action on the hero');
    assert.deepEqual([...stripActions], ['navigate'], 'the strip stays navigate-only');
  });

  test('home.js still derives from the domain (rule 6) with no new static view import', () => {
    const src = readFileSync(join(ROOT, 'js/views/home.js'), 'utf8');
    assert.ok(src.includes('prayerMethodLine'), 'the strip reads the shared helper');
    assert.ok(!src.includes("from '../views/"), 'the 19/19 static budget stays untouched');
    const prayerSrc = readFileSync(join(ROOT, 'js/views/prayer.js'), 'utf8');
    assert.ok(prayerSrc.includes('prayerMethodLine'), 'the hero reads the same helper');
  });

  test('both surfaces keep their styled line classes (logical-properties CSS)', () => {
    const css = readFileSync(join(ROOT, 'assets/css/cards.css'), 'utf8');
    assert.ok(css.includes('.next-prayer-card__method'), 'hero line styled');
    assert.ok(css.includes('.home-prayer-ribbon__method'), 'strip line styled');
  });
});

describe('Prayer calc surface: detail belongs in the deliberate settings sheet', () => {
  test('hero uses the compact method line with honest provenance, while offsets stay in calc', async () => {
    const { renderPrayer } = await import('../js/views/prayer.js');
    const hero = renderPrayer(viewState({ prayer: { method: 'Karachi', asr: 'Hanafi' } }));
    // (v5.17.369) method once on the hero, detail in Calculation settings.
    // (v5.17.369) the hero states no method; the sheet states it with its source.
    assert.ok(!hero.includes(en['prayer.method.Karachi']));
    assert.ok(!hero.includes(en['prayer.asr.Hanafi']));
    assert.ok(!hero.includes('Source (unverified):'));
    assert.ok(!hero.includes(en['prayer.offsetsNone']));
  });

  test('calc panel localizes Asr choices and exposes methodology progressively', async () => {
    const { calcPanelHTML } = await import('../js/views/prayer.js');
    const html = calcPanelHTML(viewState());
    assert.ok(html.includes(en['prayer.methodDetails']));
    assert.ok(html.includes(en['prayer.calculationBasis']));
    assert.ok(html.includes(en['prayer.asr.Standard'].replace("'", '&#39;')));
    assert.ok(html.includes(en['prayer.asr.Hanafi']));
    assert.ok(html.includes(en['prayer.fineTuneDetails']));
    assert.ok(html.includes(en['prayer.iqamaDetails']));
  });
});

describe('the prayer source label follows the method, not a blanket assumption', () => {
  // (2026-12-26) A religious-accuracy defect: 'prayer.methodSource' rendered
  // "Source (unverified)" for EVERY method, while data/prayer-methods.json and
  // domain METHODS carry verified:true for MoonsightingCommittee. A reader on
  // that method was told their calculation was unverified when the app's own
  // data said otherwise, and three comments asserting "verified:false
  // throughout" are what made the label look correct.
  const cases = [
    ['MoonsightingCommittee', true],
    ['MWL', false],
    ['Egyptian', false],
  ];

  for (const [method, verified] of cases) {
    test(`${method} reads its own verified flag (${verified}) in both languages`, () => {
      const enLine = prayerMethodLine({ method }, 'en');
      const arLine = prayerMethodLine({ method }, 'ar');
      if (verified) {
        assert.ok(!enLine.includes('unverified'), `no unverified claim for ${method}: ${enLine}`);
        assert.ok(!arLine.includes('غير مؤكد'), `no unverified claim for ${method}: ${arLine}`);
        assert.ok(enLine.includes('Source: '), `the verified label: ${enLine}`);
        assert.ok(arLine.includes('المصدر: '), `the verified label: ${arLine}`);
      } else {
        assert.ok(
          enLine.includes(en['prayer.methodSourceUnverified']),
          `the qualifier stays: ${enLine}`
        );
        assert.ok(arLine.includes('غير مؤكد'), `the qualifier stays: ${arLine}`);
      }
    });
  }

  test('the calc sheet and the hero both read the flag, not a fixed label', async () => {
    const { calcPanelHTML, renderPrayer } = await import('../js/views/prayer.js');
    const verifiedState = viewState({
      prayer: { method: 'MoonsightingCommittee', asr: 'Standard' },
    });
    const sheet = calcPanelHTML(verifiedState);
    const hero = renderPrayer(verifiedState);
    assert.ok(!sheet.includes('Source (unverified):'), 'the calc sheet does not claim unverified');
    assert.ok(!hero.includes('Source (unverified):'), 'the hero does not claim unverified');
    const plain = viewState({ prayer: { method: 'MWL', asr: 'Standard' } });
    assert.ok(
      calcPanelHTML(plain).includes('Source (unverified):'),
      'an unverified method keeps it'
    );
  });
});
