/**
 * tests/speech-voice.test.js — (v5.17.193, C25) Listen honesty + the
 * spoken-voice and speed preference.
 *
 * THE DEFECTS THIS PINS
 *
 *  1. Silent language switch: with no Arabic voice installed, Listen read
 *     the transliteration without ever saying so. A reader who cannot read
 *     Arabic heard Latin letters and had no way to know why.
 *  2. (B60) Premature verdict: `getVoices()` is empty on several browsers
 *     until the async `voiceschanged` event. The old pickVoice() read that
 *     empty list as "no Arabic voice" and fell back to transliteration on
 *     devices that had one — the wrong answer, decided too early.
 *  3. No choice: the voice and the 0.85 speed were hard-coded. A person
 *     with a preferred reciter-style voice, or who reads faster, had no
 *     control at all.
 *
 * What is pinned here:
 *  1. B60 — a pending decision, then the Arabic voice once the list lands;
 *  2. an honest, announced fallback once the list IS loaded and empty;
 *  3. the saved voice wins while it is installed, and a voice uninstalled
 *     since the pick falls back to the first Arabic voice, not to silence;
 *  4. the chosen speed is used, junk falls back to the default, and both
 *     preferences are read at USE time (a change needs no re-sync);
 *  5. the bounded wait: a device whose list never arrives still answers;
 *  6. the Settings row and its sheet render the honest states (checking /
 *     no Arabic voice / named voice) and never offer a preview that would
 *     misrepresent the control;
 *  7. wiring: the sheet's handlers are registered, the preview arbitrates
 *     through claimSpeaker, every Listen path reports its mode, the
 *     snapshot is ephemeral, and every string ships EN + AR.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import * as speech from '../js/services/speech.js';
import { buildVoicePick } from '../js/app/handlers/speech.js';
import { renderSettings, SETTINGS_GROUPS, SETTINGS_SECTIONS } from '../js/views/settings.js';
import { sanitizeSettings, SETTINGS_SECTION_SLUGS } from '../js/core/config.js';
import { initialState, PERSISTED_KEYS } from '../js/core/state/initial.js';
import { en as EN_STRINGS } from '../js/core/i18n/en.js';
import { ar as AR_STRINGS } from '../js/core/i18n/ar.js';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

const ITEM = {
  id: 'item-1',
  arabic: 'سُبْحَانَ اللهِ',
  transliteration: 'Subhan Allah',
};

const AR1 = { name: 'Arabic One', lang: 'ar-SA', voiceURI: 'ar-1' };
const AR2 = { name: 'Arabic Two', lang: 'ar-EG', voiceURI: 'ar-2' };
const EN1 = { name: 'English', lang: 'en-US', voiceURI: 'en-1' };

/* A deterministic window.speechSynthesis stand-in whose voice list the test
 * controls — including the "empty until the event fires" case that B60 is. */
function stubSpeech(voices = []) {
  let list = [...voices];
  const log = [];
  let current = null;
  const synth = {
    speaking: false,
    paused: false,
    onvoiceschanged: null,
    getVoices: () => list,
    speak(u) {
      log.push(u);
      current = u;
      synth.speaking = true;
    },
    cancel() {
      synth.speaking = false;
    },
    pause() {},
    resume() {},
  };
  const prevWindow = globalThis.window;
  const prevUtterance = globalThis.SpeechSynthesisUtterance;
  globalThis.window = { speechSynthesis: synth };
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text;
      this.onend = null;
      this.onerror = null;
      this.voice = null;
      this.lang = '';
      this.rate = 1;
    }
  };
  return {
    log,
    synth,
    get current() {
      return current;
    },
    setVoices(next) {
      list = [...next];
    },
    fireVoicesChanged() {
      if (typeof synth.onvoiceschanged === 'function') synth.onvoiceschanged();
    },
    restore() {
      if (prevWindow === undefined) delete globalThis.window;
      else globalThis.window = prevWindow;
      if (prevUtterance === undefined) delete globalThis.SpeechSynthesisUtterance;
      else globalThis.SpeechSynthesisUtterance = prevUtterance;
    },
  };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

function freshSpeech(prefs = { voiceURI: '', rate: 0.85 }) {
  speech.resetSpeechForTests();
  speech.configureSpeech(() => prefs);
}

/* ------------------------------------------------------------------ */
/* B60: never decide "no Arabic voice" before the list loads           */
/* ------------------------------------------------------------------ */

test('B60: an unloaded voice list is PENDING, not "no Arabic voice"', async () => {
  freshSpeech();
  speech.setVoiceWaitMs(1000);
  const stub = stubSpeech([]);
  try {
    speech.warmVoices();
    const modes = [];
    const mode = speech.speakItem(ITEM, { onMode: (m) => modes.push(m) });
    assert.equal(mode, 'pending', 'an empty list before load is not a verdict');
    assert.equal(stub.log.length, 0, 'nothing is spoken on a guess');
    assert.deepEqual(modes, [], 'no mode is reported before the decision');

    // The platform delivers its list a beat later — the event, not a poll.
    stub.setVoices([AR1, EN1]);
    stub.fireVoicesChanged();
    await tick();

    assert.deepEqual(modes, ['arabic'], 'the Arabic voice is used once it lands');
    assert.equal(stub.log.length, 1);
    assert.equal(stub.log[0].text, ITEM.arabic);
    assert.equal(stub.log[0].voice.voiceURI, 'ar-1');
    assert.equal(stub.log[0].lang, 'ar-SA');
  } finally {
    stub.restore();
  }
});

test('B60: a loaded list with no Arabic voice IS a verdict — and it is said out loud', async () => {
  freshSpeech();
  const stub = stubSpeech([EN1]);
  try {
    const modes = [];
    const mode = speech.speakItem(ITEM, { onMode: (m) => modes.push(m) });
    assert.equal(mode, 'transliteration');
    assert.deepEqual(modes, ['transliteration'], 'the fallback is reported');
    assert.equal(stub.log[0].text, ITEM.transliteration);
    assert.equal(stub.log[0].lang, 'en-US');
    assert.equal(stub.log[0].voice, null, 'no Arabic voice is borrowed for Latin text');
  } finally {
    stub.restore();
  }
});

test('B60: a device whose list never arrives still gets an answer (bounded wait)', async () => {
  freshSpeech();
  speech.setVoiceWaitMs(10);
  const stub = stubSpeech([]);
  try {
    const modes = [];
    const mode = speech.speakItem(ITEM, { onMode: (m) => modes.push(m) });
    assert.equal(mode, 'pending');
    await new Promise((r) => setTimeout(r, 40));
    assert.deepEqual(modes, ['transliteration'], 'the wait ends in an honest fallback');
    assert.equal(stub.log[0].text, ITEM.transliteration);

    // The wait is over: a second tap answers immediately instead of waiting
    // again — the timeout taught the service the list is not coming.
    const second = speech.speakItem(ITEM, { onMode: () => {} });
    assert.equal(second, 'transliteration');
  } finally {
    stub.restore();
  }
});

test('B60: a list that never arrives still re-renders the Settings row', async () => {
  // The other half of the defect: without this the row sat on "checking
  // installed voices" forever on a device with no voice list at all.
  freshSpeech();
  speech.setVoiceWaitMs(10);
  const stub = stubSpeech([]);
  try {
    let notified = 0;
    speech.warmVoices(() => {
      notified += 1;
    });
    assert.equal(speech.voicesState().ready, false, 'not ready at boot');
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(speech.voicesState().ready, true, 'the deadline ends the wait');
    assert.ok(notified >= 2, 'boot notice + the deadline notice (the row re-renders)');
    assert.equal(speech.voicesState().arabic, 0, 'and it is honestly empty');
  } finally {
    stub.restore();
  }
});

/* ------------------------------------------------------------------ */
/* The saved voice: validated against the LIVE list at use time        */
/* ------------------------------------------------------------------ */

test('the saved voice is used while it is installed', () => {
  freshSpeech({ voiceURI: 'ar-2', rate: 0.85 });
  const stub = stubSpeech([AR1, AR2]);
  try {
    const mode = speech.speakItem(ITEM, {});
    assert.equal(mode, 'arabic');
    assert.equal(stub.log[0].voice.voiceURI, 'ar-2', 'the person’s pick wins');
  } finally {
    stub.restore();
  }
});

test('a saved voice that is gone falls back to the first Arabic voice, never to silence', () => {
  freshSpeech({ voiceURI: 'uninstalled-voice', rate: 0.85 });
  const stub = stubSpeech([AR1, AR2]);
  try {
    const mode = speech.speakItem(ITEM, {});
    assert.equal(mode, 'arabic');
    assert.equal(stub.log[0].voice.voiceURI, 'ar-1');
  } finally {
    stub.restore();
  }
});

test('resolveArabicVoice validates at use time (a list that changes between calls)', () => {
  freshSpeech({ voiceURI: 'ar-2', rate: 0.85 });
  const stub = stubSpeech([AR1, AR2]);
  try {
    assert.equal(speech.resolveArabicVoice().voiceURI, 'ar-2');
    stub.setVoices([AR1]);
    assert.equal(speech.resolveArabicVoice().voiceURI, 'ar-1', 'live list, not a cached pick');
    stub.setVoices([EN1]);
    assert.equal(speech.resolveArabicVoice(), null);
  } finally {
    stub.restore();
  }
});

/* ------------------------------------------------------------------ */
/* Speed                                                               */
/* ------------------------------------------------------------------ */

test('the chosen speed is used, junk falls back to the default, and it is read at use time', () => {
  const prefs = { voiceURI: '', rate: 1.15 };
  speech.resetSpeechForTests();
  speech.configureSpeech(() => prefs);
  const stub = stubSpeech([AR1]);
  try {
    speech.speakItem(ITEM, {});
    assert.equal(stub.log[0].rate, 1.15);

    prefs.rate = 0.75;
    speech.speakItem(ITEM, {});
    assert.equal(stub.log[1].rate, 0.75, 'a change needs no re-sync');

    prefs.rate = 0.4; // not a rung
    speech.speakItem(ITEM, {});
    assert.equal(stub.log[2].rate, 0.85, 'a junk rate lands on the default');
  } finally {
    stub.restore();
  }
});

/* ------------------------------------------------------------------ */
/* Preview                                                             */
/* ------------------------------------------------------------------ */

test('preview speaks the existing in-app dhikr in the chosen voice', () => {
  freshSpeech({ voiceURI: '', rate: 1 });
  const stub = stubSpeech([AR1]);
  try {
    const modes = [];
    const mode = speech.speakPreview({ onMode: (m) => modes.push(m) });
    assert.equal(mode, 'arabic');
    assert.deepEqual(modes, ['arabic']);
    assert.equal(stub.log[0].text, speech.SPEECH_PREVIEW_TEXT);
    assert.equal(stub.log[0].rate, 1);
  } finally {
    stub.restore();
  }
});

test('preview without an Arabic voice says so instead of reading nothing', () => {
  freshSpeech();
  const stub = stubSpeech([EN1]);
  try {
    const modes = [];
    const mode = speech.speakPreview({ onMode: (m) => modes.push(m) });
    assert.equal(mode, 'transliteration');
    assert.deepEqual(modes, ['transliteration']);
    assert.equal(stub.log.length, 0, 'an empty transliteration is not spoken as a preview');
  } finally {
    stub.restore();
  }
});

/* ------------------------------------------------------------------ */
/* The Settings row and its sheet                                      */
/* ------------------------------------------------------------------ */

function settingsState(over = {}, lang = 'en') {
  const st = initialState();
  st.activeView = 'settings';
  st.activeParams = {};
  st.settings.language = lang;
  Object.assign(st.settings, over.settings || {});
  if (over.speechVoices) st.speechVoices = over.speechVoices;
  return st;
}

test('the Spoken voice section exists, sits in the audio group, and is ONE row', () => {
  const ids = SETTINGS_SECTIONS.map((s) => s.id);
  assert.ok(ids.includes('settings-sec-voice'), 'the section is registered');
  const audio = SETTINGS_GROUPS.find((g) => g.id === 'settings-group-audio');
  assert.ok(audio.sections.includes('settings-sec-voice'), 'shelved with audio & recitation');
  assert.ok(SETTINGS_SECTION_SLUGS.has('voice'), 'the deep-link slug is allowlisted');
  assert.equal(sanitizeSettings({ settingsSection: 'voice' }).settingsSection, 'voice');

  const html = renderSettings(settingsState({ speechVoices: { ready: true, all: 2, arabic: 1 } }));
  const section = html.slice(html.indexOf('id="settings-sec-voice"'));
  const body = section.slice(0, section.indexOf('</details>'));
  const rows = body.match(/data-action="speech-voice-open"/g) || [];
  assert.equal(rows.length, 1, 'exactly one row opens the sheet');
  assert.ok(!body.includes('data-action="speech-rate-pick"'), 'no rate chips in the page itself');
});

test('the row is honest about the device in all three states', () => {
  const live = stubSpeech([AR1]);
  try {
    speech.warmVoices();
    const checking = renderSettings(
      settingsState({ speechVoices: { ready: false, all: 0, arabic: 0 } })
    );
    assert.ok(checking.includes('Checking installed voices'), 'EN checking state');
    assert.ok(
      renderSettings(
        settingsState({ speechVoices: { ready: false, all: 0, arabic: 0 } }, 'ar')
      ).includes('جارٍ التحقق'),
      'AR checking state'
    );

    const none = renderSettings(
      settingsState({ speechVoices: { ready: true, all: 1, arabic: 0 } })
    );
    assert.ok(none.includes('No Arabic voice installed'), 'EN no-voice state');
    // The explanation lives in the sheet only: with the sheet open over
    // Settings the paragraph used to render twice (planner nit, C25).
    assert.ok(!none.includes('reads the transliteration instead'), 'no duplicated paragraph');

    // A browser with no speech synthesis at all is its own honest state.
    const unsupported = renderSettings(
      settingsState({ speechVoices: { supported: false, ready: true, all: 0, arabic: 0 } })
    );
    assert.ok(
      unsupported.includes(EN_STRINGS['hadith.speechUnsupported']),
      'unsupported says speech is not available here'
    );
    assert.ok(!unsupported.includes('No Arabic voice installed'), 'and not "install a voice"');

    const named = renderSettings(
      settingsState({
        settings: { voiceURI: 'ar-1', voiceRate: 1 },
        speechVoices: { ready: true, all: 1, arabic: 1 },
      })
    );
    assert.ok(named.includes('Arabic One'), 'the chosen voice is named');
    assert.ok(named.includes('1×'), 'the speed is shown on the same row');
  } finally {
    live.restore();
  }
});

test('the sheet lists the live Arabic voices, the four speeds, and a preview', () => {
  freshSpeech();
  const stub = stubSpeech([AR1, AR2, EN1]);
  try {
    speech.warmVoices();
    const html = buildVoicePick(settingsState({ settings: { voiceRate: 0.85 } }));
    assert.ok(html.includes('id="modal-title-voice"'), 'sheet title target');
    assert.ok(html.includes('Arabic One') && html.includes('Arabic Two'), 'both Arabic voices');
    assert.ok(!html.includes('English'), 'non-Arabic voices are not offered');
    for (const r of [0.75, 0.85, 1, 1.15]) {
      assert.ok(html.includes(`data-action="speech-rate-pick" data-value="${r}"`), `rung ${r}`);
    }
    assert.ok(html.includes('data-action="speech-preview"'), 'preview offered');
    assert.ok(html.includes('chip--active'), 'the saved speed is marked');
  } finally {
    stub.restore();
  }
});

test('the sheet does not offer a preview it cannot deliver', () => {
  freshSpeech();
  const withEnglish = stubSpeech([EN1]);
  try {
    speech.warmVoices();
    const none = buildVoicePick(
      settingsState({ speechVoices: { ready: true, all: 1, arabic: 0 } })
    );
    assert.ok(none.includes('data-voice-state="none"'), 'the honest empty state');
    assert.ok(!none.includes('data-action="speech-preview"'), 'no preview with nothing to preview');
  } finally {
    withEnglish.restore();
  }
  speech.resetSpeechForTests();
  const loading = stubSpeech([]);
  try {
    const checking = buildVoicePick(
      settingsState({ speechVoices: { ready: false, all: 0, arabic: 0 } })
    );
    assert.ok(checking.includes('data-voice-state="checking"'), 'checking, not a verdict');
    assert.ok(!checking.includes('data-action="speech-preview"'));
  } finally {
    loading.restore();
  }
});

/* ------------------------------------------------------------------ */
/* The open sheet follows the snapshot (planner HOLD, C25 #1)           */
/* ------------------------------------------------------------------ */

test('a snapshot change re-renders the sheet, and the sheet is a pure function of it', () => {
  freshSpeech();
  const stub = stubSpeech([]);
  try {
    // Open state: the list has not arrived yet, so the sheet says so.
    const before = buildVoicePick(
      settingsState({ speechVoices: { supported: true, ready: false, all: 0, arabic: 0 } })
    );
    assert.ok(before.includes('data-voice-state="checking"'), 'checking while the list loads');

    // The platform delivers the list: boot dispatches the snapshot, and the
    // sheet's subscription re-renders it from the SAME builder.
    stub.setVoices([AR1]);
    speech.warmVoices();
    const after = buildVoicePick(
      settingsState({ speechVoices: { supported: true, ready: true, all: 1, arabic: 1 } })
    );
    assert.ok(after.includes('Arabic One'), 'the voices appear');
    assert.ok(!after.includes('data-voice-state="checking"'));

    // Wiring pin: the module subscribes to the store and re-opens the sheet
    // when the snapshot changes (the page re-render cannot touch a modal).
    const src = read('js/app/handlers/speech.js');
    assert.match(src, /store\.subscribe\(/, 'the sheet watches the snapshot');
    assert.match(src, /onDispose: stopWatching/, 'and stops watching when it closes');
  } finally {
    stub.restore();
  }
});

test('no speechSynthesis at all: honest row, honest sheet, and boot still dispatches', () => {
  const sheet = buildVoicePick(
    settingsState({ speechVoices: { supported: false, ready: true, all: 0, arabic: 0 } })
  );
  assert.ok(sheet.includes('data-voice-state="unsupported"'), 'unsupported state');
  assert.ok(!sheet.includes('data-action="speech-preview"'), 'no preview offered');
  assert.ok(!sheet.includes('speech-rate-pick'), 'no speed chips when there is no engine');

  const boot = read('js/app/boot.js');
  const dispatchAt = boot.indexOf('actions.setSpeechVoices(speech.voicesState())');
  const warmAt = boot.indexOf('speech.warmVoices(');
  assert.ok(dispatchAt !== -1, 'boot dispatches the snapshot once');
  assert.ok(dispatchAt < warmAt, 'before warmVoices, which returns early when unsupported');

  // And the Listen tap must not light a button that can never clear.
  const items = read('js/app/handlers/items.js');
  const toggleAt = items.indexOf("'toggle-speech': (ds) => {");
  const guardAt = items.indexOf('if (!speech.isSupported())', toggleAt);
  const speakAt = items.indexOf('speech.speakItem(', toggleAt);
  assert.ok(guardAt !== -1 && guardAt < speakAt, 'the tap checks support before it speaks');
});

/* ------------------------------------------------------------------ */
/* A notice must match what actually happens (planner HOLD, C25 #3)     */
/* ------------------------------------------------------------------ */

test('no transliteration means nothing is read in the default voice', () => {
  freshSpeech();
  const stub = stubSpeech([EN1]);
  try {
    const modes = [];
    // A hadith: Arabic text, no transliteration line at all.
    const mode = speech.speakItem(
      { id: 'hadith-x', arabic: 'حديث', english: '' },
      { fallbackText: '', onMode: (m) => modes.push(m) }
    );
    assert.equal(mode, 'transliteration');
    assert.deepEqual(modes, ['transliteration']);
    assert.equal(stub.log.length, 0, 'Arabic is never pronounced by an English voice');
  } finally {
    stub.restore();
  }
});

test('the hadith reader passes the empty fallback and its own notice', () => {
  const items = read('js/app/handlers/items.js');
  const hadithAt = items.indexOf("'hadith-speak': (ds) => {");
  const block = items.slice(hadithAt, items.indexOf("'hadith-recovery-more'", hadithAt));
  assert.match(block, /fallbackText: ''/, 'nothing honest to read in the default voice');
  assert.match(block, /speech\.noArabicVoice/, 'and the notice says that, not "transliteration"');
});

/* ------------------------------------------------------------------ */
/* Wiring + strings                                                    */
/* ------------------------------------------------------------------ */

test('the sheet handlers are registered and the preview arbitrates the speaker', () => {
  const events = read('js/app/events.js');
  assert.match(events, /from '\.\/handlers\/speech\.js'/);
  assert.match(events, /\.\.\.speechClick/);
  const src = read('js/app/handlers/speech.js');
  for (const action of [
    'speech-voice-open',
    'speech-voice-pick',
    'speech-rate-pick',
    'speech-preview',
  ]) {
    assert.ok(src.includes(`'${action}'`), `handler ${action}`);
  }
  assert.match(src, /claimSpeaker\('speech'\)/, 'the preview takes the speaker like any TTS');
});

test('every Listen path reports its mode, so the fallback is never silent', () => {
  for (const f of ['js/app/handlers/items.js', 'js/app/handlers/quran.js', 'js/app/listenAll.js']) {
    assert.match(read(f), /onMode:/, `${f} passes onMode`);
  }
  assert.match(
    read('js/app/listenAll.js'),
    /warnedFallback/,
    'one notice per session, not per item'
  );
});

test('boot wires the prefs reader and the voice-list snapshot', () => {
  const boot = read('js/app/boot.js');
  assert.match(boot, /speech\.configureSpeech\(/);
  assert.match(boot, /speech\.warmVoices\(/);
  assert.match(boot, /setSpeechVoices/);
});

test('the voice-list snapshot is ephemeral, and the prefs persist', () => {
  assert.ok(!PERSISTED_KEYS.includes('speechVoices'), 'a device fact is not a preference');
  assert.ok(PERSISTED_KEYS.includes('settings'), 'settings still persists');
  const st = sanitizeSettings({ voiceURI: 'ar-2', voiceRate: 1.15 });
  assert.equal(st.voiceURI, 'ar-2');
  assert.equal(st.voiceRate, 1.15);
  assert.equal(sanitizeSettings({ voiceRate: 9 }).voiceRate, 0.85, 'junk rate → default');
  assert.equal(
    sanitizeSettings({ voiceURI: 'x'.repeat(500) }).voiceURI,
    '',
    'an absurd URI is dropped, never truncated into a wrong voice'
  );
});

test('every new string ships EN + AR with no fallback', () => {
  const keys = [
    'settings.spokenVoice',
    'settings.spokenVoiceHint',
    'settings.voiceRowAuto',
    'settings.voiceRowNone',
    'settings.voiceRowChecking',
    'settings.voiceAutoHint',
    'settings.voiceSheetTitle',
    'settings.voiceSheetHint',
    'settings.voiceSpeed',
    'settings.voicePreview',
    'settings.voiceNoneBody',
    'speech.fallbackTranslit',
    'speech.noArabicVoice',
  ];
  for (const k of keys) {
    assert.ok(EN_STRINGS[k], `EN missing ${k}`);
    assert.ok(AR_STRINGS[k], `AR missing ${k}`);
    assert.notEqual(AR_STRINGS[k], EN_STRINGS[k], `AR fell back to EN for ${k}`);
  }
});

test('reducer keeps supported:false so the Settings row can say "not available here"', async () => {
  const { reduceLibrary } = await import('../js/core/state/slices/library.js');
  const s0 = initialState();
  const s1 = reduceLibrary(s0, {
    type: 'SPEECH_VOICES_SET',
    value: { supported: false, ready: true, all: 0, arabic: 0 },
  });
  assert.equal(s1.speechVoices.supported, false);
  const row = renderSettings({ ...settingsState({}), speechVoices: s1.speechVoices });
  assert.ok(row.includes(EN_STRINGS['hadith.speechUnsupported']), 'row says unsupported');
  assert.ok(!row.includes('No Arabic voice installed'), 'not the install-a-voice line');
  // a later supported flip is not swallowed by the dedupe
  const s2 = reduceLibrary(s1, {
    type: 'SPEECH_VOICES_SET',
    value: { supported: true, ready: true, all: 0, arabic: 0 },
  });
  assert.equal(s2.speechVoices.supported, true);
});
