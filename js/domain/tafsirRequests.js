/**
 * domain/tafsirRequests.js — which tafsir texts are being fetched right now.
 *
 * (v5.17.341) The tafsir panel drew a skeleton for any bundled edition whose
 * text was not cached, and "not cached" was standing in for "on its way". On
 * the reading surface that turned a request nobody had made into three shimmer
 * bars that never resolved: measured 20s after an ayah tap, with no error and
 * no failed request, because no request existed. A skeleton has to mean
 * "coming", so the layer that starts the fetch records it here and the layer
 * that draws reads it.
 *
 * The registry is deliberately module state and not a store slice: it changes
 * on every fetch start and end, and a store dispatch per request would rebuild
 * the reader for a value only the panel's loading branch reads.
 */
const inFlight = new Set();

const key = (editionId, surah) => `${editionId}:${surah}`;

export function beginTafsirTextRequest(editionId, surah) {
  if (editionId == null || surah == null) return;
  inFlight.add(key(editionId, surah));
}

export function endTafsirTextRequest(editionId, surah) {
  if (editionId == null || surah == null) return;
  inFlight.delete(key(editionId, surah));
}

export function isTafsirTextInFlight(editionId, surah) {
  if (editionId == null || surah == null) return false;
  return inFlight.has(key(editionId, surah));
}
