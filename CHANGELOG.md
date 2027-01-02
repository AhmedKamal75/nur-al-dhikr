# v5.17.438 - The wipe says what it wipes, and the colouring says where it comes from

- The reset screen names what it will actually take, and ends by saying it is done. The tajweed colouring says where it comes from: the Dar Al-Maarifah convention, in the reading view only, with the printed page in one ink because its type carries no colour. The Offline card's line about the size limit follows the control: no limit says the app makes room only when the device needs it, a limit says the oldest downloads go first.

# v5.17.437 - The Kids route opens Kids mode by itself

- Opening the Kids screen from anywhere now puts the app in Kids mode while you are on it, and leaving it puts the app back. A link or a Back press cannot leave the device in Kids mode.

# v5.17.436 - The offline library is lighter to open

- The app re-applied the whole theme on every state change, and a state change is how anything in this app says anything happened. The theme is now applied only when the theme itself changes: on the offline library page, 172 writes to the root element on entry down to 28.

# v5.17.435 - A tap on a word brings the bar back

- A tap on a word in fullscreen opened the word but left the bar hidden and the idle timer running, so the controls were one more tap away. The bar now comes back with the sheet, and it stays up while a sheet is open.

# v5.17.434 - The verse number opens the verse, in landscape too

- In landscape, tapping a verse number opened the word underneath it, so the verse's own actions - save, listen, copy, share - had no way in. The number now opens the verse, and a word still opens the word.

# v5.17.433 - Your downloads are not deleted without telling you

- The app had a 200 MB limit of its own, and past it deleted your oldest downloads in silence. That limit is gone: downloads stay, the app makes room only when the device is genuinely short, and it tells you when it does.

# v5.17.432 - One colour, correctly named

- Nothing changes on screen except one word: the palette's sapphire blue is now named ياقوتي أزرق in Arabic, because ياقوتي on its own is ruby and ruby is red on a blue swatch. The Android app is folded in behind the same release and reaches nobody yet.

# v5.17.431 - You will not be left on an old version

- Nothing changes on screen. From now on, if any file in the app changes without the version number changing, the update does not ship - so a reader is not left on old files while the new version exists.

# v5.17.430 - No release without a description

- Nothing changes on screen. From now on the app refuses to ship a version it has not described: if the changelog has no entry for the new version, the version is not written.

# v5.17.429 - Every second on the page counts

- The reading clock counts the seconds you spend on a page from the moment it appears, not from after it opens.

# v5.17.428 - Citations checked against the page

- Thirteen du'a cards are different: twelve edited and one removed as a duplicate of a card the library already had. Counted by what changed, citations moved on nine of them, wording on three, grades on five, and notes on six - a card can appear under more than one of those, so they do not add up to thirteen. Every moved citation now points at the number that carries the card's words.

# v5.17.426 - Palette tiles and real sizes

- Each palette tile in Settings now shows that palette's own colours in the mode you are reading in, the Offline library says what each download is expected to cost - about 310 MB for everything - and the storage figures are the app's own data rather than the whole site's.

# v5.17.425 - Clearer offline download card

- The Offline library now tells you what the download costs before you turn it on, and no longer shows a storage figure against a quota no device has.

# v5.17.424 - Stricter release checks

- Nothing changes on screen. This release tightens how every update is checked before it ships.

# v5.17.423 - The stray N is gone

- Lines in the guide and in the tasbih settings showed a literal N where a number belonged. Those are fixed, and the setting shows the interval you chose.

# v5.17.422 - The app name shows in full

- In the top bar, Nūr al-Dhikr now appears whole at any screen width. On very narrow screens the mark stands alone, and the name is still read aloud by a screen reader.

# v5.17.421 - The name is no longer cut

- On screens 360px wide or narrower, the app's name was cut off in the top bar and read "Nūr al-...". It now shows the mark alone at that width; the full name is still there on wider screens and for a screen reader.

# v5.17.420 - The calendar year in Arabic digits

- The year in the calendar list was written in Latin digits inside an Arabic line. It now uses the digits of the language you read in.

# v5.17.419 - The calendar year in Arabic digits

- The year in the calendar list was written in Latin digits inside an Arabic line. It now uses the digits of the language you read in: ٢٠٢٧ in Arabic, 2027 in English.

# v5.17.418 - Citations are in Arabic now

- Surah and collection names in a dua's citation are now in Arabic, and a card no longer loses its surah name when the Quran's metadata arrives late.

# v5.17.417 - Big numbers read as numbers now

- Counts in the thousands now carry a thousands separator, an Arabic one in Arabic and a comma in English.

# v5.17.416 - An answered dua counts in the month it was answered

- The journal counts an answered dua in the month it was answered, not the month it was written, and the backup check no longer reports success when there is no backup on the device.

# v5.17.415 - The counter now names the page

- The borrowed-pitch counter names the page, the path and the value behind it, on the screen and in the copy, and the log ring keeps a whole session and says at the top when it has dropped anything.

# v5.17.414 - The word-by-word tafsir was showing a neighbouring ayah

- In five places the tafsir's word box explained a word from the ayah after the one on screen; each is now under the ayah whose words it explains, and a check on every build fails if a quoted word is not in the ayah its entry names.

# v5.17.413 - The page takes a size measured on your screen, and the panel counts it

- A page that reaches the screen with no size measured for it yet now takes the size of the page beside it instead of the print's default size, so a page you swipe to arrives at a real size on the frame it appears; and the debug panel carries a count of every page that took a neighbour's size, so a page that still arrives at the default can be reported as a number rather than described.

# v5.17.412 - The page you turn to arrives at its own size

- A page you swipe to is drawn at its own size on the first frame instead of at the fallback size and corrected a moment later, in both directions, because the size a page was measured at is now remembered for that page as well as for the screen and a measurement taken for another page can no longer overwrite it.

# v5.17.411 - bookkeeping

- No change to what the app shows. One assertion in the unit suite encoded the rule this afternoon replaced, so a bookkeeping release could not be cut; it now names the newest entry that carries a bullet, which is the last thing a reader was told.

# v5.17.410 - bookkeeping

- No change to what the app shows. The release check changed: a commit that touches only the record can no longer rewrite a line a reader has already read, and a release that carries only machinery no longer produces a What's new card.

# v5.17.409 - You can see who recites what

- When the verse-by-verse voice is not the full-surah reciter you chose, the app says so once, when the recitation starts. Both names are written in the audio settings, so you can see who recites what.
- A watched slice that keeps its identity across a dispatch that should have changed it is now reported at dispatch time rather than being found later by a test.

# v5.17.408 - The rules of the work are written down

- Nothing in the app changed. The rules this work runs by are written down in the repository, and anyone working on it reads them first.
- The eight rules are in CONTRIBUTING.md, with rule 1 stated as not yet met and rules 2 to 8 carrying their evidence. An instruction in the same file that would have had a new contributor delete data/ and assets/icons/ is corrected.

# v5.17.407 - The book opens after a recitation

- Starting a recitation before opening the mushaf used to leave the page on its loading bars; it opens now, and a download that fails shows a retry control.

# v5.17.406 - Controls on the page while a recitation runs

- Starting a recitation on the mushaf page now keeps play, pause, next and a way out on screen, without leaving the page.

# v5.17.405 - A page turn draws the page once

- Turning a mushaf page is lighter now: the page is drawn once instead of three times.

# v5.17.404 - A link to a verse now opens on that verse

- A reader who follows a link to a verse from a card now lands on that verse instead of at the top of the page, and the page brings it into view.

# v5.17.403 - A reader who copies a link is now told the link copied

- A reader who copies a link from a verse is now told that the link copied. The link was copied all along, but the confirmation was hidden while the reader was on the page, and it now appears over it.

# v5.17.402 - The pages you are about to turn to start loading before you get there, on any phone

- The pages you are about to turn to start loading before you get there, including on a phone whose browser will not say what kind of connection it is on. The timing log shows which way it is behaving.

# v5.17.401 - The page you are about to turn to now loads before you get there, on any phone

- The printed page for the page you are about to turn to now loads before you get there, including on a phone whose browser will not say what kind of connection it is on. The timing log shows which way it is behaving.

# v5.17.400 - The page you are about to turn to now loads before you get there

- The pages you are about to turn to now load their printed page before you get there, so the turn after the first no longer waits for it. On a connection the browser reports as slow or metered it holds back, and where the browser reports nothing at all it holds back rather than guess.

# v5.17.399 - The timing log now says what it measures and what it does not

- The timing log now says what it measures and what it does not. A line it did not measure no longer prints as a zero, a part of the app it does not cover yet says so instead of going quiet, and the numbers are the first thing you see when you open it.

# v5.17.398 - The timing log is in Settings, under Developer options

- The timing log is now in Settings, under Developer options, and it reaches more of the app than the mushaf did. It also says in its own panel which parts of the app it does not cover yet, so a quiet log is not mistaken for a fast app. And the slowest line now names the slowest thing, including a stall you feel.

# v5.17.397 - The top of the page now tells you where you are

- The top of the printed page now tells you where you are: the surah's name, its number and how many ayat it has, beside the juz, with the page number in the middle. All of it is drawn in the page's own typeface at a size you can read at arm's length, where before it was 12px in a faint grey.

# v5.17.396 - A timing log you can read on your own phone

- There is now a timing log you can switch on and read on your own phone. Turn it on, do the thing that feels slow, and it shows a named line for every step that ran with how long each took, the slowest one first, so you can see which part is slow instead of guessing. You can send me the log. Every line carries the page or the surface it belongs to, the log is reachable from the mushaf's own control bar where the reader already is, and the file it sends is the file it showed.

# v5.17.395 - The printed page opens in its own typeface

- The printed page now always opens in its own typeface. A page no longer appears in placeholder characters while its typeface is still arriving: it shows the readable text until the typeface is there, then becomes the printed page and stays that way. The page face is now built from the bytes that were fetched, added to the document and loaded before the page is marked ready, so a page cannot be drawn in the print before the print can be drawn. Tapping a word on the printed page opens that word's analysis instead of the ayah's, and the timing log has a way in: a row in the mushaf's display sheet, which is reachable from the windowed view and not from fullscreen.

# v5.17.394 - The printed page can be kept on your phone

- The printed page can now be kept on your phone, so every page of the mushaf opens with no connection, drawn in its own typeface. You start the download and it shows what it will take before you begin; if it stops it carries on from where it stopped. You can remove it to get the space back, and a page that is not kept says so instead of claiming to be. Every figure on that screen is measured from a real download rather than declared, and a row that was downloaded and lost its files says that instead of reporting every file missing.

# v5.17.393 - The next page is ready before your finger moves

- Turning the page by dragging no longer makes you wait for it. The page on either side is prepared while the page is sitting still, so the paper follows your hand from the first movement instead of arriving after a pause. The tracking mode also records three things it was missing: whether the page's typeface had arrived when the page was drawn, how much of it was downloaded, and whether a turn was your first movement or a change of direction.

# v5.17.392 - Nothing a reader sees changes

- This release changes nothing a reader can see. The integrity manifest now matches the corpus it describes, the changelog records the previous release, the translation tray moved out of the page module into its own, the tray's browser test takes the route the app actually has, and the release gate can no longer be narrowed to skip the tests.

# v5.17.391 - A steadier page turn, and a tool that measures it

- The page settles sooner after you let go, and it no longer drops slightly at the end of the gesture. There is a new tracking mode in settings: turn it on and it shows how long each page turn took, when the page appeared, and what was slow. You can export the log and send it.

# v5.17.390 - Six du'a cards corrected

- Six du'a cards cited a narration that does not carry their words, or were titled for something their text does not say. The wording now comes from the source, the titles match the text, and the virtue sentence is gone wherever it belonged to a different narration. Where we could not confirm a grade, the card says so instead of borrowing one.

# v5.17.389 - Three cards now point where their words are

- Three du'as cited a narration that did not contain their words. The words and the citation now come from the same narration. One of them was titled for buying and its words are for marrying, so its title changed too.

# v5.17.388 - The page fits the screen again

- If you've zoomed a page, there's now a Whole page button that brings it back to the size of your screen. Before this there was no way back: the zoom was saved, so the page stayed wider than the screen every time you opened the app. The button only appears while the page is zoomed.

# v5.17.387 - The page turns again

- On the printed page, dragging takes you to the next page again. It stopped working in 5.17.384, when the tap moved onto the word itself, and nobody noticed. Nothing else in the app changed. In the background, the test gate now says which test failed instead of reporting an error.

# v5.17.386 - The app draws itself while it loads

- On a first open the app used to show a blank page for about nine seconds before anything appeared. It now draws its own screen - the mark, the name, the shape of a page arriving - the moment it opens, and fills it in as it loads. The library files are read in the background instead of on the thread that draws the screen, and the background download no longer competes with whatever you are doing: typing in search costs a fraction of what it did while that download runs.

# v5.17.385 - The page stays still under your hand

- On the printed page, the typeface no longer changes while you read. Every small update the app made was resetting the page and drawing it again a moment later - including the update that records your page turn. The sixth tab is now Hifz, and it opens the memorisation practice. The counter and the Names quiz are still there, one tap further in.

# v5.17.384 - One tap opens a verse

- On the printed page, a tap on a verse opens it straight away. The toolbar comes back by dragging down from the top of the page, or from the small handle at its foot.

# v5.17.383 - Tapping an ayah works again

- On the printed page, a verse can be opened again - word study, tafsir, copy and bookmark are all reachable from the page.

# v5.17.382 - The mushaf settings keep the keyboard

- Pressing a switch in the mushaf settings no longer throws the keyboard back to the top of the page.

# v5.17.381 - A page counts after you read it

- A page now counts once you have spent time on it

# v5.17.380 - The surah's name and the basmala, on the page

- On the first page of every surah, the surah's name and the basmala were missing and their place stood empty. They are now drawn where the page puts them.
- In two-page view, both pages arrive together in the same type instead of one landing before the other.

# v5.17.378 - Both pages of a spread in one type

- In two-page view, both pages arrive together in the same type instead of one landing before the other.

# v5.17.377 - The mushaf page is the printed page

- The mushaf page is the printed page now: the print's own letters, a band carrying the juz, the page number and the surah name, and a drawn frame around it.
- The zakat calculator uses today's price; a price from an earlier visit is no longer shown as if it were today's.

# v5.17.376 - The page fills the screen, head to foot

- The lines on a full mushaf page now run from the top of the screen to the bottom, and on the pages where the first and last lines were being cut off, they are not any more. Two du'a cards carried a vowel the Qur'an does not, and the verse's own vowel is on them now.
- Pages 537 and 538 are drawn like the other 602. They were the last two held as a picture of the printed page, and the picture was the reason the licence for those two could not be stated.
- The type the Qur'an is set in is the Complex's Uthmani Hafs face, unmodified, under their published licence, and that licence is now recorded in Sources with the face itself.
- Two du'a cards carried titles that named a prayer the verse is not: both now say whose prayer they are.

# v5.17.375 - The mushaf page takes the screen

- The mushaf page fills the screen from the moment you open it: no bar above it and nothing drawn over it, and the type is as large as the width allows. Zoom now enlarges the type itself rather than the frame around it, and every line stays reachable.
- A page whose fit was committed is committed at the largest scale that fits, measured on the settled layout rather than on the one the write produced.

# v5.17.374 - The du'a cards say what the words are, not what we changed

- The note under a du'a card carried our own record: the date a citation was corrected, what the card used to cite, that a line had been removed. It now says only what the words are - a variant, a composite, a practice rather than a saying - and where they are, in both languages.
- A push to main needs a reviewer's verdict relayed for the exact head, and proof that each piece of the full check passed for those bytes.

# v5.17.372 - The Sources page says exactly what it compared, and against what

- The line about our Qur'an text names everything the comparison sets aside - spacing, verse markers, tatweel and the hizb mark - and names the other side as the Complex's digital edition as published by Quran.com, so a reader who runs his own comparison gets the same figure we do.
- A push to main now needs a reviewer's verdict on the exact head being pushed, written to .review/<head> after the verdict arrives; without it the push refuses.

# v5.17.371 - The Sources page can be checked, and a word that will not load says why

- The Sources page's sentence about how our Qur'an text compares with the Mushaf's digital edition is now computed by the repository's own test from a copy of the reference text that sits in the tree with its address and fetch date, so the figure can be re-run instead of taken on trust.
- The word sheet says it could not load the word data and offers Retry when a data tier fails, instead of printing the 'appears when word data has loaded' sentence over a failure.

# v5.17.370 - The app now says where its content comes from

- About's Sources section is a visible page now, not a folded one: an intro sentence, the AI-assistance line above it, and nine numbered rows naming what the app relies on, who made it and the state of its licence - two of them saying plainly that terms are not established.
- The reader's own files are listed last under their own label, and the trust lines that used to be folded away are visible without a tap.
- The Forty of an-Nawawi and the Forty Hadith Qudsi say once, at the head of the collection, that the source of their English translation is not established in our records; the daily hadith card carries the singular form.
- The word sheet's root bridge renders its label, Arabic and English as a pair or not at all.
- The home prayer card carries "Calculation Method: <name>" on one line, the time never breaks across a line, and the countdown pill is not drawn until it has a value.
- Release notes are stored whole in English: the sentence cut that truncated every entry the list could show is gone.
- The permission cache follows the browser's own change event, and a tap before the first answer waits for it instead of asking a site that may already have refused.
- The mushaf spread note is drawn only when the two-page setting is on.

# v5.17.369 - The prayer card says less, and 88 du'as name the page they came from

- The prayer hero carries the prayer, the countdown, the city and Change, and no method line; the method and its source are on the home prayer strip and in Calculation settings.
- The home strip names the method once instead of twice in one sentence, and states the source's status once, from a new body-less key in both languages.
- 88 du'as in the library were re-cited to the page that carries their words: 26 to Hisn al-Muslim, 15 to the Qur'an, 23 to another collection or number, 2 retitled, 5 labelled as practices rather than du'as, and 2 with a clause marked as not attested. No Arabic changed.
- Two references that named no verse at all (one a bare "25-28", one a surah number in a verse field) now name their ayah; two cards are marked as composites for the owner to decide.
- The mushaf title check reads a title that names a verse as chapter then verse, so "(Qur'an 17:14)" is checked against surah 17 rather than surah 14.
- docs/FEATURES.md cut at 5.17.352 lands here, 21 releases behind the tree; a second cut for 5.17.353 to 5.17.367 follows.

# v5.17.368 - The app stops asking for a location it was refused

- The browser's geolocation answer is read at start-up and remembered, so a refused site is not asked again while a first request still leaves on the reader's tap.
- The Prayer card names its calculation method once; the Asr convention and the source stay in Calculation settings.
- The two-page spread line shows only on screens narrower than 900px, where the switch cannot be honoured.
- Internal: the mushaf action sheet moved into its own module (no behaviour change); the word sheet's root bridge stops repeating its definition, a failed word-data tier shows the load-failure card with Retry, and the mushaf page guard now catches a document that carries verses the grid cannot place.

# v5.17.367 - The word sheet reaches its definition once

- The Definition block shows the lemma dictionary's own entry, and the corpus meaning is drawn only when it differs (53,923 of 77,429 tokens carried the dictionary gloss as their contextual meaning).
- docs/OPEN-ISSUES.md row 15: the stray pipe is escaped so the row keeps four columns.

# v5.17.366 - The Prayer tab can ask for a location again

- The location sheet closes before the browser is asked, so the prompt can appear.
- The Word Study sheet draws no count, heading or name it does not have, and its action row no longer sits over its content.

# v5.17.365 - The way out of the page keeps your place

- Reader view from a mushaf page opens that surah instead of the list of surahs.

# v5.17.364 - A page that cannot be filled says so

- A page whose data arrived incomplete now shows the retry card instead of fifteen empty lines.

# v5.17.363 - The printed page costs nothing until it is asked for

- The printed mushaf's page copies are fetched only when they are needed, so the first open is lighter.

# v5.17.362 - One page for the whole Qur'an

- Pages 537 and 538 are drawn like every other page; the printed page stays as a setting.

# v5.17.361 - The page repairs its own stored copy

- Opening a page now checks the copy the app keeps of itself and replaces whatever is missing before drawing, and a copy that had to be repaired is counted.

# v5.17.360 - The legend names the marks it draws

- The waqf legend now names the marks it actually draws.

# v5.17.359 - An update is one version, not two

- Updating with the app open used to leave a reader on two versions at once: the old one still answered for the page and its type, while everything the new one had added came straight from the network. An update now completes in one step.

# v5.17.358 - The page fits the screen it is given

- Turned on its side, the mushaf page now fits the screen it is given: it is as tall as the screen allows, centred, with paper at the sides, and it does not scroll. The words still fill the page and the type still scales with it.

# v5.17.357 - Two pages are the printed page itself

- Pages 538 and 537 are now the printed Madinah page itself rather than a drawing of it: the Complex's own letterforms, its frame, its heading cartouches and its ayah medallions, at the printed measure. The words are still selectable and a tap still opens its word study, and every other page of the mushaf is unchanged.

# v5.17.356 - The page breaks its lines where the printed page breaks them

- On the pages where a line ended a word early, it now ends where the printed Madinah page ends it. From page 451 to the end of the book our line breaks sat one word behind the print, on a hundred and fifty-four pages; the words, the verses and the surah headings are unchanged, and what moved is only where a line stops.

# v5.17.355 - The page is set a little larger

- The type on the mushaf page is now about eight percent larger, which closes some of the space between the words. The lines keep the printed page's own breaks and the page keeps its shape.

# v5.17.354 - A shared verse is the mushaf's own text

- Sharing or copying a verse now always sends the mushaf's own words, whatever the screen happens to be showing. A card could previously take its Arabic from what was on the page, so a surface that drew the verse differently could put its version into a share.

# v5.17.356 - The page breaks its lines where the printed page breaks them

- On the pages where a line ended a word early, it now ends where the printed Madinah page ends it. From page 451 to the end of the book our line breaks sat one word behind the print, on a hundred and fifty-four pages; the words, the verses and the surah headings are unchanged, and what moved is only where a line stops.

# v5.17.353 - The page keeps the print's shape, and the typeface is Scheherazade

- In fullscreen the page is now drawn at the printed page's own shape and centred, instead of a frame stretched to the height of the screen, so the text fills its page and what is left of the screen is paper around a page. The mushaf's typeface is Scheherazade New, which sets closer to the print than Amiri did, with rounder letters and less space between the words. It also carries every mark the text uses, where the old face borrowed one from a fallback.

# v5.17.352 - Manual zoom no longer pushes the page past its foot

- Zooming the page by hand now keeps every line inside the page. In fullscreen the row height follows the page's own type, and at the top of the zoom slider that made fifteen rows taller than the column; the hand-zoom setting keeps the fixed row it had, so nothing runs past the foot.

# v5.17.351 - The lines in fullscreen sit inside the page

- In fullscreen each line is now set from the width of the printed line rather than grown until the column filled the screen, and each row is as tall as its own type. On a phone the lines ran past the edge of the page with their ends cut off, and a row's marks sat on the letters of the row below. They now sit inside the page, and the foot of the page is left as paper.

# v5.17.350 - Every mark the page carries is drawn where the print sets it

- The reader was dropping every waqf, hizb and sajdah mark that fell at a line break or before a verse's first word, and one ayah was not drawn at all: As-Saffat 130, on page 451. That was 708 places across the 604 pages, four of them the words of that ayah. Both are fixed, and every mark the print sets now appears where it sets it.

# v5.17.349 - The printed marks stay on the page

- Every waqf and pause mark the page carries now appears where the print sets it. The reader was dropping the marks that fall at a line break, and one ayah was not drawn at all.

# v5.17.348 - The saved mushaf opens with its text

- The mushaf you saved for offline use now opens with its text on the page.

# v5.17.347 - The page keeps its text offline, and the reader keeps its place

- The Mushaf page now works offline from the first visit. A file the page needs to place a verse's words on a printed line was never precached, so opening the mushaf once online and again offline gave you a page with no text on it.

- Nothing you see moves: page 604 drawn before and after this release is the same image, pixel for pixel.

# v5.17.346 - The Mushaf page is the printed page

- The Mushaf page now draws the printed Madinah page itself: the same fifteen lines, each ending where the print's line ends, at the print's own measure, inside a border drawn to match it. Your saved place follows the ayah you were reading rather than the page number it used to sit on.

# v5.17.345 - The Mushaf page breaks where the print breaks

- Every Mushaf page now holds exactly the ayahs the printed Madinah mushaf holds on that page, and the place you saved follows the ayah you were reading rather than the page number that used to carry it.

# v5.17.344 - The Qur'an typeface is now the full release

- The face the Qur'an page is drawn in was a trimmed copy of the Scheherazade New release. It is now the complete upstream file, as its licence requires. Nothing you see moves: the same characters, the same shapes, the same pages.

# v5.17.343 - A tap on the page now shows the page

- Tap an ayah on a page and the detail now shows that page's own text, letter for letter. Before, it showed the same ayah spelled a different way: on page 416 the page printed the dotless final letter and the tap showed the dotted one. An image shared from a page carried that other spelling too. The bismillah at the head of each surah now comes from the page as well.

- The dua category count on the About screen is counted from what the app actually holds rather than typed by hand. It used to say 41.

- The last ten nights and the six days of Shawwal now have a card while they are running, not only before they start. It stays up until the last day, says when it is closing, and opens the Ramadan companion or the voluntary-fasting panel directly.

# v5.17.342 - The library is smaller, and every card says where it came from

- The library is smaller tonight, and every card left in it says where it came from. What left was what no source could be shown for, what remains names the narration it came from, and seventeen supplications joined it with their citations.

# v5.17.341 - The tafsir panel fills, and the Arabic citation names its surah

- The tafsir panel under an ayah fills, and a source opens where you tapped it. In Arabic, a Qur'an citation now names the surah beside the verse number, so the passage the English names is the one you can turn to.

# v5.17.340 - The quiz count sits on one line and the background reaches the edge

- The quiz score stays on one line and the background reaches the edge of the screen. The badge beside the correct count no longer breaks in two, and the empty strip down the right side at desktop widths is gone, while narrow screens look as they did. Measured before and after at 1440x900 and 393x852: the badge was 14x33 (the icon above its digit, in a header with 832px of room) and is 25x19; the ambient layer was 1120 wide inside a 1440 `#main` and now fills it, with the phone case unchanged. The cause of the badge was `img, svg { display: block }` in base.css, and the cause of the band was `.view--ambient { max-width: 1120px }` in deslopify.css, not the margin reset the first reading blamed. `scripts/stills-capture.mjs` lands with them: the harness that found both, serving the tree with service workers blocked across four viewports in both languages and both themes.

# v5.17.339 - 314 cards, and the du'as that quote a verse now match the mushaf

- The du'a library is deduplicated and repaired. 460 cards became 314: the Man Yaduni chapter set is gone (its six provable cards re-derived as drv-* ids), 13 duplicate groups merged, and every retired id is named in `js/core/retiredIds.js` so a favourite pointing at one disappears instead of dangling. A duplicate gate records the 54 pairs that remain, with a header that says green is not a cleanliness proof.

- Seventeen content repairs. Nine Qur'anic cards had lost text and were restored from the mushaf page text — including Ayat al-Kursi, which on one card was only the first third of the verse; the salawat restored to both halves from Bukhari 3370; one card that had added words to a verse with those words taken out; one that wrote «اللهم» where the verse says «ربنا»; two whose citation pointed at a different verse than their text; one card removed because its words appear in no narration we hold; and one repair that landed on a merge survivor rather than disappearing with the retired card.

- A reference line now requires a collection or a hadith number. `referencePartsFor` pushed the grading into the line whenever the language was not Arabic, with nothing for it to grade, so nine cards printed a bare "Hasan", "Sahih" or "Athar" where their citation belongs. Verified both shapes: those nine render nothing in either language, and a card with a collection and no number still renders its collection, narrator and grading.

- Settings sheets close silently. The discard guard installed itself on any modal containing an "input", and its selector was a union of exclusion lists, so a range slider counted as a text field: moving the mushaf text size and closing the sheet asked the reader to discard the change they had just made. The selector is now a positive allowlist of the typed input types, and the snapshot reads those fields rather than `FormData`.

# v5.17.338 - The editor's discard guard covers every form in the app

- The guard that asks before a sheet throws away what you typed was installed only when a form carried `data-editor-discard-guard`, which `js/views/editor.js` wrote only for `scope === 'custom'`. `js/app/handlers/content.js` passes `scope: isCustom ? 'custom' : 'builtin'`, so editing a bundled item, category or library opened a fully editable form with no guard at all. It now installs from the presence of a text field (`js/ui/editorDiscardGuard.js`), which is the fact that makes the question worth asking, and the forms that must close silently are one enumerated list, `SILENT_CLOSE_MODALS`, with a reason on each entry (one entry: `form.prompt-dialog`).

- The programmatic door is closed too: `closeModal({ force: true })` asks the guard, so code cannot walk around a guard the reader meets. And a submit is not a commit — `closeModal({ force: true })` appears only in the success branches of `js/app/forms.js` (item, category and library editors, khatma, schedule, reminder, audio reciter, hadith and ayah notes), so a save that fails keeps the text on screen and a save that succeeds closes without a prompt. The invalid-mushaf-page and collection-prompt closes were read and left alone; they are not edits.

- `tests/e2e/typed-text-survives-dismissal.spec.js` types into four editors, dismisses each three ways (backdrop, Cancel, Escape) and asserts the text survives, with a failed-save probe that proves the same for a save that cannot complete, a single-field-prompt case that must still close silently, and a no-text-field modal that must still close. 15 cases, green on chromium; `guarded-sheet-dismissal.spec.js` still 7/7. `tests/editor-discard.test.js` pins the new contract in five unit tests.

- The v5.17.335 note is rewritten in this release. Its first sentence ran 154 characters, so the About list showed the fault and stopped before "It stays open now" — a reader on 5.17.335 and 5.17.336 was told the typing-loss bug was still there. The replacement shows 139 characters through `firstSentences`, with the fix and the three editors inside them; the Arabic renders whole and needed no change. Precedent: the v5.17.227 note was rewritten in v5.17.228 for the same reason.

# v5.17.337 - The journal shows a date, not a week number

- The ISO week key reached the screen. `isoWeekKey()` (`js/domain/duaJournal.js`) is the reflection prompt's rotation unit, the storage key and the journal search filter, and `js/views/journal.js` rendered it as text in three places: the prompt panel's meta (inside a `dir="ltr"` span written for the Latin key) and both reflection row templates, as the `<time>` label. A panel headed «خاطرة هذا الأسبوع» / "This week's reflection" therefore carried "2026-W52" beside it, and every saved reflection showed that code as its date, in both languages. The gate found it on 3f4cdbd3 with no code change: the week became 52, and `tests/e2e/rendered-language.spec.js:127` read Latin digits in `section.view--journal > section.panel.panel--prompt > div.panel__header > span.view__meta` on [tablet]. The key is right where it is; the label was the defect. `weekRangeLabel(date, lang)` renders the week's span ("21–27 December" / «٢١–٢٧ ديسمبر», "28 December – 3 January" / «٢٨ ديسمبر – ٣ يناير» when the week crosses a month or a year, the month written once when both ends share it), and `reflectionDateLabel(entry, lang)` renders the record's own day from `ts` ("Friday 25 December" / «الجمعة، ٢٥ ديسمبر»), falling back to the week span when an older record has no `ts`. Both go through `dateLocale` (C84) with `en-GB` in English, so the digits are the interface's own and both languages lead with the day; the `<time datetime>` keeps the ISO key, which is the machine's copy. `isoWeekKey` is unchanged. `tests/journalWeekLabel.test.js` pins all six strings, the month-dropped and cross-year shapes, every day of a week carrying that week's span, the fallbacks, that the key did not move, that no surface prints it as text, and that the view has one helper for three renders.

- The bump is one command. On 5.17.336 the bump touched four markers and the tree had six: `manifest.json` carries `version` and `version_name` beside the three everyone remembers, and `docs/BACKLOG.md` states the version the tree is on. Both were caught by contract tests, both cost a gate run, and both were the same fault - a list in someone's habit that was shorter than the tree. `scripts/bump-version.mjs` (`npm run bump -- X.Y.Z`) holds each marker as a pattern with a required match count, refuses and names the file when a count is wrong instead of bumping four of five, then runs every generator in the settled order (`whats-new`, `manifest:generate`, `snapshot-shell`, `agent-map`) and the checks that compare the markers to each other. The release ritual in AGENTS.md now names the two commands instead of listing what they do, because a rule that lists commands is a rule that will drift. This release is its first use.

# v5.17.336 - A verse you bookmarked comes back into view when the page changes

- A verse you bookmarked comes back into view when the page changes. `js/app/keepInView.js` proved a refusal from two identical geometry reads 200ms apart, which is a fact about the page only if the scroll was given a chance to move it; under load the smooth scroll had not begun, so the watch stopped for good and the verse the reader asked for stayed below the fold. The gate caught it on two heads and two viewports (runs 51659406608 and 51657360033) and the trace is what named it: eight samples, every one at top 738 in a 720 viewport, scrollY back at 0, and a reveal that had already stopped. Three states now: the page moved and came back to the same place is a refusal; the page never moved and an 800ms start window has passed means the animation never began, so the scroll is re-issued as an instant one; an instant scroll that leaves the geometry identical is proof, and the watch ends. `tests/e2e/mushaf-reveal-contract.spec.js` makes the starved state permanent instead of load-dependent - smooth scrolls are accepted and never move the page, instant scrolls go through - and reddens on 5.17.335 with smooth:2 instant:0 and the verse at 738 for the whole window. The mushaf reveal still passes no `onGiveUp`, so a genuine give-up there is silent while the reader and hadith paths both speak; that gap is queued, not fixed here.

# v5.17.335 - A mis-aimed tap keeps what you typed

- 5.17.334 broke the discard guard on the three sheets where a reader types most. `isBackdropDismissal` cleared the press when it answered, so one click had two answers: the guard's capture listener read it first, concluded the press started inside the sheet and declined - a decline that does not stop propagation - and the app's click delegation then read the same click, found the press gone, and the tri-state fallback read no-evidence as dismiss. Reading is not consuming now; the per-click isolation comes from `onClickCapture`, which snapshots the press and clears the pending one at the start of every click. The same missing rule had a second defect in the opposite direction, and 5.17.334 had it too: a gesture released outside the window never produces a click, its press sat pending, and a later click with no press of its own was read as that abandoned press, so a sheet refused to close. A press now only counts for a click when the gesture that produced it completed with a release we saw - `pointerdown` arms, `pointerup` completes, `pointercancel` drops - which is the gesture, not a timer. `tests/e2e/guarded-sheet-dismissal.spec.js` proves it on a guarded sheet and its unguarded sibling rather than on the sadaqah sheet, which has no guard and is why this shipped unseen: seven cases, three of which fail on 5.17.334 (the mis-aim, the never-completing gesture, and two clicks in a row where the first press must not answer the second). The existing dismissal specs dispatched `pointerdown` then `click` with no `pointerup`; a real gesture releases before it clicks, the release is now part of the rule, and all six still pass on both heads, so the fixtures were strengthened rather than narrowed.

- An empty gift form offered a Save that did nothing and said nothing. The submit handler already returned without writing; the button now starts disabled and follows the two fields, so the reason is visible before the press. After a successful save the form resets and the button is unavailable again, which is also what stops a second press from logging the same gift twice - `tests/e2e/sheet-dismiss-and-save.spec.js` asserts the affordance instead of clicking a disabled control. The boot test in that file asserted `logged > 0`, which proves an entry exists rather than that this press made it; it now captures the count before the press and expects exactly one more.

# v5.17.334 - A tap on Save no longer loses what you typed

- A tap on Save could close the sadaqah sheet without saving, and the note the reader had just typed went with it. Two paths closed that sheet and neither should have. `js/app/events.js` dismissed a sheet whenever the _click_ landed on the overlay, so a press that began on a control inside the sheet and finished on the backdrop dismissed it. Under load the sheet can be replaced under the pointer between press and release, which makes a tap on Save read as a dismissal. The rule now requires the `pointerdown` to have started on the overlay itself; it is the one shared dismissal path, so it covers every sheet, not the one where it was found. `js/app/forms.js` closed the sadaqah sheet on any failure in the post-save render; it now stays open with the input intact and says `common.error`. `tests/e2e/sheet-dismiss-and-save.spec.js` reddens on the code before this change for both: the press-inside-release-outside case and a save whose render throws. It keeps a control test proving a press that starts and ends on the overlay still dismisses. Found through gate 51582645199, where `tests/e2e/recovery-gift-lists.spec.js:88` failed once; that failure is unexplained and open, and neither of its two default-timeout assertions was widened. The sheet could also be destroyed before anything could stop it: the form's submit delegation was bound at the end of boot, after the library download, while the click delegation is bound before the first paint, so a sheet opened and submitted inside that window had no listener to prevent it and the browser did what a form does : a `GET` navigation carrying every field. A note typed into that sheet therefore left the page, and reached the URL bar and the browser history. `bindSubmitDelegation()` is bound beside the click and key delegations now, capture phase, `preventDefault()` before anything else; the late binding is gone so a handler cannot run twice. `tests/e2e/sheet-dismiss-and-save.spec.js` holds a submit inside a stalled boot and asserts the page does not navigate.

- B192, a sheet that is leaving takes no input. `.modal-overlay` kept `pointer-events: auto` while it animated out, and `#modal-root` keeps `is-open` for `CLOSE_MS` (120ms) after a dismiss — with `ui/modal.js` saying in as many words that "the app underneath is already interactive" in that window. It was not: a tap in those 120ms hit a sheet that was leaving and did nothing. That is a dead tap for a reader who dismisses a sheet and immediately reaches for what is behind it. The webkit `mushaf-zoom` failure on the merged tree (51572553904) is unexplained and open. This change is not known to be its cause. `.modal-overlay.is-leaving` is now `pointer-events: none`, with the reason at the rule. `tests/e2e/modal-leaving-takes-no-input.spec.js` measures the layer mid-leave and then does the reader's version: dismiss a sheet, immediately tap the control behind it. Without the CSS it reddens with "the leaving overlay still takes pointer events".

- B193, the verse-pack grid names its surahs. B187 named the surah download grid; the pack grid beside it is a second cell template and kept numbers only, so on a fresh visit to `#/audio` — where the pack grid is the one a reader meets — the page still showed numbers alone. The name span is in that cell too. `tests/e2e/audio-pack-names.spec.js` asserts, both languages at 360: 114 cells, 114 name elements, 114 on screen, none wider than its cell, three columns; reverting the cell reddens both.

# v5.17.333 - Names on the audio grid, and a bigger nav label

- B187, the audio grid names its surahs. 5.17.332 fixed the label - `title` and `aria-label` name the surah instead of dangling a `#1` - but the cell itself still showed a bare number and a phone has no hover title. The cell now carries the name under the number, the number stays, and above 480px nothing changes. The phone grid is **three columns** rather than six, measured in the running page: names at the 12px caption floor run to 40px in Arabic and 70px in English, and a cell gives its text its width minus its own padding and the panel's - six columns leave 49px, four leave 67px (3px short of «Al-Mumtahanah», so nine names wrapped and one broke mid-word), three leave 94px at 360px and 104px at 390px and every one of the 114 names sits on one line. The column rule lives in `deslopify.css`, not `components.css`: `.view--audio .dl-grid` outranks `.dl-grid`, and the reveal block had to sit after the base `display: none` rather than before it - both mistakes were made and caught, and the test asserts the rule in the sheet that wins and its order against the 560px rule.

- B188, the mobile nav label meets the 12px floor. It shipped 9.92px at 360px from a `0.62rem` rule inside the `<=380px` query, and that was the one size in the app elder mode could not raise, because it was a fixed rem rather than a token. It is `min(var(--fs-caption), 12px)` now - capped on purpose: seven items at 48px is 336px in a 360px bar, «Ahadeeth» is 44px at 12px and 57px at elder scale, so the word is wider than the item and wrapping cannot save it. The alternatives were fewer doors, a scrolling bar, or icon-only labels, each taking something from the reader elder mode exists for. The label wraps at word boundaries instead of overflowing, and never breaks inside a word. `tests/e2e/nav-label-floor.spec.js` asserts the size, that every label is a whole word on one line, and that the bar still has seven doors - so the cap cannot be dropped and the size kept green with `overflow: hidden`.

- B189, the stylesheet batch. Eleven rules moved out of `assets/css/quran.css` into `components.css` because the views that render them never load the reader's sheet: the Offline rows had no 52px tap target, the tajweed legend's swatches had no size at all, the Home digest chips wrapped one per line, the hifz-due pill lost its background and the settings chip wrap lost its inline layout. All eleven come off the route-scoped CSS guard's allowlist, which is the queue it was designed to be. The forced-colors contract now reads inside its blocks instead of asserting the media query string, so an emptied block fails; emptying one reddens it (verified).

# v5.17.332 - The audio list shows surah names

- The audio page builds its rows from a static counter (`for (let n = 1; n <= 114; n += 1)` in `js/views/audioManager.js`), so the list paints before any metadata exists, and `surahName()` is the only thing that names a surah there. Nothing on that route asked for quran-meta: `ensureQuranData` is called for `VIEWS.QURAN` and `VIEWS.KIDS`, and the audio route's ensure block loaded reciters, verse status and batch resume. A cold deep link to `#/audio` - a bookmark, a share link, a PWA relaunch on the route - therefore left the whole column reading `#1`, `#2`, `#3` in Latin digits, in both languages, until the reader happened to open the Quran view. 5.17.330's merged-tree browser suite reproduced it as 228 findings.

- Both halves, and the ensure is the cause: `js/app/stateSub.js` warms quran-meta on `VIEWS.AUDIO`, guarded by the quran-meta failure flag so a blocked fetch cannot loop - the same shape as C42 on Home - and the fallback in `js/views/audioManager.js` is a localized count (`Surah 1` / `سورة ١`) instead of `#N`. `#` is the app's reference form (the numeral rule's `#4757`), so a download row labelled `#1` read as a dangling reference where it means "the first surah", and a screen reader in Arabic announced "hash one". The label is built from the existing `quran.surah` string and the digits helper, so no new copy arrives.

- `tests/audio-surah-names.test.js`: the row for a surah missing from the metadata in both languages, the metadata still winning when it is present, the route's ensure with `ensureQuranMeta()` asserted inside the failure guard, and a corpus pass that renders every view exporting a `render*` function in both languages and asserts no `title` or `aria-label` anywhere begins with `#`, with a floor on how many view/language pairs it rendered so the pass cannot quietly render nothing. Reverting both halves reddens four of its six tests.

# v5.17.331 - Search and copy now give you what the screen shows

- The library search compared a query and a row through two different folds: the query through the plain diacritic strip and the row through the same strip, but the annotations a library row carries (the Qur'anic marks, the wasla, the small high letters) survived on one side and not the other, so a word the reader could see in the row was not found by the letters they typed. `stripLibraryAnnotations` / `normalizeLibrarySearch` in `js/core/utils.js` are one fold for both sides, and `js/domain/search.js` uses it at every site that had the Qur'an's fold. `tests/library-search-fold.test.js` holds the corpus property - every item is findable by a bare word from its own text - and the wiring test that reddens if the fold is removed from a site.

- The root-expansion boundary line: `js/views/search.js` draws a divider between the rows that matched the typed letters and the rows the root family reached, labelled by `search.rootBoundary`, so the list no longer presents a root match as a literal one. The stylesheet is scoped to the route through the table the route-CSS guard reads.

- C107, copy parity: `js/domain/hadithClipboard.js` is the one builder for a hadith's copy text and both the copy and the share call it; `itemClipboardText` in `js/app/shared.js` takes the two render toggles and passes them to `showTranslationFor` / `showTransliterationFor`, which it used to call with no second argument, so `allowed` defaulted to true and the copy ignored a toggle the card obeyed. The reference separator is `#`, following the numeral rule, including the hadith jump field's placeholder. `tests/c107-copy-parity.test.js` is the promise, and reverting the two predicate changes reddens exactly two of its tests.

# v5.17.330 - The Umm al-Qura method now says which calendar its Ramadan rule follows

- The Umm al-Qura method's Ramadan interval follows the app's own tabular calendar, not the printed Umm al-Qura calendar, so on the day the two disagree Isha can be about 30 minutes out. That was already true and the method note now says so - nothing about the times changed. The note is `prayer.methodNote.UmmAlQura`, mirrored in `data/prayer-methods.json`, pinned together by `tests/p2-roadmap-fixes.test.js`.

- `ROUTE_CSS` and `GLOBAL_SHEETS` move to `js/core/config/routeCss.js`, a pure module that imports only `views.js`, so the route-scoped CSS guard can read the same table the renderer injects from. `renderer.js` imports it and keeps `QURAN_CSS_ROUTES` exported. No reader-visible change.

# v5.17.329 - Search marks the word you searched for

- The search matched through a folded string and the highlight marked a literal one, so a row the index found could render with nothing marked in it: «بقره» could not mark «البقرة», and a vocalized row matched an unvocalized query and showed no mark at all. `foldWithOffsets` and `excerptAround` live in `js/core/utils.js`, `highlightMatch` folds both sides with the same rule the search uses and marks the raw span each match maps back to, and `js/views/search.js:147` renders the text around the match instead of cutting a translation at 220 characters from the head.

- The fold had to be the Qur'an's fold, not the plain diacritic block: the Uthmani small-high sukun (U+06E1) and the annotation ranges sit outside U+064B..U+0652, and U+0670 supplies a written alef that `stripQuranAnnotations()` substitutes. A served read of `#/search` measured it: «الرحمن» returned 56 ayahs and rendered 0 marks. The fold now equals `normalizeSearch(stripQuranAnnotations(x))`, pinned by a test on the real basmala row; «الرحيم» marks 23 of 34 ayahs.

- Rows the search reaches only through root-aware expansion still cannot be marked: «الرحمن» matches 56 ayahs and marks 9, because the other 47 matched by root family against rows whose letters differ by an inserted alef. Tracked as its own card, not absorbed here.

# v5.17.328 - Updates now actually arrive

- A reader who already had the app was not getting new code, and had not been since 5.17.291, per the marker in the code. Three faults, all in the worker, all invisible on a clean browser.

- `activate` counted the new shell's entries by comparing `new URL(req.url).pathname` - `/nur-al-dhikr/js/app.js` on a project deployment - against `APP_SHELL`'s `js/app.js`. Neither lookup stripped the scope, so the count was 0 of 324 on every activation, the "new shell incomplete, keep the old caches" branch was always taken, and no stale shell cache was ever deleted. Measured on the served app: 324 APP_SHELL entries, 328 cached entries, 0 matched. `shellRelativePath` compares the path the cache actually stores, and the warning now names the scope, because a check that can never pass has to say so rather than reporting "incomplete" into a console nobody reads.

- `cacheFirst` used `caches.match`, which searches every cache in creation order, so the worker served the oldest copy of a file it found. That is how a 5.17.327 worker handed the running page 5.17.326's `js/core/config.js` while its own shell cache held 327's bytes. `shellMatch` opens `SHELL_CACHE` and nothing else, and the navigation and offline fallbacks go through it too. A worker serves only from the cache it created.

- With the count fixed, activate reaches its own deletion of every cache that is not the current shell or data cache. That deletion was already written; it had never once run on this deployment.

- `tests/sw-returning-reader.test.js` runs the real activate and fetch handlers in a vm at the subpath scope the deployment uses: a stale shell is deleted once the new one is complete, the guard still keeps old caches when the new shell is short, and cacheFirst answers from the current shell cache when an older cache holds a different copy of the same URL. Two of the three fail on the previous `sw.js`.

- `tests/e2e/returning-reader-update.spec.js` seeds a previous version's shell, lets the worker install and claim, reloads, and asserts the running document is this version and the stale cache is gone. It runs against a second e2e server (`scripts/e2e-subpath-server.py`) that serves the repo under `/nur-al-dhikr/`, because at the site root the defect cannot reproduce and the test would be green for the wrong reason. It fails on the previous `sw.js` and passes on this one.

- Every served read taken this week was a clean-browser read: it answered "what does a new reader get" and said nothing about a reader who already has the app. That is the gap this release closes, and the read that verifies it is a returning-reader read.

# v5.17.327 - One heading on the library page, and Arabic titles in the release list

- The library page said its subtitle twice: once as its own, and once inside the adhkar browser it renders, which built its own heading and subtitle. `adhkarBrowserHTML(state, nowWindow, { heading })` defaults to true so Home is unchanged; the library passes false, keeps its own H1 and subtitle, and the component keeps its window line - the one thing it knows that the page does not, which is the reason it is a component rather than markup inlined into the page.

- The Arabic release list showed dates and no titles, by construction: `entryForLang` returned an empty title for Arabic. `Arabic title:` is now a field, parsed the same way as the `Arabic:` line, and `entryForLang` returns the Arabic title when an entry has one and the English title when it does not - a Latin name inside an Arabic list reads as a name, where a blank heading reads as an unfinished app.

- The fallback is a safety net and it says so out loud: `npm run whats-new` prints every entry that fell back, in `--write` and in `--check`, and fails on an `Arabic title:` line with nothing after it. It named five entries before the titles were added, one after the first four, and nothing once all six were in.

- Two tests in `tests/whats-new.test.js` were pinning the defect as the contract - `entryForLang` returning `title: ''` for Arabic, and the shape of `cleanWhatsNew` with no title field. Both were written when the code was right and the requirement moved underneath them; they are corrected rather than loosened, and the file now says why the old expectation was wrong.

- The release list was the previous release's list on the first load after updating, and the cause was the migration rather than the fetch. `migrateDataCache` copies every old data entry into the new version's cache, which is right for content - a surah or a downloaded book is the same text in the new version, and re-fetching 13MB to prove it contradicts the offline promise - and wrong for the release list, because the copy carried forward is exactly what the reader saw when the update prompt appeared. `RELEASE_STAMPED_DATA` names the files a release rewrites; they still migrate, so an offline reader keeps the notes they had, and activate then replaces them from the network with `cache: 'no-store'`. `data/manifest.json` is deliberately not on the list: nothing on the client reads it, and a request per activation for a file nobody opens is a cost with no fix behind it.

- `tests/sw-release-stamped.test.js` runs the real activate handler in a vm with a recording cache: the list ends up holding this version's bytes, a downloaded corpus file survives the upgrade, and with the network down the migrated copy stays rather than the list emptying.

# v5.17.326 - The zakat page no longer guesses the nisab

- Before any gold or silver price was entered, the nisab line printed a threshold of zero, while the result panel further down printed an em dash for the same number and the page's own sentence said the nisab cannot be calculated without a price. On a money screen a zero threshold reads as "every dirham owes zakat".

- `computeNisab` returns `null` rather than `0` when the price is missing. That is the substantive change and not the em dash: a zero is a value and a missing value is not, and the type is what stops the next call site inheriting the same mistake. `priceMissing` is `threshold == null`, so every caller has to decide what to show.

- The percentage follows: no `aria-valuenow` at all when there is no nisab, and the text says «—» instead of «0%». A bar with no value is indeterminate; a bar with zero says the reader is at the start of something. Those are different statements and only one of them is true - the same distinction as the nisab line itself.

- `tests/zakat.test.js` renders the page with no price and asserts the nisab line, the percentage and the aria value all say the same thing, and the bad-price case of `computeNisab` now expects `null` with the reason in a comment.

# v5.17.325 - The hadith you opened stays on screen

- The hadith deep link was the third reveal with its own loop: wait for the card, scroll, focus, stop. Same two gaps as the reader's reveal that v5.17.323 replaced - it stopped on arrival, so a page that grew afterwards stranded the card, and when it gave up nobody was told. It is the shared watch now (`js/app/keepInView.js`), with `stillWanted` asking the URL, `block` from `hadithRevealBlock` (a card taller than the viewport aligns `nearest`, so its own header is not pushed off the top) and an `onGiveUp`.

- Focus is preserved rather than invented: the card already carries `tabindex="-1"` and the reveal already called `el.focus({ preventScroll: true })` on it, so `focus: true` keeps an existing behaviour and adds nothing.

- `hadith.revealFailed` names the hadith the way the card does - "Nawawi 30", not "30" - through `js/domain/hadithRef.js`, with `{book}` and `{n}` as separate placeholders because English puts the collection name alone before the number and Arabic needs «حديث {book} {n}», a proper إضافة.

- Finding, and the reason this release moved a stylesheet: the notice's rules lived in `assets/css/quran.css`, which is injected only on the mushaf, Qur'an and roots routes. On the hadith book the slot rendered `position: static` and sat 25052px above the reader - present, translated, and off screen, which is the failure the sticky rule exists to prevent, reintroduced by a stylesheet boundary. It is in `components.css` now. Row 108 carries the rest of that audit.

# v5.17.324 - The notice goes when you find the verse

- The give-up sentence added in 5.17.323 stayed until the reader navigated away, which meant it could be on screen saying the verse could not be brought into view while the verse was in view. It now clears the first time the verse is on screen.

- The clear is driven by an IntersectionObserver on the verse, not by a scroll: a scroll-based clear would fire on the compensation scroll that shows the notice, on the reader's first gesture, and on any re-render - three chances to vanish while the reader is still looking.

- It clears once. The observer is released when it fires, so a page that grows again and moves the verse off screen cannot re-announce a failure the reader already resolved by hand.

- `tests/e2e/reader-reveal-under-scroll-lock.spec.js` covers it: the notice shows with the verse off screen, the verse is scrolled into view, the notice goes, and then the reader moves away again and the document grows 2400px above the verse and it stays gone.

# v5.17.323 - One watch for the verse, and a give-up that speaks

- Opening a verse link could leave the verse below the fold: the reveal landed it, then the word-study data arrived, the cards above it grew, the page moved, and the reveal had already stopped watching. The reader's reveal now uses the same watch as the mushaf, which stays armed after arrival because the page re-renders under it.

- When that watch ends without the verse on screen, the reader is told, at the top of the page, in their language: "We couldn't bring verse {s}:{a} into view. It's marked on the page." The sentence sits in a slot that exists on arrival, so showing it never pushes the page under them, and it has no dismiss control - it is the state of the page they asked for, not a notification. It does not explain the mechanism; that is our problem, not theirs.

- The reader's reveal had its own implementation, ~310 lines in `renderer.js` plus an attempt loop in `quranSearch.js`, and the two had learned different lessons. `js/app/keepInView.js` now owns it: arrival, the reader's own gesture (wheel, touchstart, keydown - never scroll, because a programmatic scroll is trusted too), the route, a provable refusal and the backstop. Both reveals call it, and `tests/c119-one-watch.test.js` fails if either scrolls a target itself.

- The reader's attempt loop and its twenty-attempt budget are gone. What ends the watch is a fact - the reader moved, the route changed, a re-scroll moved nothing, or the page never stopped moving - never a count.

- `tests/e2e/reader-reveal-under-scroll-lock.spec.js` gains the regression: the verse lands, the document grows by 2400px above it with no gesture from the reader, and the verse comes back on screen. The two @state cases in that spec now move away with a keyboard gesture, because the watch is right to put the verse back when a programmatic scroll moves the page.

# v5.17.322 - Moonsighting times are now the real method

- The Moonsighting Committee method was an approximation of the published rule. It now follows the rule itself, so at high latitudes the times change by up to an hour at midsummer and midwinter, and they now match the authority's own timetable.

- `seasonalMinutes` implements the four seasonal anchors, each linear in |latitude|/55, interpolated over days-since-solstice, for all three shafaq curves. The rule is applied in the three bands the authority states, with Maghrib +3 and Dhuhr +5 for this method only.

- The seasonal Isha is minutes after sunset, not after the adjusted Maghrib: adding the +3 to both put every seasonal Isha three minutes late against a table that prints 22:42.

- `tests/prayer-moonsighting.test.js` asserts against moonsighting.com/praytable.php's own numbers on five cities and two seasons, an eight-latitude Fajr sweep, and all three shafaq variants, within two minutes. Two assertions need no network: the seasonal value at the equator is 75 minutes all year, and Oslo in December is about an hour from plain 18/18.

- `tests/prayer-methods-unchanged.test.js` pins the other six methods to values captured before this change, 72 cases, so "did anything else move" is answered by a test rather than by reading the diff.

# v5.17.321 - The verse still comes back

- Sometimes the app stopped looking for your verse before it was on screen. It now keeps going until the verse is there, or until you start scrolling yourself.

- The reveal watch ends on a "provable refusal": a re-scroll that moved neither the page nor the target. `lastAttempt` held the geometry of the previous re-scroll and was never cleared, so a later re-render that put the page back at the top reproduced that geometry and the watch read "nothing moved" from a re-scroll that had moved perfectly well. Arrival now clears the ledger.

- The refusal itself is unchanged and still ends the watch: it is still decided on an attempt that was issued, settled, and moved nothing. What changed is that it can no longer be inherited by a later state that happens to share its geometry.

- Measured at 844x390, three runs of three perturbations to the same geometry: 3 of 3 runs died before the fix, none after it.

# v5.17.320 - Isha corrected on the Umm al-Qura method

- Isha was half an hour late for most of the year and half an hour early in Ramadan; it is now 90 minutes after Maghrib, and 120 in Ramadan.

- The constants, both document strings, the data file and the note in all three places it lives now state the same rule, and a test asserts that the three notes agree so the copies cannot drift apart again.

- The v4.3 comment beside the constant is corrected rather than deleted: it explained why the code looked the way it did, and that explanation was wrong, so it is a false statement about the code's own history and the next reader needs to know that.

- The interval test is re-derived rather than relaxed, and the "methods differ" assertion stops pinning a thirty-minute gap that only existed because of the wrong number: it asserts that Umm al-Qura's Isha is exactly its documented interval after its own Maghrib, which is true by construction.

- The explainer under the prayer times printed a Latin numeral and a Latin unit on an Arabic page, straight from the constant, on a screen the 318 release made Arabic-Indic everywhere else. It reads in the reader's numerals now.

- New: `tests/prayer-umm-al-qura-external.test.js` compares the interval against a published Makkah table on a date outside Ramadan and one inside it, with both sources named. Every other prayer test computes with the app and asserts what it computed, which is why none of them could disagree with it.

# v5.17.319 - The verse you tapped stays in view

- Opening a verse in the mushaf no longer gives up on a slow phone. It waits until the verse is on screen and the page has settled, and it stops as soon as you start scrolling yourself.

- The reveal used to keep the verse on screen for three seconds and re-scroll at most twice. Both were guesses about how fast a device is, and the measured margin between the page arriving and the window closing was one second. The window and the cap are gone; what ends the reveal now is the reader's own gesture, the route changing, a re-scroll that moved nothing, or a page still moving after fifteen seconds.

- The hadith reveal had the same shape in a different unit: forty frames to wait for a book document, which is 667ms on a fast display and several seconds on a loaded phone. It waits on a time now, the same fifteen seconds the mushaf has used since v5.17.236.

# v5.17.318 - Times read in Arabic too

- Prayer times now read in Arabic digits. So do the prayer log, the Qur'an and hadith pages, the qibla bearing and distance, the zakat rate and the playback speed.

- The home screen's countdown to the next prayer was assembled inside its own ticker, so it had never been checked: an Arabic home page read «٦ س ٥٤ د» with Latin letters beside a ribbon reading «٥:٢٠ ص». It reads in Arabic too now, and the language sweep waits for the ticker to paint instead of reading its placeholder.

- The check that was meant to catch all of this had been swallowing every clock since it was written: its allow-list stripped any `5:20` shape before looking for Latin digits, so no time on any screen had ever been checked. It also named two rules the same thing, which is how its own test stopped seeing one of them.

# v5.17.317 - Labels arrive with the page

- Screen-reader labels on the import buttons now arrive with the page, in your language. On an Arabic page, a screen reader used to say "Import Backup" for up to two seconds.

# v5.17.316 - The calendar reads in Arabic

- The calendar's Hijri dates and day numbers now use Arabic digits. Release dates on About are written out instead of as 2026-12-20.

# v5.17.315 - Dates read in Arabic

- Dates in the Arabic interface now use Arabic digits. The Hijri year ends in هـ instead of AH, and the numbers on your review cards read in Arabic too.

# v5.17.314 - One card instead of six blank times

- New readers now get one card asking for location instead of six blank prayer times. The measurements panel on Statistics is a closed row. And if getting your location times out, you're no longer told you blocked it.

# v5.17.313 - Numbers read in Arabic

- The app's own numbers now read in Arabic digits: counts, totals, progress. Two places that were showing internal ids where names belong now show names.
- A new gate measures the words, not the layout: every route is rendered in Arabic and walked for Latin letters and Latin digits in visible text and in title, aria-label, alt and placeholder. It shipped in report mode, found 1018 findings on 37 routes, and every one was triaged before the check was turned on — 0 findings now, with 77 exemptions that all name the dates batch as their clearer.
- The findings it produced that no code sweep had: the focus picker listed its categories as raw adhkar ids ("morning", "post-prayer"), the settings row for the review panel showed "home.panel.review", and the audio grid showed every surah's name twice, Latin beside Arabic. The last one is now one language at a time, like every other name in the app.
- `npm run verify` runs what the gates run, in one command: compress-data, then check, then the browser suite.

# v5.17.312 - Every hadith card in both languages

- Four hadiths in Tirmidhi and Ibn Majah were showing only their English. They now read in Arabic too, so no hadith card in the app is left in one language. The four rows are the last of the corpus: all eight books now carry Arabic and English on every record.
- Numbers now keep their unit on the same line wherever the app prints one, so the offline label reads "Download for offline · 12.4 MB" on two lines instead of breaking between "12.4" and "MB". The rule lives in the formatter and in the hour/minute units, not in the one button.
- `docs/STYLEGUIDE.md` gains the release-note rules (R1-R9) and the units rules (U1-U6). Documentation only, no app byte.

# v5.17.311 - Large text fits the screen

- At the largest text size, labels now wrap instead of running off the screen. Buttons and chips hold their text at double size, and a label that used to be cut short now gets its second line.
- The bilingual layout sweep now fails the build instead of only reporting. Five viewports, 152 cells each, zero defects: the five controls behind the last sixteen records were a `white-space: nowrap` that gave a label nowhere to go at double size.
- Six of the phone records that disappeared with that change had been classified "(elided, allowed)". They were being cut short because they could not wrap, not because their container was genuinely too small, which is the difference between an instrument that reports what it sees and one that knows what it is looking at.

# v5.17.310 - Bukhari's hadiths in the right chapters

- Bukhari's hadiths now sit in the chapters they belong to. The 306 that were collected under Introduction by mistake have moved to their real chapters, and every hadith keeps its number so saved links still open the same text.
- The mobile navigation drawer now takes its own taps: while it is open, the page behind it takes no pointer events, so a tap that arrives as the sheet moves lands on the drawer instead of the page or the backdrop. Found by the four-viewport leg, which timed out twice clicking a drawer link that the home prayer ribbon's placeholder intercepted (the ribbon paints `—:—` before prayer times resolve, so the window opens on every cold start).

# v5.17.309 - Hadith chapters in Arabic

- Hadith chapters now read in Arabic: contents list, reader cards, search, ayah-study. Bukhari's Introduction is the exception: it is not a chapter and it is being repaired next.

# v5.17.308 - Hadith sources in Arabic

- The source line under a hadith now reads in Arabic as well as English. Eight works that only had an English name are named in both, and the entries that were editorial notes rather than sources are no longer shown as sources in either language. A library imported from the old format now gets its section names in Arabic too, instead of an English placeholder.

# v5.17.307 - Counts agree with their number

- English now reads "1 page" rather than "1 pages", and Arabic no longer repeats the noun after a count.

# v5.17.306 - The two Forty Hadith books read in Arabic

- In the Arabic interface, the Forty Hadith of an-Nawawi and the Forty Hadith Qudsi now show their Arabic names.

# v5.17.305 - The gift list filter always applies

- Filtering the gift list now always takes effect, instead of sometimes leaving the full list showing.

# v5.17.303 - Hadith contents and Kids in Arabic digits

- The hadith contents list and the Kids screen now write their counts in Arabic digits.

# v5.17.302 - Khatma progress in Arabic digits

- The Khatma progress line now writes its numbers in Arabic digits.

# v5.17.301 - Counts in Arabic now read correctly

- In the Arabic interface, counts use Arabic digits and are worded for the number they count, whether that is one, two, a few or many.

# v5.17.300 - Search stays open while the app loads

- If you open search while the app is still loading, it no longer disappears when loading finishes.

# v5.17.299 - Sizes in Arabic now read in Arabic digits

- In the Arabic interface, sizes use Arabic digits and Arabic unit names, and a book shows the same size when you download it and when you free the space back.

# v5.17.298 - Hadith book sizes shown before download

- Hadith books now show how large each one is before you download it, so you can decide before it starts.

# v5.17.297 - Faster first load

- The app no longer spends the start of every first load asking for files that were never there, so pages arrive sooner on a slow connection.

# v5.17.296 - Open any ayah in the Mushaf from Study Mode

- From Study Mode you can now open the ayah you are reading in the Mushaf, with the verse marked, and Back returns you to where you were.

# v5.17.295 - Arrow keys leave an open dialog alone

- Pressing an arrow key while a dialog is open no longer turns the page behind it, so the verse you were studying stays put.

# v5.17.294 - The study view steps one ayah at a time

- The previous and next buttons in the study view now move one ayah each time, instead of skipping one.

# v5.17.293 - Step through ayahs in the study view

- The study view now has previous and next buttons, so you can move between ayahs and keep the tafsir you picked.

# v5.17.292 - The Offline screen says what its size means

- The size line on the Offline screen now says how much study text can be downloaded, and how many groups are already on the device.

# v5.17.291 - Downloading again after a clear

- After you clear your downloads, downloading again works straight away, and a clear still cannot come back.

# v5.17.290 - Cleared downloads stay cleared

- Clearing your downloads now stays cleared even if the app updates at the same moment, instead of some of it coming back.

# v5.17.289 - Switching storage mode during a download

- If a download is running when you switch storage mode, the app now leaves the setting alone and tells you instead of switching without clearing.

# v5.17.288 - Downloads and clearing no longer collide

- If you clear your downloads while a download is running, the app now tells you and leaves everything as it was instead of clearing halfway.

# v5.17.287 - Switching storage mode updates the Offline screen

- Switching storage mode now updates the Offline screen as it clears your downloaded text, so the downloads it shows match what is on the device.

# v5.17.286 - Clearing all downloads asks first

- Clearing all downloaded study text now asks before it clears, and does nothing when there is nothing downloaded.

# v5.17.285 - Ahadeeth book badges update after a clear

- After you clear downloaded study data, the books in Ahadeeth stop showing downloads that are no longer on the device.

# v5.17.284 - Switching storage mode asks first

- Switching storage mode now asks before it clears the study text you have downloaded, and your audio downloads are not affected.

# v5.17.283 - Page turns start from the page on screen

- Pressing next or previous twice in quick succession could take you to the wrong page, and the turn now starts from the page actually on screen.

# v5.17.282 - Clearing downloads updates the Offline screen

- After you clear downloaded study data, the Offline screen now shows what is actually on the device instead of the state from before the clear.

# v5.17.281 - Clearing a Favorites search

- When a search in Favorites finds nothing, the app now offers Clear search, so you can get back to the full list without removing anything from your favorites.

# v5.17.280 - A restore that cannot open the backup says so

- Restoring from the on-device backup used to do nothing when the backup could not be opened, and it now says so and points you to Import Backup in Settings.

# v5.17.279 - The queue buttons say what they remove

- In the recitation queue, the button that deletes the whole queue and the button that removes one saved range are now announced differently, naming the queue and, for a range, the range and its position in the queue, where before both were read out as Delete.

# v5.17.278 - Journal searches stay out of the address

- Searching your Journal no longer puts your words in the page address, so a link you copy carries none of your search words, and an older link that has a search in it opens the Journal unfiltered.

# v5.17.277 - The delete buttons say what they delete

- In Mushaf bookmarks, the folder button and each bookmark button now say what they remove, naming the folder or the surah and verse, where before both were announced only as Delete.

# v5.17.276 - The button counts what it will download

- The reciter download button now says how many files it will actually queue, like Download 3 files, and when nothing is left it says whether everything is downloaded or whether this reciter has no more files to give.

# v5.17.275 - The seek slider says the time

- The player's seek slider now says the elapsed time in words, like 1 minute 30 seconds, and says nothing at all when the length of the recording isn't known yet.

# v5.17.274 - Knowing where you are

- The Collection Focus button now says Read collection in Focus when it will start from the beginning and Continue collection when it will pick up your saved item, and the surah list marks the last surah you opened with a small Last opened chip.

# v5.17.273 - Both label changes

- The Arabic Favorites sort says أبجديًا instead of A–Z, because it was already sorting alphabetically in Arabic, and sharing a collection is now called Share collection as text, with a line about what a filtered share includes.

# v5.17.272 - Labels that say what they do

- The Arabic Favorites sort now says أبجديًا instead of A–Z, because it was already sorting alphabetically in Arabic.

- Sharing a collection is now called Share collection as text, and with a filter on it says the shared text isn't limited to those results. That was already what happened; now it says so before you tap.

# v5.17.271 - A section you open in the navigation stays open

- A section you open in the navigation stays open. Before, any redraw shut it, even switching language, because nothing remembered your choice. Now the app keeps it for the session, in the rail and in the drawer, and a reload takes you back to the section your page belongs to.

# v5.17.270 - A linked verse stays on screen

- A verse you open from a link stays on screen. On a slow device the reveal could spend its two corrections on its own scrolling animation and then stop watching, so the marked ayah could be left off screen; it now waits for the page to stop moving and for the layout to settle before it counts a correction.

# v5.17.269 - My notes can be searched

- My notes has a search field. It finds ayah notes and hadith notes by their words or their reference, ignores diacritics and letter variants, and offers a clear control. A search that matches nothing says so, which is a different fact from having written no notes. The search is never saved and never put in the address.

# v5.17.268 - The rolling week says how long it is

- The week panel and the shared week now say they cover the last seven days, and their recitation and reading lines say so too. The thirty-day card says last thirty days, so it no longer wears the same label as the calendar month below it.

# v5.17.267 - A book's Offline badge follows the device

- The Offline badge on a hadith book now follows what is actually on the device. A book whose files were evicted stops claiming to be offline and offers Download again, and a book the device still holds is offered for removal even when the old record said otherwise.

# v5.17.266 - The streak follows the calendar

- The Statistics streak now follows the calendar, not the last time you counted. It reads the days in your history when the screen opens, so a run that ended reads as ended, and a restored backup shows the run its own history proves. Your longest streak keeps whatever you have earned.

# v5.17.265 - The offline rows say what the device holds

- The Offline library now checks the cache instead of trusting the last download. A row whose files are partly gone says how many are missing and offers Repair, which fetches only those, and a finished download is only called Downloaded when the files are actually there.

# v5.17.263 - A restored backup keeps your daily reading record

- Restoring a backup now keeps the reading time and page totals of every day. Before, a restore discarded them, and it also forgot which pages already counted, so re-opening one counted it again.

# v5.17.262 - A shared week says it is a week

- The week summary you share now says the week - "Reading this week" with the week's total - instead of calling a seven-day figure "Reading today". The Statistics card still says today, and still shows today's.

# v5.17.261 - The build refuses a shell it cannot serve offline

- No visible change. The build now fails if the app imports a module the offline shell does not precache - the one defect that would leave the app unable to open without a network, and the one every existing gate was blind to.

# v5.17.260 - Copy gives you what you are looking at

- Copy on a verse now copies what the screen shows: the translation comes with it when it is showing, and stays out when it is hidden.

# v5.17.259 - A settings section stays open when you open it

- Opening a Settings section no longer shuts it again when the page re-renders, so a section you open stays open until you close it, and the section you opened last is the one that is open when you come back.

# v5.17.258 - The fullscreen page keeps its size while it turns

- Turning a page in fullscreen no longer draws the sheet at the fallback size for a moment before the new fit lands: the scale you were reading stays until the new one replaces it.

# v5.17.256 - A saved verse card keeps its link

- Saving a verse card now copies the link to the clipboard, so a saved image can take you to the verse.

# v5.17.255 - A shared verse carries its link in the caption

- Sharing a verse as a card now sends the link as the caption that travels with the image, so the recipient gets an address they can tap instead of a picture with no way back.

# v5.17.254 - A shared dhikr carries a link back to it

- Sharing an azkar or dua card now includes a link that opens that item in the app. When the card image is what goes out, the link travels in the caption, so it arrives as text that can be tapped rather than a picture with no way back. On a device that can only save the image, the link is copied to the clipboard and the message says so.

# v5.17.253 - The reader says which verses it is showing

- When the reader is showing part of a surah rather than the whole thing, the line under the surah's name now says which verses are on screen, "Verses 245-274 of 286", in place of the plain count. A whole surah still shows just its count, and nothing else on the page moves: it is the same line, saying something more specific.

# v5.17.252 - Listening picks up at the second, and keeps your last places

- Resuming a recitation now starts the saved verse at the second you stopped at, not at the beginning of that verse, and the verse is moved only once. The audio view lists the last few places you listened from, newest first: tapping one resumes that surah at its own verse and second. A place you come back to updates in place instead of piling up, the list keeps the ten most recent, and a place older than a week stops showing. The Continue listening row names the surah instead of only its number. Nothing autoplays.

# v5.17.251 - One hadith book's download can be removed

- A hadith book you downloaded for offline now offers Remove on its tile and on its own page, and it asks first: the confirmation names the book and the room that comes back. Only that book's downloaded text goes. The other books, the hadith index, your notes, your bookmarks and your place in the book all stay, and the row that counted the whole collection as downloaded steps down by that one file, so Offline no longer claims a book that is not there.

# v5.17.250 - Copy a verse's link from Study Mode

- Every verse's action row in Study Mode now has a Copy link button beside Share as image. It copies the verse's own address, the same one a shared verse carries, and says Link copied once the copy has gone through. If your browser refuses to copy, a small window shows the link in a field you can select and copy yourself, and does not say it was copied. The plain Copy button still copies the verse text as before.

# v5.17.249 - The resume panel names what it shows

- The continue-reading card now names the surah you are in instead of printing its number, in the language you read in, and the tajweed lesson and rule rows name the lesson and the rule instead of the ids they store. While the Qur'an's own index has not loaded, or for an entry this build does not know, the number or id still shows, so a row keeps its destination.

# v5.17.248 - A row that names the verse you are on lands on it

- Tapping a row that points at the verse already open now lands on that verse instead of throwing you to the top of the surah - the Memorize link in the study tray is one. A navigation tap that names no verse still returns you to the top of the page, as before.

# v5.17.247 - A shared verse carries a link back to it

- Sharing a verse now sends a way back to it: the card share, the text share and the copied text all carry a link that opens the reader on that verse. The link travels beside the image, never inside the artwork.

# v5.17.246 - The search box keeps the row you chose

- Moving the selection in the search box now holds it while a background search lands: before, the list could jump back to the first row a moment after you arrowed down, and Enter would open that row instead of the one you had chosen.

# v5.17.245 - A verse reference in the search box is a jump

- Typing a verse reference into the search box now offers that verse as the first row: 2:255, 2.255, 2 255, or 'surah 2 ayah 255', in Western or Arabic-Indic digits, and picking it opens the verse. The row names the surah in the language you are reading in, and picking the same reference a second time lands on it again instead of doing nothing.

# v5.17.244 - A verse link lands on the verse

- Opening a verse from the search palette now lands on that verse. The link used to scroll once, at a moment when the page could still refuse to move, and never tried again: the reader arrived at the top of the surah. It now keeps trying until the verse is actually on screen, stops the moment it is, and never pulls you back once you have scrolled away yourself. If the verse never appears it gives up quietly, exactly as before.

# v5.17.243 - The loading screen names the verse you tapped

- A verse link now says which verse it is opening while the chapter loads: one line above the skeleton naming the surah and the verse, or the plain 2:255 form when the chapter list has not loaded yet. It disappears the moment the text arrives, so there is never a second heading.

# v5.17.242 - The saved-state stamp moves to schema 3

- The app now stamps saved state and library documents as schema 3. Nothing you already have is affected: a payload stamped 2 still loads, keeps your notes, and is re-stamped on the next save. What changes is which side refuses: a build from v5.17.239 onward that meets a schema-3 payload keeps it and stops writing over it instead of reading it as empty. A backup exported from this build is refused by v5.17.241 and earlier rather than half-restored.

# v5.17.241 - The data section offers each backup action once

- The backup card on the data settings screen no longer repeats a button the same section already lists a few rows below. On a fresh install the screen showed "Import Backup" twice; with a snapshot it showed "Restore from automatic backup" twice. The Offline page keeps its own button, because there it is the only one.

# v5.17.240 - The status strip no longer collapses the page on a wide screen

- On a laptop or tablet, a notice at the top of the page used to squeeze the whole page into a 41px column: the strip was the first child of a row-shaped shell, so it took its own width and left almost nothing for the page. The strip now sits as a band above the page content, beside the menu and below the top bar, and the page keeps the full width it has with no notice at all. This was true for every notice the app can show - a stale copy in another tab, a recovered or damaged save, a payload from a newer version, and the compact form.
- The strip is also no longer stretched to the height of the page behind it. Its box is now its content's height, so the text and its buttons sit together at the top instead of being spread down a column.

# v5.17.239 - Notes saved by a newer version are no longer overwritten

- If your notes were saved by a newer version of the app than the one you are running, the app now leaves them exactly as they are and tells you so, instead of showing an empty notes page and saving over them. The notes page explains what happened and the app does not write anything until it is updated.
- If the saved notes are damaged rather than newer, the app keeps a copy of them and starts fresh, so you can carry on using it. The notice says whether a copy was kept.

# v5.17.238 - A search hit shows the words around your match

- A journal or notes hit in the search palette now shows the words around what you typed instead of the opening of the note. A match past the first line and a half used to land in a row with nothing marked in it.

# v5.17.237 - My notes lists hadith notes

- Notes you write on a hadith now appear on the My notes page, after your ayah notes, each linking back to its hadith. A hadith note was saved and searchable before this, but the page only ever listed ayah notes.

# v5.17.236 - A slow page load no longer hides a linked verse

- A verse link now lands on the verse even when the mushaf page takes seconds to load. The reveal used to give up while the page was still a skeleton, so the verse stayed below the fold.

# v5.17.235 - A linked verse stays where it lands

- A linked verse now stays where it lands. Once you start reading, the page never pulls you back.

# v5.17.234 - The tajweed loading flag is only cleared when nothing is loading

- Nothing changes on screen. The tajweed practice pool's loading flag was cleared while its own fetch was still running, the same fault the Qur'an list had; it now clears only when no fetch is in flight.

# v5.17.233 - The loading latch is only cleared when nothing is loading

- Nothing changes on screen. An internal loading flag was being cleared while its own fetch was still running, so a slow load could look like it had restarted and the automatic checks could not tell a real start from a stale one. It now clears only when no fetch is in flight.

# v5.17.232 - Retry works straight away

- Retry now works straight away on the word-roots, full roots, tafsir and tajweed screens. After a failed load, tapping Retry used to do nothing for up to 30 seconds; it now tries again at once, as it already did for the Qur'an list.

# v5.17.231 - The app says when it has finished starting

- Nothing changes on screen. The page now marks its own startup as finished, so the automatic browser checks wait for a ready app instead of a fixed delay. A real cross-tab write that lands early is still caught by the baseline comparison; a test event fired into a half-wired app was not, and now the test waits for the app to finish starting.

# v5.17.230 - The fullscreen fit reports when it has committed

- Nothing changes on screen. In fullscreen, the mushaf's fit engine now marks the page wrapper once it has committed its measured scale. That marker lets the automatic checks tell a settled fit from a measurement still in progress, so a check that used to read the scale a frame too early waits for the commit instead of failing.

# v5.17.229 - Prayer names are never split

- The six prayer times on Home take a second row of three when a prayer name no longer fits its column, so a name like Maghrib is never broken across two lines mid-word. On a roomy screen the ribbon stays one row of six, and the decision is made before the card is first drawn, so nothing jumps.

# v5.17.228 - Release notes that stop early say so

- A release note that the app shortens now ends with an ellipsis, so it no longer reads as the whole note, and the build fails when an in-app note drops part of its release text without saying so.

# v5.17.227 - Play works again after a failed load

- After a failed recitation load the bar's Play button did nothing when tapped; it now restarts the surah. The Arabic About panel's note about older notes being in English now sits directly above the entries it covers.

# v5.17.226 - Two tabs keep each other's work

- When the app is open in two tabs, the second one now says the app was changed in another tab and offers a reload. What you write there is kept in a separate copy instead of quietly replacing the other tab's notes, journal and memorisation records, and a reload offers that copy back, so nothing is lost without you seeing it.

# v5.17.225 - Failed playback stays stopped

- After a failed recitation load the player no longer claims to be playing. When a surah file could not load, the "Playback failed" message appeared but the play button and the saved state could flip back to playing a moment later. They now stay stopped, and Retry with a working connection starts playback normally.

# v5.17.224 - What's new in About

- About now has a What's new section listing the last five releases, each with its version and the first sentence or two of its note. It is closed until you open it, works offline and sends nothing anywhere. When an update is ready, the notice now names the version and tells you where to read what changed.

# v5.17.223 - Extra checks for the palette result count

- Nothing changes on screen. The search palette's result count line now has extra automatic checks: the Arabic number forms for 3 to 10 results, the Qur'an text being named only when it is searched, and the line following your chosen language.

# v5.17.222 - Search palette tells you the result count

- The search palette now says how many results the search found, once the results settle (for example "18 results"), and a screen reader announces that line politely instead of on every keystroke. When nothing matches, it names what was searched: Qur'an text and tafsir when they are loaded, adhkar and duas, hadith books, and your own notes and journal. The results, their order and your saved data are unchanged.

# v5.17.221 - Download one hadith book for offline

- Any hadith book can now be downloaded for offline use on its own, from its tile in Ahadeeth or from the book's page. The button tells you how many hadith are in the book, not a size, and shows progress with a Stop button. Only that book gets the Offline badge, the whole-library download works as before, and the downloaded text is exactly what the app already loads, with nothing changed or uploaded.

# v5.17.220 - Pick up listening where you stopped

- When you listen verse by verse and then pause, switch apps or close the page, the app remembers the surah and ayah. For a week afterwards, the Continue where you left off panel on Home has a "Continue listening" row; tapping it starts the recitation from that ayah. Nothing ever plays on its own, the place is kept only on your device, and it travels with your backup like your other saved places.

# v5.17.219 - Smoother typing in search

- On slower phones the search palette no longer stutters while you type. Each letter appears at once and the results catch up a moment later; pressing Enter shows the latest results straight away, and Arabic keyboards are not delayed. The results and their order are the same as before.

# v5.17.218 - Your notes in the search palette

- The command palette now finds your own ayah and hadith notes as well as your journal. Type a word from a note and its row shows where it belongs (surah and ayah, or book and number); tapping it opens that ayah or hadith. The group is now called "Journal & notes". Nothing is uploaded and nothing about your saved notes changes.

# v5.17.217 - Keep the screen on while counting

- Tasbih has a "Keep screen on" switch for long sessions. It starts off every time, turns itself off when you leave the page, asks again if the tab was hidden, and says so honestly when the browser cannot keep the screen on. Nothing is saved.

# v5.17.216 - The review panel switch stays on

- Turning on the "Due for review" panel in Settings > Home panels now actually keeps it on. Since that panel was added, its switch silently forgot itself because the panel's id was missing from the settings safelist; nothing else about the panel changes.
- In the new Hadith review panel, a chip's hint now shows the review date in your language and date style instead of the raw yyyy-mm-dd form.

# v5.17.215 - A Home list for hadith review

- Memorized hadith now have their own Home panel: a calm count of how many are ready for review, with up to three chips that open the exact hadith in its book. Like the other optional panels it starts hidden; turn it on under Settings > Home panels. It appears only after you have memorized a hadith, and nothing leaves your device.

# v5.17.214 - The minimized pill resets when audio ends on its own

- The small minimized player pill now resets when audio ends without you closing it: a recitation that plays out to its last ayah, a track whose reciter could not be loaded, or removing the reciter that is playing. Before, the next session could open as the small pill instead of the full player. Closing the player already reset it.

# v5.17.213 - A correction about restoring a backup

- One note in the v5.17.208 release was wrong: restoring a backup on the same device can ask the one-time question about keeping your saved things safe once more, because backup files never carry that answer. It still never asks more than once without a restore in between. Nothing else changed; this release only corrects that note and tightens two backup tests.

# v5.17.212 - Suhoor reminder follows your clock format

- The Suhoor reminder during Ramadan now shows the Fajr time in your chosen clock format, with the right AM/PM wording for your language. It still fires at exactly the same time as before.
- Devices whose language or region prefers a 24-hour clock now show times in 24-hour form while the Clock format setting follows the device. Choose 12-hour in Settings to keep AM/PM times.

# v5.17.211 - Choose 12-hour or 24-hour clocks

- A new Clock format setting (Settings, next to Theme) chooses how prayer times and other clocks are shown: follow the device, 12-hour, or 24-hour. Prayer rows, the Home prayer strip, the Ramadan panels, the printable month, and your reminder times all follow it. Prayer alerts fire exactly as before.

# v5.17.210 - A closed player opens in full next time

- Closing the audio player while it was collapsed to its small pill no longer leaves the next session collapsed. The player now always opens in full after being closed, exactly like a fresh visit does.

# v5.17.209 - The minimized player stays minimized

- Collapsing the audio player to its small pill now keeps it collapsed when you move between pages, including turning a Mushaf page. Before, any page change brought the full player bar back. A fresh visit still opens the full bar.

# v5.17.208 - Backups no longer carry a per-device note

- Backup files no longer carry the note that your browser was already asked to keep its storage. Restoring a backup on a new phone or browser now lets that device ask once for itself. Nothing changes for the backup you restore on the same device.

# v5.17.207 - Asked once, quietly, to keep your saved things safe

- Once you have a few saved things (favorites, notes, bookmarks), the app now asks your browser one time to keep its storage from being cleared when the device runs low on space. It waits until you have been reading for a little while. If the browser agrees, you see nothing. If it says no, or cannot be asked, you get one short note saying so and reminding you to keep a backup. It never asks again on that device, and nothing is sent anywhere.

# v5.17.206 - A gentle reminder to keep a backup

- If you have saved favorites, notes or bookmarks and have not saved a backup file in a while, the Azkar page now shows one quiet card inviting you to save one. It has a single button, the same "Export backup" you already have in Settings, and a close button that hides it for the day. If this device cannot keep an automatic copy, the card says so. Nothing is uploaded and no account is needed.

# v5.17.205 - The floating counter button tells the truth

- The Float button on the Tasbih page now shows whether the floating counter window is really open. If you left the page and came back with the window still open, it read "off" and the next tap closed the window instead of acting like a switch; now it shows "on" and one tap closes it.

# v5.17.204 - Switching hadith books keeps the right page

- Moving from one open book to another with a number (for example from a search in Nawawi to Hadith Qudsi number 1) could open on the wrong page with the old search words still in the box and the hadith missing. The new book now starts clean and lands on the hadith.

# v5.17.203 - The mute button no longer forgets

- Pressing M (or the mute button) right after turning a Mushaf page could leave the sound off while the button still showed it on. The button now keeps its state when the page changes.

# v5.17.202 - Jump to a hadith number inside the book

- The "go to hadith number" box inside a book now takes you there: it turns to the right page, scrolls to the hadith and highlights it, the same way a shared link does. Before, it only changed the address, so a number past the first page left you where you were with nothing highlighted.
- A hadith card taller than the screen no longer scrolls its own header out of sight when it is revealed.

# v5.17.201 - Hadith links land on the hadith

- A shared Hadith link (a book plus a hadith number) now opens straight on that hadith: the page scrolls to it, centred, and the screen reader lands on it. Before, the right page opened but you had to hunt for the highlighted card. If you have reduced motion on, it jumps instead of gliding.

# v5.17.200 - Qur'an headers, tested

- The Qur'an page title and the surah reader's "All Surahs" back link are now visible on phones. Both were hidden since v5.17.23 (fixed in v5.17.199); this release adds the tests that keep them that way, including Arabic and the smallest phone width.

# v5.17.199 - Qur'an title visible

- On phones, the Qur'an page title ("The Holy Qur'an") is no longer hidden behind the Mushaf View and Reciters buttons. The buttons now sit on their own row under the title.

# v5.17.198 - No retry storm

- The Qur'an reader no longer keeps re-requesting its surah list in a loop when it cannot load. It tries once, waits, and the Retry button tries again right away.

# v5.17.197 - Fewer duplicate downloads

- The Ahadeeth library no longer downloads its book index several times on one page load. It is fetched once and shared, which saves data and speeds up the first open.

# v5.17.196 - Export my writing, smoother

- Export my writing now warms up the surah and book names while Settings or the journal is open, so the download starts the moment you tap (this also keeps Safari happy, which only allows a download straight after a tap).
- If the export ever fails unexpectedly, it now says so with a message instead of doing nothing.
- A journal entry with no date no longer shows an empty "[]" line in the file.

# v5.17.195 - Export my writing, names fixed

- Export my writing now shows real surah and hadith book names even when you start it straight from Settings, for example "Al-Baqarah 2:255". If the names cannot be loaded, the file still exports and reads "Surah 2, ayah 255".
- Journal duas and reflections in the file now run oldest first, the same order as your notes.

# v5.17.194 - Export my writing

- New "Export my writing": one plain-text file of everything you wrote yourself. Journal duas (with the answered mark), weekly reflections, your notes on ayahs (by surah and ayah number), your notes on hadiths (by book and number) and your calendar notes (with their dates).
- Find it in Settings > Data, and behind the journal's export link, which now gives you the same file. If you have written nothing yet, it says so instead of downloading an empty file.
- Only your own words go in the file: no Qur'an text, no hadith text. It is built on this device and saved through your browser's normal download, and nothing is uploaded. The JSON backup is unchanged.

# v5.17.193 - Listen says what it is doing

- Listen now tells you when it reads the transliteration instead of the Arabic, because this device has no Arabic voice. The switch to Latin letters is no longer silent.
- New Settings > Spoken voice: choose which installed Arabic voice Listen uses and how fast it reads (0.75x, 0.85x, 1x, 1.15x), with a preview you can hear.
- The chosen voice is checked against the device's own voice list every time it is used, so a voice that was uninstalled falls back to another Arabic voice instead of going silent. When there is no Arabic voice at all, Settings says so plainly.
- Recorded recitation is untouched: this only covers the Listen button's text-to-speech.

# v5.17.192 - Private notes on any ayah

- The ayah study panel now has an Add note control: write a private reflection on any ayah, and it appears in the panel whenever you study that ayah again.
- A new My notes page (in the You section) lists every ayah note in order, each linking back to its ayah. Notes can be edited or deleted from the panel or the list.
- Notes stay on this device only - they are never uploaded, shared, or synced anywhere.

# v5.17.191 - Audition a reciter before choosing

- Each reciter row in Reciters & Audio now has a small play/stop control that streams a fixed short sample - Surah 112 from that reciter's own server - so a voice can be heard before it is chosen. One sample plays at a time; the playing row shows its state.
- The sample stops when another row's sample starts, when any other audio begins, when a reciter is selected, and when leaving the view. An unreachable or blocked server shows "Sample unavailable" instead of failing silently.
- Auditioning never changes the chosen reciter, never marks downloads, and never writes history or statistics.

# v5.17.190 - Install invite and reminder label polish

- The install invitation now hides the moment the browser's install prompt is accepted, instead of lingering until the app-installed event lands.
- In the iOS install steps sheet the Share glyph sits inline with the steps text instead of on its own line above it.
- The adhkar reminder lead-time labels read naturally in English: "When the window opens", "15/30/60 minutes after it opens".

# v5.17.189 - Install invitation on Home

- A fourth Home invitation (below the adhkar grid, with the Hijri/Friday/Ramadan cards) invites a returning reader - three or more distinct active days, never a first run - to install the app. The action follows the device: the browser's own install dialog where it exists, otherwise a steps sheet per platform; the iOS sheet shows the real Share glyph and says plainly that only Safari can install.
- "Not now" stamps the existing 7-day deferral memory and the persisted day-dismissal; the dismiss X rests the card for the day. No new storage, no server, the About/Settings install rows are unchanged.

# v5.17.188 - Adhkar window reminders

- New opt-in reminders in Settings > Notifications: one toggle each for morning and evening adhkar, plus a lead-time select (at the window start, or 15/30/60 minutes in - default 30). Each window fires once per day and tapping the notification opens that adhkar category.
- Windows follow your real prayer times when a location is set (morning Fajr-to-Dhuhr, evening Asr-to-Isha, the same windows the Home badge uses) and fall back to fixed clock windows (4:00-12:00, 15:00-21:00) without one. If quiet-hours cancel is on, quiet hours win; a window that has closed or whose times can't be computed stays silent rather than firing late.

# v5.17.187 - Memorize mode polish

- Memorize bar on the Mushaf wraps cleanly at very narrow widths and 200% zoom: the label takes its own row and the Hide-again/End chips share the row below instead of squeezing or overlapping.
- Hidden-word blanks now paint as even rectangles (same geometry as the classic reader's cloze blanks) instead of uneven stacked tints. The blank paints on a pseudo-element over the untouched inline word span, so every word keeps its exact place and the printed line never re-wraps - locked by a new layout regression test at 390/320/195px.
- Internal: the renderAyahWords documentation block sits back on its function.

# v5.17.186 - Memorize mode on the Mushaf (first slice)

- Word-level memorize hide now works right on the Mushaf page: start it from the action sheet (or end it from the slim bar that appears under the top bar), and the session surah's words blank out in place on the page you are reading.
- The hide is display-only: every word keeps its exact span, tap target, keyboard order and tajweed markup, masked by a violet blank, so the printed line never reflows. Tap a blank to reveal the word (same reveal/Hide-again semantics as the classic reader), tap a revealed word for word study as usual.
- Ayah-end markers stay visible, hidden words stay labelled for screen readers, and the mask holds under forced colors. Ayah-level hide stays in the classic reader for now.

# v5.17.185 - Prayer month summary direction fix

- The "month · n prayers this month" line under the new prayer-log month grid now uses dir="auto" instead of a forced dir="ltr", so in Arabic it right-aligns with the panel instead of sticking to the left edge.

# v5.17.184 - Prayer log month view

- The Prayer log panel gains a read-only month grid: every day of the focused month shows its logged-prayer count (0-5) in fixed neutral buckets — 0, 1-2, 3-4 and all five — so a cell means the same thing in every month.
- Month navigation and a Today button browse back through the last twelve months (same window rule as the Statistics heatmap); the focus is ephemeral and a fresh open always lands on the current month.
- Same accessibility contract as the heatmap: labelled grid, per-cell role and aria labels, hidden day-of-week row, today ring, forced-colors preservation. Read-only by design — no editing from the grid, no streak mechanics.

# v5.17.183 - Meaning at the counter

- The Tasbih counter offers a quiet "Meaning" button for the active phrase. It sits outside the tap-to-count stage, so reading never increments, and the dismissible card opens inline below the controls — never over the dial.
- Every byte shown comes from the library as the user sees it (the content-visibility lens): translation and transliteration for each preset; virtue and source only for the exact matches astaghfirullah, la hawla and salawat; the three glorifications close with an honest link to General Remembrance; a custom phrase gets an honest "your own words" state. Nothing is authored or invented.
- English and Arabic chrome, aria-expanded/region wiring, and unit tests covering resolution, lens deletes and overrides, the open flag, view wiring and the no-authored-text rule.

# v5.17.182 - Undo the last count

- Tasbih and Focus offer a quiet "Undo last tap" for about a minute after a count tap made on that view. One level, no redo, no per-tap toast; the control simply disappears when the window passes.
- The undo rewinds the counter and that tap's counting statistics — per-day and lifetime totals, the favorite-category tally, and the streak recomputed. A tap that completed a cycle restores the count to target-1 and completedCycles-1, and saturation caps are honoured: a tap that hit a cap rewinds only what it actually added.
- Cross-midnight safe: the undo rewinds the day the tap landed on, never the day it runs on. Disclosed limits: the tap's history entry, the reading position and the day's itemIds stay — the undo rewinds counting, not the record that the reading happened.

# v5.17.181 - Every Hijri year calendar-note recurrence

- Calendar notes can repeat every Hijri year: the note fires on its start date's Hijri month and day in each following Hijri year, with the same optional end-date cap as the other repeating types. A note set on the 30th of a 29-day Hijri month fires on the month's last day.
- Offered in the existing recurrence select in English and Arabic. Unit tests cover the month+day match, the end-date cap and the short-month case.

# v5.17.180 - Never strand a paused speech engine

- Pausing Listen to all and then stopping, navigating or tapping another Listen left the speech engine paused, so the next utterance was silent. Per the Web Speech spec cancel() keeps the paused flag; every end path now resumes first. Both test stubs hid this by resetting the flag on cancel — they now match the spec, and regression tests cover pause then Stop, pause then navigate and pause then another Listen tap.

# v5.17.179 - Listen to all on the adhkar category view

- The category view offers Listen to all: the existing per-item Listen engine reads the visible items aloud in list order, once each, skipping hidden items exactly as the list does. An inline bar reports "Listening n of total" with pause and stop, and the current card keeps its usual playing highlight.
- The session stops on route change, on any other Listen tap and on any other speaker claim. Counters, targets and stats are untouched. Text-to-speech only, not recorded recitation; collections and favorites are a later slice.

# v5.17.178 - Make existing Zakat field notes visible

- Asset and debt notes appear under their inputs and are associated with aria-describedby. The existing Fitr per-person note has the same input association. Short help stays visible without tooltips or extra disclosure controls.
- Existing English/Arabic wording, calculations and disclaimer are unchanged. Narrow-phone, doubled-text and keyboard checks cover the notes and their input associations.

# v5.17.176 - Keep unsaved custom-authoring edits before closing

- Dirty custom item, category and library forms ask whether to keep editing or discard when closed with X, Cancel or Escape. Keep editing is focused by default, and the live form retains values, text selection, field focus and scroll. Reverted and untouched forms close immediately.
- Successful Save still closes directly, validation failure stays editable, and bundled-content overrides and other modals are outside this opt-in. No automatic saving, persistent drafts, browser history interception or before-unload prompt.

# v5.17.174 - Keep prayer timetable context on screen and in print

- Monthly prayer tables show the saved-coordinate context, resolved calculation and Asr labels, effective minute adjustments and an estimate/verify reminder. Unbound place names fall back to rounded coordinates. Valid saved zones are named without a misleading single DST offset.
- Settings and language changes rebuild the selected month together. Closing or replacing the modal removes its subscription. Print retains context and all day rows while hiding controls. Prayer calculations and calendar exports are unchanged.

# v5.17.173 - Share independent audio ownership tickets

- File playback, file resume attempts, verse source lookup, verse echo waits and recitation mirror attempts now use independent opaque tickets. Element identity and source intent remain separate checks.
- An explicit verse pause, speaker displacement or sleep expiry cannot be undone by a late offline lookup. Resuming an unresolved ayah starts a fresh owned lookup and publishes only after dispatch.
- Late file-resume completions cannot overwrite newer pause/play intent. Test resets never reuse ownership. No scripture, audible policy, pool or retry-order changes.

# v5.17.172 - Exercise same-document route readiness in smoke tests

- Core-route smoke uses hash navigation and waits for the matching active route before checking rendered content, avoiding WebKit fetch aborts caused by full page navigation. All console-error and uncaught-exception assertions remain unchanged. No production behavior changes.

# v5.17.171 - Share lazy-resource request ownership

- Eight singleton lazy tiers share request deduplication, generation/identity guards and configured cooldowns while retaining tier-specific validation, failure returns, logging and retry UI.
- Search bulk owners share abort lifecycle. Exiting and returning before old work settles cannot publish stale chunks or clear a replacement controller. Quran supports Search and look-alike study; tafsir keeps Search-only scheduling and bundled-edition rules.
- Deterministic tests cover synchronous reentry, stale success/failure ordering, empty data, cooldowns and bulk exit/return. English/Arabic browser tests cover meta and roots retry recovery and stale study-modal completion.

# v5.17.170 - Keep player settings reachable in short landscape

- Limit the file-player More panel height in short viewports and allow vertical scrolling, keeping the first controls on-screen and all later controls reachable. Portrait and desktop settings remain unchanged.
- English and Arabic regression checks cover 568x320, 667x375, 844x390 and 1280x500, including scrolling each control into the visible panel.

# v5.17.169 - Keep file-player settings inside narrow screens

- Anchor the More settings panel to the full player header at narrow widths in both writing directions. Remove the inherited 42vw strip cap so every control fits within the panel. No playback behavior changed.
- Browser regression covers 320, 360, 390, 700, 701 and 1280px in English and Arabic, including every control and volume slider.

# v5.17.168 - Share one sleep-timer controller

- File and verse playback share one sleep-timer controller, deadline, owner and interval. Countdown labels update each second; expiry pauses once and keeps position.
- Speaker ownership loss clears the previous timer and restores its base volume, including paused or docked owners. Same-owner track/ayah changes and the arbiter keep-list preserve it. File absolute fading and verse base-volume multiplication remain unchanged.

# v5.17.167 - Confirm nonempty counter resets

- Tasbih page/menu and adhkar Focus ask before resetting a nonempty counter, naming the phrase and showing count, target and completed cycles. Cancel is the default; truly empty counters do nothing. Only the existing counter reset is described, not history deletion.
- Review blocks counting and target changes, cancels pending Focus auto-advance, rechecks the exact live item before confirmation and rejects stale or duplicate confirms. Escaped long phrases, RTL count order, keyboard/modal cancellation and focus return are covered.

# v5.17.166 - Adjust Arabic reading size from Focus

- Adhkar Focus has a Reading size sheet using the existing shared Arabic-size preference, with 5% steps from 85% to 160%, current size, labeled controls and disabled bounds. The shared effect is explained in English and Arabic; Mushaf sizing is untouched.
- The final Focus style now honors the shared Arabic-size setting on phone and desktop. The sheet updates without replacing the reading view, preserves count/position/scroll and returns focus to its opener. Tests cover keyboard, modal containment, background swipe and route teardown.

# v5.17.165 - Save selected need-based duas to a collection

- Browse by need offers explicit temporary selection, with no items preselected, select-all, a live count and native labeled checkboxes separate from card controls.
- Create a named collection or choose an existing destination with a missing-item count preview. Cancel changes nothing; commit rechecks read visibility, preserves displayed order and appends only missing IDs. Selection clears on navigation or reload and never records mood history.

# v5.17.164 - Continue calendar events and Home recents

- Upcoming calendar events show exact counts for the remaining events in the current Gregorian year, with Show more in batches of five. Calendar month context and the estimate disclosure stay in place.
- The optional Home recents panel now counts the full eligible deduplicated history before taking its initial three cards, with Show more in batches of three. Missing and completed/dismissed entries no longer consume the initial slots. Browsing does not alter stored history.

# v5.17.163 - Continue root and study matches

- Root look-alike pairs page through the complete computed loaded-text pool, 12 pairs per page, with exact counts and explicit previous/next controls. Root and tab stay in the URL; hostile pages clamp to the available pool.
- Study-mode hadith previews show five of the exact loaded-index matches and link to all matches with the derived text query intact. The text-match and loaded-book disclosures remain unchanged.

# v5.17.162 - Browse hidden hadiths and older gifts

- Hidden-hadith recovery has an independent number/text filter, exact matching count and Show more in batches of 40. The reader's query, page and chapter stay separate; recovery state resets when changing books.
- Gift history has note/amount/date filtering, exact matching and total counts, and older entries in batches of 20. Browsing and deletion preserve the unsaved gift form; save and deletion preserve history filters. No bulk actions or currency totals added.

# v5.17.161 - Search every matching loaded hadith

- Cross-book hadith search counts every match in the loaded index, without the former 200-result cutoff. Ten cards render per page; the loaded-book scope remains explicit and missing-book downloads still require consent.
- Rebuilding or resetting the index invalidates cached queries so newly loaded books update totals. Pager targets follow the rendered clamped page. EN/AR regressions reach result 237, retain queries and verify no missing-book fetch.

# v5.17.160 - Expand every palette result group

- Capped palette groups show exact matching totals and See all. Expansion stays in the palette, preserves the query and other groups, and renders in batches of 60 without selecting, playing or navigating.
- Quran, tafsir, library and reciter providers supply complete matches before display windows apply. EN/AR tests cover isolated expansion, zero matches, keyboard/mouse and phone/desktop. No religious data changed.

# v5.17.159 - Browse the complete reciter catalog

- Audio catalog reports exact shown/matching totals and offers Show next 60 or Show all. Show all adds bounded batches, retaining filter, selected voice and scroll without starting playback.
- A selected voice outside the shown matches stays visible in a labeled, deduplicated row. Bilingual tests cover expansion, zero/boundary totals, Arabic normalization and selection/playback preservation. No reciter data changed.

# v5.17.158 - Full-width navigation submenus

- Expanded navigation sections put their child links below the section header instead of squeezing the parent label beside them. The parent link and disclosure remain separate controls; collapsed desktop rail and mobile drawer behavior are preserved.
- EN/AR regression checks cover every expandable section, parent text ranges, submenu geometry, keyboard disclosure and sidebar collapse. No religious content changed.

# v5.17.157 - Collection counts match the readable queue

- Home collection chips, collection tiles and detail totals now count the same read-eligible, deduplicated entries as Focus. Missing, hidden and deleted content is excluded without removing stored collection membership.
- Collection search shows matched-of-total, without changing the queue. Tests cover each hide/delete level, duplicates, missing entries, restoration and EN/AR phone/desktop rendering.

# v5.17.156 - Begin a collection again without losing progress

- Collection detail offers a quieter Start from beginning action alongside Continue only when the saved reading position differs from the first readable entry. It follows saved order, skips unavailable entries and ignores collection search.
- Existing Focus routing updates only the reading position. Counters, lifetime cycles, today's progress, history and collection order are preserved. Live-state click resolution, bilingual phone layout and keyboard activation have regression coverage. No religious data changed.

# v5.17.155 - Readable reciter identities

- Audio catalog names and metadata wrap instead of hiding behind ellipsis. Translation and whole-surah badges sit below the name instead of interrupting it. Selection and custom-delete controls remain separate. Other pickers are unchanged.
- EN/AR phone and desktop checks measure actual text fragments for all visible catalog rows and exercise custom selection and deletion. No catalog data or playback behavior changed.

# v5.17.154 - Continuous physical Mushaf page swipes

- Dragging the paper right reveals the next page from the left; dragging left reveals the previous page from the right, independent of UI language. Next/previous arrow and keyboard actions keep their book-navigation meaning. The swipe hint explains the distinction in both languages.
- Current and adjacent paper surfaces track the finger together and settle from the exact release position, without restarting an entrance animation. Cancel, reversal, boundaries, vertical scroll, pinch, route exit, reduced motion and disabled animation preserve navigation safety.
- Real Chromium touch input checks multiple in-flight frames, both page bounds, explicit page numbers and release continuity in EN/AR. Quran/Mushaf data is unchanged.

# v5.17.153 - Readable phone Mushaf location header

- Gives the phone Mushaf location title its own wrapping row above the six controls, keeping the full surah and Juz position visible without shrinking controls. Desktop layout and reading behavior are unchanged.
- Bilingual phone and desktop browser tests measure text fragments, control bounds, tap sizes and sequence order. No Quran or Mushaf content changed.

# v5.17.152 - Phone prayer times stay inside their cells

- Home prayer ribbon clocks wrap at the AM/PM space when a phone cell is too narrow. The complete time stays readable without shrinking text or overlapping the next prayer.
- Bilingual phone and desktop browser coverage measures actual text fragments, not only element boxes. No religious data changed.

# v5.17.151 - Keep the screen awake in Focus

- Adds an explicit session-only, default-off screen-awake toggle to adhkar Focus and collection reading sessions. Active status appears only after a browser grant; unsupported, denied, hidden and system-released states stay honest.
- Releases the Focus lock on exit, session change, page hide or visibility loss. A visible return re-requests only for an opted-in ongoing session. Generation guards release late grants after navigation or toggling off.
- Existing Mushaf fullscreen and Ambient wake-lock owners are unchanged. Nothing is persisted. Unit and EN/AR phone/desktop browser coverage checks denial, visibility return, collection continuity and late grants.

# v5.17.150 - Corpus-located LPMQ class treatments

- Adds 70 corpus-located annotations for two idgham groups under LPMQ only, supported by Pedoman Chapter II rule-level citations. All per-site visual checks remain Unknown; 11:42 is excluded. This is not a complete printed palette.
- Both reader surfaces, word inspection, course extension, answer keys, distractors, review, rule statistics and teaching rows use the selected convention. DAM remains observational only with no new rule colors.
- Stable rule-ID color overrides coexist with existing family choices and survive convention changes. Baseline detection and Quran/Mushaf text bytes are unchanged.
- Credits pin source attribution, PDF hash and exact locators. Corpus-unit, convention-isolation and bilingual browser checks guard the overlay.

# v5.17.149 - Tajweed convention preference and registry foundation

- Adds a canonical rules registry and parity-tested runtime mirror, named predicates, stable IDs and per-convention citation records. No classifier migration or Quran/Mushaf text changes.
- Saves a teaching-convention preference: Dar Al-Ma'arifah by default for new and existing users, with LPMQ one tap away. Existing per-rule toggles and family-color overrides survive switching.
- EN/AR settings and legend disclosures name both references, the recitation profile, source disagreement and the need for a teacher. The selector explicitly states that rendering is unchanged while verification is pending. This is a foundation, not completed dual-convention coloring.
- New rule families remain pending and shipping-disabled. Unverified sites are not annotated, taught or added to practice.

# v5.17.148 - read a collection as a Focus session

- Collection detail now offers Start or Continue, reading the saved collection order across categories. Hidden, removed and missing entries are skipped.
- A per-collection item bookmark survives exit, reload and reordering independently of ordinary category Focus. Arrows, keyboard, swipes and auto-advance use the same collection-aware queue; exit returns to the collection.
- EN and AR labels, recovery for deleted/empty collections, and unit/browser coverage for queue integrity and resume. Religious corpus bytes unchanged.

# v5.17.147 — saved-only scope in global search

Creativity-track item C01 (2026-11-23): a Saved chip beside All in global search. Saved mode searches only the local subset — favorites plus collection items — through the same index, ranking, normalization and root-expansion as an All pass (new savedIds option in domain/search.js); Quran/tafsir/roots/hadith sections stay out of saved results. The scope persists in settings.searchScope (sanitized enum), so it survives navigation. Empty saved library gets its own state; a saved search with no match names the Saved scope. EN+AR.

# v5.17.146 — declarative noon/tanween prototype and cross-rasm evidence (candidate; not certified)

- Adds a data-driven next-letter table for the mutually exclusive noon-sakinah/tanween family, with contract tests for table integrity, cited rule IDs, and parity with the live classifier.
- Combines the newest audit instrumentation and targeted cross-rasm regression candidates on a clean branch from main.
- Carries the verified one-word mushaf correction at 15:53 (عَلِيمٍ), approved explicitly by the owner after three-source verification.
- No other Qur’an text was edited or normalized. This is a prototype, not proof that all Tajweed rules are correct; full source-backed and browser review remains mandatory.

# v5.17.145 — prayer names never break mid-word (ribbon, times list, resume card)

- Phone-QA fix (2026-11-23, follow-up to the badge crush): "Sunrise", "Dhuhr" and "Maghrib" still wrapped mid-word in the Home prayer ribbon at 390px. Root cause: the phone cell-tightening media rule sat ABOVE the base `.home-prayer-ribbon__cell` rule, so source order binned it and phones kept desktop padding. The rule now lands after the base rule, with a 3px track gap, 1px side padding and a 12px panel inset — measured: all six names render on one line with the Now/Next badges on their own line.
- "Maghrib" also broke ("Maghri h") in the Prayer view's times list: three 16px gaps left the 700-weight name 54px, a pixel short. Phone rows now use an 8px gap.
- "Continue where you left off": a long resume value ("Morning Adhkar · Surah Al-Ikhlas (×3)") claimed the whole row — the section name collapsed to 0px and rendered one letter per line while the value overflowed the card. The name now keeps a 10ch floor and the value wraps instead of overflowing.
- Religious corpus bytes unchanged.

# v5.17.144 — set your city: Alexandria + seven more, and a Change-city button

- Phone-QA fix (2026-11-23, item 2): the reporter could not set his own city at all — Alexandria (الإسكندرية) was missing from the one-tap directory. Added it plus Sanaa, Tripoli, Mogadishu, Kano, Lucknow, Dushanbe and Bishkek — 80 cities, each with EN+AR names and its IANA zone. Alexandria is pinned in the directory contract test.
- With a location saved there was no way back to the city picker: the prayer hero's place name now carries a Change-city button (EN+AR) opening the location editor (city select + coordinates), pinned in the hero render test.
- The hero place name used to freeze in the language the city was picked in (AR mode kept showing Latin "Alexandria"): preset-chosen locations now store the preset id (`settings.prayer.cityId`, sanitized) and render the name in the active language; GPS/manual entries clear the link and keep their name. The location editor preselects by id. Pinned in the hero render test.
- smoke.spec.js's directory count was a hard-coded 72 — parametrized to CITY_PRESETS/CITY_REGIONS lengths so a directory growth never again arms a trap.
- Religious corpus bytes unchanged.

# v5.17.143 — prayer times follow the saved location's clock

- Phone-QA fix (2026-11-23, item 3): `settings.prayer.timezone` was written by every location path (GPS, city preset, manual form) but never read — every view computed the UTC offset from the device, so a city saved abroad rendered times on the phone's clock and the "timezone setting" felt dead.
- New `js/domain/timezone.js`: `prayerClock()` resolves the stored IANA zone's offset and wall time via Intl (DST-correct per date), with an honest device-clock fallback when no zone resolves.
- Prayer view, Home ribbon, adhkar window ranking, live countdown tickers, Ambient, Ramadan suhoor/iftar, and the month timetable/ICS export all compute and compare on the location clock. The Prayer view names the zone beside the place name, and when the location's clock differs from the device's by 45+ minutes an honest note says which clock is on screen (EN+AR).
- Prayer alert scheduling still follows the device clock (unchanged, internally consistent); zone-correct alert arming is tracked as follow-up.
- Religious corpus bytes unchanged.

# v5.17.142 — Azkar cards: long adhkar stay scannable on phones

- Scrolling card lists cap the effective Arabic scale at 1.25 below 560px (--fs-arabic-card-list): at max scale a long dhikr no longer becomes a ~1450px card. The mushaf reader, focus and the tasbih stage keep the full range; desktop is unchanged.
- The elder-mode x1.3 Arabic boost composes with the cap (body.is-elder override in the same 560px media query): an elder phone at scale 1.0 renders 36.4px, pinned by a spec assertion — the boost is never silently bypassed.
- New e2e pin covers the phone cap, the full desktop range, and the Quran reader's full range on a phone.

# v5.17.141 — prayer ribbon: badges no longer crush prayer names on phones

- Home "Today's prayers": on a phone, the cells carrying a live Now/Next badge crushed their prayer names to one letter per line (the inflexible badge pill starved the name in the flex topline). The topline now wraps, so the badge drops to its own line and the name renders like its unbadged neighbours.
- New EN+AR phone-viewport e2e spec pins the layout: it fails on the old CSS and passes on the new.

# v5.17.139 — cross-rasm Tajweed alignment, and what it did not fix

- Lands the crew's fix for ledger row 99, from the single-commit mainline candidate (the other two branches attempting it fail their own alignment test).
- Madd Badal is recognised in both the corpus spelling (`hamza + madda-above`) and the Mushaf spelling (`hamza-above + fatha`), so it no longer falls through to `madd_2` on 267 ayahs.
- Madd Iwaḍ accepts both tanween-alif encodings, removing a spurious Iwaḍ from 716 Mushaf ayahs.
- U+06E2 is read as an Iqlab signal in its own right rather than only beside a separate tanween mark.
- Glyph-offset divergence between the two rasms is now 0. The same ayah is coloured identically in both readers on 6,126 of 6,236 ayahs, up from 5,015.
- Practice pool regenerated from the corrected classifier; the corpus sweep's collision inventory re-pinned at seven pairs (the four new ones are the fix working, not new defects).
- A CI job runs the cross-rasm diagnostic and publishes its JSON as an artifact.
- 110 ayahs still differ, all one family of tanween/Iqlab attachment. Ledger row 99 stays OPEN. Religious corpus bytes unchanged.

## v5.17.138 — the Tajweed integration branch, merged and made honest

- Resolved the interrupted merge of `integration/tajweed-clean-mainline-2026-10-09` into main (8 conflicted files). Content-level disagreements kept both sides' changes; prettier-only disagreements took the house style; the three docs conflicts were reconciled by union with the superseded checkpoints kept as audit trail.
- Alternate Tajweed citations are visible again: the runtime mirror had flattened each registry `also` record to a bare work id, silently dropping them from the Mushaf legend. Locators are localized (`ch. 5` → `الفصل 5`).
- A user's Tajweed colour can no longer be shadowed by a dark-paper default — picks moved to an isolated `--tw-user-*` layer that no paper scope declares.
- Lesson examples are validated against canonical per-surah ayah counts and fail closed when metadata is missing. No Qur'an text or count was edited.
- The practice pool is regenerated from the merged classifier. The `>= 5 rows per rule` gate became "complete corpus coverage", which is strictly stronger and honest for `madd_4_6` (reachable only at 19:1 and 42:2); the corpus sweep now re-derives every rule's count across all 114 surahs.
- `izhar` is a real rule in both the canonical registry and the runtime mirror.
- Two stale test fixtures corrected rather than weakened (Mutashabihat cache identity, Fatiha backfill row).
- Ledger reconciled to 94 rows. No row was closed by this release.
- Religious corpus bytes unchanged.

## v5.17.137 — navigation chrome: actionable section rows and a reachable rail collapse

- Merged `fix/navigation-desktop-collapse-and-menu-actions`: each nav section is now an actionable link plus a chevron disclosure control, so a section label is never a dead button, and the desktop rail collapse has a real control. New EN/AR labels for expand/collapse and the section disclosure.
- Restored the prayer-method provenance qualifier (merged from `fix/prayer-provenance-hero`), so the hero no longer states an uncertified calculation source as fact.
- Disclosure fix from v5.17.136 still holds: `open` on `<details>` is user-owned, with `data-open-controlled` opt-in for state-driven sections.
- Religious corpus bytes unchanged.

## v5.17.136 — adopt v5.17.135, then fix what it shipped with

- Adopted the v5.17.135 source (published SHA-256 verified) and repaired two regressions it carried.
- Fixed every `<details>` on `#/audio` collapsing on any in-panel interaction — the sleep ladder needed 5 re-opens per 6-tap walk at 135 and none at 126. `open` is now a user-owned toggle; state-driven disclosures opt in via `data-open-controlled`.
- Fixed the Home panel switch being a dead control: un-ticking it changed `hiddenHome` and no panel appeared, because only the reorder buttons ever wrote the panel order. The switch now reflects and controls real presence on Home.
- Re-measured the bilingual sleep label: one line, unclipped, EN and AR at 360/393/1024. The first harness pass reported wrapping because it counted padding as lines.
- Re-pointed six browser specs to the real user path (Setup/Tasbih/player-bar disclosures, the Azkar door, the word-study step, `#/settings/onboarding`), and made `touch-targets` derive its census from the DOM instead of requiring a sub-44px control to exist.
- `smoke.spec.js` left red on purpose: it guards the `Source (unverified):` qualifier that the compact prayer-method line dropped while `data/prayer-methods.json` still records MWL as `verified: false`. Restoring it is a worship-surface copy decision for the owner.
- Religious corpus bytes unchanged.

# v5.17.135 — Audio sleep control deslopification

- Unified Audio defaults sleep control with the live player’s direct cycle interaction.
- Removed the duplicate selector grammar; state still follows the shared `nextSleepRung` ladder.
- Marked OPEN-ISSUES row 20 resolved.

## v5.17.135 — Offline Essentials hierarchy

- Promoted the Offline Essentials switch to the first decision surface, before metering/cache detail, because real Chromium evidence showed the previous control could sit outside the viewport.
- Added a regression contract for the structural ordering and primary visual treatment.
- No religious corpus bytes intentionally modified.

## v5.17.133 — browser-evidence deslopification follow-through

- Mobile seven-door navigation now preserves the restrained active indicator instead of allowing the later base cascade to reintroduce a filled active pill.
- Home “Next for you” collapses to a tighter single-row continuation state when only one resume destination exists, removing dead vertical space without changing the information architecture.
- Added regression coverage for the CSS cascade contract and compact single-resume state.
- No religious corpus bytes intentionally modified.

## v5.17.132 — Hostile import-boundary hardening

- Reject oversized local backup/family-plan JSON files before FileReader parsing (8 MiB safety ceiling).
- Reject prototype-pollution reserved keys in imported family-plan Tasbih target maps.
- Add hostile regression coverage for both boundaries.
- Replace the blanket in-app “CC0 hadith-api dataset” shorthand with neutral provenance wording until exact translation rights are verified.
- No religious corpus bytes intentionally modified.

## v5.17.131 — Offline storage honesty

- Added a user-controlled persistent-storage request in **Offline → Manage offline storage** where `navigator.storage.persist()` is available.
- Reports granted / declined / unsupported outcomes honestly; no claim of unlimited storage is made.
- Added bilingual EN/AR copy warning that browser-managed storage can be reclaimed and backups remain necessary.
- Documented mobile-platform background notification limitations and storage caveats in README / issue ledger.
- No religious corpus bytes intentionally modified.

# v5.17.130 — Accessible last-resort error screen

- Replaced hardcoded inline error-screen colors/typography with theme-aware semantic classes.
- Added explicit language/direction to the unrecoverable error surface so Arabic remains correctly RTL even when normal rendering has failed.
- Added forced-colors-safe borders and focus treatment for the emergency controls.
- Preserved the existing Reload and Reset recovery actions and did not change religious corpus data.

# v5.17.129 — Action-affordance audit continuation

- Added Retry to safe transient failures in full-surah playback, lazy modal chunk loading, custom Adhan import, offline download while offline, and audio download/verse-pack failures.
- Validation errors, missing-server classifications, generic delegated-handler failures, and storage/quota conditions remain actionless where retry has no deterministic recovery value.
- No religious corpus bytes intentionally modified.

# v5.17.128 — Action-affordance audit

- Added direct Retry actions to recoverable Qur’an lazy-load failures (metadata and surah loads).
- Added direct Retry actions to recoverable Mushaf navigation, Find-result, jump, and surah-entry page-load failures.
- Ordinary status/success toasts remain actionless.
- No religious corpus bytes intentionally modified.

# v5.17.108 — Zakat progressive disclosure

- Keep the annual Zakat calculator (nisab, wealth inputs, live result) as the dominant working surface.
- Move Zakat al-Fitr into a secondary disclosure with a compact bilingual summary.
- Move saved Zakat assessments/history into a secondary disclosure only when history exists; preserve hawl/reminder/delete actions unchanged.
- Added EN/AR regression coverage for hierarchy and disclosure presence.
- No religious corpus data changed.

## v5.17.107 — Ramadan secondary disclosure

- Reduced Ramadan card sprawl by making the night-worship planner and Suhoor/Iftar alerts progressive disclosures.
- Kept summary status visible when collapsed.
- Converted Explore from a generic panel into compact navigation.
- Added EN/AR regression coverage.

# Changelog

The full, human-written release history lives in **[`docs/RELEASES.md`](docs/RELEASES.md)** —
newest first, one section per version, in plain language.

This file exists so tooling and humans landing on the repository root can find
the history in one click. It is intentionally a pointer, not a duplicate: two
changelogs drift, and a drifted changelog is worse than none.

- Current version: see `package.json` (`version`).
- That version is mirrored in `js/core/config.js` (`APP_VERSION`), `sw.js`
  (`VERSION`), `manifest.json` (`version` + `version_name`), and the newest
  `## vX` heading in `docs/RELEASES.md`. All five must agree —
  `tests/contracts.test.js` enforces it.
- Still open / unresolved work: [`docs/OPEN-ISSUES.md`](docs/OPEN-ISSUES.md).
- What the product is and who it serves: [`docs/PROJECT-PICTURE.md`](docs/PROJECT-PICTURE.md).
