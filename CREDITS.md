# Credits & licensing notes

Top-level content provenance for the app's religious corpora. Detailed
per-dataset documentation lives in `data/SOURCES.md`; the bundled adhan
recording is credited in `assets/audio/adhan/CREDITS.md`.

## Ahadeeth texts

- Collections: the six canonical books — Sahih al-Bukhari, Sahih Muslim,
  Sunan Abu Dawud, Jami' at-Tirmidhi, Sunan an-Nasa'i, Sunan Ibn Majah —
  plus the Forty Hadith of an-Nawawi and Forty Hadith Qudsi — classical
  public-domain works (13th century and earlier). 34,239 hadith total.
- The six collections ship **Arabic alone**: the English translation was removed,
  so they carry no hadith translation and no English search. The two forties keep
  their English, whose source is not established in our records.
- Machine-readable editions: [fawazahmed0/hadith-api](https://github.com/fawazahmed0/hadith-api).
  The repository publishes a public-domain/Unlicense dedication, but that does
  not by itself settle the redistribution terms of every upstream translation
  or source. In particular, sunnah.com states that it does not permit scraping
  or mass reproduction of entire books/collections on other websites. This
  project therefore treats the exact translation/source rights chain as a
  provenance item to be reviewed before broad redistribution.
- Alignment + integrity gates are documented in `data/SOURCES.md` and
  enforced permanently by the test suite.

## Qur'an text and translations

- Arabic: the KFGQPC (QPC) Hafs Uthmani text, established from its marks
  rather than from a label (measured 2026-12-25): the corpus carries 3,988
  U+0652 and 37,147 U+06E1, against QPC's 3,988 and 37,148, where the Tanzil
  text carries no U+06E1 at all. The text is byte-identical to the
  rn0x/Quran-Data dataset on all 6,236 verses. rn0x records no upstream for
  its text, so the KFGQPC attribution rests on the marks plus 6,232 of 6,236
  agreement with api.quran.com's `qpc_hafs` edition. The licence basis for the
  Arabic text is not established here and remains an open provenance item.
  Nothing in the app's Qur'an text comes from Tanzil.
- **The face the mushaf draws in**: KFGQPC Uthmanic Script HAFS, King Fahd
  Glorious Quran Printing Complex, the 2010 licence, shipped unmodified - the
  licence forbids modified, altered, translated and renamed copies, so the file is
  the Complex's own TTF and not a WOFF2 conversion or a subset. Web path
  `assets/fonts/kfgqpc-hafs-uthmanic-v22.ttf`, with the licence text beside it at
  `assets/fonts/KFGQPC-Uthmanic-HAFS-v22-LICENSE.txt`, copied byte for byte from
  the Android build's own copy. The same file ships in the app at
  `android/app/src/main/res/font/kfgqpc_hafs_uthmanic_v22.ttf`.
- The Complex's per-page glyph fonts are **not** shipped: they carry no licence
  record in their name tables, and the two pages that used them were removed with
  them in 5.17.376.
- English (Sahih International): ships inline in `data/quran/`, byte-identical
  to rn0x/Quran-Data's 6,236 translations. The classic reader's Arabic text is
  always this app's own committed copy, never fetched at runtime.
- Urdu (Fateh Muhammad Jalandhry), French (Muhammad Hamidullah), Turkish
  (Diyanet İşleri) — Tanzil.net via the fawazahmed0/quran-api dataset;
  Indonesian (Kemenag) — quranenc.com / Indonesian Islamic Affairs
  Ministry, via the same dataset.
- Translator attribution is shown in-app in Settings → Content Display.
- Alignment gates: `tests/translations.test.js` (6,236 verses per edition,
  1:1 per-surah counts with the corpus, no truncation or bleed).

## Per-word grammar, glosses, roots, and tafsir

- Morphology (root, part of speech, i'rab, sarf): Quranic Arabic Corpus
  (corpus.quran.com, Kais Dukes et al.) — non-commercial use with
  acknowledgement, recorded here and in the in-app About screen.
- English word-by-word glosses and transliteration: quranwbw.com dataset.
  The exact redistributed dataset snapshot and its licence/permission chain
  are not currently established in this repository; do not infer data rights
  from a separate QuranWBW code-repository licence.
- Root indices: computed locally from the bundled morphology (not a
  third-party dataset).
- Tafsir and grammar texts (al-Muyassar, al-Mukhtasar, al-Jalalayn,
  al-Jadwal fi I'rab, al-I'rab al-Muyassar, Tahlil Kalimat, Gharib
  al-Qur'an bundled; Ibn Kathir, al-Qurtubi, at-Tabari, al-Baghawi,
  al-Waseet, Tanwir al-Miqbas, as-Sa'di, ad-Darwish on-demand) via
  spa5k/tafsir_api, each authored by the scholar named in its entry.

## Adhkar & Duas

- Drawn from _Hisn al-Muslim_ and the authentic Sunnah (Bukhari, Muslim,
  Abu Dawud, Tirmidhi, Nasa'i, Ibn Majah, Ahmad), a published "100 Duas
  from the Qur'an and Sunnah" collection (Al-Munajjid), and other named
  Islamic literature sources cited per-item where available.
- Translations, explanatory material and review metadata were prepared with
  AI assistance and automated integrity checks. Items whose attribution is
  not yet confirmed are labelled in-app and must be verified against a
  citable source before religious reliance.

## Fonts & audio

- KFGQPC Uthmanic Script HAFS, the default face for the app's Arabic reading text outside the mushaf
  page. King Fahd Glorious Quran Printing Complex, AlMadinah AlMunawwarah. Copyright 2010 KFGQPC; ISBN 978-603-8010-15-0, accession
  1430/7278. Shipped unmodified: no subsetting, no conversion, no renaming. One file on both
  platforms: `assets/fonts/kfgqpc-hafs-uthmanic-v22.ttf` on the web and
  `kfgqpc_hafs_uthmanic_v22.ttf` in the Android build, 297,688 bytes, md5
  `b68500062cf1487f5ac5449774813afd`.

  Its licence is the Complex's Electronic End-User License Agreement: free of cost, the rights to
  use, copy and distribute the font, on condition that it is not sold, modified, altered, translated,
  reverse engineered, decompiled, disassembled or reproduced, and provided as is with no warranty.
  The licence text travels with the font, reproduced from its own name table, at
  `android/app/src/main/assets/fonts/KFGQPC-Uthmanic-HAFS-v22-LICENSE.txt`, and the same bytes at
  `assets/fonts/KFGQPC-Uthmanic-HAFS-v22-LICENSE.txt` beside the web copy.

- Amiri Regular + Bold + Amiri Quran (Arabic-subset woff2), SIL Open Font
  License 1.1 (`assets/fonts/OFL.txt`).
- Scheherazade New Regular + Bold (woff2, unmodified upstream), SIL Open Font
  License 1.1 (`assets/fonts/ScheherazadeNew-OFL.txt`) — the closest
  freely-licensed Naskh to the Medina print hand, and one of the faces
  the reader can choose for the Mushaf.

  **Unmodified upstream, and the reserved name is legitimate because of it.**
  These are SIL's Scheherazade New v4.500, converted from TTF to WOFF2 with
  fontTools and nothing else changed: Regular 1,822 glyphs and Bold 1,805, both
  with the same 800 cmap entries as before, and every table the TTF carries
  (`GDEF`, `GPOS`, `GSUB`, `JSTF`, `Silt`, `OS/2`, `cmap`, `gasp`, `glyf`, `head`,
  `hhea`, `hmtx`, `loca`, `maxp`, `name`, `post`, `prep`). OFL-FAQ 2.2.1 permits
  a WOFF version to keep the name when the font data is unchanged except for
  compression, which is this case exactly.

  Until this change the shipped files were subsets — 1,774 glyphs for Regular
  against 1,822 upstream, 1,756 for Bold against 1,805 — with the cmap intact at
  the same 800 entries. The 48 missing Regular glyphs (49 for Bold) are
  unreachable alternates such as `_damma.filled`, `uni0647.fina.hooked` and
  `uni0652.leftOpen`; the subsetter had also dropped `JSTF` and `Silt`. Removing
  glyphs is a Modified Version, and OFL 1.1 section 3 forbids a Modified Version
  from carrying a Reserved Font Name, which "Scheherazade" and "SIL" are. The
  earlier note in this file recorded that breach rather than fixing it; this
  replaces the files instead of renaming them, because the cmap is identical and
  no reader-visible glyph changes.

  Provenance: `https://github.com/silnrsi/font-scheherazade/releases/tag/v4.500`,
  asset `ScheherazadeNew-4.500.zip`, size 2,996,290 bytes, SHA-512
  `4ff5d859618b884e89d8a4a0c93c1823eec471b101bf6e3c4548e2493863b25e843a7ce63a12be772ac305b2dee49c2f7b1609ecea4a5208b6b5fa88198cd19c`
  — matching the `SHA512SUMS.txt` published in the same release. Upstream
  `ScheherazadeNew-Regular.ttf` SHA-256
  `794bac8dc9e83d1d620bc471ea694f5f31d0965ce8006490a79dfc51a2d283b3`.

- Bundled adhan recording: public-domain (CC0); provenance in
  `assets/audio/adhan/CREDITS.md`.

## Magnetic model

- World Magnetic Model 2025 (WMM2025), public domain, NOAA/NCEI — embedded
  coefficients verbatim; the Qibla compass corrects magnetic headings with
  it through 2030.

## Tajweed corpus-located LPMQ class treatments (v5.17.150)

The two idgham groups use rule-level facts from LPMQ, _Pedoman Tajwid Sistem Warna_ (2011), Bab II A.a, printed page 6 (PDF page 15). Source: https://tashih.lpmqkemenag.id/uploads/1/2019-08/buku_pedoman_tajwid_sistem_warna.pdf. PDF SHA-256: `ee7e2533b215e5a697d8d43d5bd287e4cebc1d520c4bfd72f90a249a11d18e4c`.

Location leads adapted from cpfair/quran-tajweed contributors (https://github.com/cpfair/quran-tajweed), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changes: mapped to the bundled corpora using letter-skeleton coordinates and checked raw token indexes. No Quran text was imported or edited. The table contains 71 leads; 70 nonconflicted leads are enabled for LPMQ only. All per-site LPMQ visual verification remains Unknown. 11:42 is excluded, not silently assigned a different rule. The cited source has an internal Chapter I/II disagreement, disclosed in the app. Its teacher clause is Bab I D.2, printed page 2 (PDF page 11).

Dar Al-Ma'arifah is referenced observationally only: https://archive.org/details/Tajweed-Quran-Arabic-114638. No publisher palette or layout is copied. Pending observations remain pending. This is a partial teaching-scope extension, not a complete implementation of either printed color scheme.

## Mushaf page and line division

The page and line division of the mushaf page — which words sit on each of the
fifteen lines of each of the 604 pages, and which lines are a surah heading or a
basmala — is the **KFGQPC V2 (1421H print)** layout, published by the
[Quranic Universal Library](https://qul.tarteel.ai/resources/mushaf-layout/kfgqpc-v2-layout-1421h-print)
(Tarteel) under **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/), and
vendored at `data/qpc/qpc-v2-15-lines.db`.

- Attribution: Quranic Universal Library (QUL), Tarteel — publisher; King Fahd
  Glorious Qur'an Printing Complex — the printed edition the layout describes.
- Chain: QUL publishes the layout under CC BY 4.0; this copy was taken from a
  mirror of that publication (blueheron786/quranic-universal-library-mushaf-layouts).
  A copyist cannot strip a CC BY licence, so the licence travels with the work;
  the attribution above is what it asks for.
- Changes: the layout's own ids are unchanged, and no Qur'an text was imported
  or edited. It is expressed in word ids, which
  `scripts/build-mushaf-division.mjs` maps onto this project's own word
  sequence. (2026-12-27) That mapping into the page grid was corrected: the
  layout counts 37:130 «إِلْ يَاسِينَ» as one word while the grid numbers it as
  two written tokens, and earlier builds collapsed the two numberings, which
  moved line boundaries on the 154 pages from 451 onward. What changed is where
  the print's lines end on those pages. The words, the verses and the surah
  boundaries did not. The proprietary QPC font is not used and is not shipped.
- No Qur'an text was imported or edited by this. The division is layout: where
  a word sits on a page, not what the word is.
