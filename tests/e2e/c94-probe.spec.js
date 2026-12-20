/**
 * c94-probe.spec.js — TEMPORARY. Delete this file once it has answered.
 *
 * Two questions the C94 gate cannot settle by reading code.
 *
 * 1. Offline on WebKit. `offline-essentials.spec.js` fails on WebKit with the
 *    app's own "Couldn't load this" state; chromium passes. The spec cuts the
 *    network with `context.setOffline(true)`, which is Playwright emulating
 *    offline inside the browser. A probe that only swaps in `context.route`
 *    cannot settle it: interception is a browser-level feature, and whether it
 *    also covers a service worker's own fetches is exactly the unknown. If it
 *    does not, the worker fetches successfully from the network, the page
 *    renders, and the probe reports a working cache that was really a working
 *    network — a false negative that answers.
 *
 *    So this probe serves the app from a server it owns, counts every request
 *    that server receives, and for the second arm closes that server: the
 *    origin is gone, no socket accepts, and nothing can be served over the
 *    network by anything. Request counts before and after each arm say whether
 *    the worker reached the network when the network was only emulated.
 *
 * 2. Fullscreen on WebKit. The rewritten `mushaf-zoom.spec.js` cannot click the
 *    settings control inside `.mushaf-fs-controls` on WebKit. This samples the
 *    fullscreen state and the control's visibility over three seconds, so the
 *    answer is a timeline rather than a guess.
 *
 * Every arm reports; nothing here asserts a product behaviour.
 */
import { test, expect } from './fixtures.js';
import http from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import path from 'node:path';

test.use({ serviceWorkers: 'allow' });

const KEY = 'nurAlDhikr:v2:state';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

/** A static server this spec owns, on an ephemeral port, counting every hit. */
function startServer() {
  const root = process.cwd();
  const hits = [];
  const server = http.createServer((req, res) => {
    let file = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    if (file.endsWith('/')) file += 'index.html';
    const full = path.join(root, file);
    if (!full.startsWith(root)) {
      res.statusCode = 403;
      res.end();
      return;
    }
    let size;
    try {
      size = statSync(full).size;
    } catch {
      hits.push(`${req.method} ${file} 404`);
      res.statusCode = 404;
      res.end('not found');
      return;
    }
    hits.push(`${req.method} ${file} 200`);
    res.setHeader(
      'Content-Type',
      TYPES[path.extname(full).toLowerCase()] || 'application/octet-stream'
    );
    res.setHeader('Content-Length', size);
    res.statusCode = 200;
    createReadStream(full).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, hits, port: server.address().port }));
  });
}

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
async function warm(page, base) {
  await page.goto(`${base}#/home`);
  await expect(page.locator('#main')).not.toBeEmpty({ timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.goto(`${base}#/offline`);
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
  test.setTimeout(1_800_000);
  const { server, hits, port } = await startServer();
  const base = `http://127.0.0.1:${port}/`;
  console.log(`[c94-probe] engine=${browserName} port=${port}`);

  // Arm 1 — the instrument the real spec uses: Playwright's own offline switch.
  // The server stays up, so anything the worker still fetches over the network
  // is counted here.
  const emulatedCtx = await browser.newContext({ serviceWorkers: 'allow' });
  await optIntoPrefetch(emulatedCtx);
  const emulatedPage = await emulatedCtx.newPage();
  const emulatedStored = await warm(emulatedPage, base);
  const emulatedBefore = hits.length;
  await emulatedCtx.setOffline(true);
  const emulatedGoto = await emulatedPage
    .goto(`${base}#/quran?id=112`)
    .then(() => 'ok')
    .catch((e) => String(e).split('\n')[0].slice(0, 90));
  const emulatedSeen = await report(emulatedPage, 'setOffline');
  const emulatedHits = hits.length - emulatedBefore;
  console.log(
    `[c94-probe] setOffline stored=${emulatedStored} goto=${emulatedGoto} serverHits=${emulatedHits}`
  );
  await emulatedCtx.setOffline(false);
  await emulatedCtx.close();

  // Arm 2 — the network actually gone: this spec's own origin closes its server.
  const deadCtx = await browser.newContext({ serviceWorkers: 'allow' });
  await optIntoPrefetch(deadCtx);
  const deadPage = await deadCtx.newPage();
  const deadStored = await warm(deadPage, base);
  const deadBefore = hits.length;
  server.close();
  server.closeAllConnections?.();
  const refused = await fetch(`${base}data/catalog.json`)
    .then((r) => `served:${r.status}`)
    .catch((e) => `refused:${e.cause?.code || e.code || e.message}`);
  console.log(
    `[c94-probe] origin-dead stored=${deadStored} listening=${server.listening} selfFetch=${refused} hitsBefore=${deadBefore}`
  );
  const deadGoto = await deadPage
    .goto(`${base}#/quran?id=112`)
    .then(() => 'ok')
    .catch((e) => String(e).split('\n')[0].slice(0, 90));
  const deadSeen = await report(deadPage, 'origin-dead');
  console.log(
    `[c94-probe] origin-dead goto=${deadGoto} serverHits=${hits.length - deadBefore} emulatedArrived=${emulatedSeen.arrived} deadArrived=${deadSeen.arrived} engine=${browserName}`
  );
  await deadCtx.close();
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
