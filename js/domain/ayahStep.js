/**
 * Neighbouring ayah in mushaf order.
 *
 * (C79) The step control must work before the neighbour's surah document has
 * ever been fetched, so the bounds come from the surah metadata's `ayahCount`
 * and never from `state.quran.surahs`. Reading the loaded docs instead would
 * make "next" dead at the end of the first loaded surah on a cold device.
 *
 * Crossing a surah boundary is a normal step: 2:286 -> 3:1, and 3:1 -> 2:286
 * backwards. Returns null at 1:1 (no previous) and 114:6 (no next), which the
 * caller renders as a disabled control rather than a missing one.
 */
export function ayahStepTarget(surahs, surah, ayah, dir) {
  const s = Number(surah);
  const a = Number(ayah);
  if (!Number.isInteger(s) || !Number.isInteger(a) || s < 1 || s > 114 || a < 1) return null;
  const countOf = (n) =>
    Number((surahs || []).find((x) => Number(x.number) === Number(n))?.ayahCount) || 0;
  const total = countOf(s);
  if (!total || a > total) return null;
  if (dir === 'prev') {
    if (a > 1) return { surah: s, ayah: a - 1 };
    if (s === 1) return null;
    const before = countOf(s - 1);
    return before ? { surah: s - 1, ayah: before } : null;
  }
  if (dir !== 'next') return null;
  if (a < total) return { surah: s, ayah: a + 1 };
  if (s === 114) return null;
  return { surah: s + 1, ayah: 1 };
}
