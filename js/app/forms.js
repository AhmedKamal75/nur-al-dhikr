/** */

import { VIEWS } from '../core/config.js';
import { t } from '../core/i18n.js';
import { go } from '../core/router.js';
import { actions, store } from '../core/state.js';
import { escapeHTML, uid } from '../core/utils.js';
import { customMoshafId, surahUrl, validateCustomServer } from '../services/audioCatalog.js';
import { fetchWithTimeout, FETCH_TIMEOUT_MS } from './net.js';
import { clampPage } from '../services/mushaf.js';
import { pageForNumber } from '../services/hadith.js';
import { closeModal, openLazyModal, openModal } from '../ui/modal.js';
import { showToast } from '../ui/toast.js';
import * as editorApi from '../services/editor.js';
import * as notifications from '../services/notifications.js';
import { ECHO_PAUSE_CHOICES } from '../services/surahPlayback.js';
import { clickHandlers as quranAudioClick } from './handlers/quranAudio.js';
import { CITY_PRESETS, CITY_REGIONS } from '../domain/locations.js';

import {
  applyItemFields,
  applyCategoryFields,
  applyLibraryFields,
  addItemToCategory,
  addCategoryToLibrary,
  findCategoryById,
} from '../services/contentPrefs.js';
import { hadithCount } from '../core/i18n/plural.js';

export function reminderFormHTML(lang) {
  return `
  <form class="editor-form" data-form="reminder">
    <h2 id="modal-title-reminder">${t('settings.addReminder', lang)}</h2>
    <label class="field">${t('editor.fieldTitleEn', lang)}<input class="input" name="label" placeholder="${t('reminder.labelPlaceholder', lang)}" required /></label>
    <label class="field">${t('reminder.time', lang)}<input class="input" type="time" name="time" value="06:00" required /></label>
    <div class="editor-form__actions">
      <button type="button" class="btn btn--ghost" data-action="modal-close">${t('editor.cancel', lang)}</button>
      <button type="submit" class="btn btn--primary">${t('editor.save', lang)}</button>
    </div>
  </form>`;
}

export function manualLocationFormHTML(lang, p) {
  const selectedName = String(p.locationName || '')
    .trim()
    .toLowerCase();
  // (v5.17.144) a stored preset link preselects exactly, regardless of the
  // language the name was saved in.
  const selectedId = String(p.cityId || '').trim();
  const cityOptions = CITY_REGIONS.map((region) => {
    const cities = CITY_PRESETS.filter((city) => city.region === region);
    if (!cities.length) return '';
    return `<optgroup label="${escapeHTML(t(`prayer.region.${region}`, lang))}">
      ${cities
        .map(
          (city) =>
            `<option value="${city.id}" data-lat="${city.lat}" data-lng="${city.lng}" data-name="${escapeHTML(lang === 'ar' ? city.ar : city.en)}" ${selectedId === city.id || selectedName === city.id || selectedName === city.en.toLowerCase() || selectedName === city.ar.toLowerCase() ? 'selected' : ''}>${escapeHTML(lang === 'ar' ? city.ar : city.en)}</option>`
        )
        .join('')}
    </optgroup>`;
  }).join('');
  return `
  <form class="editor-form" data-form="prayer-location">
    <h2 id="modal-title-location">${t('prayer.manualLocation', lang)}</h2>
    <label class="field">${t('prayer.chooseCityShort', lang)}
      <select class="input" name="cityPreset">
        <option value="">${t('prayer.chooseCityPlaceholder', lang)}</option>
        ${cityOptions}
      </select>
    </label>
    <label class="field">${t('prayer.locationName', lang)}<input class="input" name="locationName" value="${escapeHTML(p.locationName || '')}" placeholder="${t('prayer.locationExample', lang)}" /></label>
    <label class="field">${t('prayer.latitude', lang)}<input class="input" type="number" step="any" min="-90" max="90" name="latitude" value="${p.latitude ?? ''}" inputmode="decimal" /></label>
    <label class="field">${t('prayer.longitude', lang)}<input class="input" type="number" step="any" min="-180" max="180" name="longitude" value="${p.longitude ?? ''}" inputmode="decimal" /></label>
    <div class="editor-form__actions">
      <button type="button" class="btn btn--ghost" data-action="modal-close">${t('editor.cancel', lang)}</button>
      <button type="submit" class="btn btn--primary">${t('editor.save', lang)}</button>
    </div>
  </form>`;
}

export function locationPermissionGuidanceHTML(lang) {
  return `
  <section class="confirm-dialog location-permission-help">
    <h2 id="modal-title-location-help">${t('prayer.locationHelpTitle', lang)}</h2>
    <p class="panel__subtext">${t('prayer.locationHelpIntro', lang)}</p>
    <ol class="location-permission-help__steps">
      <li>${t('prayer.locationHelpStep1', lang)}</li>
      <li>${t('prayer.locationHelpStep2', lang)}</li>
      <li>${t('prayer.locationHelpStep3', lang)}</li>
      <li>${t('prayer.locationHelpStep4', lang)}</li>
    </ol>
    <div class="editor-form__actions">
      <button type="button" class="btn btn--ghost" data-action="modal-close">${t('common.close', lang)}</button>
      <button type="button" class="btn btn--primary" data-action="prayer-manual-location">${t('prayer.useManualLocation', lang)}</button>
    </div>
  </section>`;
}

/* ------------------------------------------------------------------ */
/* Form submit handlers                                                */
/* ------------------------------------------------------------------ */

export const formHandlers = {
  'hadith-jump': (form) => {
    const input = form.querySelector('input');
    const lang = store.getState().settings.language;
    const bookId = String(store.getState().activeParams?.id || '');
    const raw = parseInt(input?.value, 10);
    // (v4.2) silent no-ops become honest toasts: an empty/garbage number and
    // a hadith number BEYOND the book's count both used to do nothing (or
    // navigate to a not-found page) with zero feedback.
    if (!Number.isFinite(raw) || raw < 1) {
      showToast(t('hadith.jumpInvalid', lang));
      return;
    }
    if (!bookId) return;
    const doc = store.getState().hadith.docs[bookId];
    const count =
      doc?.hadiths?.length ??
      store.getState().hadith.index?.books?.find((b) => b.id === bookId)?.count;
    if (count && raw > count) {
      showToast(
        t('hadith.jumpOutOfRange', lang, {
          n: hadithCount(count, lang, { grammaticalCase: 'acc' }),
          max: count,
        })
      );
      return;
    }
    input.value = '';
    // (v5.17.202, C29c) An in-book jump is a deep link into the book already on
    // screen, but only the ARRIVAL path (ensureHadithData) resolved the number's
    // page and stamped `consumedN` — the jump merely changed the hash, so the
    // reader stayed on its current page with nothing to highlight and the card
    // on page 2+ was never rendered (y 0, no highlight). Stamp both here, the
    // same way arrival does, so the card renders highlighted on its own page
    // and the shared reveal lands on it.
    if (doc) {
      const bookView = store.getState().hadith.bookView || {};
      const page = pageForNumber(doc, raw, bookView.section, bookView.query);
      store.dispatch(actions.setHadithView({ page: page ?? 1, consumedN: String(raw) }));
    }
    go(VIEWS.HADITH, { id: bookId, n: String(raw) });
  },

  'mushaf-jump-page': (form) => {
    const fd = new FormData(form);
    const lang = store.getState().settings.language;
    const rawPage = parseInt(fd.get('page'), 10);
    // (v4.2) garbage used to clamp(NaN) → page 1 silently; say it instead.
    if (!Number.isFinite(rawPage)) {
      closeModal();
      showToast(t('mushaf.jumpInvalid', lang));
      return;
    }
    closeModal({ force: true });
    go(VIEWS.MUSHAF, { page: String(clampPage(rawPage)) });
  },

  'khatma-plan': (form) => {
    const fd = new FormData(form);
    const lang = store.getState().settings.language;
    const ISO = /^\d{4}-\d{2}-\d{2}$/;
    const todayISO = () => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const startDate = ISO.test(String(fd.get('startDate') || ''))
      ? String(fd.get('startDate'))
      : todayISO();
    const targetRaw = String(fd.get('targetDate') || '');
    const targetDate = ISO.test(targetRaw) ? targetRaw : null;
    const dailyRaw = parseInt(fd.get('dailyTarget'), 10);
    const dailyTarget = Number.isFinite(dailyRaw) && dailyRaw >= 1 ? Math.min(604, dailyRaw) : null;
    if (!targetDate && !dailyTarget) {
      showToast(t('khatma.needOne', lang));
      return; // keep the form open so the person can fix it
    }
    store.dispatch(actions.setKhatmaPlan({ startDate, targetDate, dailyTarget }));
    closeModal({ force: true });
    // (v5.2.18/19) the track panel loads on demand (static import pulled
    // the whole book view into the boot parse).
    openLazyModal(
      () =>
        import('../views/mushafReader.js').then(({ buildMushafTrack }) =>
          buildMushafTrack(store.getState())
        ),
      { labelledBy: 'modal-title-mushaf-track' }
    );
    showToast(t('khatma.planSaved', lang));
  },

  item: (form) => {
    const fd = new FormData(form);
    const existing = form.dataset.itemId
      ? store.getState().library.itemIndex?.[form.dataset.itemId]?.item
      : null;
    const fields = {
      title: { en: fd.get('titleEn') || '', ar: fd.get('titleAr') || existing?.title?.ar || '' },
      arabic: fd.get('arabic') || '',
      transliteration: fd.get('transliteration') || '',
      translation: {
        en: fd.get('translationEn') || '',
        ar: existing?.translation?.ar || '',
      },
      reference: {
        collection: fd.get('reference') || '',
        book: fd.get('referenceBook') || '',
        chapter: fd.get('referenceChapter') || '',
        hadith: fd.get('referenceHadith') || '',
        narrator: fd.get('referenceNarrator') || '',
        grading: fd.get('referenceGrading') || '',
        notes: fd.get('referenceNotes') || '',
        // (v5.2.71) the Arabic source name rides the same form; omitted
        // when empty so blank references still clean up downstream.
        ...(fd.get('referenceAr') ? { reference_ar: { collection: fd.get('referenceAr') } } : {}),
      },
      grade: fd.get('grade') || 'Unknown',
      custom_grade: {
        en: fd.get('customGradeEn') || '',
        ar: existing?.custom_grade?.ar || '',
      },
      repetitions: parseInt(fd.get('repetitions'), 10) || 1,
      virtues: {
        en: fd.get('virtuesEn') || '',
        ar: existing?.virtues?.ar || '',
      },
      tags: (fd.get('tags') || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      notes: fd.get('notes') || '',
    };
    // (v5.0.0) builtin scope: the same form, routed into the
    // contentPrefs override lens instead of the custom editor — full
    // field editing of bundled cards, restorable via Restore defaults.
    if (form.dataset.scope === 'builtin') {
      if (form.dataset.itemId) {
        store.dispatch(
          actions.updateSettings({
            contentPrefs: applyItemFields(store.getState(), form.dataset.itemId, fields),
          })
        );
      } else {
        const { prefs } = addItemToCategory(store.getState(), form.dataset.categoryId, fields);
        store.dispatch(actions.updateSettings({ contentPrefs: prefs }));
      }
      closeModal({ force: true });
      showToast(t('editor.saved', store.getState().settings.language));
      return;
    }
    const result = editorApi.saveItem(
      form.dataset.libraryId,
      form.dataset.categoryId,
      fields,
      form.dataset.itemId || null
    );
    if (result.success) {
      closeModal({ force: true });
      // Save still succeeds either way — this is a heads-up, not a block —
      // but it's no longer silent (see product review: an item saved with
      // no Arabic text and no translation previously gave zero feedback).
      if (result.warnings?.length) {
        showToast(t('editor.savedWithWarning', store.getState().settings.language));
      }
    } else {
      // (v4.2) the service returns stable English error strings (also
      // used as data-layer markers); map the known ones to localized chrome.
      const errorText =
        result.error === 'Category not found'
          ? t('editor.categoryNotFound', store.getState().settings.language)
          : result.error;
      showToast(errorText || t('editor.validationError', store.getState().settings.language));
    }
  },

  category: (form) => {
    const fd = new FormData(form);
    const found = form.dataset.categoryId
      ? findCategoryById(store.getState(), form.dataset.categoryId)
      : null;
    const descriptionAr = found?.cat?.description?.ar || '';
    // (v5.0.0) builtin scope: create a user section inside a bundled
    // library (addedCategories lens) or edit a section's metadata
    // (categoryOverrides lens). Custom libraries keep the editor path.
    if (form.dataset.scope === 'builtin') {
      if (form.dataset.categoryId) {
        store.dispatch(
          actions.updateSettings({
            contentPrefs: applyCategoryFields(store.getState(), form.dataset.categoryId, {
              name: { en: fd.get('nameEn') || '', ar: fd.get('nameAr') || '' },
              description: { en: fd.get('descEn') || '', ar: descriptionAr },
              ...(fd.get('icon') ? { icon: fd.get('icon') } : {}),
              ...(fd.get('color') ? { color: fd.get('color') } : {}),
            }),
          })
        );
      } else {
        const { prefs } = addCategoryToLibrary(store.getState(), form.dataset.libraryId, {
          name: { en: fd.get('nameEn') || '', ar: fd.get('nameAr') || '' },
          description: { en: fd.get('descEn') || '', ar: descriptionAr },
          icon: fd.get('icon') || 'book',
          color: fd.get('color') || 'slate',
        });
        store.dispatch(actions.updateSettings({ contentPrefs: prefs }));
      }
      closeModal({ force: true });
      return;
    }
    if (form.dataset.categoryId) {
      editorApi.updateCategory(form.dataset.libraryId, form.dataset.categoryId, {
        name: { en: fd.get('nameEn') || '', ar: fd.get('nameAr') || '' },
        description: { en: fd.get('descEn') || '', ar: '' },
        icon: fd.get('icon') || 'book',
        color: fd.get('color') || 'slate',
      });
    } else {
      editorApi.addCategory(form.dataset.libraryId, {
        nameEn: fd.get('nameEn'),
        nameAr: fd.get('nameAr'),
      });
    }
    closeModal({ force: true });
  },

  library: (form) => {
    const fd = new FormData(form);
    const existing = form.dataset.libraryId
      ? store.getState().library.documents[form.dataset.libraryId] ||
        store.getState().customContent[form.dataset.libraryId]
      : null;
    const descriptionAr = existing?.metadata?.description?.ar || '';
    // (v5.0.0) builtin banner edit → libraryOverrides lens; creating a
    // new library keeps the custom editor path.
    if (form.dataset.scope === 'builtin' && form.dataset.libraryId) {
      store.dispatch(
        actions.updateSettings({
          contentPrefs: applyLibraryFields(store.getState(), form.dataset.libraryId, {
            name: { en: fd.get('nameEn') || '', ar: fd.get('nameAr') || '' },
            description: { en: fd.get('descEn') || '', ar: descriptionAr },
          }),
        })
      );
      closeModal({ force: true });
      return;
    }
    if (form.dataset.libraryId) {
      editorApi.updateLibrary(form.dataset.libraryId, {
        name: { en: fd.get('nameEn') || '', ar: fd.get('nameAr') || '' },
        description: { en: fd.get('descEn') || '', ar: descriptionAr },
      });
    } else {
      editorApi.createLibrary({ nameEn: fd.get('nameEn'), nameAr: fd.get('nameAr') });
    }
    closeModal({ force: true });
  },

  schedule: (form) => {
    // (v5.0.0) The four-level daily schedule: a reminder whose
    // notification deep-links back to the section/banner, optionally
    // mirrored as a recurring Hijri-calendar note.
    const fd = new FormData(form);
    const time = fd.get('time') || '06:00';
    const label = fd.get('label') || '';
    const targetView = form.dataset.targetView || '';
    store.dispatch(
      actions.addReminder(
        notifications.makeReminder({
          id: uid('rem'),
          time,
          label,
          targetView,
        })
      )
    );
    if (fd.get('alsoCalendar') === 'on') {
      const today = new Date().toISOString().slice(0, 10);
      store.dispatch(
        actions.addCalendarNote({
          id: uid('note'),
          title: label,
          body: '',
          startDate: today,
          recurrence: 'daily',
          intervalDays: 1,
          endDate: null,
          reminder: true,
          reminderTime: time,
          createdAt: Date.now(),
        })
      );
    }
    closeModal({ force: true });
    showToast(t('schedule.saved', store.getState().settings.language));
  },

  'quran-range': (form) => {
    // (v5.0.0) The ayah-range playback submit: re-dispatch into the
    // existing surah-play handler with from/to bounds (+ loop passes).
    // An end surah past the start surah becomes a cross-surah stopAt; the
    // engine clamps the ayah, so the 286-wide `to` list needs no JS here.
    // (v5.12.0) the echo-pause pick persists as the default for echo mode.
    const fd = new FormData(form);
    const startSurah = parseInt(form.dataset.surah, 10) || 1;
    const from = Math.max(1, parseInt(fd.get('from'), 10) || 1);
    let to = Math.max(1, parseInt(fd.get('to'), 10) || 1);
    const endSurah = parseInt(fd.get('surahTo'), 10) || startSurah;
    if (endSurah === startSurah && to < from) to = from;
    const echoPauseMs = parseInt(fd.get('echoPause'), 10);
    if (ECHO_PAUSE_CHOICES.includes(echoPauseMs)) {
      const cur = store.getState().settings.audio || {};
      store.dispatch(actions.updateSettings({ audio: { ...cur, echoPauseMs } }));
    }
    closeModal({ force: true });
    quranAudioClick['surah-play']({
      surah: form.dataset.surah,
      from: String(from),
      to: String(to),
      surahTo: endSurah === startSurah ? null : String(endSurah),
      loop: String(parseInt(fd.get('loop'), 10) || 1),
    });
  },

  reminder: (form) => {
    const fd = new FormData(form);
    store.dispatch(
      actions.addReminder(
        notifications.makeReminder({ id: uid('rem'), time: fd.get('time'), label: fd.get('label') })
      )
    );
    closeModal({ force: true });
  },

  'prayer-location': (form) => {
    const fd = new FormData(form);
    const lang = store.getState().settings.language;
    let lat = parseFloat(fd.get('latitude'));
    let lng = parseFloat(fd.get('longitude'));
    let locationName = String(fd.get('locationName') || '').trim();
    let timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const presetId = String(fd.get('cityPreset') || '');
    let cityId = null;
    if (presetId) {
      const preset = CITY_PRESETS.find((city) => city.id === presetId);
      if (preset) {
        lat = preset.lat;
        lng = preset.lng;
        locationName = lang === 'ar' ? preset.ar : preset.en;
        timezone = preset.timezone;
        // (v5.17.144) keep the preset link so the hero re-localizes the
        // name when the app language changes.
        cityId = preset.id;
      }
    }
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      showToast(t('common.error', store.getState().settings.language));
      return;
    }
    store.dispatch(
      actions.updatePrayerSettings({
        latitude: lat,
        longitude: lng,
        locationName,
        timezone,
        cityId,
      })
    );
    closeModal({ force: true });
  },

  'calendar-note': (form) => {
    const fd = new FormData(form);
    const recurrence = fd.get('recurrence') || 'once';
    const title = (fd.get('title') || '').trim();
    if (!title) return;

    const note = {
      id: form.dataset.noteId || uid('note'),
      title,
      body: fd.get('body') || '',
      startDate: form.dataset.date,
      recurrence,
      intervalDays:
        recurrence === 'interval' ? Math.max(2, parseInt(fd.get('intervalDays'), 10) || 3) : null,
      endDate:
        recurrence === 'range'
          ? fd.get('endDateRange') || null
          : recurrence === 'daily'
            ? fd.get('endDateDaily') || null
            : [
                  'weekly',
                  'monthly',
                  'yearly',
                  'hijri-monthly',
                  'hijri-yearly',
                  'whitedays',
                ].includes(recurrence)
              ? fd.get('endDateBounded') || null
              : null,
      reminder: fd.get('reminder') === 'on',
      reminderTime: fd.get('reminder') === 'on' ? fd.get('reminderTime') || '08:00' : null,
      createdAt: form.dataset.noteId ? undefined : Date.now(),
    };

    if (recurrence === 'range' && !note.endDate) {
      showToast(t('calendar.untilDate', store.getState().settings.language));
      return;
    }

    if (form.dataset.noteId) {
      store.dispatch(actions.updateCalendarNote(form.dataset.noteId, note));
    } else {
      note.createdAt = Date.now();
      store.dispatch(actions.addCalendarNote(note));
    }
    closeModal({ force: true });
    showToast(t('common.done', store.getState().settings.language));
  },

  'audio-custom-reciter': async (form) => {
    const fd = new FormData(form);
    const lang = store.getState().settings.language;
    const name = String(fd.get('name') || '').trim();
    const check = validateCustomServer(fd.get('server'));
    if (!name || !check.ok) {
      showToast(
        t(check.reason === 'http-blocked' ? 'audio.customHttpBlocked' : 'audio.customInvalid', lang)
      );
      return;
    }
    showToast(t('audio.customChecking', lang));
    // Verify the server actually serves audio before accepting it.
    // (F-004) HEAD probe through the timeout layer — a hung probe used
    // to stall this flow with no error and no retry.
    try {
      const res = await fetchWithTimeout(surahUrl(check.server, 1), {
        method: 'HEAD',
        timeoutMs: FETCH_TIMEOUT_MS,
      });
      const type = res.headers.get('content-type') || '';
      if (!res.ok || !/audio|octet|mpeg|mp3/i.test(type)) {
        showToast(t('audio.customNotAudio', lang));
        return;
      }
    } catch {
      showToast(t('audio.customNotAudio', lang));
      return;
    }
    store.dispatch(
      actions.addCustomReciter({
        id: customMoshafId(check.server),
        nameEn: name,
        nameAr: name,
        rewaya: '',
        server: check.server,
      })
    );
    closeModal({ force: true });
    showToast(t('common.done', lang));
  },

  'hadith-note': (form) => {
    // Personal hadith note save: blank text deletes (reducer contract).
    const key = String(form.dataset.key || '');
    const fd = new FormData(form);
    const text = String(fd.get('note') ?? '');
    closeModal({ force: true });
    store.dispatch(actions.setHadithNote(key, text));
    const lang = store.getState().settings.language;
    showToast(t(text.trim() ? 'hadith.noteSaved' : 'hadith.noteDeleted', lang));
  },

  'ayah-note': (form) => {
    // (v5.17.192, C23) Personal ayah note save: blank text deletes
    // (reducer contract). Local only, never shared.
    const key = String(form.dataset.key || '');
    const fd = new FormData(form);
    const text = String(fd.get('note') ?? '');
    closeModal({ force: true });
    store.dispatch(actions.setAyahNote(key, text));
    const lang = store.getState().settings.language;
    showToast(t(text.trim() ? 'notes.saved' : 'notes.deleted', lang));
  },

  'sadaqah-entry': async (form) => {
    // (v5.2.29) sadaqah amount/note editor: amount is optional (blank or
    // garbage degrades to null in the reducer — never a throw, never a 0
    // masquerading as a gift). The modal rebuilds in place so the new
    // entry joins the history list immediately. The import is awaited
    // inside try/catch because the submit listener has no rejection
    // boundary — an async throw here would escape unhandled.
    const fd = new FormData(form);
    const rawAmount = String(fd.get('amount') ?? '').trim();
    const note = String(fd.get('note') ?? '');
    const amount = rawAmount === '' ? null : Number(rawAmount);
    // (5.17.335) An empty form logs nothing. Without this a second press after
    // a reset writes a blank entry, which is how "one press, one gift" broke.
    if (!note.trim() && amount == null) return;
    store.dispatch(actions.logSadaqah(note, amount));
    const lang = store.getState().settings.language;
    try {
      const { sadaqahHistoryHTML } = await import('../views/home.js');
      const list = document.querySelector('[data-gift-list]');
      if (list && form.isConnected) {
        list.outerHTML = sadaqahHistoryHTML(
          store.getState(),
          list.dataset.query,
          Number(list.dataset.limit)
        );
        form.reset();
      }
      showToast(t('worship.sadaqahLogged', lang));
    } catch {
      // (5.17.335) The dispatch above has already logged the entry, so this is
      // not a failed save: it is a list that could not refresh. Saying "something
      // went wrong" over a gift that IS saved invites the reader to press Save
      // again, and the second press logs it twice (measured: two entries for two
      // presses). Reset the field so the sheet cannot be re-submitted with the
      // same values, keep the sheet so the history is still on screen, and let
      // the toast that already said the gift was logged stand.
      form.reset();
      // Both facts in one line: it saved, and the list does not show it yet.
      // Resetting the field stops the accidental double tap; this message is
      // what stops the deliberate one.
      showToast(t('worship.sadaqahSavedListStale', lang), { assertive: true });
    }
  },
};

export function handlePromptForm(form) {
  const action = form.dataset.action;
  const fd = new FormData(form);
  const value = (fd.get('value') || '').trim();
  if (!value) return;

  if (action === 'submit-mood-collection') {
    const id = uid('col');
    const before = store.getState();
    store.dispatch({ type: 'MOOD_SELECTION_COMMIT', id, name: value });
    if (store.getState() === before) return;
    closeModal();
    go(VIEWS.COLLECTION, { id });
  } else if (action === 'submit-new-collection') {
    const id = uid('col');
    store.dispatch(actions.createCollection(id, { en: value, ar: value }));
    closeModal();
    go(VIEWS.COLLECTION, { id });
  } else if (action === 'submit-new-collection-inline') {
    const id = uid('col');
    store.dispatch(actions.createCollection(id, { en: value, ar: value }));
    store.dispatch(actions.addToCollection(id, form.dataset.itemId));
    closeModal();
    showToast(t('common.done', store.getState().settings.language));
  } else if (action === 'submit-new-collection-move') {
    // (v5.2.51) move-flow create: new collection + item + unfavorite
    // (guarded flip) so the favorite truly moves instead of copying.
    const id = uid('col');
    store.dispatch(actions.createCollection(id, { en: value, ar: value }));
    store.dispatch(actions.addToCollection(id, form.dataset.itemId));
    if (store.getState().favorites.includes(form.dataset.itemId)) {
      store.dispatch(actions.toggleFavorite(form.dataset.itemId));
    }
    closeModal();
    showToast(t('common.done', store.getState().settings.language));
  } else if (action === 'submit-rename-collection') {
    // (v5.2.50) rename wires the long-dead COLLECTION_RENAME path: the
    // user's words land in both name slots, mirroring create-collection.
    if (!form.dataset.id) return;
    store.dispatch(actions.renameCollection(form.dataset.id, { en: value, ar: value }));
    closeModal();
  } else if (action === 'submit-new-playlist') {
    const id = uid('plq');
    store.dispatch(actions.createPlaylist(id, value));
    closeModal();
    showToast(t('playlist.created', store.getState().settings.language));
  } else if (action === 'submit-rename-playlist') {
    // (v5.2.75, UP-11) rename wires the long-present PLAYLIST_RENAME path.
    if (!form.dataset.id) return;
    store.dispatch(actions.renamePlaylist(form.dataset.id, value));
    closeModal();
  } else if (action === 'submit-new-profile') {
    const id = uid('prof');
    store.dispatch(actions.createProfile(id, value));
    closeModal();
    showToast(t('settings.profileCreated', store.getState().settings.language));
  } else if (action === 'submit-new-bookmark-folder') {
    const id = uid('bmf');
    store.dispatch(actions.createBookmarkFolder(id, value));
    closeModal();
    // (v5.2.18/19) the bookmarks panel loads on demand (see above).
    openLazyModal(
      () =>
        import('../views/mushafReader.js').then(({ buildMushafBookmarks }) =>
          buildMushafBookmarks(store.getState())
        ),
      { labelledBy: 'modal-title-mushaf-bookmarks' }
    );
  } else if (action === 'submit-new-location-profile') {
    // (v4.4) Save the current place + method as a named location profile.
    store.dispatch(actions.saveLocationProfile(value));
    closeModal();
    showToast(t('profiles.saved', store.getState().settings.language, { name: value }));
  }
}
