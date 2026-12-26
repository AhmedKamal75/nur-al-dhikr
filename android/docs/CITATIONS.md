# The Arabic citation line

`data/reference-localisation.json` is the shared map of the words a citation needs
in Arabic: the grade words, the collection names, the book names it knows, the
connective words, the two separators and the digits convention. The web app reads
it from `data/`; the native app reads a byte-identical copy in
`android/app/src/main/assets/`, kept honest by `ArabicCitationTest.the asset is
the web app's own map`. One copy, not a table in each surface.

## The rule when the map does not know a word

Omit the clause. Never render an English word inside an Arabic sentence. A reader
who loses "Book of Prayer - Travellers" still has the collection, the number and
the narrator, and can check the hadith; a reader who meets two scripts in one line
cannot tell which half to trust. If nothing survives but a number, the number is
still a citation. This is why every lookup in `ReferenceLocalisation` returns null
rather than falling back to the data's English string: the fallback is the defect.

## What the map covers today, measured on the real 168 items

`ArabicCitationTest` prints the count on every build:

    168 items, 168 lines, 2 with a book clause, 0 with a narrator, 158 with a number

- **Collections**: 10 of the 14 distinct collection names the data uses are in the
  map. Two of the other four are the Qur'an, which the map names through the grade
  word `قرآن`, and one is an editorial note ("graded Sahih by Al-Albani") that the
  map does not know and the code does not special-case. Only "Ibn as-Sunni —
  'Amal al-yawm wal-laylah" (2 items) is a real collection the map lacks.
- **Books**: 2 of the 106 book rows match. The map's book table is keyed by
  sunnah.com's index names ("The Book of Faith", "The Book of Purification"); the
  data's own book field uses a short vocabulary of its own ("Book of Supplications",
  "Supplications", "Book of Dhikr and Supplication" are three strings for one book).
  Until one of the two vocabularies is mapped onto the other, the book clause is
  omitted almost everywhere - by the rule, not by a bug.
- **Narrators**: 0 of 74. The data carries transliterated names only ("Ubayy ibn
  Ka'b") and the map carries no narrator table, so the `رواه` clause is omitted
  rather than putting Latin letters inside an Arabic line.
- The map's `example.ar` does not reproduce from its own book table: the example
  writes `كتاب الصلاة - صلاة المسافرين` where the table gives
  `كتاب صلاة المسافرين وقصرها`. The order the example shows (grade, collection,
  book, number, narrator) is what the app produces.

## Numbers

Every number in a citation goes through the app's existing `toArabicDigits`, the
same function the mushaf uses for ayah markers and page numbers - one convention,
not a second table. Verses keep their own shape ("3:173" -> "٣:١٧٣"), and a
collection list with a matching number list pairs each number with its own book
("Sahih Muslim; Sunan Abi Dawud" + "2723; 5071").

## The last name that lives outside the map

`js/domain/localeContent.js` still holds one Arabic literal: `القرآن الكريم`, the
word a Qur'an-sourced collection renders as. The map carries the Qur'an only as a
grade word (`قرآن`), which is right at the head of a citation and wrong where a
source is being named, so switching the web to the map's word would change site
copy from «القرآن الكريم ٢:١٥٢» to «قرآن ٢:١٥٢». That is a copy decision, not a
refactor, and it stays a literal until the map gains a collection entry for the
Qur'an. Everything else in that file - `COLLECTION_AR`, `NARRATOR_AR`, the
prefix table - is gone and read from the map.
