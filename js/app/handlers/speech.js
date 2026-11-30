/**
 * app/handlers/speech.js — (v5.17.193, C25) the Listen voice & speed sheet.
 *
 * The Settings row is ONE row (views/settings.js spokenVoiceRow); this module
 * owns the sheet it opens: which installed Arabic voice Listen uses, how fast
 * it reads, and a preview through the real engine so the choice is heard, not
 * described.
 *
 * Honesty rules this file keeps:
 *  - the voice list is the DEVICE's live list, read at open time — never a
 *    remembered catalog that could name a voice this machine does not have;
 *  - a device with no Arabic voice says so plainly and offers no preview,
 *    because previewing the transliteration would misrepresent the control;
 *  - while the platform's list is still loading (B60) the sheet says it is
 *    checking instead of claiming there is no Arabic voice;
 *  - the preview is a real voice: it goes through claimSpeaker('speech'), so
 *    it never talks over a recitation, and any other voice ends it.
 */
import { t } from '../../core/i18n.js';
import { icon } from '../../core/icons.js';
import { escapeHTML } from '../../core/utils.js';
import { SPEECH_RATES } from '../../core/config.js';
import { actions, store } from '../../core/state.js';
import * as speech from '../../services/speech.js';
import { claimSpeaker } from '../audioEngine.js';
import { openModal } from '../../ui/modal.js';
import { showToast } from '../../ui/toast.js';

const MODAL_TITLE_ID = 'modal-title-voice';

function voiceRow({ active, uri, name, meta }) {
  return `
      <button type="button" class="reciter-row ${active ? 'reciter-row--active' : ''}" data-action="speech-voice-pick" data-uri="${escapeHTML(uri)}" aria-pressed="${active}">
        <span class="reciter-row__name">${escapeHTML(name)}${
          meta ? `<span class="reciter-row__meta"> — ${escapeHTML(meta)}</span>` : ''
        }</span>
        ${active ? icon('check', { size: 16 }) : ''}
      </button>`;
}

/**
 * The sheet, rendered from live state + the live voice list. Pure: called on
 * open and again after each pick so the check marks never go stale (same
 * refresh-in-place discipline as the in-player reciter picker).
 */
export function buildVoicePick(state) {
  const lang = state.settings?.language || 'en';
  const st = speech.voicesState();
  const arabic = st.ready ? speech.arabicVoiceList() : [];
  const savedUri = typeof state.settings?.voiceURI === 'string' ? state.settings.voiceURI : '';
  const rate = SPEECH_RATES.includes(Number(state.settings?.voiceRate))
    ? Number(state.settings?.voiceRate)
    : 0.85;

  let voiceBlock;
  if (st.supported === false) {
    // No speech synthesis at all: the honest line is "not available here",
    // not "install a voice" (there would be nothing to install it for).
    voiceBlock = `
      <p class="panel__subtext" data-voice-state="unsupported">${escapeHTML(
        t('hadith.speechUnsupported', lang)
      )}</p>`;
  } else if (!st.ready) {
    voiceBlock = `
      <p class="panel__subtext" data-voice-state="checking">${escapeHTML(
        t('settings.voiceRowChecking', lang)
      )}</p>`;
  } else if (!arabic.length) {
    voiceBlock = `
      <p class="panel__subtext" data-voice-state="none">${escapeHTML(
        t('settings.voiceNoneBody', lang)
      )}</p>`;
  } else {
    const savedLive = savedUri && arabic.some((v) => v.voiceURI === savedUri);
    voiceBlock = `
      <div class="reciter-list" data-voice="speech">
        ${voiceRow({
          active: !savedLive,
          uri: '',
          name: t('settings.voiceRowAuto', lang),
          meta: t('settings.voiceAutoHint', lang),
        })}
        ${arabic
          .map((v) =>
            voiceRow({
              active: savedLive && v.voiceURI === savedUri,
              uri: v.voiceURI,
              name: v.name,
              meta: v.lang,
            })
          )
          .join('')}
      </div>`;
  }

  const canPreview = st.supported !== false && st.ready && arabic.length > 0;
  return `
    <div class="voice-pick">
      <h2 id="${MODAL_TITLE_ID}">${t('settings.voiceSheetTitle', lang)}</h2>
      <p class="panel__subtext">${escapeHTML(t('settings.voiceSheetHint', lang))}</p>
      ${voiceBlock}
      ${
        st.supported === false
          ? ''
          : `      <p class="field-label">${escapeHTML(t('settings.voiceSpeed', lang))}</p>
      <div class="chip-row" role="group" aria-label="${escapeHTML(t('settings.voiceSpeed', lang))}">
        ${SPEECH_RATES.map(
          (r) => `
        <button type="button" class="chip ${r === rate ? 'chip--active' : ''}" data-action="speech-rate-pick" data-value="${r}" aria-pressed="${r === rate}">${r}\u00d7</button>`
        ).join('')}
      </div>`
      }
      ${
        canPreview
          ? `<div class="editor-form__actions">
        <button type="button" class="btn btn--secondary btn--sm" data-action="speech-preview">${icon('play', { size: 14 })} ${t('settings.voicePreview', lang)}</button>
      </div>`
          : ''
      }
    </div>`;
}

/**
 * Open (or refresh) the sheet and keep it honest while it is open: the
 * platform's voice list can arrive AFTER the sheet is drawn (B60), and the
 * page re-render the snapshot triggers does not touch an open modal. So the
 * sheet watches the ephemeral snapshot and re-renders itself in place — the
 * same refresh-in-place discipline as the reciter picker.
 */
let unsubscribeVoices = null;

function snapshotKey(snapshot) {
  const s = snapshot || {};
  return `${s.supported !== false}|${s.ready === true}|${Number(s.arabic) || 0}`;
}

function stopWatching() {
  if (unsubscribeVoices) {
    unsubscribeVoices();
    unsubscribeVoices = null;
  }
}

function reopen(state) {
  stopWatching();
  openModal(buildVoicePick(state), { labelledBy: MODAL_TITLE_ID, onDispose: stopWatching });
  let lastKey = snapshotKey(store.getState().speechVoices);
  unsubscribeVoices = store.subscribe(() => {
    const next = store.getState();
    const key = snapshotKey(next.speechVoices);
    if (key === lastKey) return;
    lastKey = key;
    // Only while our sheet is still the one on screen.
    if (!document.getElementById(MODAL_TITLE_ID)) {
      stopWatching();
      return;
    }
    reopen(next);
  });
}

export const clickHandlers = {
  'speech-voice-open': () => reopen(store.getState()),

  'speech-voice-pick': (ds) => {
    const uri = typeof ds.uri === 'string' ? ds.uri : '';
    store.dispatch(actions.updateSettings({ voiceURI: uri }));
    // A voice change mid-preview would otherwise finish in the old voice.
    if (speech.isSpeakingItem(speech.SPEECH_PREVIEW_ID)) {
      speech.stop();
      store.dispatch(actions.setSpeakingItem(null));
    }
    reopen(store.getState());
  },

  'speech-rate-pick': (ds) => {
    const rate = Number(ds.value);
    if (!SPEECH_RATES.includes(rate)) return;
    store.dispatch(actions.updateSettings({ voiceRate: rate }));
    reopen(store.getState());
  },

  'speech-preview': () => {
    const lang = store.getState().settings.language;
    if (!speech.isSupported()) {
      showToast(t('hadith.speechUnsupported', lang));
      return;
    }
    // One voice: the preview is TTS, so it takes the speaker like any other
    // Listen tap and any other voice's claim ends it.
    claimSpeaker('speech');
    store.dispatch(actions.setSpeakingItem(speech.SPEECH_PREVIEW_ID));
    speech.speakPreview({
      onEnd: () => {
        if (store.getState().speakingItemId === speech.SPEECH_PREVIEW_ID) {
          store.dispatch(actions.setSpeakingItem(null));
        }
      },
      onMode: (mode) => {
        // Belt and braces: the sheet only offers preview when an Arabic voice
        // exists, but a voice can vanish between render and tap.
        if (mode !== 'arabic') showToast(t('speech.fallbackTranslit', lang));
      },
    });
  },
};
