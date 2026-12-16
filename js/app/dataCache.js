/**
 * app/dataCache.js — the one rule for what counts as a data cache.
 *
 * Three places decide it: the offline probe that measures what is on the
 * device, the enumeration that reports every data cache, and the clear that
 * deletes them. They used to answer differently - the probe and the
 * enumeration took any name ending `-data`, the clear required the app's own
 * prefix - so a renamed cache would have been measured and never deleted, and
 * the screen would have kept claiming downloads the clear could not reach.
 *
 * The rule is the clear's original one, unchanged in behaviour: the app's
 * prefix and the `-data` suffix. It accepts any version's cache, which is what
 * a reader who has not reloaded still holds (`nur-al-dhikr-v5.17.283-data`),
 * so a clear deletes the older one as well as the current one. The shell cache
 * (`<version>-shell`) never matches.
 */
const DATA_CACHE = /^nur-al-dhikr.*-data$/;

export function isDataCacheName(name) {
  return typeof name === 'string' && DATA_CACHE.test(name);
}
