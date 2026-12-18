/**
 * views/tajweedPracticeView.js
 * Templates for the "find the rule" drill mode. The interactive round is
 * rendered fresh (via openModal again) on every tap — session state lives
 * in app/practice.js as module-scoped transient state, the same pattern
 * already used for the flip direction and active tafsir tab, since a
 * half-tapped quiz round has no business being persisted or undo-able.
 *
 * (v5.4.0, P0-5b — ported from the v5.3.0 audit) Gamified rounds: a round
 * is 5 questions with a live progress HUD and streak, rule rows carry
 * derived level badges (learner/steady/strong — descriptive, never
 * judgmental), and a summary screen closes each round with a
 * Review-mistakes path backed by the persisted weak-rule memory.
 */
import { t, isRTL } from '../core/i18n.js';
import { icon } from '../core/icons.js';
import { buildHash } from '../core/router.js';
import { mergeStudyContextParams } from './studyContext.js';
import { escapeHTML, pickLocale } from '../core/utils.js';
import { VIEWS } from '../core/config.js';
import { tajweedCitation } from '../domain/tajweedSources.js';
import {
  TAJWEED_RULES,
  TAJWEED_FAMILIES,
  effectiveRuleColor,
  ruleEnabled,
  rulesForConvention,
  ruleInConvention,
  tajweedPrefsOf,
  tajweedRule,
  wordUnits,
  classifyConventionAyah,
} from '../domain/tajweed.js';
import {
  accuracyFor,
  normalizeTajweedAnswerMode,
  practiceLevel,
  statsForConvention,
  weakTajweedRules,
  PRACTICE_ROUND_SIZE,
} from '../domain/tajweedPractice.js';
import { digits } from '../core/i18n/plural.js';

const LEVEL_I18N = { 1: 'practice.level1', 2: 'practice.level2', 3: 'practice.level3' };

/** The entry screen: pick a rule to drill, or "Mixed," with stats, level
 *  badges and — when the weak-rule memory is non-empty — a Review path. */
export function buildPracticePicker(state, answerMode = 'find-spans') {
  const lang = state.settings.language;
  const mode = normalizeTajweedAnswerMode(answerMode) || 'find-spans';
  const prefs = tajweedPrefsOf(state);
  const stats = statsForConvention(state.tajweedPracticeStats, prefs.convention);
  const overall = accuracyFor(stats);
  const missedRules = weakTajweedRules(state.tajweedMissRecords).filter((id) =>
    ruleInConvention(id, prefs.convention)
  ).length;
  const modeButton = (value, labelKey) => `
    <button type="button" class="btn btn--secondary btn--sm${mode === value ? ' practice-mode--active' : ''}" data-action="practice-mode" data-mode="${value}" aria-pressed="${mode === value}">${t(labelKey, lang)}</button>`;

  const ruleRow = (rule) => {
    const acc = accuracyFor(stats, rule.id);
    const level = practiceLevel(stats, rule.id);
    const color = effectiveRuleColor(prefs, rule);
    const on = ruleEnabled(prefs, rule.id);
    return `
    <div class="practice-rule-row">
      <button type="button" class="practice-rule" data-action="practice-start" data-rule="${rule.id}" data-mode="${mode}">
        <span class="practice-rule__swatch"${color ? ` style="background:${color}"` : ' style="border-style:dashed"'} title="${on ? '' : escapeHTML(t('tajweed.disabledNote', lang))}"></span>
        <span class="practice-rule__text">
          <span class="practice-rule__name">${escapeHTML(pickLocale(rule.name, lang))}</span>
          <span class="practice-rule__acc">${acc == null ? t('practice.notYet', lang) : t('practice.accuracy', lang, { n: digits(acc, lang) })}</span>
        </span>
        <span class="practice-rule__level practice-rule__level--${level}">${t(LEVEL_I18N[level], lang)}</span>
        ${icon(isRTL(lang) ? 'chevronLeft' : 'chevronRight', { size: 16, className: 'practice-rule__chevron' })}
      </button>
      <button type="button" class="icon-btn icon-btn--sm practice-rule__learn" data-action="practice-lesson" data-rule="${rule.id}" aria-label="${t('practice.lesson', lang)} — ${escapeHTML(pickLocale(rule.name, lang))}" title="${t('practice.lesson', lang)}">${icon('book', { size: 15 })}</button>
    </div>`;
  };

  return `
  <div class="tajweed-practice">
    <h2 id="modal-title-practice">${t('practice.title', lang)}</h2>
    <p class="panel__subtext">${t('practice.intro', lang)}</p>
    <div class="practice-mode-switch" role="group" aria-label="${t('practice.mode', lang)}">
      ${modeButton('find-spans', 'practice.findSpans')}
      ${modeButton('find-word', 'practice.findWord')}
      <!-- (v5.17.20) The third mode was always in TAJWEED_QUIZ_MODES and had
           a finished question builder behind it, but the switch offered two.
           This is the line that was missing. -->
      ${modeButton('classify', 'practice.classifyMode')}
    </div>

    ${
      stats.totalAttempts > 0
        ? `
    <div class="practice-stats">
      <div class="practice-stats__item"><strong>${overall}%</strong><span>${t('practice.overallAccuracy', lang)}</span></div>
      <div class="practice-stats__item"><strong>${digits(stats.currentStreak, lang)}</strong><span>${t('practice.currentStreak', lang)}</span></div>
      <div class="practice-stats__item"><strong>${digits(stats.bestStreak, lang)}</strong><span>${t('practice.bestStreak', lang)}</span></div>
    </div>`
        : ''
    }

    <button type="button" class="btn btn--primary practice-mixed-btn" data-action="practice-start" data-rule="mixed" data-mode="${mode}">
      ${icon('sparkle', { size: 16 })} ${t('practice.mixed', lang)}
    </button>

    ${
      missedRules
        ? `
    <button type="button" class="btn btn--secondary practice-review-btn" data-action="practice-start" data-rule="review" data-mode="${mode}">
      ${icon('repeat', { size: 16 })} ${t('practice.reviewMistakes', lang)}
      <span class="practice-review-count">${missedRules}</span>
    </button>
    <p class="panel__subtext practice-review-hint">${t('practice.reviewHint', lang)}</p>`
        : ''
    }

    <div class="practice-rule-list">${rulesForConvention(prefs.convention).map(ruleRow).join('')}</div>
  </div>`;
}

/** The active round: an ayah with every letter tappable, a Check button,
 *  and (once checked) color-coded feedback + a Next/Change-rule/Done bar.
 *  (P0-5b) rounds carry a "question n of N" HUD + live streak counter. */
export function buildPracticeRound(state, session) {
  const lang = state.settings.language;
  const answerMode = session.answerMode === 'find-word' ? 'find-word' : 'find-spans';
  const isReview = session.ruleId === 'review';
  const targetRuleId = session.targetRuleId || (isReview ? 'mixed' : session.ruleId);
  const rule = targetRuleId === 'mixed' ? null : tajweedRule(targetRuleId);
  const ruleName = rule ? pickLocale(rule.name, lang) : '';
  const title =
    isReview && ruleName
      ? escapeHTML(t('practice.reviewRule', lang, { rule: ruleName }))
      : ruleName
        ? escapeHTML(ruleName)
        : t(isReview ? 'practice.reviewMistakes' : 'practice.mixed', lang);
  const instructions = isReview
    ? t(
        answerMode === 'find-word'
          ? 'practice.instructionsReviewWord'
          : 'practice.instructionsReviewRule',
        lang
      )
    : t(answerMode === 'find-word' ? 'practice.instructionsWord' : 'practice.instructions', lang, {
        rule: title,
      });

  const words = session.text.trim().split(/\s+/).filter(Boolean);
  let unitIdx = 0;
  const wordsHtml = words
    .map((word, idx) => {
      const wIndex = idx + 1;
      if (answerMode === 'find-word') {
        const selected = session.selected.has(wIndex);
        if (!session.checked) {
          const tab = unitIdx++ === 0 ? '0' : '-1';
          return `<span class="practice-word pu${selected ? ' pu--selected' : ''}" data-action="practice-tap" data-word="${wIndex}" tabindex="${tab}" role="button" aria-pressed="${selected}">${escapeHTML(word)}</span>`;
        }
        const isTarget = (session.targetWords || []).includes(wIndex);
        const cls =
          isTarget && selected
            ? ' pu--correct'
            : isTarget
              ? ' pu--missed'
              : selected
                ? ' pu--wrong'
                : '';
        return `<span class="practice-word pu${cls}">${escapeHTML(word)}</span>`;
      }
      const units = wordUnits(word);
      const letters = units
        .map((u) => {
          const key = `${wIndex}:${u.start}:${u.end}`;
          const text = escapeHTML(word.slice(u.start, u.end));
          if (!session.checked) {
            const selected = session.selected.has(key);
            const tab = unitIdx++ === 0 ? '0' : '-1';
            return `<span class="pu ${selected ? 'pu--selected' : ''}" data-action="practice-tap" data-word="${wIndex}" data-start="${u.start}" data-end="${u.end}" tabindex="${tab}" role="button">${text}</span>`;
          }
          const isTarget = session.targets.some(
            (tg) => tg.word === wIndex && tg.start === u.start && tg.end === u.end
          );
          const wasSelected = session.selected.has(key);
          let cls = '';
          if (isTarget && wasSelected) cls = 'pu--correct';
          else if (isTarget && !wasSelected) cls = 'pu--missed';
          else if (!isTarget && wasSelected) cls = 'pu--wrong';
          return `<span class="pu ${cls}">${text}</span>`;
        })
        .join('');
      return `<span class="practice-word">${letters}</span>`;
    })
    .join(' ');

  const resultHtml = session.checked
    ? `
    <div class="practice-result ${session.result.perfect ? 'practice-result--perfect' : ''}" role="status" aria-live="polite">
      <p class="practice-result__headline">${t(session.result.perfect ? 'practice.perfect' : 'practice.notQuite', lang)}</p>
      <div class="practice-result__legend" aria-hidden="true">
        <span><span class="pu-dot pu-dot--correct"></span> ${t('practice.legendCorrect', lang)}</span>
        <span><span class="pu-dot pu-dot--missed"></span> ${t('practice.legendMissed', lang)}</span>
        <span><span class="pu-dot pu-dot--wrong"></span> ${t('practice.legendWrong', lang)}</span>
      </div>
      <p class="sr-only">${t(answerMode === 'find-word' ? 'practice.scoreSrWords' : 'practice.scoreSr', lang, { hit: session.result.correct.length, total: session.result.targetCount })}</p>
    </div>`
    : '';

  const roundHud =
    session.mode === 'round'
      ? `
    <div class="practice-round__hud" aria-live="polite">
      <span class="practice-round__progress" dir="ltr">${t('practice.questionOf', lang, {
        n: digits(session.qIndex + 1, lang),
        total: digits(session.questions.length || PRACTICE_ROUND_SIZE, lang),
      })}</span>
      ${
        session.roundStreak > 1
          ? `<span class="practice-round__streak">${t('practice.streakOn', lang, { n: digits(session.roundStreak, lang) })}</span>`
          : ''
      }
    </div>`
      : '';

  return `
  <div class="tajweed-practice tajweed-practice--round">
    <h2 id="modal-title-practice" class="sr-only">${title}</h2>
    <p class="practice-round__rule">${title}</p>
    ${roundHud}
    <p class="panel__subtext">${instructions}</p>

    <div class="practice-ayah" dir="rtl" lang="ar">${wordsHtml}</div>
    <p class="practice-round__ref" dir="ltr">${session.surah}:${session.ayah}</p>

    ${resultHtml}

    <div class="practice-actions">
      ${
        !session.checked
          ? `
        <button type="button" class="btn btn--primary" data-action="practice-check" ${session.selected.size === 0 ? 'disabled' : ''}>${t('practice.check', lang)}</button>
      `
          : `
        <button type="button" class="btn btn--primary" data-action="practice-next">${t(session.mode === 'round' && session.qIndex + 1 >= session.questions.length ? 'practice.seeSummary' : 'practice.next', lang)}</button>
      `
      }
      <button type="button" class="btn btn--secondary btn--sm" data-action="practice-open">${t('practice.changeRule', lang)}</button>
    </div>
  </div>`;
}

/** End-of-round summary: gentle, factual, shame-free. Clean count, the
 *  round's best streak, and the Review path when anything was missed. */
export function buildPracticeSummary(state, session) {
  const prefs = tajweedPrefsOf(state);
  const lang = state.settings.language;
  const mode = session.answerMode === 'find-word' ? 'find-word' : 'find-spans';
  const results =
    session.mode === 'classify'
      ? session.questions.map((q, i) => ({ perfect: Boolean(session.results?.[i]?.perfect) }))
      : session.results;
  const total = results.length;
  const clean = results.filter((r) => r.perfect).length;
  const best = session.roundStreak;
  const missed = total - clean;
  const reviewable =
    weakTajweedRules(state.tajweedMissRecords).filter((id) =>
      ruleInConvention(id, prefs.convention)
    ).length > 0;
  const againRule =
    session.ruleId === 'review'
      ? reviewable
        ? 'review'
        : session.targetRuleId || 'mixed'
      : session.ruleId;
  return `
  <div class="tajweed-practice practice-summary">
    <h2 id="modal-title-practice">${t('practice.roundDone', lang)}</h2>
    <div class="practice-summary__score" role="status" aria-live="polite">
      <strong dir="ltr">${digits(clean, lang)}/${digits(total, lang)}</strong>
      <span>${t('practice.roundScore', lang, { n: digits(clean, lang), total: digits(total, lang) })}</span>
    </div>
    ${best > 1 ? `<p class="practice-summary__streak">${t('practice.streakOn', lang, { n: digits(best, lang) })}</p>` : ''}
    <p class="panel__subtext">${t(missed ? 'practice.summaryEncourage' : 'practice.summaryFlawless', lang)}</p>
    <div class="practice-summary__actions">
      <button type="button" class="btn btn--primary" data-action="practice-start" data-rule="${againRule}" data-mode="${mode}">${t('practice.again', lang)}</button>
      ${missed && reviewable ? `<button type="button" class="btn btn--secondary" data-action="practice-start" data-rule="review" data-mode="${mode}">${t('practice.reviewMistakes', lang)}</button>` : ''}
      <button type="button" class="btn btn--secondary btn--sm" data-action="practice-open">${t('practice.changeRule', lang)}</button>
    </div>
  </div>`;
}

/**
 * (v5.10.1) Guided rule lesson: the rule's own definition, its family
 * color, example ayahs drawn from the loaded drill pool (deep links the
 * reader jumps to and highlights), and the drill button. Pure template —
 * the handler loads the pool and passes validated examples.
 */
function renderRuleExampleText(text, ruleId, context) {
  const raw = String(text || '').trim();
  if (!raw) return '';
  const words = classifyConventionAyah(raw, context);
  return words
    .map((entry) => {
      const source = String(entry.word || '');
      const spans = (entry.spans || [])
        .filter((span) => span?.rule === ruleId)
        .sort((a, b) => a.start - b.start || a.end - b.end);
      if (!spans.length) return escapeHTML(source);
      let cursor = 0;
      const out = [];
      for (const span of spans) {
        const start = Math.max(cursor, Math.min(source.length, Number(span.start) || 0));
        const end = Math.max(start, Math.min(source.length, Number(span.end) || start));
        if (start > cursor) out.push(escapeHTML(source.slice(cursor, start)));
        if (end > start) {
          out.push(
            `<mark class="practice-lesson__mark" data-rule="${escapeHTML(ruleId)}">${escapeHTML(source.slice(start, end))}</mark>`
          );
          cursor = end;
        }
      }
      if (cursor < source.length) out.push(escapeHTML(source.slice(cursor)));
      return out.join('');
    })
    .join(' ');
}

export function buildPracticeLesson(state, ruleId, examples = []) {
  const lang = state.settings.language;
  const rule = tajweedRule(ruleId);
  if (!rule) return '';
  const list = Array.isArray(examples) ? examples : [];
  const meta = state.quran.meta?.surahs || [];
  const family = (TAJWEED_FAMILIES || []).find((f) => f.id === rule.family);
  const familyName = family ? pickLocale(family.name, lang) : rule.family;
  const color = effectiveRuleColor(tajweedPrefsOf(state), rule);
  const surahName = (s) => {
    const m = meta.find((x) => Number(x?.number) === Number(s));
    return m ? pickLocale({ en: m.nameTransliteration || m.nameEn, ar: m.nameAr }, lang) : `#${s}`;
  };
  const exampleCards = list
    .map((e) => {
      const ref = `${escapeHTML(surahName(e.s))} · ${t('practice.exampleRef', lang, { s: e.s, a: e.a })}`;
      const text = renderRuleExampleText(e.text, rule.id, {
        surah: e.s,
        ayah: e.a,
        convention: state.settings.tajweedConvention,
      });
      const hasMark = text.includes('practice-lesson__mark');
      return `
        <article class="practice-lesson__example-card">
          <div class="practice-lesson__example-head">
            <span>${ref}</span>
            <a class="practice-lesson__example-link" href="${buildHash(VIEWS.QURAN, { id: e.s, ay: String(e.a), ...mergeStudyContextParams({}, state) })}" data-action="navigate" data-view="${VIEWS.QURAN}" data-id="${e.s}" data-ay="${e.a}">
              ${escapeHTML(t('practice.lessonOpenAyah', lang))} ${icon(isRTL(lang) ? 'chevronLeft' : 'chevronRight', { size: 14 })}
            </a>
          </div>
          ${text ? `<p class="practice-lesson__ayah" dir="rtl" lang="ar">${text}</p>${hasMark ? `<p class="practice-lesson__legend"><span class="practice-lesson__legend-mark" aria-hidden="true"></span>${escapeHTML(t('practice.lessonHighlight', lang))}</p>` : ''}` : `<p class="panel__subtext">${escapeHTML(t('practice.lessonExampleUnavailable', lang))}</p>`}
        </article>`;
    })
    .join('');
  return `
  <div class="tajweed-practice practice-lesson">
    <h2 id="modal-title-practice">${escapeHTML(pickLocale(rule.name, lang))}</h2>
    <p class="practice-lesson__family"><span class="practice-rule__swatch"${color ? ` style="background:${color}"` : ' style="border-style:dashed"'}></span> ${escapeHTML(familyName)}</p>
    <h3 class="practice-lesson__heading">${t('practice.lessonWhat', lang)}</h3>
    <p class="practice-lesson__desc" dir="auto">${escapeHTML(pickLocale(rule.desc, lang))}</p>
    ${(() => {
      const cite = tajweedCitation(rule.id, lang);
      return cite
        ? `<p class="practice-lesson__source">${escapeHTML(t('tajweedCourse.source', lang))}: ${escapeHTML(cite.title)} ${escapeHTML(cite.lines)}</p>`
        : '';
    })()}
    <h3 class="practice-lesson__heading">${t('practice.lessonExamples', lang)}</h3>
    ${
      list.length
        ? `<div class="practice-lesson__examples">${exampleCards}</div>`
        : `<p class="panel__subtext">${t('practice.lessonEmpty', lang)}</p>`
    }
    <div class="practice-summary__actions">
      <button type="button" class="btn btn--primary" data-action="practice-start" data-rule="${rule.id}">${icon('play', { size: 15 })} ${t('practice.drillRule', lang)}</button>
      <button type="button" class="btn btn--secondary btn--sm" data-action="practice-open">${t('practice.backToRules', lang)}</button>
    </div>
  </div>`;
}

/**
 * The classify round (v5.17.20): "which rule is this?".
 *
 * Reachable at last — buildClassifyQuestion has existed, tested and tagged,
 * since the quiz engine landed, with no path to it from the UI.
 *
 * A wrong answer shows what the rule actually is, with its citation, and a
 * link to read the ayah. An MCQ that only says "wrong" teaches nothing, and
 * this app's whole premise is that a rule should arrive with its source.
 */
export function renderClassifyRoundHtml(state, session) {
  const lang = state.settings.language;
  if (!session || session.mode !== 'classify') return '';
  const q = session.questions?.[session.qIndex];
  if (!q) return '';

  const correct = TAJWEED_RULES.find((r) => r.id === q.correctAnswer);
  const correctCite = tajweedCitation(q.correctAnswer, lang);

  const options = q.options
    .map((id) => {
      const rule = TAJWEED_RULES.find((r) => r.id === id);
      const chosen = session.answer === id;
      const isRight = id === q.correctAnswer;
      let cls = 'tajweed-practice__option';
      if (session.checked && isRight) cls += ' tajweed-practice__option--right';
      if (session.checked && chosen && !isRight) cls += ' tajweed-practice__option--wrong';
      if (session.checked && !chosen && !isRight) cls += ' tajweed-practice__option--dim';
      return `<button type="button" class="${cls}" data-action="practice-classify" data-rule="${escapeHTML(id)}" ${session.checked ? 'disabled' : ''} aria-pressed="${chosen ? 'true' : 'false'}">
        <span class="tajweed-practice__option-name">${escapeHTML(pickLocale(rule?.name || { en: id, ar: id }, lang))}</span>
      </button>`;
    })
    .join('');

  const feedback = session.checked
    ? `<div class="tajweed-practice__feedback" role="status">
        <p class="tajweed-practice__verdict">${escapeHTML(
          t(
            session.answer === q.correctAnswer
              ? 'practice.classifyRight'
              : 'practice.classifyWrong',
            lang
          )
        )}</p>
        ${correct ? `<p class="tajweed-practice__explain">${escapeHTML(pickLocale(correct.desc, lang))}</p>` : ''}
        ${correctCite ? `<p class="tajweed-legend__source">${escapeHTML(t('tajweedCourse.source', lang))}: ${escapeHTML(correctCite.title)} ${escapeHTML(correctCite.lines)}</p>` : ''}
        <a class="link-btn link-btn--sm" href="${buildHash(VIEWS.QURAN, { id: q.s, ay: q.a })}" data-action="navigate" data-view="${VIEWS.QURAN}">${escapeHTML(t('practice.readAyah', lang, { n: q.a }))}</a>
      </div>`
    : '';

  const markedAyah = String(q.text || '')
    .split(/(\s+)/)
    .map((word, i, all) => {
      const index = all.slice(0, i + 1).filter((w) => w && !/^\s+$/.test(w)).length;
      return q.target && !/^\s+$/.test(word) && index === q.target.word
        ? `${escapeHTML(word.slice(0, q.target.start))}<mark>${escapeHTML(word.slice(q.target.start, q.target.end))}</mark>${escapeHTML(word.slice(q.target.end))}`
        : escapeHTML(word);
    })
    .join('');
  const last = session.qIndex + 1 >= session.questions.length;
  return `
  <div class="tajweed-practice tajweed-practice--classify">
    <h2 id="modal-title-practice" class="sr-only">${t('practice.classifyTitle', lang)}</h2>
    <p class="tajweed-practice__q">${t('practice.classifyQuestion', lang)}</p>
    <p class="tajweed-practice__ayah" dir="rtl" lang="ar">${markedAyah}</p>
    <div class="tajweed-practice__options" role="group" aria-label="${escapeHTML(t('practice.classifyQuestion', lang))}">${options}</div>
    ${feedback}
    <div class="practice-round__hud" aria-live="polite">
      <span class="practice-round__progress" dir="ltr">${t('practice.questionOf', lang, { n: digits(session.qIndex + 1, lang), total: digits(session.questions.length, lang) })}</span>
      ${session.roundStreak > 1 ? `<span class="practice-round__streak">${t('practice.streakOn', lang, { n: digits(session.roundStreak, lang) })}</span>` : ''}
    </div>
    ${
      session.checked
        ? `<div class="tajweed-practice__actions"><button type="button" class="btn btn--primary" data-action="practice-classify-next">${escapeHTML(t(last ? 'practice.seeSummary' : 'practice.next', lang))}</button></div>`
        : ''
    }
  </div>`;
}
