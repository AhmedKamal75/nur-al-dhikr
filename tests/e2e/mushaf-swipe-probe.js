/**
 * tests/e2e/mushaf-swipe-probe.js — B167 probe for mushaf-physical-swipe.
 *
 * On the faacd783 main build the (en) case reddened at one line: after a
 * successful ArrowLeft (page 3 -> 4), ArrowRight left the route at page=4 for
 * the whole five-second window. Two different bugs produce that shape and a
 * screenshot cannot tell them apart:
 *
 *   a) the keypress never reached the app (focus elsewhere, an overlay eating
 *      it, the event target not what the handler listens on), or
 *   b) the keypress arrived and the route change was swallowed (a handler that
 *      declined because a drag/animation was still settling, or a navigation
 *      that was replaced before it committed).
 *
 * The probe records which one happened: every keydown the document sees (key,
 * target, whether it was already prevented, the route at that instant), every
 * hashchange with the route before and after, and the elapsed time since the
 * last key. It asserts nothing and changes no product code, and it prints on
 * green runs too, so a passing run shows the latency the key had.
 */

/** Install the recorder. Call before `page.goto`. */
export async function installMushafKeyProbe(page) {
  await page.addInitScript(() => {
    const now = () => Math.round(performance.now());
    const probe = { keys: [], hashes: [], installedAt: now() };
    window.__mushafProbe = probe;
    window.addEventListener(
      'keydown',
      (e) => {
        const t = e.target;
        probe.keys.push({
          key: e.key,
          at: now(),
          hash: location.hash,
          target:
            t && t.tagName
              ? `${t.tagName.toLowerCase()}${t.dataset && t.dataset.action ? `[${t.dataset.action}]` : ''}`
              : 'unknown',
          defaultPrevented: e.defaultPrevented,
          repeat: e.repeat === true,
        });
      },
      true // capture: records the key even if something below stops it
    );
    window.addEventListener('hashchange', (e) => {
      probe.hashes.push({ at: now(), from: e.oldURL, to: e.newURL });
    });
  });
}

/**
 * Print and attach one probe line. `label` says where in the test it was taken.
 * The line answers the question the red left open: did the key arrive, and did
 * the route move after it?
 */
export async function reportMushafKeyProbe(page, testInfo, label) {
  const dump = await page.evaluate(() => {
    const p = window.__mushafProbe || { keys: [], hashes: [] };
    return {
      keys: p.keys.slice(-6),
      hashes: p.hashes.slice(-6),
      hashNow: location.hash,
      activeEl:
        document.activeElement && document.activeElement.tagName
          ? `${document.activeElement.tagName.toLowerCase()}${document.activeElement.dataset?.action ? `[${document.activeElement.dataset.action}]` : ''}`
          : 'none',
      dragStage: document.querySelectorAll('.mushaf-drag-stage').length,
    };
  });
  const lastKey = dump.keys.at(-1) || null;
  const movedAfterLastKey =
    lastKey != null && dump.hashes.some((h) => h.at >= lastKey.at) ? true : false;
  const line =
    `[mushaf-swipe-probe] ${label} hashNow=${dump.hashNow} activeEl=${dump.activeEl} ` +
    `dragStage=${dump.dragStage} keys=${JSON.stringify(dump.keys.map((k) => `${k.key}@${k.at}:${k.hash}:${k.target}${k.defaultPrevented ? ':prevented' : ''}`))} ` +
    `hashChanges=${JSON.stringify(dump.hashes.map((h) => `${h.from.split('#')[1]}->${h.to.split('#')[1]}@${h.at}`))} ` +
    `routeMovedAfterLastKey=${movedAfterLastKey}`;
  console.log(line);
  await testInfo.attach('mushaf-swipe-probe.json', {
    body: JSON.stringify({ line, routeMovedAfterLastKey: movedAfterLastKey, ...dump }, null, 2),
    contentType: 'application/json',
  });
  return { line, routeMovedAfterLastKey: movedAfterLastKey, ...dump };
}
