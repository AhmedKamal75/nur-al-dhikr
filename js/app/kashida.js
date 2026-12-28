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
  if (!row.firstChild) return 0;
  const range = document.createRange();
  range.selectNodeContents(row);
  const rect = range.getBoundingClientRect();
  return rect.width;
}

/**
 * Stretch one row to its measure. Returns how many tatweels it took, or -1 when
 * the row has no word to stretch.
 */
export function stretchRow(row, measure) {
  const words = [...row.querySelectorAll('.qword')];
  if (!words.length) return -1;
  // the row stops justifying with spaces: the stretch is the justification now
  row.style.textAlign = 'right';
  row.style.textAlignLast = 'right';
  // The stretch carries the width; the face's own space stays as the gap. A
  // measured -0.14em reaches the reference's 0.08em and the words touch at
  // 1.9px on page 339 - the number is reachable and the page is not readable
  // there, because the print reaches 0.08em with wider glyphs, not narrower
  // gaps. So the gap is the face's own 0.22em until there is a face to match it.
  row.style.wordSpacing = 'normal';
  for (const w of words) {
    if (!w.dataset.clean) w.dataset.clean = w.textContent;
  }
  let placed = 0;
  let turn = 0;
  for (let guard = 0; guard < 600; guard += 1) {
    const short = measure - inkWidth(row);
    if (short <= 1.5) break;
    let done = false;
    for (let step = 0; step < words.length && !done; step += 1) {
      const w = words[(turn + step) % words.length];
      const positions = joinPositions(w.textContent);
      if (!positions.length) continue;
      // spread the stretches along the word rather than piling them in one join
      const at = positions[Math.floor((placed / words.length) % positions.length)];
      w.textContent = w.textContent.slice(0, at) + TATWEEL + w.textContent.slice(at);
      placed += 1;
      done = true;
    }
    if (!done) break;
    turn += 1;
  }
  // a stretch that overshoots is removed: the row may not pass the measure
  for (let guard = 0; guard < 40; guard += 1) {
    const over = inkWidth(row) - (measure - 1);
    if (over <= 0) break;
    let removed = false;
    for (let i = words.length - 1; i >= 0 && !removed; i -= 1) {
      const t = words[i].textContent;
      const at = t.lastIndexOf(TATWEEL);
      if (at === -1) continue;
      words[i].textContent = t.slice(0, at) + t.slice(at + 1);
      placed -= 1;
      removed = true;
    }
    if (!removed) break;
  }
  return placed;
}

/** Every row of every page under `root`, stretched to its own measure. */
export function stretchAll(root) {
  let total = 0;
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
      const n = stretchRow(row, measure);
      if (n > 0) total += n;
    }
  }
  return total;
}

/**
 * A copy from the page puts the ayah's own bytes on the clipboard, never the
 * rendered string: the tatweel exists only in what is drawn.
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
