#!/usr/bin/env python3
"""scripts/font-coverage.py — what each shipped face can actually draw.

WHY THIS EXISTS
On 2026-12-25 a reader reported tashkeel and tajweed faults in Surah As-Sajdah
and Surah Al-Waqi'ah. The corpus was not the fault and the renderer was not
inserting anything: the mushaf's DEFAULT face, Amiri Quran, has no glyph for
U+065E, and the corpus uses that mark 1,807 times across 97 surahs - including
both surahs he read. The mark was drawn by a fallback face, at a different
weight and position from the letters around it, which looks like bad tashkeel
and is not in the data.

No data check could have found that. This is the check that can: enumerate every
codepoint the corpus uses, measure each shipped face's cmap against the list, and
write the result down so a test can hold the line.

WHY A GENERATED ARTIFACT AND A TEST
Reading a WOFF2 cmap needs fontTools and brotli, which are not dependencies of
this repository and never will be for a gate step. So this script does the
measuring (run by hand, or after adding a face) and writes
`scripts/font-coverage.json`: for each face, the SHA-256 of the file it measured and
the sorted codepoints it covers. `tests/font-coverage.test.js` then asserts two
things without any Python at all:

  1. the corpus's Arabic codepoints are a subset of the PRIMARY face's coverage;
  2. each face's recorded SHA-256 still matches the file on disk.

The second is what keeps the first honest. Swap a font, or edit one, and the test
fails until this script is run again - so the coverage claim can never be a stale
transcript of a file nobody has.

Usage:
    python3 scripts/font-coverage.py            # measure and write
    python3 scripts/font-coverage.py --check    # exit 1 if the artifact is stale
"""
import glob
import hashlib
import json
import re
import sys
import unicodedata

from fontTools.ttLib import TTFont

ROOT = __import__('os').path.dirname(__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
OUT = f'{ROOT}/scripts/font-coverage.json'

# Every face the app ships and can put in front of a reader. The key is the CSS
# family name, because that is what the stacks in js/core/config/views.js say.
FACES = [
    ('Amiri Quran', 'assets/fonts/AmiriQuran.woff2'),
    ('Amiri', 'assets/fonts/Amiri-Regular.woff2'),
    ('Scheherazade New', 'assets/fonts/ScheherazadeNew-Regular.woff2'),
    # (2026-12-28) the face the mushaf page ships in, served as the TTF the app
    # carries (byte-identical to the Android asset), not a WOFF2 conversion.
    ('KFGQPC Hafs', 'assets/fonts/kfgqpc-hafs-uthmanic-v22.ttf'),
]

ARABIC_RANGES = [(0x0600, 0x06FF), (0x0750, 0x077F), (0x08A0, 0x08FF), (0xFB50, 0xFDFF), (0xFE70, 0xFEFF)]


def is_arabic(cp):
    return any(lo <= cp <= hi for lo, hi in ARABIC_RANGES)


def _first_family(stack):
    return stack.split(',')[0].strip().strip('\'"')


def default_mushaf_face():
    """The face the mushaf draws with when the reader has chosen nothing, read
    out of the code rather than assumed: DEFAULT_MUSHAF_FONT names an id, and
    that id's `family` in MUSHAF_FONTS starts with the face that draws it."""
    views = open(f'{ROOT}/js/core/config/views.js', encoding='utf-8').read()
    chosen = re.search(r"export const DEFAULT_MUSHAF_FONT = '([^']+)'", views).group(1)
    block = re.search(r"id: '%s',[\s\S]*?family: (\"[^\"]+\"|'[^']+')" % re.escape(chosen), views)
    return _first_family(block.group(1).strip('"\''))


def reading_face():
    """The classic reader renders with var(--font-arabic); its stack lives in
    assets/css/variables.css."""
    css = open(f'{ROOT}/assets/css/variables.css', encoding='utf-8').read()
    block = re.search(r'--font-arabic:\s*([\s\S]*?);', css)
    return _first_family(block.group(1))


def js_string(rel, name):
    """The value of an exported string constant, escapes decoded.

    Two constants are read from the tree rather than restated here, because a
    corpus that restates what the app renders is a second copy that can drift.
    """
    src = open(f'{ROOT}/{rel}', encoding='utf-8').read()
    raw = re.search(r"export const %s =\s*'((?:[^'\\]|\\.)*)'" % name, src)
    if not raw:
        raise SystemExit(f'font-coverage: {name} not found in {rel}')
    return re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m.group(1), 16)), raw.group(1))


def surface_extras(surface, doc):
    """What one file of a corpus renders BESIDES its verse text.

    The corpus is everything the surface draws, not just the verses: the reader
    prints its surah's name in the header and a basmala above the text, and the
    mushaf page prints a banner per surah and its own basmala. A verse-only
    corpus is one codepoint narrower than the surface - the reader's «آل عمران»
    draws U+0622 - so a face without it would pass the gate and box the header.
    """
    if surface == 'mushaf-page':
        return [ch.get('titleAr') or '' for ch in doc.get('chapters') or []] + [
            js_string('js/domain/mushafBismillah.js', 'MUSHAF_BISMILLAH')
        ]
    if surface == 'surah-reader':
        return [doc.get('nameAr') or '', js_string('js/domain/tajweed.js', 'BISMILLAH_AR')]
    return []


SURFACES = [
    (
        'mushaf-page',
        'data/mushaf',
        default_mushaf_face,
        'js/views/mushafReader.js writes --mushaf-font-family from MUSHAF_FONTS, '
        'and DEFAULT_MUSHAF_FONT is the face a reader gets without choosing.',
    ),
    (
        'surah-reader',
        'data/quran',
        reading_face,
        'the classic reader renders with var(--font-arabic) '
        '(assets/css/variables.css).',
    ),
]


def corpus_counts(directory, surface=None):
    """Codepoint -> occurrence count for one corpus, Arabic block only.

    Includes everything the surface renders, verse text plus whatever
    SURFACE_EXTRAS lists for it.
    """
    counts = {}
    pattern = f'{ROOT}/{directory}/*.json'
    for path in sorted(glob.glob(pattern)):
        if not re.search(r'/\d+\.json$', path):
            continue
        with open(path, encoding='utf-8') as handle:
            doc = json.load(handle)
        if 'ayahs' in doc:
            texts = [a.get('text') or '' for a in doc.get('ayahs') or []]
        else:
            texts = [
                v.get('text') or ''
                for ch in doc.get('chapters') or []
                for v in ch.get('verses') or []
            ]
        texts.extend(surface_extras(surface, doc))
        for text in texts:
            for ch in text:
                cp = ord(ch)
                if is_arabic(cp):
                    counts[cp] = counts.get(cp, 0) + 1
    return counts


def main():
    payload = {
        '_comment': (
            'Generated by scripts/font-coverage.py. Do not hand-edit: run the script. '
            'tests/font-coverage.test.js asserts, per surface, that the face that surface '
            'draws with covers the corpus that surface draws - and that every recorded '
            'sha256 still matches the file.'
        ),
        'surfaces': {},
        'faces': {},
    }
    corpora = {name: corpus_counts(d, name) for name, d, _, _ in SURFACES}

    corpus_cps = set()
    for counts in corpora.values():
        corpus_cps.update(counts)

    for name, rel in FACES:
        path = f'{ROOT}/{rel}'
        with open(path, 'rb') as handle:
            digest = hashlib.sha256(handle.read()).hexdigest()
        cmap = TTFont(path).getBestCmap()
        # (2026-12-28) A CODEPOINT THE CMAP LACKS CAN STILL BE DRAWN. U+0622 (alef
        # with madda) is not in the Hafs face's cmap at all, and the face draws it
        # perfectly: U+0622 has a canonical decomposition to alef + madda, and a
        # shaper applies it, so the letter is set in the face's own hand with the
        # face's own madda over it. Measured, not assumed: rendered at 60px the
        # face's آ differs from its bare alef (the madda is drawn) and differs from
        # Amiri Quran's آ (it is not the fallback's shape). A cmap-only check called
        # that a gap and would have flipped the face decision on a false report.
        composed = {}
        for cp in sorted(corpus_cps):
            if cp in cmap:
                continue
            parts = [ord(c) for c in unicodedata.normalize('NFKD', chr(cp))]
            if len(parts) > 1 and all(part in cmap for part in parts):
                composed[cp] = parts
        covered = sorted(cp for cp in set(cmap) | set(composed) if is_arabic(cp))
        payload['faces'][name] = {
            'file': rel,
            'sha256': digest,
            'arabicCovered': [f'U+{cp:04X}' for cp in covered],
            'composed': {f'U+{cp:04X}': [f'U+{part:04X}' for part in parts] for cp, parts in composed.items()},
        }

    for surface, directory, face_fn, why in SURFACES:
        face = face_fn()
        counts = corpora[surface]
        payload['surfaces'][surface] = {
            'corpus': directory,
            'face': face,
            'why': why,
            'corpusArabic': {f'U+{cp:04X}': n for cp, n in sorted(counts.items())},
        }

    text = json.dumps(payload, ensure_ascii=False, indent=2) + '\n'

    if '--check' in sys.argv:
        # Compared as DATA, not as text. Prettier formats this file - it is a
        # committed JSON artifact and the repo formats those - so a byte compare
        # against json.dumps output failed on every run after the first, and a
        # maintenance loop that always fails is worse than no loop.
        try:
            current = json.load(open(OUT, encoding='utf-8'))
        except FileNotFoundError:
            print(f'font-coverage: {OUT} is missing; run python3 scripts/font-coverage.py')
            return 1
        if current != payload:
            print(f'font-coverage: {OUT} is stale; run python3 scripts/font-coverage.py')
            return 1
        print('font-coverage: current')
        return 0

    with open(OUT, 'w', encoding='utf-8') as handle:
        handle.write(text)

    for surface, directory, face_fn, _ in SURFACES:
        face = face_fn()
        counts = corpora[surface]
        cmap = TTFont(f'{ROOT}/{payload["faces"][face]["file"]}').getBestCmap()
        # a codepoint the cmap lacks but whose canonical decomposition the face
        # covers is DRAWN by the face (U+0622 -> alef + madda), so it is not a gap
        composed_here = {int(k[2:], 16) for k in payload['faces'][face].get('composed', {})}
        missing = {cp: n for cp, n in counts.items() if cp not in cmap and cp not in composed_here}
        head = f'{surface:14s} {directory:12s} {face:14s} {len(counts):3d} codepoints'
        if not missing:
            print(f'{head}  COVERS ALL')
        else:
            detail = ', '.join(f'U+{cp:04X} x{n}' for cp, n in sorted(missing.items(), key=lambda kv: -kv[1]))
            print(f'{head}  MISSING {detail} (each one must be enumerated in the test)')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
