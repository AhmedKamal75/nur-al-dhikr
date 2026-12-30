# Data sources & attribution

This file documents where the third-party content under `data/` comes from:
the Qur'an text and its translations, the mushaf page data, the per-word
morphology, glosses and roots, the tafsir and grammar editions, the hadith
collections, the adhkar and dua libraries, and the app-authored datasets whose
values are pinned to code or i18n. Everything below is used for a free,
offline, non-commercial personal study app with full attribution, consistent
with how each source is publicly distributed and used across the broader
open-source Islamic software community.

## Qur'an text (`data/quran/`)

The Arabic is the KFGQPC (QPC) Hafs Uthmani text, established from the marks
rather than from a label (measured 2026-12-25): 3,988 U+0652 and 37,147 U+06E1,
against QPC's 3,988 and 37,148, where the Tanzil text carries no U+06E1 at all.
The corpus is byte-identical to the rn0x/Quran-Data dataset on all 6,236
verses, and its inline English (Sahih International) is byte-identical to that
dataset's 6,236 translations. rn0x records no upstream for its text, so the
KFGQPC attribution rests on the marks plus 6,232 of 6,236 agreement with
api.quran.com's `qpc_hafs` edition.

**Terms.** The licence basis is the open item, not a cleared one. The King Fahd
Complex publishes no grant for this text as a redistributable dataset, and
silence is not permission. This repository is public, so the position is
recorded here as unresolved rather than assumed settled.

One file per surah, `data/quran/<n>.json`: the surah's number, names,
transliteration, revelation type, and its `ayahs` with `number`, `text` and the
inline `translation`. `data/quran-meta.json` carries the per-surah metadata and
ayah counts the app reads first. Totals: 114 surahs, 6,236 ayahs.
`tests/translations.test.js` pins the corpus count and the 1:1 per-surah
alignment of every translation edition against it.

## Mushaf page data (`data/mushaf/`)

604 page files, `data/mushaf/<n>.json`, one per page of the Madinah mushaf:
the page number, its juz, and the chapters on it (number, English and Arabic
title, verse count, whether the chapter starts on the page, and the verses that
fall on it). There are no line breaks in this data. The page is fitted at
render time (`js/domain/mushafFit.js`, `js/views/mushafReader.js`), which is why
the app reproduces the pagination but not a facsimile of the printed sheet.
`data/mushaf-meta.json` carries `pageCount`, `pages`, `surahFirstPage`,
`juzFirstPage`, `chapterNames` and `ayahPages`.

**The verse text in these files is Tanzil's Uthmani text**, which is not the
same corpus as `data/quran/`: that file carries the KFGQPC (QPC) Hafs text, and
the two differ in their marks. Established 2026-12-26 by byte comparison against
Tanzil's own export at these download options: text type Uthmani, with pause
marks, sajdah marks, rub el hizb, tatweel below superscript alefs and alef wasla
included, and sequential tanweens off. Result: 6,224 of 6,236 verses
byte-identical, with the counts agreeing (U+06E2 510, waqf marks 4,366). The
pagination is Tanzil's too: 0 of 604 pages differ from
`tanzil.net/res/text/metadata/quran-data.js`, the same comparison recorded in
`android/docs/SOURCES.md`.

**Terms.** Tanzil grants verbatim redistribution with the source named (Tanzil
Project) and a link to tanzil.net, and does not allow the text to be changed
(tanzil.net/download).

**The residue, and it is a decision rather than a cleanup.** Ten verses differ
from Tanzil by one character each, and six of those characters are ones Tanzil
never writes. Whether to align them or to document them belongs to Ahmed and is
still open. Nothing has been aligned in the meantime: the ten verses stand as
they are in `data/mushaf/`, and nothing in this file changes until he decides.

**The line division and the page map are a third provenance.** `division.json`,
`lines.json` and `pagination.json`, added to this directory with the 5.17.347
mushaf work, each name their own source in their header: the KFGQPC V2 1421H
print via QUL, CC BY 4.0. They carry line boundaries and a verse-to-page map,
not text; `lines.json` says so itself, and the words it ranges into are the
app's own.

**Corrected 2026-12-27.** This paragraph used to say the native app's line
layout was a different file from a different print - KFGQPC V1, the 1405H print
- which contradicted `android/docs/SOURCES.md` and the file itself. Read from
the file: `android/app/src/main/assets/mushaf/lines.json` carries its own header,
"KFGQPC V2 1421H print via QUL (CC BY 4.0), generated from
data/mushaf/division.json", and it is 454,219 bytes of the same V2 division as
the web files, generated from the same source inside this tree. So both copies
are the V2 1421H edition, there is no second print, and the 1405H line here was
stale.

**Known gap.** The QUL download for the native app's line layout needs an
account, which would mean registering in his name and accepting their terms for
him, so it was not done and the copy in the repository came from a public
mirror. Recorded in `android/docs/SOURCES.md` with the hashes of both.

The native app's line-level layout is a separate FILE with the same provenance:
`android/app/src/main/assets/mushaf/lines.json`, generated from
`data/mushaf/division.json`, KFGQPC V2 1421H via QUL, CC BY 4.0. It is not a
second edition; see the correction above.

## Per-word grammar (root, i'rab, sarf, part of speech)

Derived from the **Quranic Arabic Corpus** morphological annotation
(Kais Dukes et al., corpus.quran.com), via the cleaned Arabic-language
release at [mustafa0x/quran-morphology](https://github.com/mustafa0x/quran-morphology).
Original corpus data is free to use, copy, and redistribute for any
non-commercial purpose provided the source is acknowledged — acknowledged
here, and in the in-app About screen.

## English word-by-word gloss & transliteration

From the word-by-word dataset maintained by
[quranwbw.com](https://quranwbw.com) / [qazasaz/quranwbw](https://github.com/qazasaz/quranwbw),
used here purely as structured reference data (word text, transliteration,
short gloss) rather than any of that project's own presentation or code.

## Root occurrence index (`data/quran-roots.json`)

Computed locally from the morphology data above — not a third-party
dataset — by grouping every word by its Arabic root.

## Tafsir & grammar texts (`data/tafsir/`)

Sourced from the [spa5k/tafsir_api](https://github.com/spa5k/tafsir_api)
open dataset, which mirrors the tafsir texts used by quran.com and other
public Qur'an study tools. Each edition's own author/scholar is credited
in `data/tafsir-editions.json` (`authorAr`/`authorEn`) and shown in the
app's tafsir panel. Bundled editions:

| Edition | Author |
|---|---|
| al-Muyassar | Panel of scholars, King Fahd Complex |
| al-Mukhtasar | Tafsir Center for Quranic Studies |
| al-Mukhtasar (English) | Tafsir Center for Quranic Studies — the Center's English Mukhtasar (QUL), same spa5k/tafsir_api source (`en-tafsir-al-mukhtasar`) |
| al-Jalalayn | Jalal ad-Din al-Mahalli & Jalal ad-Din as-Suyuti |
| al-Jadwal fi I'rab al-Qur'an | Mahmoud Safi |
| al-I'rab al-Muyassar | Panel of scholars |
| Tahlil Kalimat al-Qur'an | King Fahd Complex, Tafsir Encyclopedia |
| al-Muyassar fi Gharib al-Qur'an | Panel of scholars, King Fahd Complex |

On-demand editions (fetched once, on explicit request, from the same
spa5k/tafsir_api source, then cached offline — see `sw.js`): Ibn Kathir,
al-Qurtubi, at-Tabari, al-Baghawi, al-Waseet, Tanwir al-Miqbas (attributed
to Ibn 'Abbas), as-Sa'di, and ad-Darwish's I'rab al-Qur'an.

## Not a substitute for scholarly guidance

As with every other content library in this app (see the main README),
this data is offered for personal study and convenience. It is not a
replacement for consulting qualified scholars, especially for anything
you intend to rely on religiously.

## AI assistance and editorial verification

Parts of the English/Arabic translations, explanatory notes, search metadata
and machine review notes were prepared with AI assistance and checked with
automated integrity tests. AI assistance is not religious certification.
Where an attribution, citation or grade still carries an open editorial
check, the item is labelled "Unconfirmed attribution" in every surface and
the internal review reason stays in the data for maintainers. No flagged
attribution should be relied on religiously without verification against a
citable source and, where appropriate, a qualified teacher.

## Zakat explainer notes (`data/zakat-notes.json`, v5.2.75)

Authored in-app, not sourced: one generic, madhhab-neutral explainer per
calculator line (plus the fitr staple-price hint). Mirrored into the
`zakat.note.*` i18n keys, which is what the view renders; a contracts
test pins JSON ↔ i18n equality so the two can never drift.

## Prayer calculation methods (`data/prayer-methods.json`, v5.2.75)

Angles mirror `METHODS` in `js/domain/prayer.js` (the standard published
conventions); regions and explainer notes mirror the
`prayer.methodRegion.*` / `prayer.methodNote.*` i18n keys, which is what
the calc sheet renders. A contracts test pins JSON ↔ domain ↔ i18n
equality so the three can never drift.

(v5.17.40) Each method also carries optional `source` provenance —
`{body, document, url?, verified}` — mirrored between the JSON and
`METHODS`, with the body surfaced in the calc sheet through the bilingual
`prayer.methodSource` label. `body` names the convention institution,
`document` names the convention. `verified` is `false` on six of the seven
shipped methods: their angles rest on secondary corroboration only, and no
official publication has been confirmed to standard, so those six claim no
official status. MoonsightingCommittee is the exception: it ships
`verified: true` with a `url` at moonsighting.com's method and prayer-table
pages. A method graduates to `verified:true` with a cited
official publication plus scholar sign-off (the provenance tests assert the
source shape and an honest boolean, not `false`, so graduation turns green
instead of red). No further method ships until its official
publication is verified; the researched-but-unverifiable candidates are
listed as UNVERIFIED (not shipping) in `docs/BACKLOG.md` §4.

## Qur'an lemma study notes (`data/quran-dict.json`, v5.2.75)

Lemma keys and EN glosses derive from the bundled corpus
(`data/quran-words/`: the `lemma` field verbatim; `en` is each lemma's
most frequent quranwbw gloss in base form). AR glosses, synonyms and
antonyms are app-authored study notes (generic, uncontroversial
vocabulary) — not corpus data and not fatwa. An integrity test pins
every key against the corpus and the entry shapes.

## Hadith grades pipeline (`scripts/build-hadith.mjs`, v5.2.75)

Per-hadith grades/narrators and Arabic chapter names ship with NO
bundled source yet — and none is invented. When a graded source is
available (e.g. sunnah.com grade fields), the pipeline merges
`{bookId: {n: {grade, narrator}}}` plus `{bookId: {sectionId: arabic}}`
overlays into the book files: unknown grades, bad narrators, and
dangling references FAIL the build loudly instead of degrading
silently. The app validator already passes enriched rows through
(`HADITH_GRADES`), so merged files flow with no further code change;
until they exist, the Two-Sahihs badge stays the only grade in the UI.

## Ahadeeth library (data/hadith/)

The Ahadeeth texts are sourced through the
[fawazahmed0/hadith-api](https://github.com/fawazahmed0/hadith-api) dataset
pipeline (edition dumps, cached in scripts/cache/hadith/ outside the app dir
and transformed by scripts/build-hadith.mjs). The source repository publishes
a public-domain/Unlicense dedication, but the project does not treat that alone
as proof that every upstream translation or source may be redistributed without
restriction. Sunnah.com explicitly states that it does not permit scraping or
mass reproduction of entire books or collections on other websites. The exact
source/permission chain therefore remains a provenance review item before broad
redistribution. The classical collections themselves are 13th-century-and-earlier
works in the public domain.

- v3.16: the four Sunan collections (Abu Dawud 5,272 · Tirmidhi 3,926 ·
  an-Nasa'i 5,679 · Ibn Majah 4,340) were rebuilt from the same source
  through the same gates, restoring content built on the parallel
  v3.15.0 line — the library totals 34,239 hadith, locked by a permanent
  test gate.
- **The six collections ship Arabic alone.** The English translation was
  removed, so they carry no hadith translation and no English search; the Forty
  of an-Nawawi and the Forty Hadith Qudsi keep their English, and the source of
  that translation is not established in our records. The 34,239 rows above are
  unchanged; 34,157 of them are in the six collections.
- The build's 1:1 Arabic↔English alignment gate was written when all eight books
  carried English; since the removal only the two forties have an English side to
  align. The build also drops sunnah.com's non-hadith book-introduction
  placeholders (203 rows in Muslim, 9 in Bukhari).
- Chapter (book) headings were shipped in English only until v5.17.309;
  their Arabic names are sourced and recorded in the section below.
- (v5.17.310) Section membership comes from sunnah.com's published book ranges
  (`sunnah.com/bukhari`, all 97 books with their `N to M` spans, read
  2026-12-18). Six numbers fall between two spans — 1066, 1772, 2286, 2384,
  2516, 6860 — and sunnah.com renders each of them on the same page as the
  number before it, under that book; all six pages were read, and each is named
  with its book in `tests/hadith-bukhari-bucket-repair.test.js`. The 306
  hadiths that had been filed under a bucket section were reassigned by that
  rule, and the bucket was deleted. No hadith number, no hadith text and no
  section name changed.
- **(2026-12-30) `muslim.json` does not number the way our citations do.** Measured
  at 14ba58ee across the 329 cards in `data/duas.json`, by checking whether a
  card's Arabic appears in the narration its reference names: Abu Dawud 41 of 59,
  Bukhari 30 of 46, Tirmidhi 23 of 24, Ibn Majah 11 of 14, an-Nasa'i 4 of 4,
  Sahih Muslim 1 of 42. Muslim is bundled (7,360 entries, listed in
  `data/hadith/index.json`); its `n` is simply not the sequence our cards cite.
  One example: `dua-trv-001` cites Muslim 1342 for the travel supplication, the
  file's n=1342 is a letter from Mu'awiya to al-Mughira, and the supplication
  sits at n=3275, where the card's words match exactly. A Muslim citation cannot
  therefore be checked or corrected by number against this corpus, only by text.
- Integrity gates: no markup-like payloads, unique numbers, every row
  reachable through its chapter, counts consistent with the index. The
  event-handler check is anchored to tag context — ordinary prose with an
  equals sign (Ibn Majah #1805, "even one = then three sheep") is text,
  not markup.

## Hadith chapter names in Arabic (v5.17.309)

From this release `sections[].name` in the six chaptered books is `{ en, ar }`,
and every surface that prints a chapter resolves it through one reader
(`sectionLabel` in `js/views/hadithCard.js`), so a chapter can never read one
language in one place and the other elsewhere. Bukhari's section 0 is the one
row with no Arabic: it is a scrape bucket sunnah.com does not name as a
chapter, so it keeps the plain English string it has always carried rather
than a name nobody sourced.

Every Arabic name is `books[].name_ar` from **open-hadith-data v1.1.0**,
licensed CC0 1.0; the text it carries is sunnah.com's. The path into the
release archive is the same for all six, and each line below names its own
file inside it:

- `bukhari` — open-hadith-data v1.1.0 · `collections-json.zip → bukhari.json → books[].name_ar` · CC0 1.0 · sunnah.com text · 97 of 98 sections (section 0 has no source).
- `muslim` — open-hadith-data v1.1.0 · `collections-json.zip → muslim.json → books[].name_ar` · CC0 1.0 · sunnah.com text · 57 of 57 sections.
- `abudawud` — open-hadith-data v1.1.0 · `collections-json.zip → abudawud.json → books[].name_ar` · CC0 1.0 · sunnah.com text · 43 of 43 sections.
- `tirmidhi` — open-hadith-data v1.1.0 · `collections-json.zip → tirmidhi.json → books[].name_ar` · CC0 1.0 · sunnah.com text · 49 of 49 sections.
- `nasai` — open-hadith-data v1.1.0 · `collections-json.zip → nasai.json → books[].name_ar` · CC0 1.0 · sunnah.com text · 51 of 51 sections.
- `ibnmajah` — open-hadith-data v1.1.0 · `collections-json.zip → ibnmajah.json → books[].name_ar` · CC0 1.0 · sunnah.com text · 38 of 38 sections.

Two things about these names are deliberate and pinned by
tests/hadith-chapter-names-ar.test.js: the `كتاب` prefix stays on every row
that carries it (a chapter title is a name, and the inconsistency is in the
English), and the source's orthography is kept as printed — alif maqsura in
`الوحى`, and the U+200F that Muslim's rain chapter carries. The English side of
each name is character-identical to what the app printed before this release.

## Hadith Arabic for four narrations that had none (v5.17.312)

Four rows carried an English text and an empty `ar`. Each is a second narration
of the hadith before it ("another chain, similar in meaning"), so the Arabic
belongs to that report and not to a different one. One line per row:

- `tirmidhi` 2787.2 — Jaguar16/open-hadith-data v1.1.0 (CC0 1.0) · `tirmidhi.json` → `books[name_en='Chapters on Manners'].hadiths[record after hadith_number=2787]`, labelled `2887b` · adjacent to the base record, because the number alone does not identify it.
- `tirmidhi` 2855.2 — Jaguar16/open-hadith-data v1.1.0 (CC0 1.0) · `tirmidhi.json` → `books[name_en='Chapters on Manners'].hadiths[record after hadith_number=2855]`, labelled `3093` · adjacent to the base record; that release carries two different records numbered 3093, so the number alone does not identify it.
- `ibnmajah` 1928 — Jaguar16/open-hadith-data v1.1.0 (CC0 1.0) · `ibnmajah.json` → `hadith_number=1928` · exact English match on the number.
- `ibnmajah` 1929 — AhmedBaset/hadith-json · `ibnmajah.json` → `id=31496`, `idInBook=1663` · single-sourced: this is the only file that carries it, matched on the exact English plus adjacency to 1928.

Three things about this fill are deliberate. The Arabic is applied verbatim:
no normalisation, no trimming, diacritics as printed. `ibnmajah` 1929 keeps the
newline its source carries inside the quoted sentence — the card's text node
collapses whitespace on render, so the stored byte never reaches the reader, and
the byte is what the source carries. And `tirmidhi` 2855.2 deliberately does not
come from AhmedBaset's file, where four records carry that exact English and
none of them is this narration.

## Adhkar rebuild (data/adhkar.json, v5)

- **Texts** retained verbatim from the vetted Hisn-al-Muslim core records;
  **Qur'an excerpts match the app's own Qur'an corpus** (data/quran/)
  byte-identically — Ayat al-Kursi, the three surahs, al-Kafirun,
  al-Mulk (complete), and the last two verses of al-Baqarah — pinned by
  the `quran excerpts are verbatim from the app corpus` gate in
  tests/adhkar-gates.test.js (no build script; the excerpts are authored
  data, the test is the guarantee).
- **Ordering** follows the canonical sequence of *Hisn al-Muslim*
  (Fortress of the Muslim) by Sa'id ibn Ali ibn Wahf al-Qahtani for the
  morning, evening, post-prayer, sleep and wake-up categories; tasbih
  formulas and daily supplications are ordered topically after the same
  book's chapter flow.
- **References** cite the collection (Bukhari/Muslim/Abu Dawud/Tirmidhi/
  Ibn Majah/Ahmad) with hadith numbers only where they are certain;
  otherwise the collection + narrator is named without an invented number.
- The per-category canonical specs are the human-reviewed source of truth;
  the build regenerates data/adhkar.json from them and hard-fails on
  truncation, duplication or schema drift. Neither the specs nor that build
  is in this repository: `scripts/adhkar-spec/` does not exist at v5.17.337,
  so `data/adhkar.json` is the only copy of the reviewed data here, and a
  reader cannot rebuild it from this tree.

## Qur'an translations (data/translations/, v3.15)

Four additional complete translation editions, shipped as slim per-surah
overlay files (`data/translations/{edition}/{surah}.json`) that the app
merges onto its own corpus at load time — the Arabic text is always the
app's Uthmani corpus, never the upstream's:

- **Urdu** — Fateh Muhammad Jalandhry (`ur-jalandhry`)
- **French** — Muhammad Hamidullah (`fr-hamidullah`)
- **Turkish** — Diyanet İşleri Başkanlığı (`tr-diyanet`)
- **Indonesian** — Indonesian Islamic Affairs Ministry / Kemenag
  (`id-kemenag`)

- **Source**: the Tanzil.net translation corpora, redistributed by
  [fawazahmed0/quran-api](https://github.com/fawazahmed0/quran-api)
  (branch 1). Tanzil texts are CC BY 3.0 / CC BY-NC where marked; the
  upstream dataset is CC0 as published. The Kemenag edition originates
  from quranenc.com (Kemenag RI). Tanzil's own licence terms apply to the
  translation texts; attribution to the translators is rendered in the
  Settings picker itself.
- **Build pipeline**: `scripts/build-translations.mjs`, which is not in this
  repository (it was kept outside the shipped app and is absent at v5.17.337).
  What it did is recorded here because the shipped data carries its guarantees
  and a rebuild has to reproduce them: it fetched all 114 chapter files per
  edition, aligned 1:1 with the app corpus (per-surah ayah counts must match
  data/quran exactly), and hard-failed on verse-count drift (6,236 per
  edition), non-sequential verse numbers, empty texts, trailing truncation,
  HTML payloads, and bismillah bleed into 2:1 (muqatta'at sanity strings per
  edition). Output was deterministic (fixed key order, compact JSON, LF). The
  standing test in the next bullet holds those guarantees now; rebuilding the
  editions means writing the fetch again from this description.
- **Integrity gates** re-run as a standing test (tests/translations.test.js)
  so shipped data can never drift from the build's own gates.
- The default English edition (Sahih International) remains inline in
  data/quran/ exactly as before; no overlay files exist for it.

## 2026-09 independent audit corrections

- `duas.json` `dua-mor-ex-002` (tawakkul dua) was mis-cited as Abu Dawud 5050
  (the bed-dusting dua) with a Hasan grade; corrected to Ibn al-Sunni
  57 / al-Tabarani, graded Daif (Albani, Silsilat al-Da'ifa 6420), narrator
  Abu al-Darda via Talq ibn Habib.
- Morning/evening "bika asbahna/amsayna" items now cite Abu Dawud jointly
  with Tirmidhi 3391 and note the wording direction (Hisn al-Muslim
  convention: morning ends with al-nushur), since Tirmidhi 3391 has the two
  endings swapped relative to the app's wording.
- `adhkar.json` Ayat al-Kursi virtues no longer conflate narrations: Muslim
  810 (greatest ayah), al-Nasa'i 100 (after every prayer), Bukhari 2311
  (before sleep) are cited separately.
- `asma.json` now states the Tirmidhi 3507 enumeration is graded gharib and
  moved blog URLs from reference fields to "Further reading" notes.
- `adhkar.json` `adh-mor-010` / `adh-eve-010` (amsayna/asbahna al-mulk dua)
  wrongly named Abu Hurayrah as narrator with an unverified "recited three
  times" virtues story; corrected to Abdullah ibn Mas'ud, citing Sahih
  Muslim 2723 + Sunan Abi Dawud 5071 (sahih per Albani), verified on
  sunnah.com (round-2 audit).

## 2026-09 reference_ar backfill (v5.2.70, proper-noun Arabic only)

Ten `duas.json` items whose collections are classical book titles gained
`reference_ar.collection` with the standard Arabic title (transliteration
of proper nouns — no rulings, grades or virtue texts touched):
`my-05-003` الفرج بعد الشدة, `my-05-013`/`my-05-014`/`my-06-008` حلية
الأولياء, `my-07-004` سير أعلام النبلاء, `my-07-006` إعلام الموقعين,
`my-11-010` تاريخ دمشق, `my-12-011` مجمع الزوائد, `my-15-017` مدارج
السالكين, `my-15-018` الداء والدواء. Each attribution is corroborated by
the item's own notes field (author named in situ).
Deliberately NOT backfilled: generic titles that name no unique work
(`Kitab adh-Dhikr`, `Kitab al-Iman`, `ad-Du'at` ×4) and editorial notes that are
not sources at all (`Scholarly recommendation/practice`, `Fiqh consensus`,
`Multiple Collections`, the Zaad al-Ma'aad method note).

Since v5.17.308 neither language renders those ten values as a provenance line:
English used to print an editorial note in a source slot, which is a false claim,
while Arabic printed nothing. A source line has to name something a reader can
check. If the notes are wanted they belong in a field of their own.

`Sunan Malik` is a separate case and was described wrongly here until 2026-12-18:
it is not backfilled, but the prefix table does map it to «موطأ مالك», so it
renders Arabic and is not a gap.


## Tajweed corpus-located LPMQ class treatments (v5.17.150)

The two idgham groups use rule-level facts from LPMQ, *Pedoman Tajwid Sistem Warna* (2011), Bab II A.a, printed page 6 (PDF page 15). Source: https://tashih.lpmqkemenag.id/uploads/1/2019-08/buku_pedoman_tajwid_sistem_warna.pdf. PDF SHA-256: `ee7e2533b215e5a697d8d43d5bd287e4cebc1d520c4bfd72f90a249a11d18e4c`.

Location leads adapted from cpfair/quran-tajweed contributors (https://github.com/cpfair/quran-tajweed), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changes: mapped to the bundled corpora using letter-skeleton coordinates and checked raw token indexes. No Quran text was imported or edited. The table contains 71 leads; 70 nonconflicted leads are enabled for LPMQ only. All per-site LPMQ visual verification remains Unknown. 11:42 is excluded, not silently assigned a different rule. The cited source has an internal Chapter I/II disagreement, disclosed in the app. Its teacher clause is Bab I D.2, printed page 2 (PDF page 11).

Dar Al-Ma'arifah is referenced observationally only: https://archive.org/details/Tajweed-Quran-Arabic-114638. No publisher palette or layout is copied. Pending observations remain pending. This is a partial teaching-scope extension, not a complete implementation of either printed color scheme.

## Du'a card titles (2026-12-30)

A card's title describes the occasion in plain words — "Praise After Eating",
"Dua When Fasting People Break Their Fast at Your Table", "Morning Protection
(×3)". Transliterated openings are not used as titles here: the library is a
list a reader scans, a transliteration is no help to the Arabic reader it was
quoted for, and 323 of the 329 cards already read this way. The adhkar data
uses transliterations and that is its own convention, not this one. The cards
that still carry a transliterated title are brought to this convention as they
are touched, not in one sweep.

One limit worth knowing before writing notes that differ: a card has one Arabic
notes slot (`reference.reference_ar.notes`) and `noteFor()` serves it to both the
reference row and the card-level notes row. A card whose two English notes say
different things therefore cannot say both in Arabic. Write the Arabic so it is
complete in either row until the schema grows a second slot.
