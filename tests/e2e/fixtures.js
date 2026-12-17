/**
 * Shared e2e fixtures. One job: make the suite's own storage state survive a
 * spec's seed.
 *
 * playwright.config.js ships `.state/no-background-prefetch.json`, which sets
 * `settings.offlineEssentialsAuto: false`. That flag is the only thing stopping
 * the app warming the whole corpus in the background shortly after boot, and the
 * config's comment states the contract this file now enforces: "the per-spec
 * addInitScript seeds in this suite merge rather than replace, so seeding one
 * pref here is compatible with them."
 *
 * They did not. A spec that writes `nurAlDhikr:v2:state` in addInitScript
 * replaced the key wholesale, which silently switched the prefetch back on. That
 * is how a deep-link spec ended up racing a 721-file download and failing on
 * loaded runners, first at phone-landscape in 5.17.293 and then at phone in
 * 5.17.295: the reader was carried past the verse by a page that was still
 * growing under a corpus download.
 *
 * The merge happens in the page at document start, before the app reads the key:
 * every write to that key is merged over the shipped settings, so a spec that
 * sets a setting still sets it and a spec that says nothing about the prefetch
 * keeps the suite's default. A spec that wants the prefetch on says so explicitly
 * and wins, which is what tests/e2e/offline-essentials.spec.js does.
 */
import { test as base, expect } from '@playwright/test';

/** The settings the shipped storage state carries and every seed must keep. */
const SHIPPED_SETTINGS = { offlineEssentialsAuto: false };

export const test = base.extend({
  context: async ({ context }, use) => {
    await context.addInitScript((shipped) => {
      const KEY = 'nurAlDhikr:v2:state';
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function setItem(key, value) {
        if (key === KEY && typeof value === 'string') {
          try {
            const parsed = JSON.parse(value);
            // Only this build's own minimal seeds are merged. A payload that
            // names a schemaVersion or an appVersion is a deliberate historical
            // or foreign shape, and its exact bytes are usually the subject of
            // the spec (future-payload-guard, cross-tab-stale), so it is left
            // byte-identical.
            if (parsed && parsed.schemaVersion === undefined && parsed.appVersion === undefined) {
              parsed.settings = { ...shipped, ...(parsed.settings || {}) };
              value = JSON.stringify(parsed);
            }
          } catch {
            // A malformed seed is the spec's problem, not this shim's.
          }
        }
        return original.call(this, key, value);
      };
    }, SHIPPED_SETTINGS);
    await use(context);
  },
});

export { expect };
