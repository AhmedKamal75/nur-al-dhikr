/**
 * js/app/kashida.js — the row is stretched at the joins, not between the words.
 *
 * (2026-12-28, 5.17.377) The print justifies a Qur'an line with kashida: it
 * lengthens the joins inside the words. We justify with spaces, and the reader
 * measured the result against the print and called it slop - our median gap was
 * 0.37em where the print's is 0.08em, below the space the typeface itself draws,
 * so no spacing value can reach it.
 *
 * THE ROW IS LAID OUT AT ITS NATURAL WIDTH AND THEN STRETCHED TO THE MEASURE.
 * That ordering is the whole change: kashida cannot be a pass bolted onto a
 * justified row, because a justified row has already spent the width on spaces
 * and a stretch pass then has nothing to add.
 *
 * WHAT IS NEVER TOUCHED: the data. A tatweel (U+0640) is inserted into the
 * RENDERED text only, at a position where the script joins - a letter stretches
 * forward unless it is one of the non-joining ones - and every word keeps its
 * clean bytes in `data-clean` so a copy puts the real ayah on the clipboard.
 *
 * MEASUREMENT IS DOM, NEVER CANVAS. A canvas advance for this face disagrees
 * with what the browser lays out, and a prototype that trusted the canvas cut
 * the left edge off every row on page 339. Any width that decides a layout is a
 * DOM width.
 */

/** Letters that do not join to the letter after them: a tatweel there draws a gap. */
const NON_JOINING_FORWARD = new Set([
  '\u0627', // ا
  '\u0623', // أ
  '\u0625', // إ
  '\u0622', // آ
  '\u062F', // د
  '\u0630', // ذ
  '\u0631', // ر
  '\u0632', // ز
  '\u0648', // و
  '\u0624', // ؤ
  '\u0629', // ة
  '\u0621', // ء
  '\u0649', // ى
  '\u0671', // ٱ
]);

const ARABIC = /[\u0600-\u06FF]/;
const TATWEEL = '\u0640';

/** The positions in a word where a tatweel extends a join rather than opening a gap. */
export function joinPositions(word) {
  const out = [];
  for (let i = 0; i < word.length - 1; i += 1) {
    if (ARABIC.test(word[i + 1]) && !NON_JOINING_FORWARD.has(word[i])) out.push(i + 1);
  }
  return out;
}

/**
 * The width the row actually draws, measured in the DOM over the whole row - the
 * words, the ayah medallions between them and the spaces the markup puts there.
 * Measuring only the .qword rects undercounted by 16.8px on page 339 and the
 * stretch then pushed the row 5% past the measure, which is scripture cut off the
 * left edge. A Range over the row's contents is what the reader sees.
 */
function inkWidth(row) {
  // (2026-12-28, 5.17.377) THE ROW'S OWN CHILDREN, NOT A RANGE OVER ITS
  // CONTENTS. A Range spans everything the row contains, including the trailing
  // marker and the spaces around it, so it read 343.9 on a row whose drawn span
  // was 334.3 - the stretch believed the row was filled, the residual pass
  // believed it too, and the left edge stayed 9.7px ragged while both reported
  // success. The elements' own rects are the ink the reader sees.
  // (5.17.385) ONE READ PER CHILD. This used to read every child's rect twice -
  // once in the filter, once in the map - and a CPU profile of a page turn
  // attributes 173.6ms of getBoundingClientRect to this function, the second
  // largest caller in the turn. The rects are the same object either way.
  const rects = [];
  for (const el of row.children) {
    const r = el.getBoundingClientRect();
    if (r.width > 0) rects.push(r);
  }
  if (!rects.length) return 0;
  const left = Math.min(...rects.map((r) => r.left));
  const right = Math.max(...rects.map((r) => r.right));
  return right - left;
}

/**
 * The tightest gap the page may draw, in CSS px. The print's own page puts its
 * words 2.13px apart (Main measured it), so 1.2px is the floor below which a
 * gap stops reading as a word break at all - and a negative gap is two words
 * overlapping, which no amount of fill justifies.
 */
const GAP_FLOOR_PX = 1.2;

/**
 * The word-spacing ladder. -0.14em is the value that lands the mean inter-word
 * gap at 0.09em on page 339 and 0.11em on 538, against the print's 0.08em. A
 * row that cannot hold the floor at -0.14em steps back one rung at a time, so
 * the tightness is chosen per row from what the row's own words allow.
 */
const SPACING_LADDER = [
  '-0.14em',
  '-0.13em',
  '-0.12em',
  '-0.11em',
  '-0.10em',
  '-0.09em',
  '-0.08em',
  '-0.06em',
  '-0.04em',
  '-0.02em',
  'normal',
];

/** The narrowest inter-word gap a row draws, in px. Negative means overlap. */
export function minGap(row) {
  const words = [...row.querySelectorAll('.qword')];
  // (5.17.385) ONE RECT PER WORD, NOT TWO PER PAIR. This read each neighbour
  // twice - once as the previous word's left edge and again as the current
  // word's right edge - so a fourteen-word row cost twenty-six reads, and it is
  // called twice per row per spacing rung. The rects are the same objects either
  // way; the gaps are arithmetic on one array.
  const rects = words.map((w) => w.getBoundingClientRect());
  let min = Infinity;
  for (let i = 1; i < rects.length; i += 1) {
    // the row is RTL: the next word sits to the LEFT, so the gap runs from the
    // previous word's left edge to this word's right edge
    const gap = rects[i - 1].left - rects[i].right;
    if (gap < min) min = gap;
  }
  return Number.isFinite(min) ? min : null;
}

/**
 * Fill one row to the target at the row's current word-spacing.
 *
 * (v5.17.385) MEASURE ONCE, WRITE ONCE - BOUNDED. This used to insert ONE tatweel
 * per iteration and re-measure the whole row after each one, up to 600 times: a
 * write/read pair per iteration, and every read is a forced layout of the row's
 * children. On a page whose rows sit short of the measure the loop ran to
 * exhaustion, which is the 778-877ms long task and the 380-940 layouts a reader
 * paid on every turn of Al-Baqarah's opening pages; on a page whose rows are
 * nearly full it exited after a few iterations, which is why the same code looked
 * free on page 13.
 *
 * The rows are independent - one row's stretch does not depend on another's - so
 * the work is: measure the row, learn what one tatweel is worth ONCE (in the DOM:
 * a canvas advance for this face disagrees with what the browser lays out, see
 * the file header), then place every tatweel the arithmetic asks for in a single
 * write pass. Two correction rounds cover the one thing arithmetic cannot: a
 * tatweel's advance is not perfectly linear once joining and kerning are
 * involved. After two rounds the row keeps its residual shortfall and says so -
 * a row 4px short of the measure is invisible, and closing it was never worth
 * six hundred layouts.
 */
function fillRow(row, words, measure) {
  const shortfall = () => measure - inkWidth(row);
  if (shortfall() <= 0.5) return 0;

  // One tatweel's worth, measured in the DOM: insert, read, remove, read.
  const probe = words.find((w) => joinPositions(w.textContent).length > 0) || null;
  let gain = 0;
  if (probe) {
    const before = shortfall();
    const at = joinPositions(probe.textContent)[0];
    probe.textContent = probe.textContent.slice(0, at) + TATWEEL + probe.textContent.slice(at);
    const after = shortfall();
    probe.textContent = probe.dataset.clean ?? probe.textContent.split(TATWEEL).join('');
    const measured = before - after;
    if (measured > 0.2) gain = measured;
  }
  if (!gain) {
    row.dataset.kashidaSlack = String(Math.max(0, shortfall()).toFixed(1));
    return 0;
  }

  let placed = 0;
  let turn = 0;
  // Two rounds, and the second one only corrects what the first could not know.
  for (let round = 0; round < 2; round += 1) {
    const short = shortfall();
    if (short <= 0.5) break;
    let need = Math.ceil(short / gain);
    if (need <= 0) break;
    let applied = 0;
    // Distribute the tatweels across the row's joins in one write pass: no reads
    // inside this loop, which is the whole point of the rewrite.
    while (need > 0 && applied < words.length * 4) {
      let progressed = false;
      for (let step = 0; step < words.length && need > 0; step += 1) {
        const w = words[(turn + step) % words.length];
        const positions = joinPositions(w.textContent);
        if (!positions.length) continue;
        const at = positions[Math.floor((placed / words.length) % positions.length)];
        w.textContent = w.textContent.slice(0, at) + TATWEEL + w.textContent.slice(at);
        placed += 1;
        applied += 1;
        need -= 1;
        progressed = true;
      }
      if (!progressed) break;
      turn += 1;
    }
    if (!applied) break;
  }

  // The overshoot pass is bounded the same way: at most two reads, not forty.
  for (let round = 0; round < 2; round += 1) {
    const over = inkWidth(row) - measure;
    if (over <= 0) break;
    let remove = Math.ceil(over / gain);
    let removed = 0;
    for (let i = words.length - 1; i >= 0 && remove > 0; i -= 1) {
      const t = words[i].textContent;
      const at = t.lastIndexOf(TATWEEL);
      if (at === -1) continue;
      words[i].textContent = t.slice(0, at) + t.slice(at + 1);
      placed -= 1;
      removed += 1;
      remove -= 1;
    }
    if (!removed) break;
  }
  return placed;
}

/**
 * Stretch one row to its measure. The spacing is chosen first and the kashida
 * fills what the spacing leaves: a tighter space means more of the width has to
 * come from the joins, which is the print's own order of operations. Returns
 * the tatweels placed, the spacing that held the floor, and the row's narrowest
 * gap - or nulls when the row has no word to stretch.
 */
/**
 * (5.17.385) TWO LAWS ABOUT THIS SURFACE, BOTH MEASURED ON A PAGE TURN.
 *
 * 1. READING THE SAME ELEMENTS TWICE INSIDE ONE FRAME COSTS ONE LAYOUT, NOT TWO.
 *    inkWidth was reading every child twice and minGap every word twice; taking
 *    one read each moved the task time (1.74s -> 1.28s) and the layout count not
 *    at all (511 -> 511).
 *
 * 2. WHAT COSTS A LAYOUT IS THE WRITE THAT DIRTIES IT. The page turn is still
 *    511 layouts against a ceiling of 160, and every one of them is a
 *    write-then-read transition: stretchRow sets a spacing or writes tatweels
 *    and then measures, once per rung of the ladder and up to three more times
 *    in the residual bisect, for every row. The fix is fewer transitions for the
 *    whole page - write all rows, measure all rows once, solve in arithmetic,
 *    write again, verify once - not fewer reads inside a row.
 *
 * So do not spend another day optimising reads here. Count transitions.
 */
export function stretchRow(row, measure) {
  const words = [...row.querySelectorAll('.qword')];
  if (!words.length) return { placed: -1, spacing: null, min: null };
  // the row stops justifying with spaces: the stretch is the justification now
  row.style.textAlign = 'right';
  row.style.textAlignLast = 'right';
  for (const w of words) {
    if (!w.dataset.clean) w.dataset.clean = w.textContent;
  }
  let result = { placed: 0, spacing: 'normal', min: null };
  const fillTarget = measure - 2.5;
  for (const spacing of SPACING_LADDER) {
    for (const w of words) w.textContent = w.dataset.clean;
    row.style.wordSpacing = spacing;
    const placed = fillRow(row, words, fillTarget);
    const min = minGap(row);
    result = { placed, spacing, min };
    // the floor binds: step back a rung and try again with the width spread
    // over more kashida and less space
    if (min === null || min >= GAP_FLOOR_PX) break;
  }
  // (2026-12-28, 5.17.377) THE RESIDUAL GOES INTO THE ROW'S OWN SPACING. The
  // kashida takes the bulk of the stretch, but a tatweel is a discrete step -
  // about 6px at this type - so a row lands up to one step short of the measure
  // and its left edge sits ragged (339: 2.7 to 33px short per row). The
  // remaining slack is closed in the row's own gaps instead, per row, which
  // lands the row ON the measure and leaves the gap varying by a fraction of a
  // pixel between rows. Spacing only ever widens here, so the floor cannot be
  // broken by this pass; a row that still cannot close reports its slack rather
  // than closing silently.
  const plainGaps = words.reduce(
    (n, w, i) => (i > 0 && words[i - 1].nextElementSibling === w ? n + 1 : n),
    0
  );
  const gaps = plainGaps || Math.max(1, words.length - 1);
  const fs = parseFloat(getComputedStyle(row).fontSize) || 16;
  const baseEm = parseFloat(row.style.wordSpacing) || 0;
  // (2026-12-28, 5.17.377) THE TARGET IS THE MEASURE MINUS THE OVERHANG. A row
  // filled to the measure sits at the box edge, and the face draws a mark past
  // the last glyph's advance, so the ink check sees an overflow at every scale
  // and the fit steps the type down until the overhang fits too - 20.75px to
  // 18.93px on page 339, 9% smaller letters bought for 2px of fill that nobody
  // can see. Filling to measure - 2.5 leaves the overhang its room, the fit
  // stops shrinking, and the type stays the print's.
  const OVERHANG_ALLOWANCE = 2.5;
  const target = measure - OVERHANG_ALLOWANCE;
  let short = target - inkWidth(row);
  if (short > 0.3) {
    // BISECT, DO NOT SOLVE. A linear guess from the same reading is off by
    // whatever the same-frame disagreement is, so the pass sets a spacing,
    // reads the drawn span again, and narrows - three iterations, every one of
    // them measured in the paint it will ship in. Word-spacing is linear in the
    // gaps, so two or three steps land inside 0.3px.
    let em = baseEm + short / (gaps * fs);
    let knownShort = baseEm;
    let knownLong = null;
    for (let i = 0; i < 3; i += 1) {
      row.style.wordSpacing = `${em.toFixed(3)}em`;
      const diff = target - inkWidth(row);
      short = diff;
      if (Math.abs(diff) <= 0.3) break;
      if (diff > 0) knownShort = em;
      else knownLong = em;
      em = knownLong === null ? em + diff / (gaps * fs) : (knownShort + knownLong) / 2;
    }
    row.style.wordSpacing = `${em.toFixed(3)}em`;
    short = target - inkWidth(row);
  }
  const finalMin = minGap(row);
  result.min = finalMin;
  if (finalMin !== null && finalMin < GAP_FLOOR_PX) {
    // the floor and the fill cannot both be served: the floor keeps the row,
    // and the shortfall is reported rather than closed
    row.dataset.kashidaFloorBound = finalMin.toFixed(2);
    result.floorBound = true;
  }
  if (short > 0.3) {
    row.dataset.kashidaSlack = short.toFixed(1);
    result.slack = +short.toFixed(1);
  } else {
    delete row.dataset.kashidaSlack;
  }
  return result;
}

/** Every row of every page under `root`, stretched to its own measure. */
export function stretchAll(root) {
  let total = 0;
  const spacings = {};
  for (const page of root.querySelectorAll('.mushaf-page')) {
    const measure = page.querySelector('.mushaf-page__text')?.clientWidth ?? 0;
    if (!measure) continue;
    for (const row of page.querySelectorAll('.mushaf-line')) {
      if (
        row.classList.contains('mushaf-line--banner') ||
        row.classList.contains('mushaf-line--basmala') ||
        row.classList.contains('mushaf-line--centered')
      )
        continue;
      const r = stretchRow(row, measure);
      if (r.placed > 0) total += r.placed;
      if (r.spacing) {
        spacings[r.spacing] = (spacings[r.spacing] ?? 0) + 1;
        row.dataset.kashidaSpacing = r.spacing;
      }
    }
  }
  // what the page actually chose, for the harness and for a reader report
  for (const page of root.querySelectorAll('.mushaf-page')) {
    page.dataset.kashidaSpacings = JSON.stringify(spacings);
    // how many rows the floor kept short - the honest description of the page,
    // and the number that says whether the page is as tight as the print
    page.dataset.kashidaFloorBound = String(
      page.querySelectorAll('[data-kashida-floor-bound]').length
    );
    page.dataset.kashidaSlackRows = String(page.querySelectorAll('[data-kashida-slack]').length);
    // (2026-12-28, 5.17.377) THE PAGE REPORTS ITS OWN EDGE. Every row's drawn span
    // is measured against the target it was given, and the worst shortfall on the
    // page is written where a walk can read it: a page whose left edge wanders
    // says so in a number instead of looking filled.
    const textEl = page.querySelector('.mushaf-page__text');
    if (textEl) {
      const target = textEl.clientWidth - 2.5;
      let worst = 0;
      for (const row of page.querySelectorAll('.mushaf-line')) {
        if (!row.querySelector('.qword')) continue;
        const els = [...row.children].filter((e) => e.getBoundingClientRect().width > 0);
        if (!els.length) continue;
        const rects = els.map((e) => e.getBoundingClientRect());
        const span = Math.max(...rects.map((r) => r.right)) - Math.min(...rects.map((r) => r.left));
        worst = Math.max(worst, target - span);
      }
      page.dataset.kashidaWorstSlack = worst.toFixed(1);
      const wrapEl = page.closest('.mushaf-page-wrap');
      page.dataset.kashidaScaleAtStretch = wrapEl
        ? wrapEl.style.getPropertyValue('--mushaf-fit-scale') || '(none)'
        : '(no wrap)';
    }
  }
  return total;
}

/**
 * Put a page back to its natural rows: every rendered word returns to its own
 * clean bytes and the row's spacing returns to the face's. This is what the
 * setting OFF means, and it is a pass rather than a re-render so a reader who
 * flips the switch sees the page change where it stands.
 */
export function unstretch(root) {
  for (const row of root.querySelectorAll('.mushaf-line')) {
    for (const w of row.querySelectorAll('.qword')) {
      if (w.dataset.clean) w.textContent = w.dataset.clean;
    }
    row.style.wordSpacing = '';
    delete row.dataset.kashidaSpacing;
  }
}

/**
 * A copy from the page puts the ayah's own bytes on the clipboard, never the
 * rendered string: the tatweel exists only in what is drawn.
 *
 * THE ONE KNOWN DIFFERENCE, recorded here so nobody chases it as a regression:
 * a byte comparison against `data/mushaf/<page>.json` fails on the order of the
 * shadda and the kasra. Our renderer writes kasra (U+0650) before shadda
 * (U+0651) - `لِّلَّهِ` - where the data writes shadda first. That is the
 * shadda-order class reported at 02:03 on 2026-12-28, a renderer/text question
 * for Ahmed, not a copy-path fault. The copy path itself is clean: no tatweel
 * reaches the clipboard.
 */
/* global Node, NodeFilter */
export function installCleanCopy(root) {
  root.addEventListener('copy', (event) => {
    const selection = document.getSelection();
    if (!selection || selection.isCollapsed) return;
    const anchor = selection.anchorNode;
    if (!anchor || !root.contains(anchor)) return;
    const clean = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const parent = node.parentElement;
        const cleanWord = parent?.dataset?.clean;
        if (cleanWord && parent.classList.contains('qword')) return cleanWord + ' ';
        return node.textContent.split(TATWEEL).join('');
      }
      return '';
    };
    const range = selection.getRangeAt(0);
    const fragment = range.cloneContents();
    const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_TEXT);
    let text = '';
    let node;
    while ((node = walker.nextNode())) text += clean(node);
    if (!text.trim()) return;
    event.clipboardData.setData('text/plain', text.replace(/\s+/g, ' ').trim());
    event.preventDefault();
  });
}
