import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const dataDir = new URL('../data/', import.meta.url);
// Plain JSON only — the .gz twins are binary and are checked byte-for-byte
// against these files in the parity test below.
const files = [
  ...readdirSync(new URL('quran/', dataDir))
    .filter((name) => name.endsWith('.json'))
    .map((name) => `quran/${name}`),
  ...readdirSync(new URL('mushaf/', dataDir))
    .filter((name) => name.endsWith('.json'))
    .map((name) => `mushaf/${name}`),
  ...readdirSync(new URL('hadith/', dataDir))
    .filter((name) => name.endsWith('.json'))
    .map((name) => `hadith/${name}`),
];

test('scripture corpora contain no replacement or control characters', () => {
  const offenders = [];
  for (const file of files) {
    const text = readFileSync(new URL(file, dataDir), 'utf8');
    if (text.includes('\uFFFD') || /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(text)) {
      offenders.push(file);
    }
  }
  assert.deepEqual(offenders, []);
});

// (2027-01-01, Main) WHAT THIS TEST MEASURES CHANGED WHEN THE PRETEST HOOK ARRIVED, and the change
// is written here rather than left to be discovered. This test SKIPS when the twins are absent - its
// first branch is `if (packaged.length === 0) t.skip(...)` - so on a clean checkout it exits 0 with
// the case skipped rather than red. The test that was actually RED on a clean tree is
// tests/offline-gzip.test.js, 10 pass 1 fail there, and the hook repairs that one by compressing
// before the suite starts; it repairs this one by turning a skip into a run.
// With the hook, the twins always exist, so this test no longer detects STALENESS (a stale local twin
// cannot survive the hook) and instead detects that compress-data is DETERMINISTIC - the same input
// bytes producing the same archive on this machine. If the hook is removed, this test goes back to
// skipping, which is a check that measures nothing while still passing. Remove the hook only together
// with this test.
test('generated scripture gzip twins match their plain JSON bytes', (t) => {
  const packaged = files.filter((file) => existsSync(new URL(`${file}.gz`, dataDir)));
  if (packaged.length === 0) {
    t.skip(
      'gzip twins are generated release artifacts and are absent from a clean source checkout'
    );
    return;
  }
  for (const file of files) {
    const packedUrl = new URL(`${file}.gz`, dataDir);
    assert.ok(existsSync(packedUrl), `${file}.gz is missing; run npm run compress-data`);
    const plain = readFileSync(new URL(file, dataDir));
    const packed = gunzipSync(readFileSync(packedUrl));
    assert.deepEqual(packed, plain, `${file}.gz is stale`);
  }
});

test('repaired Mushaf verses carry the expected verified words', () => {
  const expectations = {
    '24.json': ['2:156', 'مُّصِيبَةٞ'],
    '46.json': ['2:273', 'يَسۡـَٔلُونَ'],
    '91.json': ['4:81', 'ۚ'],
    '92.json': ['4:89', 'أَوۡلِيَآءَ'],
    '113.json': ['5:36', 'لِيَفۡتَدُوا۟'],
    '136.json': ['6:73', 'ٱلصُّورِ'],
    '156.json': ['7:50', 'ٱلۡمَآءِ'],
    '243.json': ['12:69', 'إِنِّىٓ'],
    '265.json': ['15:53', 'عَلِيمٍ'],
    '309.json': ['19:58', 'وَمِن'],
    '485.json': ['42:21', 'لَهُم'],
    '524.json': ['52:18', 'وَوَقَىٰهُمْ'],
    '530.json': ['54:41', 'ٱلنُّذُرُ'],
    '549.json': ['60:4', 'وَمَآ'],
  };
  for (const [name, [ref, word]] of Object.entries(expectations)) {
    const page = JSON.parse(readFileSync(new URL(`mushaf/${name}`, dataDir), 'utf8'));
    const [surah, ayah] = ref.split(':').map(Number);
    const text = page.chapters
      .find((chapter) => chapter.number === surah)
      ?.verses.find((verse) => verse.number === ayah)?.text;
    assert.ok(text?.includes(word), `${ref} contains ${word}`);
  }
});
