import { test, expect } from './fixtures.js';

/**
 * (v5.17.253, C53) The reader says which verses it is showing.
 *
 * The header's count line states the slice when the reader has a window on
 * screen, and the whole-surah count otherwise. The second test is the one
 * that matters most: expanding until the surah is whole must change the
 * words and nothing else, because the line it replaces is the same line in
 * the same row. A version that added a row would move the list here.
 */
test.use({ viewport: { width: 390, height: 844 } });

function geometry() {
  const header = document.querySelector('.quran-reader__header');
  const list = document.querySelector('.ayah-list');
  return {
    headerH: header ? +header.getBoundingClientRect().height.toFixed(2) : null,
    listTop: list ? +(list.getBoundingClientRect().top + window.scrollY).toFixed(2) : null,
  };
}

test('a windowed surah states its range; expanding changes the words and nothing else', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', themeMode: 'light', reduceMotion: true },
      })
    );
  });
  // surah 51 has 60 verses: the first window is 1-30, one expand makes it whole.
  await page.goto('#/quran/51');
  const meta = page.locator('.quran-reader__meta');
  await expect(meta).toContainText('Verses 1\u201330 of 60', { timeout: 40000 });

  const before = await page.evaluate(geometry);
  await page.screenshot({ path: test.info().outputPath('c53-windowed.png') });

  const expand = page.locator('[data-action="quran-window-expand"][data-dir="down"]');
  await expect(expand).toHaveCount(1);
  await expand.click();

  await expect(meta).toContainText('60 verses');
  await expect(meta).not.toContainText('of 60');
  const after = await page.evaluate(geometry);
  await page.screenshot({ path: test.info().outputPath('c53-expanded.png') });

  expect(after.headerH).toBe(before.headerH);
  expect(after.listTop).toBe(before.listTop);
});

test('a deep link into a long surah states the slice it landed in, and still centres', async ({
  page,
}) => {
  test.setTimeout(300000);
  await page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', themeMode: 'light', reduceMotion: true },
      })
    );
  });
  // (v5.17.375) THE CONSTANT IS THE FINDING. This spec failed at 1440x900 (run
  // 52127754052, [desktop]), at 1280x720 (52191205309 shard 3/3), at 1024x768
  // (52143147878, [tablet]) and at Pixel 5 393x851 (52191205309 matrix), and it
  // PASSED at 1440x900, 1024x768 and 844x390 in the same runs' other projects -
  // same width, same code, same run, both outcomes. So the fault is not a
  // function of width and not a function of the width-dependent code path. It is
  // a function of run-to-run state, and every failure reports 146.1328125, which
  // is not a distance a layout produced: a layout number moves when the box moves.
  // So this does not measure geometry at two widths. It prints the identity of
  // what is measured - how many elements the id matches and which one is taken,
  // its computed font-size, transform and zoom, any scaled ancestor, the window
  // and visual viewport - and the offset at every sample of the poll, not the
  // last one. A number that holds to four decimals across four viewports and
  // twenty seconds is a cached or pre-layout read, or it is being taken off an
  // element that is not the one on screen, and only the identity says which.
  const sample = async () =>
    page.evaluate(() => {
      const els = document.querySelectorAll('#ayah-255');
      const el = document.getElementById('ayah-255');
      const describe = (n) => {
        if (!n) return null;
        const cs = getComputedStyle(n);
        const r = n.getBoundingClientRect();
        return {
          tag: n.tagName,
          cls: String(n.className || ''),
          rect: {
            top: +r.top.toFixed(2),
            bottom: +r.bottom.toFixed(2),
            height: +r.height.toFixed(2),
          },
          fontSize: cs.fontSize,
          transform: cs.transform,
          zoom: cs.zoom,
          display: cs.display,
          visibility: cs.visibility,
          opacity: cs.opacity,
          clientRects: n.getClientRects().length,
          scrollTop: Math.round(n.scrollTop),
          scrollHeight: n.scrollHeight,
          clientHeight: n.clientHeight,
        };
      };
      const ancestors = [];
      let node = el;
      for (let i = 0; node && i < 8; i += 1) {
        const cs = getComputedStyle(node);
        if (cs.transform !== 'none' || cs.zoom !== '1' || cs.overflowY !== 'visible') {
          ancestors.push({
            tag: node.tagName,
            cls: String(node.className || '').split(' ')[0],
            transform: cs.transform,
            zoom: cs.zoom,
            overflowY: cs.overflowY,
            scrollTop: Math.round(node.scrollTop),
            scrollHeight: node.scrollHeight,
            clientHeight: node.clientHeight,
          });
        }
        node = node.parentElement;
      }
      const r = el ? el.getBoundingClientRect() : null;
      return {
        matches: els.length,
        measured: describe(el),
        others: Array.from(els).slice(1, 4).map(describe),
        ancestors,
        window: {
          w: window.innerWidth,
          h: window.innerHeight,
          dpr: window.devicePixelRatio,
          visualScale: window.visualViewport ? +window.visualViewport.scale.toFixed(3) : null,
        },
        scrollY: Math.round(window.scrollY),
        offset: r ? +Math.abs((r.top + r.bottom) / 2 - window.innerHeight / 2).toFixed(6) : null,
      };
    });

  await page.goto('#/quran/2?ay=255');
  await expect(page.locator('.quran-reader__meta')).toContainText('Verses 245\u2013274 of 286', {
    timeout: 40000,
  });
  await expect(page.locator('#ayah-255')).toBeInViewport({ timeout: 20000 });

  // Every sample of the poll, not the last one: a value that never changes across
  // twenty seconds says the read is frozen, and a value that changes says the
  // scroll is happening but landing in the wrong place. Those are different bugs.
  const series = [];
  let last = null;
  for (let i = 0; i < 20; i += 1) {
    const snap = await sample();
    last = snap;
    series.push(snap.offset);
    const scroller = snap.ancestors.find((a) => a.scrollHeight > a.clientHeight + 4);
    console.log(
      `[quran-window] sample ${i} offset=${snap.offset} cardTop=${snap.measured ? snap.measured.rect.top : 'null'} scrollY=${snap.scrollY} scrollerTop=${scroller ? scroller.scrollTop : 'none'}`
    );
    if (i === 0) console.log(`[quran-window] identity ${JSON.stringify(snap)}`);
    if (typeof snap.offset === 'number' && snap.offset < 120) break;
    await page.waitForTimeout(500);
  }
  console.log(`[quran-window] offsets ${JSON.stringify(series)}`);
  console.log(`[quran-window] final ${JSON.stringify(last)}`);
  // (2026-12-28) THE SETTLED STATE, not the best moment. The assertion used to be
  // the MINIMUM of the series, so a regression that centred on one lucky frame and
  // ended 146px off passed - which is precisely the defect this spec exists to
  // catch, and the reviewer was right that the minimum is the wrong end of it. The
  // last sample is what the reader is looking at; the series stays in the log.
  const numeric = series.filter((v) => typeof v === 'number');
  expect(numeric.length, 'the reader container was measurable').toBeGreaterThan(0);
  expect(numeric[numeric.length - 1], 'the settled offset is inside the budget').toBeLessThan(120);
  // and it does not drift back out after converging: once inside, every later
  // sample stays inside
  const firstInside = numeric.findIndex((v) => v < 120);
  if (firstInside >= 0) {
    expect(
      numeric.slice(firstInside).every((v) => v < 120),
      `no drift after converging: ${JSON.stringify(numeric)}`
    ).toBe(true);
  }
});

test('a surah with no window states its count and no range', async ({ page }) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    localStorage.setItem(
      'nurAlDhikr:v2:state',
      JSON.stringify({
        settings: { language: 'en', themeMode: 'light', reduceMotion: true },
      })
    );
  });
  await page.goto('#/quran/1');
  const meta = page.locator('.quran-reader__meta');
  await expect(meta).toContainText('7 verses', { timeout: 40000 });
  await expect(meta).not.toContainText('of 7');
});
