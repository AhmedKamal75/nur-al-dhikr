import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderAbout } from '../js/views/about.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CSS = fs.readFileSync(path.join(ROOT, 'assets/css/deslopify.css'), 'utf8');

const state = {
  settings: { language: 'en' },
  library: {
    documents: {
      core: {
        metadata: { name: { en: 'Core', ar: 'الأساس' }, source: { en: 'Local', ar: 'محلي' } },
      },
    },
  },
  customContent: {},
  install: { shellReady: true, installed: false, promptReady: false },
};

test('About keeps identity and capabilities visible while secondary material is disclosed', () => {
  const html = renderAbout(state, { install: { platform: 'desktop' } });
  assert.match(html, /class="about-hero"/);
  assert.match(html, /What you can do here/);
  // (v5.17.370) SOURCES IS NO LONGER A DISCLOSURE. The attribution page is a
  // promise to the reader - where the text, the hadith, the tafsir and the type
  // came from, and which of them has no settled licence - so it sits visible,
  // with the trust lines that used to be folded away inside it. Four
  // disclosures remain, and the assertions below check that the page is
  // visible and that all nine rows and the reader's-files block render.
  assert.equal((html.match(/class="panel about-disclosure"/g) || []).length, 4);
  assert.match(html, /<summary class="about-disclosure__summary">What.s new/);
  assert.match(html, /<summary class="about-disclosure__summary">Feature guide/);
  assert.match(html, /<summary class="about-disclosure__summary">Privacy/);
  assert.match(html, /<summary class="about-disclosure__summary">Offline/);
  assert.match(html, /class="panel about-sources"/, 'the attribution page is visible');
  assert.match(html, /class="about-sources__rows"/);
  assert.equal((html.match(/<li>/g) || []).length >= 9, true, 'the nine attribution rows render');
  assert.match(html, /Your own files/, 'the reader\u2019s files are labelled as theirs');
});

test('About secondary disclosures are collapsed by default in Arabic too', () => {
  const ar = renderAbout(
    { ...state, settings: { language: 'ar' } },
    { install: { platform: 'desktop' } }
  );
  // (v5.17.370) four disclosures, as in English: Sources is visible now.
  assert.equal((ar.match(/class="panel about-disclosure"/g) || []).length, 4);
  assert.doesNotMatch(ar, /<details[^>]* open/);
  assert.match(ar, /المصادر|الخصوصية|غير متصل/);
  assert.match(CSS, /:root\[dir='rtl'\] \.view--about \.about-disclosure__summary::before/);
  assert.match(
    CSS,
    /:root\[dir='rtl'\] \.view--about \.about-disclosure\[open\] \.about-disclosure__summary::before/
  );
});
