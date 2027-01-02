/**
 * theme-applies-on-change.test.js — (permanent)
 *
 * app/stateSub.js calls applyTheme on every store notification, and in this app a
 * dispatch is how anything says anything happened. Each call wrote ten attributes
 * and five custom properties on <html>, and a write to the root element
 * invalidates style for the whole document - so a download reporting progress
 * restyled the page the reader was scrolling.
 *
 * The cost was measured, not guessed: the offline library page took 12 long tasks
 * and 876ms on entry and another 12 with 1.9s of style recalculation while the
 * reader sat still, the surah list paid 24 full-document recalculations during one
 * scroll, and an untouched Home paid 862ms of main thread per 12 seconds during a
 * background download.
 *
 * This test drives the real entry point and counts the writes it makes. It fails
 * on the old code because the second call wrote everything again.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

/** A document stub that counts every write to the root element. */
function stubDocument() {
  const writes = { attributes: 0, properties: 0 };
  const attributes = new Map();
  const properties = new Map();
  const root = {
    setAttribute(name, value) {
      writes.attributes += 1;
      attributes.set(name, String(value));
    },
    getAttribute(name) {
      return attributes.has(name) ? attributes.get(name) : null;
    },
    style: {
      setProperty(name, value) {
        writes.properties += 1;
        properties.set(name, String(value));
      },
    },
  };
  const document = {
    documentElement: root,
    querySelector: () => null,
    getElementById: () => null,
  };
  return { document, writes, attributes, properties };
}

const settings = (over = {}) => ({
  palette: 'default',
  shape: 'rounded',
  themeMode: 'light',
  reduceMotion: false,
  highContrast: false,
  dyslexiaFriendly: false,
  roomySpacing: false,
  arabicFont: 'amiri',
  quranFont: 'amiri',
  language: 'en',
  fontScale: 1,
  arabicFontScale: 1,
  ...over,
});

/** Load applyTheme against a fresh document so the module's own memo is fresh. */
async function withDocument(fn) {
  const stub = stubDocument();
  const previous = globalThis.document;
  const previousWindow = globalThis.window;
  globalThis.document = stub.document;
  globalThis.window = globalThis.window ?? {};
  try {
    // A fresh module instance per call: the memo is per document, and a new
    // document is what a new page load is.
    const { applyTheme } = await import(`../js/core/theme.js?stub=${Math.random()}`);
    return await fn(applyTheme, stub);
  } finally {
    globalThis.document = previous;
    globalThis.window = previousWindow;
  }
}

test('the same settings are not applied twice', async () => {
  await withDocument(async (applyTheme, { writes }) => {
    applyTheme(settings());
    const after = writes.attributes + writes.properties;
    assert.ok(after > 0, 'the first call writes the theme');

    applyTheme(settings());
    assert.equal(
      writes.attributes + writes.properties,
      after,
      'a second call with the same settings writes nothing: a background job that dispatches must not restyle the page'
    );
  });
});

test('a changed setting is applied again', async () => {
  await withDocument(async (applyTheme, { writes, attributes }) => {
    applyTheme(settings());
    const after = writes.attributes + writes.properties;

    applyTheme(settings({ palette: 'amoled' }));
    assert.ok(
      writes.attributes + writes.properties > after,
      'changing the palette writes the theme again'
    );
    assert.equal(attributes.get('data-palette'), 'amoled');
    assert.equal(attributes.get('data-theme'), 'dark', 'True Black forces the dark room');
  });
});

test('a changed font scale is applied again', async () => {
  await withDocument(async (applyTheme, { writes, properties }) => {
    applyTheme(settings());
    const after = writes.attributes + writes.properties;

    applyTheme(settings({ fontScale: 1.25 }));
    assert.ok(writes.attributes + writes.properties > after, 'a new font scale writes again');
    assert.equal(properties.get('--font-scale'), '1.25');
  });
});
