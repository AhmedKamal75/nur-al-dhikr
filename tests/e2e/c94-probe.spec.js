/**
 * c94-probe.spec.js — TEMPORARY. Delete this file once it has answered.
 *
 * Two questions the C94 gate cannot settle by reading code:
 *
 * 1. Offline on WebKit. `offline-essentials.spec.js` fails on WebKit with the
 *    app's own "Couldn't load this" state, while chromium passes. The spec cuts
 *    the network with `context.setOffline(true)`, which is Playwright emulating
 *    offline inside the browser. The honest cut is the network being gone: no
 *    request leaves the page. `context.route(abort)` gives that without killing
 *    the shared webServer (three engine projects run against one server, so a
 *    killed server would corrupt the other two engines' arms). Same warm-up,
 *    same batch, same navigation, one difference: how the network dies.
 *
 * 2. Fullscreen on WebKit. The rewritten `mushaf-zoom.spec.js` cannot click the
 *    settings control inside `.mushaf-fs-controls` on WebKit. This samples the
 *    fullscreen state and the control's visibility over three seconds, so the
 *    answer is a timeline rather than a guess.
 *
 * Every arm reports; nothing here asserts a product behaviour.
 */
import { test, expect } from './fixtures.js';

test.use({ serviceWorkers: 'allow' });

const KEY = 'nurAlDhikr:v2:state';
const BASE = `http://127.0.0.1:${process.env.E2E_PORT ?? 8123}/`;

/** The real spec's opt-in, verbatim in effect: prefetch on for this tab. */
async function optIntoPrefetch(context) {
  await context.addInitScript((key) => {
    try {
      if (sessionStorage.getItem('prefetch-opt-in')) return;
      sessionStorage.setItem('prefetch-opt-in', '1');
      const raw = localStorage.getItem(key);
      const state = raw ? JSON.parse(raw) : {};
      state.settings = { ...(state.settings || {}), offlineEssentialsAuto: true };
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* the app default is already on */
    }
  }, KEY);
}

/** Warm the corpus the way the real spec does, and wait on its own marker. */
async function warm(page) {
  await page.goto(`${BASE}#/home`);
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.goto(`${BASE}#/offline`);
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 20000 });
  return page
    .waitForFunction(
      () => {
        const raw = localStorage.getItem('nurAlDhikr:v2:state');
        if (!raw) return false;
        const s = JSON.parse(raw);
        const off = s?.settings?.offline || {};
        const q = off.quran;
        const m = off.mushaf;
        return q && m && Number(q.total) > 0 && q.done === q.total && m.done === m.total;
      },
      null,
      { timeout: 300000, polling: 1000 }
    )
    .then(() => true)
    .catch(() => false);
}

/** Report what the reader would see, waiting on the fact rather than a clock. */
async function report(page, label) {
  const arrived = await page
    .waitForFunction(() => document.querySelectorAll('[data-action="word-tap"]').length > 0, null, {
      timeout: 25000,
    })
    .then(() => true)
    .catch(() => false);
  const seen = await page.evaluate(() => {
    const main = document.getElementById('main');
    const text = main?.innerText || '';
    return {
      wordTaps: document.querySelectorAll('[data-action="word-tap"]').length,
      error: /couldn['’]?t load|check your connection/i.test(text),
      textLen: text.length,
      hash: location.hash,
    };
  });
  console.log(
    `[c94-probe] ${label} arrived=${arrived} wordTaps=${seen.wordTaps} error=${seen.error} textLen=${seen.textLen} hash=${seen.hash}`
  );
  return { arrived, ...seen };
}

test('c94-probe: offline arms', async ({ browser, browserName }) => {
  test.setTimeout(1_200_000);

  // Arm 1: Playwright's own offline switch — what the real spec uses.
  const offlineCtx = await browser.newContext({ serviceWorkers: 'allow' });
  await optIntoPrefetch(offlineCtx);
  const offlinePage = await offlineCtx.newPage();
  const offlineStored = await warm(offlinePage);
  await offlineCtx.setOffline(true);
  const offlineGoto = await offlinePage
    .goto(`${BASE}#/quran?id=112`)
    .then(() => 'ok')
    .catch((e) => String(e).split('\n')[0].slice(0, 90));
  console.log(`[c94-probe] setOffline stored=${offlineStored} goto=${offlineGoto}`);
  await report(offlinePage, 'setOffline');
  await offlineCtx.setOffline(false);
  await offlineCtx.close();

  // Arm 2: the network gone — every request aborted before it leaves the page.
  const deadCtx = await browser.newContext({ serviceWorkers: 'allow' });
  await optIntoPrefetch(deadCtx);
  const deadPage = await deadCtx.newPage();
  const deadStored = await warm(deadPage);
  await deadCtx.route('**/*', (route) => route.abort());
  const deadGoto = await deadPage
    .goto(`${BASE}#/quran?id=112`)
    .then(() => 'ok')
    .catch((e) => String(e).split('\n')[0].slice(0, 90));
  console.log(`[c94-probe] route-abort stored=${deadStored} goto=${deadGoto}`);
  await report(deadPage, 'route-abort');
  await deadCtx.unroute('**/*');
  await deadCtx.close();

  console.log(`[c94-probe] engine=${browserName}`);
});

test('c94-probe: fullscreen controls', async ({ page, browserName }) => {
  test.setTimeout(180_000);
  await page.goto('#/mushaf?page=1');
  await expect(page.locator('.mushaf-page__text').first()).toBeVisible({ timeout: 30000 });
  await page.locator('[data-action="mushaf-toggle-fullscreen"]').first().click();
  for (let i = 0; i < 7; i += 1) {
    const state = await page.evaluate(() => {
      const ctrls = document.querySelector('.mushaf-fs-controls');
      const btn = document.querySelector(
        '.mushaf-fs-controls [data-action="mushaf-open-settings"]'
      );
      const cs = ctrls ? getComputedStyle(ctrls) : null;
      const rect = btn?.getBoundingClientRect();
      return {
        fs: document.body.classList.contains('is-mushaf-fullscreen'),
        native: !!document.fullscreenElement,
        ctrls: !!ctrls,
        display: cs?.display ?? null,
        opacity: cs?.opacity ?? null,
        visibility: cs?.visibility ?? null,
        btnW: rect ? Math.round(rect.width) : null,
        btnH: rect ? Math.round(rect.height) : null,
      };
    });
    console.log(`[c94-probe] fs engine=${browserName} t=${i * 500}ms ${JSON.stringify(state)}`);
    await page.waitForTimeout(500);
  }
});
