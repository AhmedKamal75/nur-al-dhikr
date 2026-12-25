/**
 * domain/surahMeta.js — the surah names, available to renderers that have no
 * state. (v5.17.341)
 *
 * The Arabic reference line drops `reference.book` and `reference.chapter`
 * because those ship in English, and on a Qur'anic card those two fields ARE
 * the surah: an Arabic reader got «القرآن الكريم · 23» where the English read
 * "Quran · Al-A'raf · 7 · 23". Measured across all nine catalogs, 56 cards name
 * no surah at all in Arabic and 124 name one in English that Arabic does not.
 *
 * The names live in `data/quran-meta.json`, which the app fetches lazily and
 * keeps in the store. Two of the three renderers that build a reference line
 * have state (the card and the focus view); the share card does not, and it
 * draws the same citation onto a canvas. Threading a list parameter through
 * three call sites is how a fourth call site gets forgotten later, so the
 * loader records the list here once and every renderer reads it — the same
 * shape as domain/tafsirRequests.js, and for the same reason: a value the
 * render layer needs and the fetch layer owns.
 *
 * Empty until the meta loads. A caller that gets '' keeps its own honest
 * fallback rather than inventing a name.
 */
let surahs = [];

export function setSurahMetaList(list) {
  surahs = Array.isArray(list) ? list : [];
}

export function surahMetaLoaded() {
  return surahs.length > 0;
}

/** The Arabic name of surah `number`, or '' when the list is not loaded. */
export function surahNameAr(number) {
  const n = Number(number);
  if (!Number.isFinite(n) || n < 1 || n > 114) return '';
  const meta = surahs.find((s) => Number(s.number) === n);
  return meta && typeof meta.nameAr === 'string' ? meta.nameAr.trim() : '';
}
