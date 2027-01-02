# Release notes

The app's What's new list is generated from this file by
`scripts/whats-new.mjs`, and it shows the **beginning** of an entry, marking any
cut with an ellipsis (`firstSentences` in `js/domain/whatsNew.js`). Three limits
shape how an entry has to be written:

- The list shows the first bullet of an entry. Further bullets stay in this file
  for the record but are never shown, so the audit fails when the shown text
  stops before the end of the whole entry without an ellipsis saying so.
- The Arabic is a single `Arabic:` line. A second one replaces the first in the
  generated file, so put the whole Arabic body on one line; the audit fails if
  an entry carries two.
- The title has an optional `Arabic title:` line, in the same shape as the
  `Arabic:` body line and with the same rule: one line, and a second one
  replaces the first. An entry with no `Arabic title:` line falls back to the
  English title rather than to nothing, and `npm run whats-new` names every
  entry that fell back, because the fallback is a safety net and not a design.
- A note describes what the reader gets. Never a ratio, a pixel count or a percentage: if a sentence needs a measurement to be true, the measurement belongs in the docs and the note says what the reader sees. 5.17.353 first shipped citing 87% against 86%, which were the numbers of the taller page and not of the page it was shipping.
- A note that describes a state rather than a fix commits us to noticing when the state changes. 5.17.351's note says the foot of the page is left as paper; when a later release fills it, that note has to say the foot now fills, or a reader who remembers the paper reads the change as a change of mind.
- A new entry goes directly under this header, above the previous newest one:
  the file is newest-first, and anything cutting a release by hand should not
  assume the first line of the file is the last entry.

No 5.17.902 was ever published - it is a reviewer's probe number, used to show that a release commit cannot relabel a shipped note.
No 5.17.427 was ever published - it is a reviewer's probe number, used to show that the contract test names 'sw.js cache VERSION' when the shell version moves without the package version.

## v5.17.438 - The wipe says what it wipes, and the colouring says where it comes from

Arabic title: اللي بيمسح بقى يقول بيمسح إيه، والتجويد بقى يقول هو فين

- The reset screen now names what it will actually take, and it ends with a line saying it is done. The tajweed colouring now says where it comes from: it is the Dar Al-Maarifah convention, it is in the reading view only, and the printed page is one ink because its type carries no colour. And the Offline card's line about the size limit follows the control: with no limit it says the app makes room only when the device needs it, with a limit it says the oldest downloads go first.
  Arabic: شاشة المسح بقت تسمّي اللي هيتشال فعلًا. والتجويد بقى بيقول إن التلوين في وضع القراءة بس، وإن الصفحة المطبوعة حبر واحد لأن خطّها مش ملوّن، وإن التلوين على اصطلاح دار المعرفة، وإن التقاء قاعدتين على حرف بيتحسم على وجه واحد. وسطر التحميل بقى يتبع الإعداد: من غير حد بيقول إن التطبيق بيفضّي مكان لما الجهاز يحتاج، ومع حد بيقول إن الأقدم بيتشال الأول، وجملة تسجيلات الأذان موجودة في الحالتين لأنها صح في الحالتين.
  Date: 2027-01-02

Reviewed before the merge: agentmsg-01MBBV7MNE5J7AGP07JFM39926

## v5.17.437 - The Kids route opens Kids mode by itself

Arabic title: مسار الأطفال بقى بيفتح وضع الأطفال لوحده

- Opening the Kids screen from anywhere now puts the app in Kids mode while you are on it, and leaving it puts the app back. A link or a Back press cannot leave the device in Kids mode.
  Arabic: لو فتحت شاشة الأطفال من أي مكان، التطبيق بيدخل وضع الأطفال أوتوماتيك. الحماية والشريط بقوا يتبعوه، مش كل باب لوحده لازم يفتكر.
  Date: 2027-01-02

Reviewed before the merge: agentmsg-01MBBR8F0NCQZTF6TF9XVK2MMD

## v5.17.436 - The offline library is lighter to open

Arabic title: المكتبة دون اتصال بقت أخف عند الفتح

- The app re-applied the whole theme on every state change, and a state change is how anything in this app says anything happened. The theme is now applied only when the theme itself changes: on the offline library page, 172 writes to the root element on entry down to 28.
  Arabic: كان التطبيق بيعيد تلوين الصفحة كلها مع كل تغيير صغير. دلوقتي بيعيدها بس لما الثيم نفسه يتغيّر، فالمكتبة دون اتصال بقت تفتح أخف.
  Date: 2027-01-02

Reviewed before the merge: agentmsg-01MBBNYY89PV4KGDGJ16N12EGC

## v5.17.435 - A tap on a word brings the bar back

Arabic title: الضغط على كلمة بيرجّع الشريط

- A tap on a word in fullscreen now brings the bar back as well as opening the word, so the chrome is up whenever a sheet is open.
  Arabic: لما تدوس على كلمة في وضع الشاشة الكاملة، الشريط بيرجع مع فتح الكلمة. الشريط بقى ظاهر طول ما فيه نافذة مفتوحة.
  Date: 2027-01-02

Reviewed before the merge: agentmsg-01MBBKTH6EDJYHJXCSJQS1R907

## v5.17.434 - The verse number opens the verse, in landscape too

Arabic title: رقم الآية يفتح الآية، في الوضع الأفقي أيضًا

- In landscape, the verse number was not the thing that opened: the tap landed on the word beneath it, so the verse's actions - save, listen, copy, share - had no way in. The number now opens the verse, and a word still opens the word.
  Arabic: في الوضع الأفقي، رقم الآية يفتح إجراءات الآية، والكلمة تفتح الكلمة.
  Date: 2027-01-02

Reviewed before the merge: agentmsg-01MBBJ72T09KVKDYGHJ93XBTZ6
Reviewed before the merge: agentmsg-01MBBJ2E74WE0ESP5S7FPFBDEQ

## v5.17.433 - Your downloads are not deleted without telling you

Arabic title: تنزيلاتك لا تُحذف من غير أن تعلم

- The app had a 200 MB limit of its own, and past it deleted your oldest downloads in silence. That limit is gone: downloads stay, the app makes room only when the device is genuinely short, and it tells you when it does.
  Arabic: كان للتطبيق حدّ ٢٠٠ ميجابايت من عنده، وإذا تجاوزته كان يحذف أقدم التنزيلات في صمت. أُزيل الحدّ: التنزيلات تبقى، والتطبيق يفرّغ مكانًا فقط حين يحتاج الجهاز فعلًا، ويخبرك حين يفعل.
  Date: 2027-01-02

Reviewed before the merge: agentmsg-01MBBA9PXYXZHFN1XGGAQ1TFM8

## v5.17.432 - One colour, correctly named

Arabic title: لون واحد باسمه الصحيح

- In the palette, the Arabic name for the sapphire blue did not match the colour; it now reads «ياقوتي أزرق». Nothing else changes on screen.
  Arabic: في لوحة الألوان، كان اسم اللون الأزرق الياقوتي في العربية لا يطابق اللون؛ صار الآن «ياقوتي أزرق». لا شيء آخر يتغيّر على الشاشة.
  Date: 2027-01-02

Reviewed before the merge: agentmsg-01MBB6RCC1JKYZTGC1KDQQH2YG

## v5.17.431 - You will not be left on an old version

Arabic title: لن تبقى على نسخة قديمة

- Nothing changes on screen. From now on, if any file in the app changes without the version number changing, the update does not ship - so a reader is not left on old files while the new version exists.
  Arabic: لا شيء يتغيّر على الشاشة. من الآن، إن تغيّر أي ملف في التطبيق دون أن يتغيّر رقم النسخة، لا يصدر التحديث - فلا يبقى القارئ على ملفات قديمة بينما النسخة الجديدة موجودة.
  Date: 2027-01-02

Reviewed before the merge: agentmsg-01MBB3JNVR3N3ZJ5WZND4P49K9

## v5.17.430 - No release without a description

Arabic title: لا إصدار بلا وصف

- Nothing changes on screen. From now on the app refuses to ship a version it has not described: if the changelog has no entry for the new version, the version is not written.
  Arabic: لا شيء يتغيّر على الشاشة. من الآن يرفض التطبيق أن يُصدر نسخة لم يصفها: إن لم يكن في سجل التغييرات مدخل للنسخة الجديدة، لم تُكتب النسخة.
  Date: 2027-01-02

Reviewed before the merge: agentmsg-01MBB1XSAPG2N2ETA1C9RNKM93

## v5.17.429 - Every second on the page counts

Arabic title: كل ثانية على الصفحة تُحسب

- The reading clock now counts the seconds you spend on a page from the moment it appears, not from after it opens. Time that used to be dropped before the count began is now counted.
  Arabic: سجل القراءة يحسب الآن الثواني التي تقضيها على الصفحة من لحظة ظهورها، لا من بعدها. الوقت الذي كان يُفوَّت قبل بدء العدّ صار محسوباً.
  Date: 2027-01-02

Reviewed before the merge: agentmsg-01MBB0AXE7S3JXNJYBWHKZAE1Y

## v5.17.428 - Citations checked against the page

Arabic title: مراجع الأدعية اتظبطت على الصفحة

- Every du'a card whose citation was checked now points at the number that actually carries its words. Eleven cards were corrected, one was a duplicate of a card the library already had and is gone, one cited a report that is not this du'a and now says so instead of citing it, and one carried a grade that belonged to a different report. If you saved a card and its reference looks different, it moved because the page said so - not because the card changed.
  Arabic: كل بطاقة دعاء اتشاف مرجعها على الصفحة نفسها، مش على ملفاتنا. حداشر بطاقة اتصلح رقمها، وبطاقة كانت مكررة لبطاقة موجودة أصلاً واتشالت، وبطاقة كانت بتشاور على حديث مش بتاعها وبقت تقول كده بدل ما تسنده، وبطاقة كان معاها حكم لحديث تاني واتشال.
  لو عندك بطاقة محفوظة ومرجعها اتغير، يبقى اتغير لأن الصفحة قالت كده، مش لأن الدعاء اتغير.
  Date: 2027-01-02

Reviewed before the merge: agentmsg-01MBAYTWGBBX2VMK2GMAQV4QE7

## v5.17.426 - Palette tiles and real sizes

Arabic title: مربّعات الألوان والأحجام الحقيقية

- Each palette tile in Settings now shows that palette's own colours in the mode you are reading in, the Offline library says what each download is expected to cost - about 310 MB for everything - and the storage figures are the app's own data rather than the whole site's.
  Arabic: مربّعات لوحة الألوان في الإعدادات تعرض الآن ألوان لوحتها هي في الوضع الذي تقرأ به، وصار التطبيق يقول لك ما يُتوقَّع أن يكلّفه كل تنزيل — نحو ٣١٠ ميجابايت للكل — ويعرض من التخزين بياناته هو لا بيانات الموقع كله.
  Date: 2027-01-02

Reviewed before the merge: agentmsg-01MBANXSH8FMVXB3V8S2DZWX3X

## v5.17.425 - Clearer offline download card

Arabic title: بطاقة أوضح للتحميل دون اتصال

- The Offline library now tells you what the download costs before you turn it on, and no longer shows a storage figure against a quota no device has.
  Arabic: المكتبة دون اتصال تقول الآن ما سيكلّفه التحميل قبل أن تشغّله، ولم تعد تعرض سعة تخزين لا وجود لها على أي جهاز.
  Date: 2027-01-01

Reviewed before the merge: agentmsg-01MBA7XNBFENVZ28SS9R8RP9DQ
Repaired forward: eaafd8e3466b36fea57b842e44fc63021fda83a0 (NO agentmsg-01MB9056C919QVARXYETQYJD2P)
Repaired forward: f266433c0ef98cf3b5e8b6296b59fac23cd0de95 (NO agentmsg-01MB8Y9S2H8R913FD8YQXPTG4M)
Repaired forward: faf45e7151e47609c13bd78a015dbfd14e970bcb (NO agentmsg-01MB8W500VH9HXBZE6GVSWWB4J)
Repaired forward: 572cc928b61df125f7203be7417f0edab37749b1 (NO agentmsg-01MB8V4XQ16MN1YDYJ8JV6WH8J)
Repaired forward: 084a39afd5c65015aba597b3b7a2647e7ed0bc82 (NO agentmsg-01MB8YVEJ6P2EYM116PFNDVH9T)

## v5.17.424 - Stricter release checks

Arabic title: فحص أدقّ لكل تحديث

- Nothing changes on screen. This release tightens how every update is checked before it ships.
  Arabic: لا تغيير في الشاشات. هذا الإصدار يشدّد الفحص الذي يمرّ به كل تحديث قبل نزوله.
  Date: 2027-01-01

Reviewed before the merge: agentmsg-01MB8SV4JRRF33RMBJP6MP4945
Repaired forward: 3ab2e2ab60a46873103dfd350309325af7a5c178 (NO agentmsg-01MB8PQFS68QWJDWDS9ER2THVZ)
Repaired forward: 213f1942bc805238a775cf415ea1616165df69a8 (NO agentmsg-01MB8NF9AW58VMT74ZSETCS0M0)
Repaired forward: 5e7e6ddfe01cca2b5955563b5018e61f39e0027c (NO agentmsg-01MB8SP0ZZBKM0781GKABBWY36)

## v5.17.423 - The stray N is gone

Arabic title: حرف N لم يعد يظهر

- Lines in the guide and in the tasbih settings showed a literal N where a number belonged. Those are fixed, and the setting shows the interval you chose.
  Arabic: جمل في دليل التطبيق وفي إعدادات التسبيح كانت تعرض حرف N مكان رقم. أُزيلت، والإعداد يعرض الفترة التي اخترتها بنفسه.
  Date: 2027-01-01

Reviewed before the merge: agentmsg-01MB8PQYRRDMEMNXE85HY7WX8V

## v5.17.422 - The app name shows in full

Arabic title: اسم التطبيق يظهر كاملاً

- In the top bar, Nūr al-Dhikr now appears whole at any screen width. On very narrow screens the mark stands alone, and the name is still read aloud by a screen reader.
  Arabic: في الشريط العلوي، يظهر اسم «نور الذكر» كاملاً على أي عرض شاشة. على الشاشات الضيقة جداً يظهر الرمز وحده، ويبقى الاسم مقروءاً لقارئ الشاشة.
  Date: 2027-01-01

Reviewed before the merge: agentmsg-01MB8K6ANPBXF4DXJHNB88BQZF

## v5.17.421 - The name is no longer cut

Arabic title: الاسم ما بقاش يتقطع

- On screens 360px wide or narrower, the app's name was cut off in the top bar and read "Nūr al-...". It now shows the mark alone at that width; the full name is still there on wider screens and for a screen reader.
  Arabic: على الشاشات اللي عرضها ٣٦٠ بكسل أو أقل، كان اسم التطبيق بيتقطع في الشريط اللي فوق ويظهر «Nūr al-...». دلوقتي في العرض ده بيظهر الرمز لوحده، والاسم الكامل لسه موجود على الشاشات الأوسع وللقارئ اللي بيستخدم قارئ شاشة.
  Date: 2027-01-01

Reviewed before the merge: agentmsg-01MB8FEQM9M2YGJENXE40YESVS

## v5.17.420 - The calendar year in Arabic digits

Arabic title: السنة في التقويم بأرقام عربية

- The year in the calendar list was written in Latin digits inside an Arabic line. It now uses the digits of the language you read in.
  Arabic: كانت السنة في قائمة التقويم تُكتب بالأرقام اللاتينية وسط سطر عربي. صارت تُكتب بأرقام اللغة التي تقرأ بها.
  Date: 2027-01-01

Reviewed before the merge: agentmsg-01MB855JT9DGHV1Z64QJ01YF5A

Repaired forward: 38a3b17c54b08bb3a004c56fadae2dec4d8faf88 (NO agentmsg-01MB7XXBFX1XERVGX8S6XJ7ZR6)
Repaired forward: 86ff4ed08d03d5217c77b05268c9e3331a4837fb (the guard it judged, replayed)

## v5.17.419 - The calendar year in Arabic digits

Arabic title: السنة في التقويم بأرقام عربية

- The year in the calendar list was written in Latin digits inside an Arabic line. It now uses the digits of the language you read in: ٢٠٢٧ in Arabic, 2027 in English.
  Arabic: كانت السنة في قائمة التقويم تُكتب بالأرقام اللاتينية وسط سطر عربي. صارت تُكتب بأرقام اللغة التي تقرأ بها: ٢٠٢٧ بالعربية، و2027 بالإنجليزية.
  Date: 2027-01-01

Reviewed before the merge: agentmsg-01MB855JT9DGHV1Z64QJ01YF5A

Repaired forward: 0a5a67c18e2454111b5c25efbb2b8e7268f1112c (NO agentmsg-01MB832PQ75TWE2487ZW4W1JV5)

## v5.17.418 - Citations are in Arabic now

Arabic title: المراجع بقت عربي

- Surah and collection names in a dua's citation are now in Arabic, and a card no longer loses its surah name when the Quran's metadata arrives late.
  Arabic: أسماء السور والمجموعات في سند الدعاء بقيت بالعربي. كان بيكتب Tirmidhi جوه سطر عربي، ودلوقتي بقى الترمذي.
  Date: 2027-01-01

Reviewed before the merge: agentmsg-01MB840TPK393ZA75BF0CHTB6J

## v5.17.417 - Big numbers read as numbers now

Arabic title: الأرقام الكبيرة بقت تتقري

- Counts in the thousands now carry a thousands separator, an Arabic one in Arabic and a comma in English.
  Arabic: ٧٬٥٨٠ حديثًا بدل 7580. العدّادات الكبيرة بقت بفاصلة تفصل الآلاف، عربية في العربي وعادية في الإنجليزي.
  Date: 2027-01-01

Reviewed before the merge: agentmsg-01MB82PTR9Y49KMD3BX7CZAND1

## v5.17.416 - An answered dua counts in the month it was answered

Arabic title: الدعاء اللي اترد بيتحسب في وقته

- The journal counted both of its numbers by the month a dua was written, so a dua written in November and answered on 1 January was shown with its Answered badge beside "Entries: 0 - answered: 0 this month", and a December answer counted as January. The answered count now uses the answer's own timestamp. And the backup check ran a dry run of the live state without ever asking whether a backup existed: on a device with none it answered "Restore check passed - your backup would restore cleanly" while the same panel said "Last backup: never", so a reader was told his data was safe by the screen he opened to find out. It now refuses before the dry run, and an automatic snapshot counts as a backup.
  Arabic: الجورنال بقى يحسب الدعاء في الشهر اللي اترد فيه، مش الشهر اللي اتكتب فيه. والنسخة الاحتياطية مابقاش يقولك إن كل حاجة تمام وفيه ولا نسخة على الجهاز.
  Date: 2027-01-01

Reviewed before the merge: agentmsg-01MB80SPMD1PGHWYQJEZC2QZAH

## v5.17.415 - The counter now names the page

Arabic title: العدّاد بقى يقولك أنهي صفحة

- The debug panel's borrowed-pitch counter now names the page that borrowed a neighbour's pitch, which of the two paths it came from and the value it used, on the screen and in the copy the panel sends, so the number he reads arrives with the page it belongs to. The log ring keeps a whole session instead of losing marks, and says at the top of the panel when it has lost any.
  Arabic: لما صفحة تاخد مقاس جارها، وضع الديباج بيقولك رقمها و المقاس اللي أخدته. و اللوج بقى يمسك الجلسة كلها، و لو رمى حاجة بيقولك فوق.
  Date: 2027-01-01

Reviewed before the merge: agentmsg-01MB7V501GNRP9GDR3J7QTZA3C

Repaired forward: 1c1a19daead838620a1fd44ebfb919b5a8d69621 (NO agentmsg-01MB6S4RAHN3EDX3KMTZ4QY12P)

## v5.17.414 - The word-by-word tafsir was showing a neighbouring ayah

Arabic title: شرح الكلمات كان بيجيب آية تانية

- In five places the tafsir's word box explained a word from the ayah after the one on screen: three entries were filed one ayah early, one quoted a word from a different ayah while glossing the right one, and one carried a gloss for a word that only the next ayah has. Each is now under the ayah whose words it explains, and a check runs on every build that fails if a quoted word is not in the ayah its entry names, or if an ayah whose words are glossed is left without an entry of its own.
  Arabic: في خمس مواضع كان صندوق التفسير بيشرح كلمة من الآية اللي بعدها. دلوقتي كل شرح تحت الآية بتاعته.
  Date: 2027-01-01

Reviewed before the merge: agentmsg-01MB7SNXS34CKV7E96N3SR9VXX

## v5.17.413 - The page takes a size measured on your screen, and the panel counts it

Arabic title: مقاس الصفحة بقى صح

- A page that reaches the screen with no size measured for it yet now takes the size of the page beside it instead of the print's default size, so a page you swipe to arrives at a real size on the frame it appears; and the debug panel carries a count of every page that took a neighbour's size, so a page that still arrives at the default can be reported as a number rather than described.
  Arabic: الصفحة اللي كانت بتوصل بمقاس المصحف الافتراضي بقت بتاخد مقاس متقاس على شاشتك. و لو شفتها تاني، وضع الديباج فيه رقم بيعدّها — لو أكبر من صفر ابعتلي الصورة.
  Date: 2026-12-31

Reviewed before the merge: agentmsg-01MB6J9F1XB3E6DEE5CQ58MXZ9

## v5.17.412 - The page you turn to arrives at its own size

- A page you swipe to is drawn at its own size on the first frame instead of at the fallback size and corrected a moment later, in both directions, because the size a page was measured at is now remembered for that page as well as for the screen and a measurement taken for another page can no longer overwrite it.
  Arabic: الصفحة الجديدة بقت بتوصل بحجمها الصح من أول لحظة، مفيش ثانية التأخير اللي كانت بتحصل لما تسحب بسرعة.
  Date: 2026-12-31

Reviewed before the merge: agentmsg-01MB6BQ7BVKSEFK8CMQ70WQ7DZ

## v5.17.411 - bookkeeping

No change to what the app shows. One assertion in the unit suite said the card's newest row must be the
shipped version, which made a release that changes nothing a reader sees impossible to cut; it now says
the newest row is the newest entry that carries a bullet, which is the last thing a reader was told.

Reviewed before the merge: agentmsg-01MB612SSYP2JG1M6PBTW47VYN

Date: 2026-12-31

## v5.17.410 - bookkeeping

No change to what the app shows. This release changes the check that decides what may ship: a commit
that touches only the record can no longer rewrite a line a reader has already read.

Reviewed before the merge: agentmsg-01MB5YPHCB743A3XPGBZ5PPF2Y

Repaired forward: 212d8e27391bb674f68a37976a3b8616fcdae160 (NO agentmsg-01MB5VY706S4V8H3RMNQGZHEHZ)

Date: 2026-12-31

## v5.17.409 - You can see who recites what

Date: 2026-12-31

- When the verse-by-verse voice is not the full-surah reciter you chose, the app says so once, when the recitation starts. Both names are written in the audio settings, so you can see who recites what.
- A watched slice that keeps its identity across a dispatch that should have changed it is now reported at dispatch time rather than being found later by a test.

Arabic title: تشوف مين بيقرأ إيه
Arabic: لما صوت الآيات يكون غير القارئ اللي اخترته للسورة، البرنامج بيقولك مرة واحدة لما التلاوة تبدأ. والاسمين مكتوبين في إعدادات الصوت، فتشوف مين بيقرأ إيه.

Repaired forward: 9e136a56052d4f2acdc728cbc890391ed7712cb5 (NO agentmsg-01MB5F6N690HJCM6R9HY8X8176)
Repaired forward: 183385d747fa50f3449f2bb087abb6ec65b28fdc (NO agentmsg-01MB5FFWB9HS4CNG61DAP4EF9Z)
Repaired forward: e3718649390c71b584bb8295f6781bb918e40fa5 (NO agentmsg-01MB5G0J6BTSXT3487XG7KFR5Q)

Reviewed before the merge: agentmsg-01MB5G9FV24N3NWK791C7QZC0P
Verdict, quoted from that message on 30d7492e: "YES on 30d7492e8899405d9440ee496112426082de7f6a. One verdict, and it covers the stack by ancestry: 9e136a56, 183385d7, 3bd2f6d7, 3c0b2287, 054d55db, e3718649, 30d7492e. It gates 5.17.409 as far as I can see it."

## v5.17.408 - The rules of the work are written down

Date: 2026-12-31

- Nothing in the app changed. The rules this work runs by are written down in the repository, and anyone working on it reads them first.
- The eight rules are in CONTRIBUTING.md. Rule 1 is the owner's instruction and is not yet met: no change in this repository records both the council's independent read and a competitor's study. Rules 2 to 8 are this repository's own findings, each with its evidence checked against the tree.
- An instruction in the same file that would have had a new contributor delete the app's content and its icons is corrected: only data/**/*.gz and data/seed.json are build artifacts, and the rest of data/ and all of assets/icons/ are shipped.

Arabic title: قواعد الشغل بقت مكتوبة
Arabic: مفيش حاجة اتغيرت في البرنامج. القواعد اللي بنشتغل بيها بقت مكتوبة في الريبو، وأي حد يشتغل عليه بيقراها الأول.

Repaired forward: 4672736c6af6810811c6359883c095c071551dcf (NO agentmsg-01MB5D025ESV5CT2A35NN305MQ)
Repaired forward: 3b7d25dde833b5865e10851ca2ea63b5a6c10684 (NO agentmsg-01MB5D5H045YWZV8HDSNTN64MW)
Repaired forward: 232d31a2bb2fc72c862fb4a69161413ff93f4aba (NO agentmsg-01MB5DNQB62PPDDMQNP21NZC31)
Repaired forward: 7317d932b9aa09825dd6248e17fffd91171fd8bc (NO agentmsg-01MB5DYPFA0J5NTE79GGXT71CY)
Repaired forward: e21a91c988b382a5aa541b400f7a5f15ad9534a0 (NO agentmsg-01MB5E3V4SG0D3JBA1D4MVNZ8V)

Reviewed before the merge: agentmsg-01MB5EBB83ZW4KTYRQY9DXZT8S

## v5.17.407 - The book opens after a recitation

Date: 2026-12-31

- Starting a recitation before opening the mushaf used to leave the page on its loading bars; it opens now, and a download that fails shows a retry control.

Arabic title: المصحف بيفتح بعد التلاوة
Arabic: لو شغّلت تلاوة قبل ما تفتح المصحف، الصفحة كانت بتقعد على التحميل ومش بتفتح. دلوقتي بتفتح عادي، ولو التحميل فشل بيظهرلك زرار تحاول تاني.

Repaired forward: 5f98c44e9489499d6662276c6f9ec4f44515a1d7 (NO agentmsg-01MB5BFYGEZYGG9QPQS31Y04X1)
Repaired forward: 5ba2e0790af0ea1a2597ada6bc4cafaaf1af4f0d (NO agentmsg-01MB5BZKMM545ZW0266DJ88S1C)

Reviewed before the merge: agentmsg-01MB5CBYBW2GZZGAKZBZZW21FB

## v5.17.406 - Controls on the page while a recitation runs

Date: 2026-12-31

- Starting a recitation on the mushaf page now keeps play, pause, next and a way out on screen, without leaving the page.

Arabic title: أزرار التلاوة جوه المصحف
Arabic: لما تشغّل تلاوة وانت جوه صفحة المصحف، بقى عندك أزرار التشغيل والإيقاف والتالي، وخروج من غير ما تسيب الصفحة.

Reviewed before the merge: agentmsg-01MB5AVG5YG3A1KBTBWWN5X5KC

Repaired forward: a03d13486144c8ef575fde8715450d3cba59e5e5 (NO agentmsg-01MB5AGQWK325446QQZE0QNY5W)

## v5.17.405 - A page turn draws the page once

Date: 2026-12-31

- Turning a mushaf page is lighter now: the page is drawn once instead of three times.

Arabic title: تقليب المصحف بقى أخف
Arabic: تقليب صفحات المصحف بقى أخف. الصفحة بتترسم مرة واحدة بدل تلاتة.

Reviewed before the merge: agentmsg-01MB59WA4WS4YMWKPKRBAAHMM1

Repaired forward: a2f361eeed6b689933b5697450c6f0f597b3a152 (NO agentmsg-01MB58DJHQ8TFSA4Q8WCHBET45)
Repaired forward: 74be849debd47071ee63be241a08ed698872812b (NO agentmsg-01MB58TY2T3B7G0YCX9V2FHN33)
Repaired forward: 68d55668d89b7b95df8c36e4b0ea1a7fd806c8f4 (NO agentmsg-01MB59BRAEBJ57RP3GPQ0AQ3V2)
Repaired forward: 2ffc515815c495005ffeee35732fd64115298079 (NO agentmsg-01MB59KREZVGYB8GHV59GE3MDR)

## v5.17.404 - A link to a verse now opens on that verse

Date: 2026-12-31

- A reader who follows a link to a verse from a card now lands on that verse instead of at the top of the page, and the page brings it into view.

Arabic title: رابط الآية يفتح على الآية نفسها
Arabic: عند فتح رابط آية من بطاقة، تصل الآن إلى الآية نفسها وتأتي بها الصفحة أمامك، بدل أن تفتح على أعلى الصفحة.

Reviewed before the merge: agentmsg-01MB57R3G984B9CGJTRFX4HVQB

Repaired forward: 4491e34375ffe65e5ace7d04a0c8d78f7fa7e1e8 (NO agentmsg-01MB4DG6SH5JGC6PBBYG5P5596)
Repaired forward: cf1064da4588cb63555f73467f580bb12d135508 (NO agentmsg-01MB4GJQSKQSP4FAMYD6ASJ26X)
Repaired forward: 807b75c72667bbad93d145ff09d13e1f48e487d1 (NO agentmsg-01MB4SWSQCQF28JT8HDR8NG0QD)
Repaired forward: b0386475f536aafd285c8448abe4a9f6419655f6 (NO agentmsg-01MB4WTSPRBM8MZCYTKKKPRJ6R)
Repaired forward: fb3fda2ed4cff5b561ee9036ed52fe651de4cce8 (NO agentmsg-01MB4YRRBBE5GNA1A02A2ZV1RP)

## v5.17.403 - A reader who copies a link is now told the link copied

Date: 2026-12-31

- A reader who copies a link from a verse is now told that the link copied. The link was copied all along, but the confirmation was hidden while the reader was on the page, and it now appears over it.

Arabic title: نسخ رابط الآية يعطي تأكيدًا تراه

Arabic: كان الرابط يُنسخ بالفعل، لكن رسالة التأكيد كانت تُخفى وأنت داخل صفحة المصحف، فلم تكن تراها. الآن تظهر لك فوق الصفحة.

Reviewed before the merge: agentmsg-01MB4TBJE8WVW5JNFZA69XJ7CQ

## v5.17.402 - The pages you are about to turn to start loading before you get there, on any phone

Date: 2026-12-31

- The pages you are about to turn to start loading before you get there, including on a phone whose browser will not say what kind of connection it is on. The timing log shows which way it is behaving.

Arabic title: الصفحات اللي جاية بقت بتتحمّل قبل ما توصلها

Arabic: الصفحات اللي جاية بقت بتتحمّل قبل ما توصلها، على أي تليفون، حتى لو المتصفح مابيقولش نوع النت. وسجل الأداء بيقول شغال بأنهي طريقة.

Reviewed before the merge: agentmsg-01MB4KK3FT9WD0M134ZP17CVRN

## v5.17.401 - The page you are about to turn to now loads before you get there, on any phone

Date: 2026-12-31

- The printed page for the page you are about to turn to now loads before you get there, including on a phone whose browser will not say what kind of connection it is on. The timing log shows which way it is behaving.

Arabic title: الصفحة اللي جاية بتتحمّل قبل ما توصلها على أي تليفون

Arabic: الصفحة اللي جاية بقت بتتحمّل قبل ما توصلها، على أي تليفون، حتى لو المتصفح مابيقولش نوع النت. وسجل الأداء بيقول شغال بأنهي طريقة.

Reviewed before the merge: agentmsg-01MB4JC5CR35G86K4DE3GMFXFS

## v5.17.400 - The page you are about to turn to now loads before you get there

Date: 2026-12-31

- The pages you are about to turn to now load their printed page before you get there, so the turn after the first no longer waits for it. On a connection the browser reports as slow or metered it holds back, and where the browser reports nothing at all it holds back rather than guess.

Arabic title: الصفحة اللي جاية بقت بتتحمّل قبل ما توصلها

Arabic: الصفحة اللي جاية بقت بتتحمّل قبل ما توصلها، فالسحبة اللي بعد الأولى مابقتش تستنى. ولو النت بطيء أو محدود بيوقف، ولو المتصفح مابيقولش حاجة عن النت بيوقف برضه بدل ما يخمّن.

Reviewed before the merge: agentmsg-01MB4H8BS3PZ89SG3TXFZ1JZ8D

## v5.17.399 - The timing log now says what it measures and what it does not

Date: 2026-12-30

- The timing log now says what it measures and what it does not. A line it did not measure no longer prints as a zero, a part of the app it does not cover yet says so instead of going quiet, and the numbers are the first thing you see when you open it.

Arabic title: سجل الأداء بقى بيقول اللي بيقيسه

Arabic: سجل الأداء بقى بيقول اللي بيقيسه واللي لسه. السطر اللي مامتقاسش مابقاش يطلع صفر، والجزء اللي لسه مش متغطي بقى يقول كده بدل ما يسكت، والأرقام بقت أول حاجة تشوفها لما تفتحه.

Reviewed before the merge: agentmsg-01MB4F5S5EEMMY26X62MGVS76R

## v5.17.398 - The timing log is in Settings, under Developer options

Date: 2026-12-30

- The timing log is now in Settings, under Developer options, and it reaches more of the app than the mushaf did. It also says in its own panel which parts of the app it does not cover yet, so a quiet log is not mistaken for a fast app. And the slowest line now names the slowest thing, including a stall you feel.

Arabic title: سجل الأداء بقى في الإعدادات

Arabic: سجل الأداء بقى في الإعدادات تحت «خيارات المطوّر»، وبيوصل لأكتر من المصحف. وبيقول في اللوحة نفسها إيه اللي لسه مش متغطي، عشان السجل الساكت ما يتفهمش إن البرنامج سريع. وأبطأ سطر بقى بيسمّي أبطأ حاجة فعلاً، حتى لو كانت وقفة حاسس بيها.

Reviewed before the merge: agentmsg-01MB4CC6YD93PHBV7M0BYVF0A9

## v5.17.397 - The top of the page now tells you where you are

Date: 2026-12-30

- The top of the printed page now tells you where you are: the surah's name, its number and how many ayat it has, beside the juz, with the page number in the middle. All of it is drawn in the page's own typeface at a size you can read at arm's length, where before it was 12px in a faint grey.

Arabic title: أعلى الصفحة بقى بيقول إنت في أنهي سورة

Arabic: أعلى الصفحة المطبوعة بقى بيقول إنت في أنهي سورة: اسمها ورقمها وعدد آياتها، وجنبهم الجزء، ورقم الصفحة في النص. وكله بخط الصفحة نفسه وبحجم يتقرا من بعيد، بعد ما كان ١٢ بكسل ورمادي باهت.

Reviewed before the merge: agentmsg-01MB489VM01ETFQSRP807A41AZ

## v5.17.396 - A timing log you can read on your own phone

Date: 2026-12-30

- There is now a timing log you can switch on and read on your own phone. Turn it on, do the thing that feels slow, and it shows a named line for every step that ran with how long each took, the slowest one first, so you can see which part is slow instead of guessing. You can send me the log.

Arabic title: سجل الأداء: شوف كل خطوة ووقتها

Arabic: بقى فيه سجل أداء تفتحه من ورقة عرض المصحف وتقراه على موبايلك. شغّله، واعمل الحاجة اللي حاسس إنها بطيئة، وهتلاقي سطر باسم كل خطوة واخد وقت قد إيه، وأبطأ خطوة في الأول، فتعرف إيه اللي بطيء بدل ما تخمّن. وتقدر تبعتهولي.

Reviewed before the merge: agentmsg-01MB45Y57DD43WJVFNNRPKNBJV

## v5.17.395 - The printed page opens in its own typeface

Date: 2026-12-30

- The printed page now always opens in its own typeface. A page no longer appears in placeholder characters while its typeface is still arriving: it shows the readable text until the typeface is there, then becomes the printed page and stays that way. Tapping a word on the printed page opens that word's analysis, and the timing log now has a way in, from the mushaf's display sheet. Leave fullscreen to reach it.

Arabic title: الصفحة المطبوعة بخطها، على طول

Arabic: الصفحة المطبوعة بقت تفتح بخطها على طول. مش هتشوف حروف بديلة بدل الكلام وهي بتوصل: الصفحة بتوريك النص المقروء لحد ما خطها يوصل، وبعدها بتبقى الصفحة المطبوعة وتفضل كده. ولمس أي كلمة في الصفحة المطبوعة بيفتح تحليل الكلمة، وسجل الأداء بقى ليه طريق من ورقة عرض المصحف.

Reviewed before the merge: agentmsg-01MB41GGBWP3FPJ8AR0NKQAC7R

## v5.17.394 - The printed page can be kept on your phone

Date: 2026-12-30

- The printed page can now be kept on your phone, so every page of the mushaf opens with no connection, drawn in its own typeface. You start the download and it shows what it will take before you begin; if it stops it carries on from where it stopped. You can remove it to get the space back, and a page that is not kept says so instead of claiming to be.

Arabic title: الصفحة المطبوعة بقت على جهازك

Arabic: الصفحة المطبوعة من المصحف بقت تتحفظ على جهازك، وكل صفحة تفتح من غير نت وبخطها. انت اللي بتبدأ التحميل، وبيوريك هياخد قد إيه قبل ما تبدأ، ولو وقف بيكمل من حيث ما وقف. ولو عايز المساحة ترجع، تقدر تشيلها. والصفحة اللي مش محفوظة بتقول كده، مش بتدّعي إنها موجودة.

Reviewed before the merge: agentmsg-01MB3YYAMK7F01QB09EF2HZVES

## v5.17.393 - The page you drag is the page that settles

Date: 2026-12-30

- The page you drag is the page that settles. It no longer grows or jumps when you let go, and the surah name at the top of the page arrives with the page instead of a moment behind it.

Arabic title: الصفحة اللي بتسحبها هي اللي بتستقر

Arabic: الصفحة اللي بتيجي مع صباعك هي نفسها اللي بتستقر لما تسيبها، مش بتكبر ولا بتنط. واسم السورة اللي فوق الصفحة بقى بييجي معاها، مش بعدها.

Reviewed before the merge: agentmsg-01MB3V0RNEWCHY7J3T3QPAPQK7

## v5.17.392 - Nothing a reader sees changes

Date: 2026-12-30

- This release changes nothing a reader can see. The integrity manifest now matches the corpus it describes, the changelog records the previous release, the translation tray moved out of the page module into its own, the tray's browser test takes the route the app actually has, and the release gate can no longer be narrowed to skip the tests.

Arabic title: صيانة داخلية

Arabic: صيانة داخلية: لا يتغيّر شيء يراه القارئ. صار ملف البصمات مطابقًا لما يصفه، وسُجّل الإصدار السابق في سجل التغييرات، وخرجت لوحة الترجمة من ملف الصفحة، وأُصلح اختبارها الذي كان معطّلًا منذ 5.17.293.

Reviewed before the merge: agentmsg-01MB3KR2TTD76D1DNMZXP1RVHH

That verdict covers the head that shipped. The fix head was reviewed first in
agentmsg-01MB3JF8J37B0Q35PQ84J05RZD, and the commit after it - the one that
scopes the `--pieces` refusal to a real push - was reviewed on its own.

## v5.17.391 - A steadier page turn, and a tool that measures it

Date: 2026-12-30

- The page settles sooner after you let go, and it no longer drops slightly at the end of the gesture. There is a new tracking mode in settings: turn it on and it shows how long each page turn took, when the page appeared, and what was slow. You can export the log and send it.
- The tracking mode is off by default, and it was measured against a boot with it removed: the two sets of numbers overlap, so it costs nothing measurable when it is off. The instrument used cannot see a cost below about a second, and that is the strength of this claim.

Arabic title: التقليب أهدى، وأداة تقيسه

Arabic: الصفحة بقت بتستقر أسرع بعد ما تسيبها، ومبقتش تنزل شوية لتحت في آخر الحركة. وضفنا وضع تتبع في الإعدادات: تشغّله، وتشوف كل تقليب خد كام، والصفحة ظهرت بعد كام، وإيه اللي خد وقت — وتصدّر السجل وتبعته.

Reviewed before the merge: agentmsg-01MB3G9S6BDE7RYYPK4SM38ET7

## v5.17.390 - Six du'a cards corrected

Date: 2026-12-30

- Six du'a cards cited a narration that does not carry their words, or were titled for something their text does not say. The wording now comes from the source, the titles match the text, and the virtue sentence is gone wherever it belonged to a different narration. Where we could not confirm a grade, the card says so instead of borrowing one.

Arabic title: ست بطاقات دعاء صُحّحت

Arabic: ست بطاقات دعاء كانت تنسب لفظها إلى حديث لا يحمله، أو تعنون بما لا يقوله متنها. صُحّح اللفظ من المصدر، وصُحّح العنوان، وحُذف فضل الدعاء حيث كان لرواية أخرى. وحيث لم نستطع تأكيد درجة الحديث، صارت البطاقة تقول ذلك بدل أن تستعير درجة غيرها.

Reviewed before the merge: agentmsg-01MB3C2R7X8E3Q11BY5342CZAN

## v5.17.389 - Three cards now point where their words are

Date: 2026-12-30

- Three du'as cited a narration that did not contain their words. The words and the citation now come from the same narration. One of them was titled for buying and its words are for marrying, so its title changed too.

Arabic title: تلات كروت بقت بتشاور على مكان كلامها

Arabic: تلات أدعية كانت بتشاور على حديث مش فيه كلامها. الكلام والمصدر بقوا من نفس الحديث دلوقتي.

وواحد منهم كان عنوانه «دعاء عند الشراء» والكلام اللي فيه لدعاء الزواج، فالعنوان اتغير.

Reviewed before the merge: agentmsg-01MB31MSBDZ12DJVFE9BW3ZHT5

## v5.17.388 - The page fits the screen again

Date: 2026-12-30

- If you've zoomed a page, there's now a Whole page button that brings it back to the size of your screen. Before this there was no way back: the zoom was saved, so the page stayed wider than the screen every time you opened the app. The button only appears while the page is zoomed.

Arabic title: الصفحة بترجع تملا الشاشة

Arabic: لو زوّمت صفحة المصحف، بقى فيه زرار «الصفحة كاملة» بيرجّعها على قد الشاشة. قبل كده مكنش فيه طريق رجوع. الزوم بيتحفظ، والصفحة تفضل أعرض من الشاشة — كل مرة تفتح فيها البرنامج. الزرار بيظهر بس لما تكون الصفحة مزوّمة.

Reviewed before the merge: agentmsg-01MB2XA9F2XJYAXZE3BX0AY7ZW

## v5.17.387 - The page turns again

Date: 2026-12-30

- On the printed page, dragging takes you to the next page again. It stopped working in 5.17.384, when the tap moved onto the word itself, and nobody noticed. Nothing else in the app changed. In the background, the test gate now says which test failed instead of reporting an error.

Arabic title: الصفحة بقت تتقلب تاني

Arabic: في صفحة المصحف، السحب بقى بيرجّعك للصفحة اللي بعدها. كان واقف من نسخة ٣٨٤ — لما الضغط بقى على الكلمة نفسها — ومحدش لاحظ. مفيش حاجة تانية اتغيرت. وفي الخلفية: بوابة الاختبارات بقت تقول أنهي اختبار فشل بدل ما تقول "خطأ".

Reviewed before the merge: agentmsg-01MB2VQZRXH85NP8VV8ZSHWF60

5.17.386's shipped tree (3c58951c) was also reviewed, under agentmsg-01MB2V2BHRG8BE2SC11EWGZ2TC: the review marker had cited the verdict on f84f3019, and the two code files that rode the marker commit were not in it.

## v5.17.386 - The app draws itself while it loads

Date: 2026-12-30

- On a first open the app used to show a blank page for about nine seconds before anything appeared. It now draws its own screen - the mark, the name, the shape of a page arriving - the moment it opens, and fills it in as it loads. The library files are read in the background instead of on the thread that draws the screen, and the background download no longer competes with whatever you are doing: typing in search costs a fraction of what it did while that download runs.
- The toolbar handle no longer sits on the printed page while you read.
- Still to come, and it is the next thing: the four seconds between the screen appearing and the content arriving. That is the library, and it is measured.

Arabic title: البرنامج بيرسم نفسه وهو بيفتح

Arabic: أول ما تفتح البرنامج، كان بيقعد حوالي تسع ثواني شاشة فاضية قبل ما أي حاجة تظهر. دلوقتي بيرسم شاشته من أول لحظة — العلامة، والاسم، وشكل صفحة بتيجي — وبيكمّلها وهو بيحمّل. وملفات المكتبة بتتقري في الخلفية بدل ما تعطّل الشاشة اللي بترسم. والتحميل اللي بيشتغل في الخلفية مبقاش يزاحمك: الكتابة في البحث بقت تكلّف جزء بسيط من اللي كانت بتكلّفه وهو شغال. اللي لسه جاي، وهو اللي بعده: الأربع ثواني بين ما الشاشة تظهر وما المحتوى يوصل. دي المكتبة، ومقيسة. وحاجة في المصحف: زرار الشريط مبقاش قاعد على الصفحة المطبوعة وإنت بتقرا.

Reviewed before the merge: agentmsg-01MB2RP8GG8PGX856Y2E1YKVQ7

## v5.17.385 - The page stays still under your hand

Date: 2026-12-30

- On the printed page, the typeface no longer changes while you read. Every small update the app made was resetting the page and drawing it again a moment later - including the update that records your page turn. The sixth tab is now Hifz, and it opens the memorisation practice. The counter and the Names quiz are still there, one tap further in.

Arabic title: الصفحة بقت ثابتة تحت إيدك

Arabic: على الصفحة المطبوعة، الخط مبقش بيتغيّر وإنت بتقرأ. كان كل تحديث صغير في البرنامج بيرجّع الصفحة لحظة ويرسمها تاني — حتى التحديث اللي بيسجّل إنك قلبت الصفحة. والتاب السادس بقى «الحفظ»، وبيفتح لك الحفظ. السبحة واختبار الأسماء لسه موجودين، دوسة واحدة جوّه.

Reviewed before the merge: agentmsg-01MB2MFY9HT6ZFM0A7S076AWJM

## v5.17.384 - One tap opens a verse

Date: 2026-12-29

- On the printed page, a tap on a verse opens it straight away. The toolbar comes back by dragging down from the top of the page, or from the small handle at its foot.

Arabic title: دوسة واحدة بتفتح الآية

Arabic: على الصفحة المطبوعة، الدوسة على الآية بقت تفتحها على طول. والشريط بيرجع بالسحب من فوق الصفحة، أو من المقبض الصغير اللي تحت.

Reviewed before the merge: agentmsg-01MB14WP5X5SYFBHV8DQV9C7DK

## v5.17.383 - Tapping an ayah works again

Date: 2026-12-29

- On the printed page, a verse can be opened again - word study, tafsir, copy and bookmark are all reachable from the page.

Arabic title: الدوس على الآية رجع يشتغل

Arabic: على الصفحة المطبوعة، بقى ينفع تفتح الآية تاني، ودراسة الكلمة والتفسير والنسخ والحجز بقوا يوصلوا من الصفحة.

Reviewed before the merge: agentmsg-01MB12XACDATCGVXQM8RR4PTMZ

## v5.17.382 - The mushaf settings keep the keyboard

Date: 2026-12-29

- Pressing a switch in the mushaf settings no longer throws the keyboard back to the top of the page.

Arabic title: إعدادات المصحف تحتفظ بلوحة المفاتيح

Arabic: في إعدادات المصحف، الضغط على أي مفتاح لم يعد يُرجع لوحة المفاتيح إلى أعلى الصفحة.

Reviewed before the merge: agentmsg-01MB0ZPX3BXHJXPSBMD90PJ3GY

## v5.17.381 - A page counts after you read it

Date: 2026-12-29

- A page now counts once you have spent time on it

Arabic title: الصفحة تُحسب بعد قراءتها

Arabic: صارت تُحسب بعد أن تقف عليها

Reviewed before the merge: agentmsg-01MB0X6EQFJZZYFKD8YYNATE9C

## v5.17.380 - The surah's name and the basmala, on the page

Date: 2026-12-29

- On the first page of every surah, the surah's name and the basmala were missing and their place stood empty. They are now drawn where the page puts them.
- In two-page view, both pages arrive together in the same type instead of one landing before the other.

Arabic title: اسم السورة والبسملة على الصفحة

Arabic: في أول صفحة من كل سورة، كان اسم السورة والبسملة يغيبان ويبقى مكانهما فارغًا. صارا يُرسمان في مكانهما من الصفحة.

Reviewed before the merge: agentmsg-01MB0R8JXHAXX82CZR3N057C56

## v5.17.379 - The surah's name band on the page

Date: 2026-12-29

- The page gained the band that carries the surah's name, and facing pages are read together. The name and the basmala themselves still stood empty on the first page of every surah until 5.17.380.

Arabic title: شريط اسم السورة على الصفحة

Arabic: الصفحة بقت بتحمل الشريط اللي بيحمل اسم السورة، والصفحتين المتقابلتين بيتقروا مع بعض. أما اسم السورة والبسملة نفسهم ففضلوا غايبين ومكانهم فاضي في أول صفحة من كل سورة لحد ٥.١٧.٣٨٠.

Reviewed before the merge: agentmsg-01MB0P87BT54G3A3A50X1GMF0T

## v5.17.378 - Both pages of a spread in one type

Date: 2026-12-29

- In two-page view, both pages arrive together in the same type instead of one landing before the other.

Arabic title: صفحتا العرض بخط واحد

Arabic: في وضع الصفحتين، الصفحتان تظهران معًا بخط واحد بدل أن تسبق إحداهما الأخرى.

## v5.17.377 - The mushaf page is the printed page

Date: 2026-12-29

- The mushaf page is the printed page now: the print's own letters, a band carrying the juz, the page number and the surah name, and a drawn frame around it.
- The zakat calculator uses today's price; a price from an earlier visit is no longer shown as if it were today's.

Arabic title: صفحة المصحف هي صفحة المطبوع

Arabic: صفحة المصحف الآن هي صفحة المطبوع نفسها: حروفها من خط المصحف، وفي أعلاها شريط الجزء ورقم الصفحة واسم السورة، وإطارها مرسوم حولها.

Reviewed before the merge: agentmsg-01MB0FRZ3QM357V23VX1FNKD2N

## v5.17.376 - The page fills the screen, head to foot

Date: 2026-12-28

- The lines on a full mushaf page now run from the top of the screen to the bottom, and on the pages where the first and last lines were being cut off, they are not any more. Two du'a cards carried a vowel the Qur'an does not, and the verse's own vowel is on them now.

Arabic title: صفحة المصحف تملأ الشاشة

Arabic: سطور الصفحة الكاملة تجري الآن من أعلى الشاشة إلى أسفلها، والصفحات التي كان أول سطر فيها وآخر سطر يُقطعان لم يبقَ فيهما قطع. وبطاقتان كانت فيهما حركة ليست في المصحف، وصار فيهما ضبط المصحف.

Reviewed before the merge: agentmsg-01MAYA6MC9AF0A6KBDDGTVPJEJ

## v5.17.375 - The mushaf page takes the screen

Date: 2026-12-28

- The mushaf page fills the screen from the moment you open it: no bar above it and nothing drawn over it, and the type is as large as the width allows. Zoom now enlarges the type itself rather than the frame around it, and every line stays reachable.

Arabic title: صفحة المصحف بتاخد الشاشة

Arabic: صفحة المصحف بقت تملأ الشاشة من أول ما تفتحها، مفيش شريط فوقها و لا حاجة عليها، و الحرف بقى أكبر على قد ما العرض يسمح. و التكبير بقى يكبّر الحرف فعلاً، و كل سطر تقدر توصله.

Reviewed before the merge: agentmsg-01MAXZ6MV77SBNERE3MYKXVVJX

## v5.17.374 - The du'a cards say what the words are, not what we changed

Date: 2026-12-27

- The note under a du'a card used to carry our own record - the date we corrected a citation, what the card used to cite, that a line had been removed. It now says only what the words are, a variant or a composite or a practice rather than a saying, and where they are. This covers both languages, and nothing was removed that told you about the words themselves.

Arabic title: بطاقة الدعاء تقول ما هي الكلمات، لا ما غيّرناه

Arabic: كانت الملاحظة تحت بطاقة الدعاء تحمل سجلّنا نحن: تاريخ تصحيح الإحالة، وما كانت البطاقة تُحيل إليه، وأنّ سطرًا أُزيل. وصارت الآن تقول ما هي الكلمات فقط - روايةٌ أخرى، أو جمعٌ بين روايتين، أو عملٌ يُفعل لا دعاءٌ يُقال - وأين هي. وهذا في اللغتين، ولم يُحذف شيء كان يدلّك على الكلمات نفسها.

Reviewed before the merge: agentmsg-01MAWYGG1BX1XB9XHQ20BC5MZV

No 5.17.373 was ever published. `package.json` at bd980548 says 5.17.372 and no tree ever said
5.17.373, so a code comment or a document reading v5.17.373 is a working label for that change and
not a release; the change itself first shipped here, in 5.17.374.

## v5.17.372 - The Sources page says exactly what it compared, and against what

Date: 2026-12-27

- The line about our Qur'an text now names everything the comparison sets aside - spacing, verse markers, tatweel and the hizb mark - and names the other side as the Complex's digital edition as published by Quran.com. So if you run the comparison yourself, you get the same figure we print.

Arabic title: صفحة المصادر تسمّي ما أُغفل في المقارنة وما قوبل به النصّ

Arabic: السطر الذي يقارن نصّ القرآن بنسخة المجمع الرقمية صار يسمّي كلّ ما تُغفله المقارنة: المسافات، وعلامات الآيات، والتطويل، وعلامة الحزب؛ ويسمّي الطرف الآخر: نسخة المجمع الرقمية كما تنشرها Quran.com. فإن أجريت المقابلة بنفسك، خرج لك الرقم نفسه الذي نطبعه.

## v5.17.371 - The Sources page can be checked, and a word that will not load says why

Date: 2026-12-27

- The Sources page says how our Qur'an text compares with the Mushaf's digital edition. That comparison is now made by the app's own test from a copy of the reference text kept in the repository with the address it came from and the date it was fetched, so the sentence can be re-run rather than taken on trust. And when a word's data will not load, the word sheet now says it could not load and offers Retry, instead of telling you the data has not loaded yet over a failure.

Arabic title: المصادر تسمّي الآيتين، وبطاقة الكلمة تقول حين لا تُحمَّل بياناتها

Arabic: صار في صفحة المصادر ما يمكنك التحقّق منه بنفسك: نصّ القرآن يوافق نسخة المجمع الرقمية في ٦٬٢٣٤ آية من ٦٬٢٣٦، بإغفال المسافات وعلامات الآيات، والآيتان اللتان تفترقان فيهما هما ٢:٧٢ و١١:٤١، بعلامةٍ واحدة في كلٍّ منهما. وحين لا تُحمَّل بيانات الكلمة، تقول البطاقة ذلك وتعرض «إعادة المحاولة»، بدل أن تصف لك عملاً عاديًّا.

## v5.17.370 - The app now says where its content comes from

Date: 2026-12-27

- The Sources section in About listed your own files and said nothing about where the text, the hadith, the tafsir and the type came from. It now says: nine lines, each naming what the app relies on and who made it, and the state of its licence - including what has no settled licence, said plainly. And at the head of both the Forty of an-Nawawi and the Forty Hadith Qudsi there is now a line saying the source of their English translation is not established in our records.

Arabic title: التطبيق يقول من أين جاء ما فيه

Arabic: كان في صفحة «عن» قسمٌ للمصادر، لكنه كان يعرض ملفّاتك أنت وحدها ولا يقول من أين جاء النصّ والحديث والتفسير والخطّ. صار يقول: تسعة أسطر، كلّ سطر يسمّي ما يعتمد عليه التطبيق ومن جاء به، وحالُ ترخيصه - ومنه ما لم يُحرَّر ترخيصه بعد، وقيل ذلك بصراحة. وصار في أوّل كلٍّ من الأربعين النووية والأربعين القدسية سطرٌ يقول إنّ مصدر ترجمتهما الإنجليزية لم يُثبَت في سجلاتنا.

## v5.17.369 - The prayer card says less, and 88 du'as name the page they came from

Date: 2026-12-27

- The calculation line used to sit under the countdown on the prayer card, where nothing said what it was for. It is now on the home prayer strip and in the settings, and the strip names the method once instead of twice in one sentence. Also in this version, 88 du'as in the library were pointing at narrations that do not carry their words; they now point at the page that does. The Arabic text did not change.

Arabic title: بطاقة الصلاة أنظف، ومراجع الأدعية إلى مواضعها

Arabic: كان سطر طريقة الحساب يجلس تحت العدّاد في بطاقة الصلاة، لا يعرف القارئ بما يتّصل؛ صار في مكانه: شريط الصلاة في الرئيسية والإعدادات، وصار الشريط نفسه يسمّي الطريقة مرة واحدة بعد أن كان يسمّيها مرتين في سطر واحد. وفي هذه النسخة صُحّحت مراجع ٨٨ دعاءً في المكتبة: كانت تشير إلى حديث لا يحمل الدعاء، وصارت تشير إلى الصفحة التي تحمله. والنص العربي لم يتغيّر حرفًا.

## v5.17.368 - The app stops asking for a location it was refused

Date: 2026-12-27

- A request used to go out to a browser that had already refused the permission: it failed with nothing to show for it, and the reader was left where they started. The app now reads the browser's answer when it starts and remembers it, so it does not ask again unless you allow it. Also in this version: the Prayer card names its calculation method once, and the two-page line appears only where two pages can be shown.

Arabic title: التطبيق لا يسأل عن الموقع من رفضه مرة

Arabic: كان الطلب يذهب إلى متصفح رفض الإذن من قبل، فيضيع بلا فائدة ولا يظهر شيء. صار التطبيق يقرأ جواب المتصفح عند الإقلاع ويتذكّره، فلا يسأل مرة أخرى إلا إذا أذنت أنت. وفي هذه النسخة أيضًا: بطاقة الصلاة تسمّي طريقة الحساب مرة واحدة، وسطر الصفحتين لا يظهر إلا حيث ينفع.

## v5.17.367 - The word sheet reaches its definition once

Date: 2026-12-27

- The Word Study sheet had a dictionary behind it all along, keyed to the words in the book, and never reached it: the corpus gloss was read first and exists for every word, so for most of the book the same sentence was printed twice under two names. The definition now sits under its own heading, and the corpus meaning is drawn only when it says something different.

Arabic title: دراسة الكلمة تُظهر التعريف مرةً واحدة

Arabic: كان في التطبيق معجمٌ مربوطٌ بكلمات الكتاب ولم تكن دراسة الكلمة تبلغه، لأن المعنى السياقي كان يُقرأ أولًا وهو موجودٌ لكل كلمة، وهو في معظم الكتاب نفس جملة المعجم، فكانت الجملة الواحدة تُطبع مرتين تحت اسمين. صار التعريف تحت عنوانه، ولا يُرسم المعنى السياقي إلا حين يختلف عن التعريف.

## v5.17.366 - The Prayer tab can ask for a location again

Date: 2026-12-27

- The Prayer tab's one control could not complete: the app held a sheet over the browser's prompt, so a reader was told to close an overlay the app had put there and then sent to a setting that already said Ask. The sheet closes first now, and the request goes out on the reader's tap.

- The Word Study sheet stops drawing what it does not have: no count until the roots index has loaded, no Definition heading over a layer the sheet does not have, one name instead of two, a failure state with something to press when the layers do not arrive, and its action row is a footer now, so no line of its content ends underneath it.

Arabic title: موضع الصلاة ودراسة الكلمة

Arabic: تبويب الصلاة: كان فيه زرٌّ واحد لم يكن يتمّ. كان التطبيق يُبقي لوحته مفتوحة فوق نافذة الإذن، فيمتنع المتصفح من السؤال، فيُقال للقارئ إن عليه أن يُغلق طبقةً فوقية هي من صنع التطبيق، ثم يُوجَّه إلى إعدادٍ لا شيء فيه يُغيَّر. صار الإغلاق قبل الطلب، وصار الطلب يخرج مع اللمسة، ومن لم يبلغ طلبُه المتصفحَ وجد قائمة المدن بدل خطواتٍ لا تنفع.

ودراسة الكلمة لم تعد ترسم ما ليس عندها: لا عددَ قبل تحميل فهرس الجذور، ولا عنوانَ «تعريف» فوق طبقةٍ فارغة، وحالةَ تعثّرٍ فيها ما يُضغط، وشريطُ أوامرها لم يعد فوق نصِّها.

## v5.17.365 - Reader view opens the surah from the page

Date: 2026-12-27

- From a page of the mushaf, Reader view now opens the surah you were reading rather than the list of surahs. A reader who left the page to make the type bigger came back to the beginning of the book instead of to their place.

Arabic title: عرض القارئ يفتح السورة من صفحة المصحف

Arabic: من صفحةٍ في المصحف، يفتح عرض القارئ الآن السورة التي كنت تقرأها لا قائمة السور. كان القارئ يخرج من الصفحة ليكبّر الخط فيعود إلى أول الكتاب لا إلى موضعه.

## v5.17.364 - A page that cannot be filled says so

Date: 2026-12-27

- A mushaf page is fetched in two parts, and when the second part arrived incomplete the page still drew its frame, its page number and its fifteen lines with nothing in them: no message, no retry, and a reader invited to turn on from a blank page. The two parts are now compared before anything is drawn, and a page that cannot be filled shows the same retry a failed download shows.

Arabic title: الصفحة التي لا تكتمل تقول ذلك

Arabic: تُجلب صفحة المصحف على مرحلتين، وكانت الصفحة إذا وصلت مرحلتها الثانية ناقصة ترسم إطارها ورقمها وخمسة عشر سطرًا فارغًا، بلا رسالة ولا إعادة، ويُدعى القارئ إلى الانتقال من صفحة بيضاء. صار الجزآن يُقارنان قبل أن يُرسم شيء، والصفحة التي لا تكتمل تُظهر إعادة المحاولة نفسها التي يُظهرها فشل التنزيل.

## v5.17.363 - The printed page costs nothing until it is asked for

Date: 2026-12-27

- The app used to carry copies of the printed mushaf's pages that most readers never see. They are now fetched only when they are needed, so the first open is lighter and the page itself is unchanged.

Arabic title: التطبيق أخفّ عند أول فتح

Arabic: كان التطبيق يحمل معه نسخًا من صفحات المصحف المطبوع لا يراها أكثر القرّاء، فصارت تُجلب عند الحاجة إليها وحدها. أول فتح صار أخفّ، والصفحة كما هي.

## v5.17.362 - One page for the whole Qur'an

Date: 2026-12-27

- Pages 537 and 538 were drawn as pictures of the printed mushaf, which made two pages of the Qur'an look like a different book from the other six hundred and two. They are now drawn like every other page. The printed page is still there for a reader who wants it, as a setting rather than as the page.

Arabic title: صفحة واحدة للقرآن كلّه

Arabic: كانت الصفحتان ٥٣٧ و٥٣٨ تُرسمان صورةً عن المصحف المطبوع، فبدت صفحتان من القرآن كتابًا آخر بين ستمائة واثنتين. صارتا الآن تُرسمان كسائر الصفحات.

Corrections carried by this change:

- The visual QA sweep's fingerprint reference was last regenerated at 5.17.245 and the sweep only reports a changed state, so for 116 releases it has been a current-looking answer about pages that no longer exist. It is regenerated on the runner as part of the release from now on, and a stale reference is a finding rather than a chore.
- Three tajweed records cite "printed p.6 (PDF p.15)" without naming the edition. The editions are differently paginated, so that reference cannot be followed; it is recorded with the known defects rather than silently repaired.

## v5.17.361 - The page repairs its own stored copy

Date: 2026-12-27

- The app keeps a copy of itself on your phone so it opens without a connection, and a phone short of space can take parts of that copy back. When that happened a page could be drawn from a mix of the two. Opening a page now checks that copy and replaces whatever is missing before anything is drawn, and a copy that had to be repaired is counted rather than mended quietly.

Arabic title: الصفحة تصلح نسختها المحفوظة

Arabic: يحفظ التطبيق نسخةً من نفسه على الجهاز ليفتح دون اتصال، وقد يستعيد الهاتف جزءًا من هذه النسخة إذا ضاقت مساحته، وعندها كان التطبيق قد يرسم الصفحة من نسختين. صار فتح الصفحة يتحقق من النسخة المحفوظة ويجلب ما نقص منها قبل أن يُرسم شيء، وما احتاج إلى إصلاح يُحصى ولا يُصلَح في صمت.

## v5.17.360 - The legend names the marks it draws

Date: 2026-12-27

- The waqf legend now names the marks it actually draws: the rub el-hizb mark is called a quarter mark and says what it marks, the sajdah row asks for the prostration instead of only naming the place, and the legend's own title names the hizb and the sajdah rather than the thirty ajza'.

Arabic title: أسماء العلامات تطابق ما ترسمه الصفحة

Arabic: أسماء علامات الوقف والحزب والسجدة صارت تطابق ما ترسمه الصفحة.

## v5.17.359 - An update is one version, not two

Date: 2026-12-27

- Updating with the app open used to leave a reader on two versions at once: the old one still answered for the page and its type, while everything the new one had added came straight from the network, so a page of the Qur'an could draw with its letters unjoined beside a page that drew correctly - and the app still showed the new version number. An update now completes in one step: the new version stores everything it needs before it takes over, and the old version's files are cleared in the same moment.

- If a stored file a version promised is ever missing, the app now says so in its diagnostics instead of quietly fetching a different version's copy over the top.

Arabic title: التحديث إصدار واحد، لا إصداران

Arabic: - كان التحديث مع فتح التطبيق يترك القارئ على إصدارين في وقت واحد: القديم ما زال يجيب عن الصفحة وخطّها، وكل ما أضافه الجديد يأتي من الشبكة مباشرة، فقد تُرسم صفحة من القرآن بحروف غير متصلة بجانب صفحة تُرسم صحيحة، والتطبيق يعرض رقم الإصدار الجديد. والآن يتم التحديث في خطوة واحدة: الإصدار الجديد يخزّن كل ما يحتاجه قبل أن يتولّى، وملفات الإصدار القديم تُحذف في اللحظة نفسها.

- وإذا غاب يومًا ملفٌ وعده به الإصدار، صار التطبيق يقول ذلك في تشخيصه بدل أن يجلب نسخة إصدار آخر فوقه في صمت.

## v5.17.358 - The page fits the screen it is given

Date: 2026-12-27

- Turned on its side, the mushaf page now fits the screen it is given: it is as tall as the screen allows, centred, with paper at the sides, and it does not scroll. The words still fill the page and the type still scales with it.

- The suite that checks this had been red since 5.17.352 and nothing ever read it, because it was excluded by name. A check which runs and is never listened to is worse than no check. Both faults it held are fixed: the page now fits the height it is given rather than overflowing it, and the tap test aims at the paper the page actually draws instead of at a point fixed for a taller screen.

Arabic title: الصفحة تتّسع للشاشة التي تُعرض عليها

Arabic: - إذا أدرتَ الجهاز على جانبه، صارت صفحة المصحف بطول الشاشة المتاح، في الوسط، وورقٌ على الجانبين، ولا تمرير فيها. والكلمات ما زالت تملأ الصفحة، وحجم الخط يتغيّر معها.

- والاختبار الذي يفحص هذا ظلّ أحمر منذ 5.17.352 ولم يقرأه أحد، لأنه مستبعد بالاسم. والفحص الذي يعمل ولا يُصغى إليه أسوأ من لا فحص. وقد أُصلح الخطأان اللذان كان يحملهما: الصفحة الآن تتّسع للارتفاع المعطى لها بدل أن تفيض عنه، واختبار اللمس يصوّب على الورق الذي ترسمه الصفحة فعلًا، لا على نقطة ثابتة كُتبت لشاشة أطول.

## v5.17.357 - Two pages are the printed page itself

Date: 2026-12-27

- Pages 538 and 537 are now the printed Madinah page itself rather than a drawing of it: the Complex's own letterforms, its frame, its heading cartouches and its ayah medallions, at the printed measure. The words are still selectable and a tap still opens its word study, and every other page of the mushaf is unchanged.

Arabic title: صفحتان صارتا الصفحة المطبوعة نفسها

Arabic: الصفحتان ٥٣٨ و٥٣٧ صارتا الآن الصفحة المدنية المطبوعة نفسها لا رسمًا لها: حروف المجمع نفسها، وإطارها، وخرطوشتا العنوان، وأوسمة الآيات، على عرض السطر المطبوع. والكلمات ما زالت قابلة للتحديد، والنقر على الكلمة يفتح دراستها، وسائر صفحات المصحف لم تتغيّر.

Corrections carried by this change:

- The credit for the line division named the 1405H (V1) print. The page ships V2 1421H - its glyph fonts, its division and its plate - so the credit now names V2, and says why the old line was wrong.
- The re-pagination cost attached to the 1441 edition is withdrawn: on the pages measured, that edition has the same fifteen-line division as the 1421 print, so what differs is the setting and the ornaments, not the page breaks.
- The claim that the 1441 vector outlines would land on the plate without per-line fitting is withdrawn. Measured, they do not: the text block and the pitch do not match the plate and no single scale lands them on it.
- The selectable layer had still been built as per-word absolute boxes in the build, which lays each word out independently and copies a line with no spaces between its words. It is now normal flow, one block per line, a real space inside every word span, and the copy carries the words apart.

## v5.17.356 - The page breaks its lines where the printed page breaks them

Date: 2026-12-27

- On the pages where a line ended a word early, it now ends where the printed Madinah page ends it. From page 451 to the end of the book our line breaks sat one word behind the print, on a hundred and fifty-four pages; the words, the verses and the surah headings are unchanged, and what moved is only where a line stops.

Arabic title: الصفحة تقطع أسطرها حيث يقطعها المطبوع

Arabic: في الصفحات التي كان السطر فيها ينتهي قبل كلمة، ينتهي السطر الآن حيث ينتهي في صفحة المصحف المدني المطبوعة. كانت فواصل الأسطر في مئة وأربع وخمسين صفحة، من الصفحة ٤٥١ إلى آخر المصحف، تتأخّر عن المطبوع بكلمة؛ والكلمات والآيات وعناوين السور كما هي، ولم يتغيّر إلا موضع انتهاء السطر.

## v5.17.355 - The page is set a little larger

Date: 2026-12-27

- The type on the mushaf page is now about eight percent larger, which closes some of the space between the words. The lines keep the printed page's own breaks and the page keeps its shape.

Arabic title: الصفحة تُضبط أكبر قليلًا

Arabic: صار خط صفحة المصحف أكبر بنحو ثمانية بالمئة، وهو ما يقلّل بعض المسافة بين الكلمات. وتبقى الأسطر على فواصل الصفحة المطبوعة نفسها، وتبقى الصفحة على هيئتها.

## v5.17.354 - A shared verse is the mushaf's own text

Date: 2026-12-27

- Sharing or copying a verse now always sends the mushaf's own words, whatever the screen happens to be showing. A card could previously take its Arabic from what was on the page, so a surface that drew the verse differently could put its version into a share.

Arabic title: الآية المشتركة هي نصّ المصحف نفسه

Arabic: مشاركة الآية أو نسخها تُرسل الآن كلمات المصحف نفسها دائمًا، أيًّا كان ما تعرضه الشاشة. كان يمكن للبطاقة أن تأخذ نصّها العربي مما على الصفحة، فتُدرج نسخة السطح التي رسمتها على غيرها في المشاركة.

## v5.17.353 - The page keeps the print's shape, and the typeface is Scheherazade

Date: 2026-12-27

- In fullscreen the page is now drawn at the printed page's own shape and centred, instead of a frame stretched to the height of the screen, so the text fills its page and what is left of the screen is paper around a page. The mushaf's typeface is Scheherazade New, which sets closer to the print than Amiri did, with rounder letters and less space between the words. It also carries every mark the text uses, where the old face borrowed one from a fallback.

Arabic title: الصفحة تحتفظ بهيئة المطبوع، والخط شهرزاد الجديد

Arabic: تُرسم الصفحة في ملء الشاشة الآن بهيئة الصفحة المطبوعة نفسها وتُوسَّط، بدل إطار يُمَدّ إلى ارتفاع الشاشة، فيملأ النص صفحته ويبقى من الشاشة ورقٌ حول صفحة. وخط المصحف صار شهرزاد الجديد، وهو أقرب إلى المطبوع من أميري، بحروف أكثر استدارة ومسافة أقل بين الكلمات. ويحمل كل علامات النص، بينما كان الخط القديم يستعير إحداها من خط احتياطي.

## v5.17.352 - Manual zoom no longer pushes the page past its foot

Date: 2026-12-27

- Zooming the page by hand now keeps every line inside the page. In fullscreen the row height follows the page's own type, and at the top of the zoom slider that made fifteen rows taller than the column; the hand-zoom setting keeps the fixed row it had, so nothing runs past the foot.

Arabic title: التكبير اليدوي لا يدفع الصفحة إلى ما بعد أسفلها

Arabic: تكبير الصفحة يدويًا يُبقي كل سطر داخل الصفحة الآن. كان ارتفاع الصف يتبع خطّ الصفحة في ملء الشاشة، وفي أعلى شريط التكبير صار خمسة عشر صفًّا أطول من العمود؛ ووضع التكبير اليدوي يحتفظ بصفّه الثابت، فلا شيء يتجاوز أسفل الصفحة.

## v5.17.351 - The lines in fullscreen sit inside the page

Date: 2026-12-27

- In fullscreen each line is now set from the width of the printed line rather than grown until the column filled the screen, and each row is as tall as its own type. On a phone the lines ran past the edge of the page with their ends cut off, and a row's marks sat on the letters of the row below. They now sit inside the page, and the foot of the page is left as paper.

Arabic title: الأسطر في ملء الشاشة صارت داخل الصفحة

Arabic: في ملء الشاشة يُضبط كل سطر على عرض سطر المطبوع بدل أن يُكبَّر حتى يملأ الشاشة، ويأخذ كل صفٍّ ارتفاعه من خطّه. كان السطر في الهاتف يتجاوز حدّ الصفحة فيُقطع آخره، وتقع علامات الصف على حروف الصف الذي تحته. وصارت الأسطر الآن داخل الصفحة، وأسفلها ورقٌ أبيض كما هو.

## v5.17.350 - Every mark the page carries is drawn where the print sets it

Date: 2026-12-26

- The reader was dropping every waqf, hizb and sajdah mark that fell at a line break or before a verse's first word, and one ayah was not drawn at all: As-Saffat 130, on page 451. That was 708 places across the 604 pages, four of them the words of that ayah. Both are fixed, and every mark the print sets now appears where it sets it.

Arabic title: كل علامة تحملها الصفحة تُرسم حيث يضعها المطبوع

Arabic: كان القارئ يُسقط ٧٠٨ مواضع من الصفحة. ٧٠٤ منها علامات: ٥٠٥ تقع عند انتقال السطر، و١٩٩ قبل أول كلمة في الآية، وهي علامات ربع الحزب، وفي العلامات كلها ١٥ سجدة. والأربعة الباقية كانت كلمات آية الصافات ١٣٠ في صفحة ٤٥١، لم تُرسم أصلًا. وقد صُحّح الأمر كله، فصار كل ما يضعه المطبوع يظهر حيث يضعه.

## v5.17.349 - The printed marks inside a line stay on the page

Date: 2026-12-26

- Waqf and pause marks that fall inside a line now appear where the print sets them. The marks at a line break, and the words of As-Saffat 130 on page 451, still fell out: 5.17.350 counted 708 dropped places across the 604 pages and fixed them.

Arabic title: علامات الوقف داخل السطر تبقى على الصفحة

Arabic: علامات الوقف والتعليق التي تقع داخل السطر تظهر الآن حيث يضعها المطبوع. أما العلامات التي تقع عند انتقال السطر، وكلمات الآية ١٣٠ من سورة الصافات في الصفحة ٤٥١، فظلّت تسقط: عدّها ٥.١٧.٣٥٠ في ٧٠٨ مواضع عبر ٦٠٤ صفحات وأصلحها.

## v5.17.348 - The saved mushaf opens with its text

Date: 2026-12-26

- The mushaf you saved for offline use now opens with its text on the page.

Arabic title: المصحف المحفوظ يفتح بنصّه

Arabic: المصحف الذي حفظته للاستخدام دون إنترنت يفتح الآن بنصّه على الصفحة.

## v5.17.347 - The page keeps its text offline

Date: 2026-12-26

- The Mushaf page now opens with its text after a first visit online. A file the page needs to place a verse's words on a printed line was never stored for offline use, so opening the mushaf once online and again without a connection gave you a page with no text on it. Nothing you see moves: page 604 before and after this release is the same image, pixel for pixel.

Arabic title: الصفحة تحتفظ بنصها دون اتصال

Arabic: صفحة المصحف تفتح الآن بنصها بعد أول زيارة متصلة. كان ملف يحتاجه المصحف ليعرف موضع كلمات الآية في السطر المطبوع غير محفوظ للعمل دون اتصال، فكان فتح المصحف مرة متصلًا ثم فتحه دون اتصال يعطيك صفحة بلا نص. ولا شيء مما تراه يتحرك: الصفحة ٦٠٤ قبل هذا الإصدار وبعده صورة واحدة.

## v5.17.346 - The Mushaf page is the printed page

Date: 2026-12-26

- The Mushaf page now draws the printed Madinah page itself: the same fifteen lines, each ending where the print's line ends, at the print's own measure, inside a border drawn to match it. Your saved place follows the ayah you were reading rather than the page number it used to sit on.

Arabic title: صفحة المصحف هي الصفحة المطبوعة

Arabic: صفحة المصحف ترسم الآن صفحة مصحف المدينة المطبوع نفسها: الأسطر الخمسة عشر ذاتها، وينتهي كل سطر حيث ينتهي سطر المطبوع، على نفس عرض النص، داخل إطار مرسوم على غراره. وموضعك المحفوظ يتبع الآية التي كنت تقرأها لا رقم الصفحة.

## v5.17.345 - The Mushaf page breaks where the print breaks

Date: 2026-12-26

- Every Mushaf page now holds exactly the ayahs the printed Madinah mushaf holds on that page, and the place you saved follows the ayah you were reading rather than the page number that used to carry it.

Arabic title: صفحات المصحف كالمطبوع

Arabic: كل صفحة في المصحف تحمل الآن الآيات التي تحملها صفحة مصحف المدينة المطبوع نفسها، وموضعك المحفوظ يتبع الآية التي كنت تقرأها لا رقم الصفحة التي كانت تحملها.

## v5.17.344 - The Scheherazade New face is now the full release

Date: 2026-12-26

- Nothing you see moves, and the Scheherazade New face you can choose for the Qur'an page is now the complete upstream file, as its licence requires.

Arabic title: خط Scheherazade New صار النسخة الكاملة

Arabic: لا شيء مما تراه يتحرك، وخطُّ Scheherazade New الذي يمكنك اختياره لصفحة المصحف صار الآن الملف الأصلي كاملًا، كما تقتضي رخصته.

## v5.17.343 - A tap on the page now shows the page

Date: 2026-12-26

- Tap an ayah and the detail now shows that page's own text, the bismillah comes from the page, the dua count is counted from the app rather than typed so it no longer says 41, and the last ten nights and the six days of Shawwal have a card while they run. Before, the tap showed the same ayah spelled a different way: on page 416 the page printed the dotless final letter and the tap showed the dotted one, and an image shared from a page carried that other spelling too. The card stays up until the last day, says when it is closing, and opens the Ramadan companion or the voluntary-fasting panel directly.

Arabic title: النقر على الصفحة يعرض نصّها

Arabic: انقر آيةً فتأتي التفاصيل بنصّ تلك الصفحة نفسها حرفًا بحرف، والبسملة تأتي من الصفحة، وعدد أقسام الأدعية في شاشة «عن التطبيق» يُحصى ممّا يحمله التطبيق لا يُكتب بيد فلم يعد يعرض ٤١، وللعشر الأواخر وست من شوال بطاقة أثناء جريانهما لا قبلهما فقط. كان قبل ذلك يعرض الآية نفسها برسم آخر، ففي الصفحة ٤١٦ طُبع الحرف الأخير بلا نقطة بينما عرض النقر الحرف المنقوط، والصورة المشتركة من الصفحة كانت تحمل ذلك الرسم الآخر أيضًا. وتبقى البطاقة حتى آخر يوم، وتقول إنها تُطوى، وتفتح رفيق رمضان أو لوحة الصيام التطوعي مباشرة.

## v5.17.342 - The library is smaller, and every card says where it came from

Date: 2026-12-25

- The library is smaller tonight, and every card left in it says where it came from. What left was what no source could be shown for, what remains names the narration it came from, and seventeen supplications joined it with their citations.

Arabic title: المكتبة أصغر، وكل بطاقة تُنسب إلى مصدرها

Arabic: صارت المكتبة أصغر، وكل بطاقة فيها تُنسب إلى مصدرها: ما خرج منها هو ما لم يُوجد له مصدر، وما بقي يذكر الرواية التي جاء منها، وانضم إليها سبعة عشر دعاءً بإحالاتها. وصارت البطاقات التي لا ترجمة لها تقول «بالعربية فقط» بدل أن تعتذر، وصار لسبع بطاقات ترجمة منشورة باسم مصدرها.

## v5.17.341 - The tafsir panel fills, and the Arabic citation names its surah

Date: 2026-12-25

- The tafsir panel under an ayah fills, and a source opens where you tapped it. In Arabic, a Qur'an citation now names the surah beside the verse number, so the passage the English names is the one you can turn to.

Arabic title: لوحة التفسير تُملأ، والإحالة العربية تذكر السورة

Arabic: صارت لوحة التفسير تحت الآية تُملأ، وصار النقر على مصدر داخلها يملأ اللوحة التي أمامك بدل أن ينقلك إلى شاشة الدراسة. وفي العربية صارت الإحالة تذكر السورة مع رقم الآية، فتجِد الآية التي يسمّيها النص الإنجليزي.

## v5.17.340 - The quiz count sits on one line and the background reaches the edge

Date: 2026-12-25

- The quiz score stays on one line and the background reaches the edge of the screen. The badge beside the correct count no longer breaks in two, and the empty strip down the right side at desktop widths is gone, while narrow screens look as they did.

Arabic title: عدّاد الاختبار في سطر واحد، والخلفية تبلغ حافة الشاشة

Arabic: كان عدّاد الإجابات الصحيحة في الاختبار ينكسر إلى سطرين فتقع أيقونته فوق الرقم، وصار في سطر واحد. وكانت الخلفية تتوقف قبل حافة الشاشة على الشاشات العريضة فتترك شريطًا فارغًا في الجانب، وصارت تبلغ الحافة، ولم تتغيّر الشاشة الضيقة.

## v5.17.339 - 314 cards, and the du'as that quote a verse now match the mushaf

Date: 2026-12-25

- Several du'a cards were showing only part of a verse, or a word it does not have. They now match the mushaf. One verse, the one asking for good in this life and the next, is filed under eight topics, which is how the app reaches it from each topic. Nine cards that were showing a bare grade where a citation belongs now show nothing rather than a word. Settings sheets no longer ask you to discard a change you just made with a slider.

Arabic title: الأدعية التي تقتبس آية أصبحت مطابقة للمصحف

Arabic: الأدعية التي تقتبس آية أصبحت مطابقة للمصحف. عدة بطاقات كانت تعرض جزءًا من الآية أو كلمة ليست فيها، وقد صارت الآن مطابقة. وآية واحدة، وهي التي تسأل خير الدنيا والآخرة، مكرّرة تحت ثمانية أبواب، وهكذا يصل إليها القارئ من كل باب. وتسع بطاقات كانت تعرض درجة الحديث في موضع التخريج صارت لا تعرض شيئًا بدل كلمة. ولم تعد صفحات الإعدادات تسألك إن كنت تريد تجاهل تغيير أضفته للتو بمنزلق.

## v5.17.338 - The editor's discard guard covers every form in the app

Date: 2026-12-25

- The editor's discard guard now covers every form in the app. A tap on the backdrop, a Cancel or an Escape asks before it throws away what you typed, and a save that fails keeps your words on screen.

Arabic title: كل لوحة في التطبيق تسأل قبل تجاهل ما كتبته

Arabic: لم تعد لوحة في التطبيق تتجاهل ما كتبته دون أن تسأل. فإذا نقرت خارج اللوحة، أو على «إلغاء»، أو على مفتاح Esc، سألك التطبيق قبل أن يضيع ما كتبته؛ والحفظ الذي يفشل يبقي كلماتك على الشاشة.

## v5.17.337 - The journal shows a date, not a week number

Date: 2026-12-25

- The reflection panel shows the week’s dates, not the code "2026-W52". Each saved reflection shows the day it was written. The heading beside it already said this week’s reflection, so the code added nothing.

Arabic title: اليوميات تعرض تاريخًا لا رقم أسبوع

Arabic: كانت لوحة الخاطرة تكتب أسبوعها رمزًا إلى جانب عنوان يقول أصلًا إنها خاطرة هذا الأسبوع، فلم يكن الرمز يزيد القارئ شيئًا، وكانت كل خاطرة محفوظة تعرض الرمز نفسه بدل التاريخ. صارت اللوحة تعرض تاريخ الأسبوع «٢١–٢٧ ديسمبر»، وصارت كل خاطرة تعرض اليوم الذي كُتبت فيه «الجمعة، ٢٥ ديسمبر».

## v5.17.336 - A verse you bookmarked comes back into view when the page changes

Date: 2026-12-24

- A verse you bookmarked comes back into view when the page changes. The reveal that keeps a deep-linked verse on screen proved it had failed by reading the page's position twice, 200ms apart, and finding it identical. Under load a smooth scroll has not started moving in 200ms, so a page that had not begun to move was read as a page that would not, and the reveal stopped with the verse still below the fold. It now tells the two apart: a page that moved and came back is a refusal, a page that never moved gets the same scroll again without the animation, and only an instant scroll that leaves the position identical ends it. `tests/e2e/mushaf-reveal-contract.spec.js` holds the starved state permanently rather than waiting for a slow machine: smooth scrolls are accepted and never move the page, instant scrolls go through, and it reddens on 5.17.335 with two smooth calls, no instant call, and the verse at 738 in a 720 viewport.

Arabic title: الآية المعلَّمة تعود إلى الشاشة

Arabic: تعود الآية المعلَّمة إلى الشاشة حين تتغيّر الصفحة.

## v5.17.335 - A mis-aimed tap keeps what you typed

Date: 2026-12-24

- A tap that lands just outside a sheet no longer throws away what you typed. It stays open now, on the item, category and library editors. In the other direction, a gesture the browser cancelled could leave a sheet that would not close; it closes again.

Arabic title: نقرة خرجت قليلًا عن موضعها تحفظ ما كتبته

Arabic: كانت النقرة التي تبدأ في حقل وتنتهي قليلًا خارج اللوحة قد تُغلقها فيضيع ما كتبته، في محرّري العنصر والتصنيف والمكتبة. وصارت اللوحة تبقى مفتوحة. وفي المقابل، كان إيماء يلغيه المتصفح قد يترك لوحة لا تُغلق؛ وصارت تُغلق.

## v5.17.334 - A tap on Save no longer loses what you typed

Date: 2026-12-24

- Tapping Save could close the sheet without keeping what you typed. It saves now, and if it cannot it says so and keeps what you typed. A tap straight after closing a sheet works again, and the offline verse packs name their surahs.

Arabic title: النقر على «حفظ» لم يعد يضيع ما كتبته

Arabic: كان النقر على «حفظ» يُغلق اللوحة دون أن يحفظ ما كتبته. وصار يحفظ، وإن لم يستطع قال ذلك وأبقى ما كتبته. وصارت النقرة بعد إغلاق اللوحة تصل، وصارت حزم الآيات دون اتصال تعرض أسماء السور.

## v5.17.333 - Names on the audio grid, and a bigger nav label

Date: 2026-12-24

- Opening More while a surah was playing could move the page and shut the sheet you had just opened; the page now stays put while the sheet is open, and a few controls on the Offline library and Home screens are readable and tappable again. The audio grid listed surahs by number alone. It names them now, and the nav labels are bigger, though they stop at 12px because seven of them will not fit a phone bar any larger.

Arabic title: أسماء السور على شبكة الصوتيات، وعناوين تنقّل أكبر

Arabic: كان فتح «المزيد» وسورة تُتلى قد ينقل الصفحة ويغلق اللوحة التي فتحتها للتو؛ وصارت تبقى مفتوحة والصفحة تبقى مكانها حتى تغلقها، وصارت عناصر تحكم في شاشتي المكتبة دون اتصال والرئيسية مقروءة وقابلة للنقر مرة أخرى. كانت شبكة الصوتيات تعرض السور بأرقام وحدها. صارت تعرض أسماءها، وصارت عناوين قائمة التنقل أكبر، لكنها تقف عند ١٢ بكسل لأن سبعة منها لا تتّسع في شريط الهاتف لو كبرت أكثر.

## v5.17.332 - The audio list shows surah names

Date: 2026-12-24

- The audio list named the surahs by number instead of by name. It was a column of numbers with nothing to choose between, and it shows the names now.

Arabic title: صفحة القراء والصوتيات تعرض أسماء السور

Arabic: كانت صفحة القراء والصوتيات تسمّي السور بأرقام بدلًا من أسمائها. كانت عمودًا من الأرقام لا شيء تختار به بينها، وصارت تعرض الأسماء الآن.

## v5.17.331 - Search and copy now give you what the screen shows

Date: 2026-12-24

- Arabic search was missing words and copy was sending text the card never showed. Both follow the screen now: search matches what you type and marks it, and copy takes what is on the card and nothing else.

Arabic title: البحث والنسخ يعطيانك ما تعرضه الشاشة الآن

Arabic: كان البحث بالعربية يفوّت كلمات، وكان النسخ يرسل نصًا لم تعرضه البطاقة. وكلاهما يتبع الشاشة الآن: البحث يطابق ما تكتبه ويُبرزه، والنسخ يأخذ ما على البطاقة ولا شيئًا آخر.

## v5.17.330 - The Umm al-Qura method now says which calendar its Ramadan rule follows

Date: 2026-12-23

- The Umm al-Qura method's Ramadan interval follows the app's own calendar. That was already true, and the method note now says so, because on the day that calendar and the printed Umm al-Qura calendar disagree Isha can be about half an hour out.

Arabic title: طريقة أم القرى تقول الآن أي تقويم تتبعه في رمضان

Arabic: مدة الـ١٢٠ دقيقة في طريقة أم القرى تتبع تقويم التطبيق الحسابي. كان ذلك صحيحًا من قبل، وملاحظة الطريقة تقوله الآن، لأن العشاء في اليوم الذي يفترق فيه عن تقويم أم القرى المطبوع قد تختلف بنحو نصف ساعة.

## v5.17.329 - Search marks the word you searched for

Date: 2026-12-23

- Arabic search matched the word and marked nothing. The word is marked now, on the page as it is written, even though the text carries vowel marks and you typed none. The translation line also starts at the match instead of at the beginning.

Arabic title: البحث يُبرز الكلمة التي بحثت عنها

Arabic: كان البحث بالعربية يجد الكلمة ولا يُبرز شيئًا. صار يُبرزها الآن على الصفحة كما هي مكتوبة، وإن كان النص يحمل حركات ولم تكتبها. وصار سطر الترجمة يبدأ من موضع الكلمة بدلًا من أول النص.

## v5.17.328 - Updates now actually arrive

Date: 2026-12-23

- The app had been keeping its old copies of itself on your device, so after an update the screen in front of you could still be the previous version's while the list of changes said otherwise. It keeps one copy now and clears the rest, so what that list promises is what you get.

Arabic title: التحديثات تصل الآن فعلًا

Arabic: كان التطبيق يحتفظ على جهازك بنسخ قديمة من نفسه، فبعد التحديث قد تبقى الشاشة التي أمامك من الإصدار السابق، بينما تقول ملاحظات الإصدار غير ذلك. صار يحتفظ بنسخة واحدة ويُزيل البقية، فما تعد به تلك الملاحظات هو ما تحصل عليه.

## v5.17.327 - One heading on the library page, and Arabic titles in the release list

Date: 2026-12-23

- The library page repeated its own subtitle under a second heading; it now has one heading and one sentence. And the release list in Arabic was showing dates with no titles — it has them now.

Arabic title: عنوان واحد في صفحة الأذكار، وعناوين عربية في ملاحظات الإصدار

Arabic: كانت صفحة الأذكار تكرّر الجملة نفسها تحت عنوان ثانٍ، وصارت بعنوان واحد وجملة واحدة. وكانت ملاحظات الإصدار بالعربية تعرض تواريخ بلا عناوين، وصارت تعرضها.

## v5.17.326 - The zakat page no longer guesses the nisab

Date: 2026-12-23

- Until you enter a gold or silver price, the nisab said zero. It now says it can't be worked out yet, and the progress bar agrees.

Arabic title: حاسبة الزكاة لم تعد تخمّن النصاب
Arabic: قبل أن تُدخل سعر الذهب أو الفضة، كان النصاب يقول صفرًا. صار يقول إنه لم يُحسب بعد، ويقول شريط التقدّم الشيء نفسه.

## v5.17.325 - The hadith you opened stays on screen

Date: 2026-12-22

- A hadith you opened could slide off screen if the page kept loading around it. It now stays in view until you scroll yourself — and if it can't, the app says so and marks it for you.

Arabic title: الحديث الذي تفتحه يبقى على الشاشة
Arabic: كان الحديث الذي تفتحه قد ينزلق خارج الشاشة إذا واصلت الصفحة التحميل حوله. صار يبقى أمامك حتى تمرّر بنفسك، وإن تعذّر، أخبرك التطبيق ويبقى الحديث محدَّدًا لك.

## v5.17.324 - The notice goes when you find the verse

Date: 2026-12-22

- If the app couldn't bring your verse into view, it said so and left it marked. The notice now disappears once you have scrolled to it.

Arabic title: يختفي السطر حين تصل إلى الآية
Arabic: إذا لم يتمكّن التطبيق من إظهار آيتك، أخبرك بذلك وأبقاها محدَّدة. وصار هذا السطر يختفي أول مرة تظهر فيها الآية على الشاشة.

## v5.17.323 - The verse stays on screen

Date: 2026-12-22

- A verse you opened could slide off screen if the page kept loading around it. It now stays in view until you scroll yourself — and if it can't, the app says so and marks the verse for you.

Arabic title: الآية تبقى على الشاشة
Arabic: كانت الآية التي تفتحها قد تنزلق خارج الشاشة إذا واصلت الصفحة التحميل حولها. صارت تبقى أمامك حتى تمرّر بنفسك، وإن تعذّر، أخبرك التطبيق وتبقى الآية محدَّدة لك.

## v5.17.322 - Moonsighting times are now the real method

Date: 2026-12-21

- The Moonsighting Committee method was an approximation of the published rule. It now follows the rule itself, so at high latitudes the times change by up to an hour at midsummer and midwinter, and they now match the authority's own timetable. What the rule is, from moonsighting.com/how-we.html: Fajr and Isha are each computed twice, once at 18° and once from a latitude- and season-dependent value, and the later Fajr and the earlier Isha win. Between 55° and 60° the comparison partner is one seventh of the night; above 60° the same comparison holds, which is what the authority's own table shows at 62° and 65° in June. Maghrib is sunset plus three minutes and Dhuhr is transit plus five.

Arabic title: مواقيت لجنة رؤية الهلال صارت بالطريقة نفسها
Arabic: كانت طريقة لجنة رؤية الهلال تقريبًا للقاعدة المنشورة، وصارت تتبع القاعدة نفسها، فتتغيّر المواقيت في العروض العالية بما يصل إلى ساعة في منتصف الصيف ومنتصف الشتاء، وتطابق الآن جدول الجهة نفسها.

- Where the numbers came from, because it is two different kinds of source: the RULE and the three latitude bands are the authority's, stated in how-we.html; the seasonal coefficients are adhan-js's, because the authority publishes no table and describes the term only as "a function of latitude and seasons". They are not a guess at it - they reproduce the authority's own timetable at fourteen points across five latitudes and all three shafaq variants, to within a minute, and they hit the two observations the authority does publish: 75 minutes at the equator in every season, and Blackburn's Subh-Sadiq at 94 to 122 minutes.

- Isha's shafaq is now a parameter with General as the default, and Abyad and Ahmer are implemented and asserted against the authority. Only General is exposed to a reader; a picker is its own row.

- The other six methods are unchanged, and a test says so rather than the diff: 72 cases - six methods, six places, two solstices - captured from the tree before this change and asserted exactly. That is the assertion that would have caught the Umm al-Qura inversion, and it exists now.

## v5.17.321 - The verse still comes back

Date: 2026-12-21

- Sometimes the app stopped looking for your verse before it was on screen. It now keeps going until the verse is there, or until you start scrolling yourself. What it was: the watch ends on a "provable refusal" - a re-scroll that moved neither the page nor the target. The evidence for that refusal was the geometry captured when the previous re-scroll was issued, and it was never cleared, so a later re-render that put the page back at the top reproduced that geometry exactly and the watch read "nothing moved" from a re-scroll that had moved perfectly well. Arrival clears it now: a refusal is a fact about one attempt, and an attempt that worked is not evidence about the next one.

Arabic title: الآية ما زالت تصل إلى الشاشة
Arabic: كان التطبيق أحيانًا يتوقف عن البحث عن آيتك قبل أن تصل إلى الشاشة. صار يواصل حتى تكون الآية هناك، أو حتى تبدأ بالتمرير بنفسك.

- Measured at 844x390 with the app's own probe, three runs of three perturbations to the same geometry: before the fix every run ended with the verse at top 506 and no scroll issued for 6.1 seconds; after it, three of three recovered from all three, in 421/410/415ms for the first and 105-108ms for the rest.

- The gate found it rather than a reader: run 50757146362 on 8c0e2e24, the evidence matrix, phone-landscape only. The same spec passed on the same app bytes fifty minutes earlier, which was not evidence of a flake - it was evidence that the window was narrow. The particular ordering inside that run is inferred from the mechanism; the mechanism itself is reproduced.

## v5.17.320 - Isha corrected on the Umm al-Qura method

Date: 2026-12-21

- Isha was half an hour late for most of the year and half an hour early in Ramadan; it is now 90 minutes after Maghrib, and 120 in Ramadan. The residual, in one sentence: on the two nights a year where this app's own calendar and the announced Umm al-Qura calendar disagree, Isha can still be half an hour out, and the Ramadan panels share that uncertainty. The announced table is not in this build, because which calendar this app follows is the owner's decision and not a code change.

Arabic title: تصحيح العشاء في طريقة أم القرى
Arabic: كان وقت العشاء يتأخر نصف ساعة في معظم السنة، ويتقدّم نصف ساعة في رمضان، على طريقة أم القرى. كان الفاصلان مقلوبين، وصارا ٩٠ دقيقة بعد المغرب، و١٢٠ في رمضان.

- The four records that agreed with the wrong rule, kept here so a later reader can see how it lasted: the v4.3 release note called it official, the comment beside the constant defended it, the data file repeated it, and the one test that exercises the Ramadan branch asserted the inversion. None of the four traced to a source.

- The gate that looked like it checked them: the data-versus-domain test compares Fajr and Isha angles, and Umm al-Qura's Isha is a number of minutes after Maghrib rather than an angle, so the pair is null on both sides and was never compared.

- And the line that makes the new fixture worth more than the old gate: nothing in this repository had ever been compared to an outside table. The interval is now asserted against a published Makkah timetable on a date outside Ramadan and a date inside it, with both sources named and read, because an interval the app computes can only ever agree with the app.

- The explainer under the prayer times printed the interval as a Latin numeral and a Latin unit on an Arabic page, straight from the constant. It reads in the reader's own numerals now, from the same unit key the home screen uses, with the plus sign kept as notation.

## v5.17.319 - The verse you tapped stays in view

Date: 2026-12-21

- Opening a verse in the mushaf no longer gives up on a slow phone. It waits until the verse is on screen and the page has settled, and it stops as soon as you start scrolling yourself.

Arabic: لم يعد فتح آية في المصحف يستسلم على هاتف بطيء. كان التطبيق ينتظرها زمنًا محدودًا، ويحاول عددًا محدودًا من المرات، ثم يتوقف، فيبقى القارئ في أعلى الصفحة والآية محدَّدة في مكان ما تحته، ولا شيء يقول له إنها هناك. صار ينتظر حتى تكون الآية على الشاشة وتستقرّ الصفحة، ويتوقف في اللحظة التي يبدأ فيها القارئ بالتمرير بنفسه، لأن تصحيح من بدأ يقرأ أسوأ من الخطأ الذي كان يحاول منعه.

## v5.17.318 - Times read in Arabic too

Date: 2026-12-20

- Prayer times now read in Arabic digits. So do the prayer log, the Qur'an and hadith pages, the qibla bearing and distance, the zakat rate and the playback speed.

Arabic: صارت مواقيت الصلاة تُقرأ بالأرقام العربية، وكذلك سجلّ الصلاة وصفحتَي القرآن والأحاديث. وصارت القياسات الصغيرة عربية أيضًا: اتجاه القبلة والمسافة إلى الكعبة، ونسبة الزكاة، وسرعة التشغيل.

## v5.17.317 - Labels arrive with the page

Date: 2026-12-20

- Screen-reader labels on the import buttons now arrive with the page, in your language. On an Arabic page, a screen reader used to say "Import Backup" for up to two seconds.

Arabic: من يستخدم قارئ الشاشة على صفحة عربية كان يسمع «Import Backup» بالإنجليزية عند أزرار الاستيراد الثلاثة، ثم يسمع التسمية نفسها بالعربية بعد نحو ثانيتين. صارت التسميات تصل مع الصفحة نفسها وبلغتها، لأنها تُضبط في النداء نفسه الذي يضبط لغة الصفحة واتجاهها. والعربية كانت موجودة صحيحة طوال الوقت، لكنها كانت تصل متأخرة.

## v5.17.316 - The calendar reads in Arabic

Date: 2026-12-20

- The calendar's Hijri dates and day numbers now use Arabic digits. Release dates on About are written out instead of as 2026-12-20.

Arabic: صارت أرقام التقويم عربية كلها: رأس التاريخ الهجري، وسطر الشهر تحته، والتاريخ الهجري في نافذة اليوم، وصفي الشبكة، أيام الميلادي والأيام الهجرية تحتها. فبعد أن كان أعلى الشاشة يقرأ بالأرقام العربية وما تحته باللاتينية، صارت الشاشة تُقرأ بأرقام عربية من أعلاها إلى أسفلها. وصارت تواريخ الإصدارات في «حول التطبيق» تُكتب بالحروف: «٥ ديسمبر ٢٠٢٦» بدل 2026-12-20.

## v5.17.315 - Dates read in Arabic

Date: 2026-12-20

- Dates in the Arabic interface now use Arabic digits. The Hijri year ends in هـ instead of AH, and the numbers on your review cards read in Arabic too.
  Arabic: صارت التواريخ في الواجهة العربية تُقرأ بالأرقام العربية، مثل «الأحد، ٢٠ ديسمبر ٢٠٢٦»، وأسماء الأيام والشهور كما هي. وصارت السنة الهجرية تنتهي بـ«هـ» بدل «AH»، في التقويم وفي رمضان. وصارت أرقام بطاقات مراجعتك في الإحصائيات عربية أيضًا: التتابعات والأرقام التي تحتها، بعد أن كان القارئ يرى تاريخًا بالأرقام العربية وأرقامًا لاتينية إلى جانبه على الشاشة نفسها.

## v5.17.314 - One card instead of six blank times

Date: 2026-12-20

- New readers now get one card asking for location instead of six blank prayer times. The measurements panel on Statistics is a closed row. And if getting your location times out, you're no longer told you blocked it.
  Arabic: قبل أن يعرف التطبيق موقعك، كانت الرئيسية تعرض ست بطاقات للمواقيت، في كل بطاقة اسم الصلاة وتحته شرطة مكان الوقت. صارت بطاقة واحدة تقول إن المواقيت تحتاج موقعك، وإن الموقع لا يغادر جهازك، وتعرض طريقين: استخدام موقعي أو اختيار مدينة؛ فإذا عُرف الموقع حلت المواقيت الست مكانها. وصار لوح «قياس فجوة المتابعة» في الإحصائيات صفًّا مغلقًا باسم «قياسات الجهاز» يقول إن قياساته لا تُرفع، ولا تظهر أرقامه إلا إذا شغّلت التسجيل وفتحته. وإن تأخّر تحديد الموقع، لم يعد يقول إنك منعت الإذن، بل يقول إنه لم يستطع تحديده ويعرض المحاولة مرة أخرى أو اختيار مدينة.

## v5.17.313 - Numbers read in Arabic

Date: 2026-12-19

- The app's own numbers now read in Arabic digits: counts, totals, progress. Two places that were showing internal ids where names belong now show names.
  Arabic: الأرقام التي يكتبها التطبيق بنفسه صارت تُقرأ بالأرقام العربية بدل اللاتينية: العدّ والإجماليات والتقدّم. وموضعان كانا يعرضان رموزًا داخلية مكان الأسماء صارا يعرضان الأسماء.

## v5.17.312 - Every hadith card in both languages

Date: 2026-12-19

- Four hadiths in Tirmidhi and Ibn Majah were showing only their English. They now read in Arabic too, so no hadith card in the app is left in one language.
  Arabic: أربعة أحاديث في الترمذي وابن ماجه كانت تظهر بالإنجليزية وحدها. وقد صارت تُقرأ بالعربية أيضًا، فلم تبقَ بطاقة حديث في التطبيق بلغة واحدة.

## v5.17.311 - Large text fits the screen

Date: 2026-12-19

- At the largest text size, labels now wrap instead of running off the screen. Buttons and chips hold their text at double size, and a label that used to be cut short now gets its second line.
  Arabic: عند أكبر حجم للخط صارت التسميات تنزل إلى سطر ثانٍ بدل أن تخرج عن حدّ الشاشة. وتحتفظ الأزرار والشرائح بنصّها عند ضعف الحجم، والتسمية التي كانت تُقصّ تأخذ الآن سطرها الثاني.

## v5.17.310 - Bukhari's hadiths in the right chapters

Date: 2026-12-18

- Bukhari's hadiths now sit in the chapters they belong to. The 306 that were collected under Introduction by mistake have moved to their real chapters, and every hadith keeps its number so saved links still open the same text.
  Arabic: صارت أحاديث البخاري تُعرض في الأبواب التي تنتمي إليها. وقد انتقلت الأحاديث التي جُمعت تحت المقدمة خطأً، وعددها ٣٠٦، إلى أبوابها الحقيقية، ويحتفظ كل حديث برقمه فتبقى الروابط المحفوظة تفتح النص نفسه.

Also in this release, and deliberately not in the note above: the mobile navigation drawer
takes its own taps. While it is open the page behind it takes no pointer events, so a tap that
arrives as the sheet moves lands on the drawer instead of the page or the backdrop. Found by the
four-viewport leg, which timed out twice clicking a drawer link that the home prayer ribbon's
placeholder intercepted — the ribbon paints `—:—` before prayer times resolve, so that window
opens on every cold start, on a device as much as in a test. A note says what a reader gets; this
paragraph says what the gate found.

## v5.17.309 - Hadith chapters in Arabic

Date: 2026-12-18

- Hadith chapters now read in Arabic: contents list, reader cards, search, ayah-study. Bukhari's Introduction is the exception: it is not a chapter and it is being repaired next.
  Arabic: صارت أسماء أبواب الحديث تُقرأ بالعربية في الفهرس، وبطاقات القارئ، ونتائج البحث بين الكتب، وتبويب الحديث في دراسة الآية. ويبقى عنوان واحد بالإنجليزية، هو مقدمة صحيح البخاري، لأنه ليس بابًا في الحقيقة بل أثر من الاستخراج يجمع أحاديث تنتمي إلى أبواب أخرى، ويُصلَح في الإصدار التالي.

## v5.17.308 - Hadith sources in Arabic

Date: 2026-12-18

- The source line under a hadith now reads in Arabic as well as English. Eight works that only had an English name are named in both, and the entries that were editorial notes rather than sources are no longer shown as sources in either language. A library imported from the old format now gets its section names in Arabic too, instead of an English placeholder.
  Arabic: صار سطر المصدر تحت الحديث يُقرأ بالعربية كما بالإنجليزية. وثمانية أعمال كان اسمها بالإنجليزية فقط تُسمّى الآن باللغتين، ولم تعد المدخلات التي كانت ملاحظات تحريرية لا مصادر تُعرض كمصادر في أي من اللغتين. والمكتبة المستوردة من الصيغة القديمة صارت أسماء أقسامها بالعربية أيضًا بدلًا من نص إنجليزي مؤقت.

## v5.17.307 - Counts agree with their number

Date: 2026-12-18

- English now reads "1 page" rather than "1 pages", and Arabic no longer repeats the noun after a count.
  Arabic: في الواجهة الإنجليزية صار العدد واحد يُقرأ "1 page" لا "1 pages"، ولم يعد الاسم يتكرر بعد العدد في العربية.

## v5.17.306 - The two Forty Hadith books read in Arabic

Date: 2026-12-18

- In the Arabic interface, the Forty Hadith of an-Nawawi and the Forty Hadith Qudsi now show their Arabic names.
  Arabic: في الواجهة العربية تظهر الأربعون النووية والأربعون القدسية باسميهما العربيين.

## v5.17.305 - The gift list filter always applies

Date: 2026-12-18

- Filtering the gift list now always takes effect, instead of sometimes leaving the full list showing.
  Arabic: تصفية الصدقات تعمل الآن دائمًا، ولم تعد تُبقي القائمة كاملة ظاهرة.

## v5.17.303 - Hadith contents and Kids in Arabic digits

Date: 2026-12-18

- The hadith contents list and the Kids screen now write their counts in Arabic digits.
  Arabic: أعداد فهرس الحديث وشاشة قرآن الأطفال تُكتب الآن بالأرقام ٠١٢٣٤٥٦٧٨٩.

## v5.17.302 - Khatma progress in Arabic digits

Date: 2026-12-18

- The Khatma progress line now writes its numbers in Arabic digits.
  Arabic: صارت أعداد سطر تقدم الختمة تُكتب بالأرقام ٠١٢٣٤٥٦٧٨٩.

## v5.17.301 - Counts in Arabic now read correctly

- In the Arabic interface, counts use Arabic digits and are worded for the number they count, whether that is one, two, a few or many.
  Arabic: في الواجهة العربية أصبحت الأعداد تُكتب بالأرقام ٠١٢٣٤٥٦٧٨٩، وتأتي الكلمة بعدها مطابقة للعدد الذي تعده.
  Date: 2026-12-18

## v5.17.300 - Search stays open while the app loads

- If you open search while the app is still loading, it no longer disappears when loading finishes.
  Arabic: إذا فتحت البحث قبل أن يكتمل بدء التطبيق، لم يعد يختفي بعده.
  Date: 2026-12-18

## v5.17.299 - Sizes in Arabic now read in Arabic digits

- In the Arabic interface, sizes use Arabic digits and Arabic unit names, and a book shows the same size when you download it and when you free the space back.
  Arabic: في الواجهة العربية أصبحت الأحجام تُكتب بالأرقام ٠١٢٣٤٥٦٧٨٩ وبوحدات عربية، ويعرض الكتاب الحجم نفسه عند تنزيله وعند تحرير مساحته.
  Date: 2026-12-17

## v5.17.298 - Hadith book sizes shown before download

- Hadith books now show how large each one is before you download it, so you can decide before it starts.
  Arabic: أصبحت كتب الحديث تبيّن حجم كل كتاب قبل تنزيله، فتقرّر قبل أن يبدأ التحميل.
  Date: 2026-12-17

## v5.17.297 - Faster first load

- The app no longer spends the start of every first load asking for files that were never there, so pages arrive sooner on a slow connection.
  Arabic: لم يعد التطبيق يبدأ أول فتح بطلب ملفات لم تكن موجودة أصلًا، فتصل الصفحات أسرع على اتصال بطيء.
  Date: 2026-12-17

## v5.17.296 - Open any ayah in the Mushaf from Study Mode

- From Study Mode you can now open the ayah you are reading in the Mushaf, with the verse marked, and Back returns you to where you were.
  Arabic: من «وضع الدراسة» أصبح زر «افتح في المصحف» ينقلك إلى الآية التي تقرأها في المصحف وهي محدّدة، ويعيدك الرجوع إلى مكانك.
  Date: 2026-12-17

## v5.17.295 - Arrow keys leave an open dialog alone

- Pressing an arrow key while a dialog is open no longer turns the page behind it, so the verse you were studying stays put.
  Arabic: لم يعد الضغط على أحد مفاتيح الأسهم أثناء فتح نافذة يقلب صفحة المصحف خلفها، فتبقى الآية التي كنت تدرسها في مكانها.
  Date: 2026-12-17

## v5.17.294 - The study view steps one ayah at a time

- The previous and next buttons in the study view now move one ayah each time, instead of skipping one.
  Arabic: أصبح زرّا «الآية السابقة» و«الآية التالية» في «وضع الدراسة» ينقلانك آية واحدة في كل ضغطة، بدلًا من تخطّي آية.
  Date: 2026-12-16

## v5.17.293 - Step through ayahs in the study view

- The study view now has previous and next buttons, so you can move between ayahs and keep the tafsir you picked.
  Arabic: أصبح «وضع الدراسة» فيه زرّا «الآية السابقة» و«الآية التالية»، فتنتقل بين الآيات ويبقى مصدر التفسير الذي اخترته.
  Date: 2026-12-16

## v5.17.292 - The Offline screen says what its size means

- The size line on the Offline screen now says how much study text can be downloaded, and how many groups are already on the device.
  Arabic: أصبح سطر الحجم في «المكتبة دون اتصال» يبيّن مقدار ما يمكن تنزيله من نصوص الدراسة، وعدد مجموعات المحتوى الموجودة بالفعل على هذا الجهاز.
  Date: 2026-12-16

## v5.17.291 - Downloading again after a clear

- After you clear your downloads, downloading again works straight away, and a clear still cannot come back.
  Arabic: بعد أن تمسح التحميلات، يمكنك التحميل من جديد فورًا، ولا يعود ما مُسح.
  Date: 2026-12-16

## v5.17.290 - Cleared downloads stay cleared

- Clearing your downloads now stays cleared even if the app updates at the same moment, instead of some of it coming back.
  Arabic: يبقى ما تمسحه من التحميلات ممسوحًا حتى لو حدّث التطبيق نفسه في تلك اللحظة، بدلًا من عودة بعضه.
  Date: 2026-12-16

## v5.17.289 - Switching storage mode during a download

- If a download is running when you switch storage mode, the app now leaves the setting alone and tells you instead of switching without clearing.
  Arabic: إذا كان هناك تحميل جارٍ عند تبديل «وضع التخزين»، لا يتغيّر الوضع، ويخبرك التطبيق بذلك بدلًا من التبديل دون مسح.
  Date: 2026-12-16

## v5.17.288 - Downloads and clearing no longer collide

- If you clear your downloads while a download is running, the app now tells you and leaves everything as it was instead of clearing halfway.
  Arabic: إذا طلبت مسح بيانات الدراسة المحمّلة أثناء جريان التحميل، يخبرك التطبيق بذلك ويترك كل شيء كما كان بدلًا من المسح في منتصفه.
  Date: 2026-12-16

## v5.17.287 - Switching storage mode updates the Offline screen

- Switching storage mode now updates the Offline screen as it clears your downloaded text, so the downloads it shows match what is on the device.
  Arabic: أصبح تبديل «وضع التخزين» يحدّث «المكتبة دون اتصال» أثناء مسح تحميلات الدراسة المحمّلة، فتعرض المكتبة ما هو على الجهاز فعلًا.
  Date: 2026-12-16

## v5.17.286 - Clearing all downloads asks first

- Clearing all downloaded study text now asks before it clears, and does nothing when there is nothing downloaded.
  Arabic: أصبح «مسح بيانات الدراسة المحمّلة» يسألك قبل أن يمسح، ولا يفعل شيئًا إن لم يكن هناك شيء محمّل.
  Date: 2026-12-16

## v5.17.285 - Ahadeeth book badges update after a clear

- After you clear downloaded study data, the books in Ahadeeth stop showing downloads that are no longer on the device.
  Arabic: بعد مسح بيانات الدراسة المحمّلة، لم تعد بطاقات الكتب في «الأحاديث» تُظهر تنزيلات لم تبقَ على هذا الجهاز.
  Date: 2026-12-16

## v5.17.284 - Switching storage mode asks first

- Switching storage mode now asks before it clears the study text you have downloaded, and your audio downloads are not affected.
  Arabic: أصبح تبديل «وضع التخزين» يسألك قبل أن يمسح تحميلات الدراسة المحمّلة، والتنزيلات الصوتية لا تتأثر.
  Date: 2026-12-16

## v5.17.283 - Page turns start from the page on screen

- Pressing next or previous twice in quick succession could take you to the wrong page, and the turn now starts from the page actually on screen.
  Arabic: كان الضغط مرتين بسرعة على زرّي «الصفحة التالية» و«الصفحة السابقة» قد ينقلك إلى صفحة غير التي تقصدها. الآن يبدأ كل انتقال من الصفحة الظاهرة على الشاشة.
  Date: 2026-12-16

## v5.17.282 - Clearing downloads updates the Offline screen

- After you clear downloaded study data, the Offline screen now shows what is actually on the device instead of the state from before the clear.
  Arabic: بعد اختيار «مسح بيانات الدراسة المحمّلة»، تتحقّق «المكتبة دون اتصال» مما بقي على هذا الجهاز بدلًا من عرض الحالة السابقة، وتخبرك إن تعذّر التحقّق.
  Date: 2026-12-16

## v5.17.281 - Clearing a Favorites search

- When a search in Favorites finds nothing, the app now offers Clear search, so you can get back to the full list without removing anything from your favorites.
  Arabic: إذا لم تجد نتائج عند البحث في المفضلة، يظهر الآن خيار «مسح البحث» لتعود إلى القائمة الكاملة دون حذف أي عنصر من مفضّلتك.
  Date: 2026-12-15

## v5.17.280 - A restore that cannot open the backup says so

- Restoring from the on-device backup used to do nothing when the backup could not be opened, and it now says so and points you to Import Backup in Settings.
  Arabic: في السابق، إذا تعذّر فتح النسخة الاحتياطية على هذا الجهاز، لم يظهر شيء عند الضغط على زر الاستعادة. الآن يخبرك التطبيق بأنه لم يتمكّن من فتحها، وإذا كان لديك ملف نسخة احتياطية، يرشدك إلى خيار «استيراد نسخة احتياطية» في الإعدادات.
  Date: 2026-12-15

## v5.17.279 - The queue buttons say what they remove

- In the recitation queue, the button that deletes the whole queue and the button that removes one saved range are now announced differently, naming the queue and, for a range, the range and its position in the queue, where before both were read out as Delete.
  Arabic: عند التنقّل بين الأزرار في قائمة التلاوة بقارئ الشاشة، يمكنك الآن التمييز بين زر حذف القائمة كاملةً وزر إزالة نطاق واحد منها. يذكر الأول اسم القائمة، ويذكر الثاني اسم القائمة والنطاق وترتيبه فيها. في السابق، كان قارئ الشاشة يقول «حذف» في الحالتين.
  Date: 2026-12-14

## v5.17.278 - Journal searches stay out of the address

- Searching your Journal no longer puts your words in the page address, so a link you copy carries none of your search words, and an older link that has a search in it opens the Journal unfiltered.
  Arabic: عندما تبحث في يومياتك، لا يضيف التطبيق ما تكتبه إلى عنوان الصفحة، فلا تنتقل كلمات بحثك مع الرابط إذا نسخته. وإذا فتحت رابطًا قديمًا يتضمّن كلمات بحث، تظهر اليوميات كالمعتاد من دون تصفية النتائج.
  Date: 2026-12-14

## v5.17.277 - The delete buttons say what they delete

- In Mushaf bookmarks, the folder button and each bookmark button now say what they remove, naming the folder or the surah and verse, where before both were announced only as Delete.
  Arabic: عند التنقّل بين الأزرار في علامات المصحف بقارئ الشاشة، يمكنك الآن التمييز بين زر حذف المجلد وزر إزالة العلامة. يذكر الأول اسم المجلد، ويذكر الثاني السورة والآية. في السابق، كان قارئ الشاشة يقول «حذف» في الحالتين.
  Date: 2026-12-14

## v5.17.276 - The button counts what it will download

- The reciter download button now says how many files it will actually queue, like Download 3 files, and when nothing is left it says whether everything is downloaded or whether this reciter has no more files to give.
  Arabic: صار زر تحميل تسجيلات القارئ يبيّن عدد الملفات التي سيضيفها إلى قائمة التحميل، مثل «تحميل ٣ ملفات». وإذا لم يبقَ شيء للتحميل، يوضّح التطبيق السبب: «كل شيء محمّل بالفعل» أو «لا توجد ملفات أخرى متاحة من هذا القارئ».
  Date: 2026-12-14

## v5.17.275 - The seek slider says the time

- The player's seek slider now says the elapsed time in words, like 1 minute 30 seconds, and says nothing at all when the length of the recording isn't known yet.
  Arabic: يقرأ قارئ الشاشة الآن الوقت المنقضي عند استخدام شريط التمرير في المشغّل، مثل «1 دقيقة و30 ثانية». وإذا لم تُعرف مدة التسجيل بعد، فلا يعلن الشريط أي وقت.
  Date: 2026-12-14

## v5.17.274 - Knowing where you are

- The Collection Focus button now says Read collection in Focus when it will start from the beginning and Continue collection when it will pick up your saved item, and the surah list marks the last surah you opened with a small Last opened chip.
  Arabic: صار زرّ المجموعة يقول «قراءة المجموعة في وضع التركيز» عندما يفتح أول عنصر متاح، و«متابعة المجموعة» عندما يعود إلى العنصر المحفوظ. وفي قائمة السور، تظهر شارة صغيرة بعنوان «آخر سورة فتحتها» بجانب السورة التي فتحتها آخر مرة. يتذكّر التطبيق السورة فقط، لا موضع القراءة فيها.
  Date: 2026-12-13

## v5.17.273 - Both label changes

- The Arabic Favorites sort says أبجديًا instead of A–Z, because it was already sorting alphabetically in Arabic, and sharing a collection is now called Share collection as text, with a line about what a filtered share includes.
  Arabic: في واجهة المفضلة بالعربية، صار خيار الترتيب يقول «أبجديًا» بدلًا من «A–Z»، لأن القائمة كانت تُرتَّب أبجديًا بالعربية أصلًا. وصار زر المشاركة يحمل اسم «مشاركة المجموعة كنص»، وإذا صفّيت القائمة بالبحث، يوضّح لك التطبيق قبل أن تضغط الزر أن النص المُشارَك لا يقتصر على نتائج البحث الحالي، كما كان من قبل.
  Date: 2026-12-13

## v5.17.272 - Labels that say what they do

- The Arabic Favorites sort now says أبجديًا instead of A–Z, because it was already sorting alphabetically in Arabic. Sharing a collection is now called Share collection as text, and with a filter on it says the shared text isn't limited to those results. That was already what happened; now it says so before you tap.
  Arabic: في واجهة المفضلة بالعربية، صار خيار الترتيب يقول «أبجديًا» بدلًا من «A–Z»، لأن القائمة كانت تُرتَّب أبجديًا بالعربية أصلًا. وصار زر المشاركة يحمل اسم «مشاركة المجموعة كنص»، وإذا صفّيت القائمة بالبحث، يوضّح لك التطبيق قبل أن تضغط الزر أن النص المُشارَك لا يقتصر على نتائج البحث الحالي، كما كان من قبل.
  Date: 2026-12-13

## v5.17.271 - A section you open in the navigation stays open

- A section you open in the navigation stays open. Before, any redraw shut it, even switching language, because nothing remembered your choice. Now the app keeps it for the session, in the rail and in the drawer, and a reload takes you back to the section your page belongs to.
  Arabic: يبقى القسم الذي تفتحه في قائمة التنقّل مفتوحًا. في السابق، كان القسم يُغلق كلما أعاد التطبيق عرض الواجهة، حتى عند تبديل اللغة. الآن يتذكّر التطبيق القسم الذي فتحته طوال الجلسة، سواء فتحته من الشريط الجانبي أو من القائمة التي تفتحها بزرّ التنقّل. وعند إعادة تحميل الصفحة، يفتح التطبيق القسم الذي تنتمي إليه الصفحة الحالية.
  Date: 2026-12-12

## v5.17.270 - A linked verse stays on screen

- A verse you open from a link stays on screen. On a slow device the reveal could spend its two corrections on its own scrolling animation and then stop watching, so the marked ayah could be left off screen; it now waits for the page to stop moving and for the layout to settle before it counts a correction.
  Arabic: تبقى الآية التي تفتحها من رابط ظاهرة على الشاشة. على الأجهزة البطيئة، كان التطبيق أحيانًا يستنفد محاولتَي إعادة الآية إلى الشاشة بينما كانت الصفحة لا تزال تتحرك، فتظل الآية خارج الشاشة. الآن ينتظر حتى يتوقف التمرير وتستقر الصفحة قبل أن يحتسب أي محاولة لإعادتها.
  Date: 2026-12-12

## v5.17.269 - My notes can be searched

- My notes has a search field. It finds ayah notes and hadith notes by their words or their reference, ignores diacritics and letter variants, and offers a clear control. A search that matches nothing says so, which is a different fact from having written no notes. The search is never saved and never put in the address.
  Arabic: صارت «ملاحظاتي» فيها حقل بحث. يجد ملاحظات الآيات وملاحظات الأحاديث بكلماتها أو بمرجعها، ويتجاوز التشكيل واختلاف الحروف، ويعرض زر مسح. والبحث الذي لا يطابق شيئًا يقول ذلك، وهو أمر مختلف عن ألّا تكون هناك ملاحظات. ولا يُحفظ البحث ولا يُوضع في العنوان.
  Date: 2026-12-12

## v5.17.268 - The rolling week says how long it is

- The week panel and the shared week now say they cover the last seven days, and their recitation and reading lines say so too. The thirty-day card says last thirty days, so it no longer wears the same label as the calendar month below it.
  Arabic: صار لوح الأسبوع والملخّص المشترك يقولان إنهما يغطيان آخر سبعة أيام، وكذلك سطرا التسبيحات والقراءة. وبطاقة الثلاثين يومًا صارت تقول آخر ثلاثين يومًا، فلم تعد تحمل وسم الشهر الميلادي الذي أسفلها.
  Date: 2026-12-12

## v5.17.267 - A book's Offline badge follows the device

- The Offline badge on a hadith book now follows what is actually on the device. A book whose files were evicted stops claiming to be offline and offers Download again, and a book the device still holds is offered for removal even when the old record said otherwise.
  Arabic: صارت شارة «يعمل دون اتصال» على كتاب الحديث تتبع ما هو موجود فعلًا على الجهاز. فالكتاب الذي حُذفت ملفاته يتوقف عن ادعاء العمل دون اتصال ويعرض التنزيل من جديد، والكتاب الموجود على الجهاز يُعرض حذفه حتى لو قال السجل القديم غير ذلك.
  Date: 2026-12-12

## v5.17.266 - The streak follows the calendar

- The Statistics streak now follows the calendar, not the last time you counted. It reads the days in your history when the screen opens, so a run that ended reads as ended, and a restored backup shows the run its own history proves. Your longest streak keeps whatever you have earned.
  Arabic: صارت سلسلة الإحصاءات تتبع التقويم لا آخر مرة عددت فيها. تُقرأ أيام سجلك عند فتح الشاشة، فتظهر السلسلة المنقطعة منقطعة، وتعرض النسخة المستعادة السلسلة التي يثبتها سجلها. ويبقى أطول تتابع كما كسبته.
  Date: 2026-12-11

## v5.17.265 - The offline rows say what the device holds

- The Offline library now checks the cache instead of trusting the last download. A row whose files are partly gone says how many are missing and offers Repair, which fetches only those, and a finished download is only called Downloaded when the files are actually there.
  Arabic: تتحقق مكتبة المحتوى غير المتصل الآن من ذاكرة التخزين بدل الوثوق بآخر تنزيل. الصف الذي نقصت بعض ملفاته يبيّن عدد المفقود ويعرض إصلاح، الذي ينزّل المفقود فقط، ولا يُسمى التنزيل مكتملًا إلا إذا كانت الملفات موجودة فعلًا.
  Date: 2026-12-11

## v5.17.263 - A restored backup keeps your daily reading record

- Restoring a backup now keeps the reading time and page totals of every day. Before, a restore discarded them, and it also forgot which pages already counted, so re-opening one counted it again.
  Arabic: تحفظ استعادة النسخة الاحتياطية الآن وقت القراءة ومجموع الصفحات في كل يوم. كان الاسترجاع سابقًا يُسقطهما، وينسى الصفحات التي احتُسبت في ذلك اليوم، فتُحتسب الصفحة مرة أخرى عند إعادة فتحها.
  Date: 2026-12-10

## v5.17.262 - A shared week says it is a week

- The week summary you share now says the week - "Reading this week" with the week's total - instead of calling a seven-day figure "Reading today". The Statistics card still says today, and still shows today's.
  Arabic: ملخّص الأسبوع الذي تشاركه صار يقول الأسبوع - «قراءة هذا الأسبوع» مع مجموع الأسبوع - بدل أن يسمّي مجموع سبعة أيام «قراءة اليوم». وبطاقة الإحصاءات ما زالت تقول اليوم، وتعرض قراءة اليوم.
  Date: 2026-12-10

## v5.17.261 - The build refuses a shell it cannot serve offline

- No visible change. The build now fails if the app imports a module the offline shell does not precache - the one defect that would leave the app unable to open without a network, and the one every existing gate was blind to.
  Arabic: لا تغيير ظاهر. يفشل البناء الآن إذا استورد التطبيق وحدةً لا تخزّنها قشرة العمل دون اتصال، وهي العلّة التي تمنع التطبيق من الفتح دون شبكة، والتي كانت كل بوابة قائمة عاجزة عن رؤيتها.
  Date: 2026-12-10

## v5.17.260 - Copy gives you what you are looking at

- Copy on a verse now copies what the screen shows: the translation comes with it when it is showing, and stays out when it is hidden.
  Arabic: نسخ الآية ينسخ الآن ما تعرضه الشاشة: تأتي الترجمة معه عندما تكون ظاهرة، وتبقى خارجه عندما تكون مخفية.
  Date: 2026-12-10

## v5.17.259 - A settings section stays open when you open it

- Opening a Settings section no longer shuts it again when the page re-renders, so a section you open stays open until you close it, and the section you opened last is the one that is open when you come back.
  Arabic: فتح قسم في الإعدادات لم يعد يُغلقه تحديث الصفحة بعد الآن، فيبقى القسم الذي تفتحه مفتوحًا حتى تغلقه، ويكون آخر قسم فتحته هو المفتوح عند عودتك.
  Date: 2026-12-10

## v5.17.258 - The fullscreen page keeps its size while it turns

- Turning a page in fullscreen no longer draws the sheet at the fallback size for a moment before the new fit lands: the scale you were reading stays until the new one replaces it.
  Arabic: تقليب الصفحة في وضع ملء الشاشة لم يعد يرسم الصفحة بحجمها الافتراضي لحظةً قبل أن يُثبَّت الحجم الجديد: يبقى الحجم الذي تقرأ به حتى يستبدله الجديد.
  Date: 2026-12-10

## v5.17.256 - A saved verse card keeps its link

- Saving a verse card now copies the link to the clipboard, so a saved image can take you to the verse.
  Arabic: حفظ بطاقة آية ينسخ الآن الرابط إلى الحافظة، فيبقى للصورة المحفوظة طريق للعودة إلى الآية.
  Date: 2026-12-09

## v5.17.255 - A shared verse carries its link in the caption

- Sharing a verse as a card now sends the link as the caption that travels with the image, so the recipient gets an address they can tap instead of a picture with no way back.
  Arabic: مشاركة آية كبطاقة ترسل الآن الرابط في النصّ المصاحب للصورة، فيصل إلى المستلم عنوانًا يمكن النقر عليه.
  Date: 2026-12-09

## v5.17.254 - A shared dhikr carries a link back to it

- Sharing an azkar or dua card now includes a link that opens that item in the app. When the card image is what goes out, the link travels in the caption, so it arrives as text that can be tapped rather than a picture with no way back. On a device that can only save the image, the link is copied to the clipboard and the message says so.
  Arabic: مشاركة ذكر أو دعاء تحمل الآن رابطًا يفتح هذا العنصر في التطبيق. وعندما تكون صورة البطاقة هي ما يُشارَك، يسير الرابط في نصّها المصاحب، فيصل نصًّا يمكن النقر عليه لا صورةً بلا طريق للعودة. وعلى جهاز لا يستطيع إلا حفظ الصورة، يُنسخ الرابط إلى الحافظة ويقول الإشعار ذلك.
  Date: 2026-12-09

## v5.17.253 - The reader says which verses it is showing

- When the reader is showing part of a surah rather than the whole thing, the line under the surah's name now says which verses are on screen, "Verses 245-274 of 286", in place of the plain count. A whole surah still shows just its count, and nothing else on the page moves: it is the same line, saying something more specific.
  Arabic: عندما يعرض القارئ جزءًا من السورة لا السورة كلها، يقول السطر تحت اسم السورة الآن أي الآيات على الشاشة: «الآيات 245–274 من 286» بدل العدد المجرّد. والسورة كاملة تبقى تعرض عددها فقط، ولا يتحرك شيء آخر في الصفحة: هو السطر نفسه يقول شيئًا أدق.
  Date: 2026-12-09

## v5.17.252 - Listening picks up at the second, and keeps your last places

- Resuming a recitation now starts the saved verse at the second you stopped at, not at the beginning of that verse, and the verse is moved only once. The audio view lists the last few places you listened from, newest first: tapping one resumes that surah at its own verse and second. A place you come back to updates in place instead of piling up, the list keeps the ten most recent, and a place older than a week stops showing. The Continue listening row names the surah instead of only its number. Nothing autoplays.
  Arabic: متابعة التلاوة تبدأ الآن من الثانية التي توقفت عندها داخل الآية المحفوظة، لا من أول الآية، ولا تُنقل الآية مرتين. ويعرض قسم «القراء والصوتيات» آخر المواضع التي استمعت منها، الأحدث أولًا: والضغط على أحدها يستأنف تلك السورة عند آيتها وثانيتها. والموضع الذي تعود إليه يُحدَّث في مكانه بدل أن يتكرر، ويحفظ القائمة عشرة مواضع، ولا يظهر موضع أقدم من أسبوع. ولا شيء يبدأ من نفسه. ويعرض صفّ «متابعة الاستماع» اسم السورة بدل رقمها وحده.
  Date: 2026-12-09

## v5.17.251 - One hadith book's download can be removed

- A hadith book you downloaded for offline now offers Remove on its tile and on its own page, and it asks first: the confirmation names the book and the room that comes back. Only that book's downloaded text goes. The other books, the hadith index, your notes, your bookmarks and your place in the book all stay, and the row that counted the whole collection as downloaded steps down by that one file, so Offline no longer claims a book that is not there.
  Arabic: صار في الكتاب الذي نزّلته للقراءة دون اتصال زر «إزالة» في بطاقته وفي صفحته، ويسأل أولًا: النافذة تسمّي الكتاب والمساحة التي تعود. لا يذهب إلا نصّ ذلك الكتاب المنزَّل، وتبقى الكتب الأخرى وفهرس الحديث وملاحظاتك وإشاراتك المرجعية وموضع قراءتك في الكتاب. والصفّ الذي كان يعدّ المجموعة كلها منزَّلة ينقص بمقدار ذلك الملف، فلا يعود «دون اتصال» يقول إن كتابًا موجود وهو ليس كذلك.
  Date: 2026-12-09

## v5.17.250 - Copy a verse's link from Study Mode

- Every verse's action row in Study Mode now has a Copy link button beside Share as image. It copies the verse's own address, the same one a shared verse carries, and says Link copied once the copy has gone through. If your browser refuses to copy, a small window shows the link in a field you can select and copy yourself, and does not say it was copied. The plain Copy button still copies the verse text as before.
  Arabic: صار في صف أزرار كل آية في وضع الدراسة زر «نسخ الرابط» بجانب «مشاركة كصورة». ينسخ عنوان الآية نفسه، وهو العنوان الذي تحمله الآية المشاركة، ويقول «تم نسخ الرابط» بعد أن يتم النسخ فعلًا. وإن منع المتصفح النسخ ظهرت نافذة صغيرة فيها الرابط في خانة يمكنك تحديدها ونسخها بنفسك، ولا تقول إنه نُسخ. وزر «نسخ» العادي ما زال ينسخ نص الآية كما كان.
  Date: 2026-12-08

## v5.17.249 - The resume panel names what it shows

- The continue-reading card now names the surah you are in instead of printing its number, in the language you read in, and the tajweed lesson and rule rows name the lesson and the rule instead of the ids they store. While the Qur'an's own index has not loaded, or for an entry this build does not know, the number or id still shows, so a row keeps its destination.
  Arabic: صارت بطاقة متابعة القراءة تسمّي السورة التي أنت فيها بدل أن تطبع رقمها، باللغة التي تقرأ بها، ويسمّي صفّا الدرس والحكم في التجويد الدرس والحكم بدل المعرّفات التي يخزّنانها. وما دام فهرس القرآن لم يُحمَّل، أو لمدخل لا يعرفه هذا الإصدار، يبقى الرقم أو المعرّف ظاهرًا، فلا يفقد الصفّ وجهته.
  Date: 2026-12-08

## v5.17.248 - A row that names the verse you are on lands on it

- Tapping a row that points at the verse already open now lands on that verse instead of throwing you to the top of the surah - the Memorize link in the study tray is one. A navigation tap that names no verse still returns you to the top of the page, as before.
  Arabic: الضغط على صفّ يشير إلى الآية المفتوحة نفسها يهبط الآن على تلك الآية بدل أن يرميك إلى أول السورة، ومنه رابط «الحفظ» في لوحة الدراسة. أما الضغط على عنصر تنقّل لا يسمّي آية فيعيدك إلى أعلى الصفحة كما كان.
  Date: 2026-12-08

## v5.17.247 - A shared verse carries a link back to it

- Sharing a verse now sends a way back to it: the card share, the text share and the copied text all carry a link that opens the reader on that verse. The link travels beside the image, never inside the artwork.
  Arabic: صار مشاركة الآية تحمل طريقًا للعودة إليها: مشاركة البطاقة، ومشاركة النص، والنص المنسوخ، كلها تحمل رابطًا يفتح القارئ على تلك الآية. ويأتي الرابط بجانب الصورة لا داخلها.
  Date: 2026-12-08

## v5.17.246 - The search box keeps the row you chose

- Moving the selection in the search box now holds it while a background search lands: before, the list could jump back to the first row a moment after you arrowed down, and Enter would open that row instead of the one you had chosen.
  Arabic: اختيار صف في صندوق البحث يبقى في مكانه إذا وصلت نتائج بحث متأخرة بعده، بدل أن يعود المؤشّر إلى الصف الأول ويفتح Enter صفًا غير الذي اخترته.
  Date: 2026-12-08

## v5.17.245 - A verse reference in the search box is a jump

- Typing a verse reference into the search box now offers that verse as the first row: 2:255, 2.255, 2 255, or 'surah 2 ayah 255', in Western or Arabic-Indic digits, and picking it opens the verse. The row names the surah in the language you are reading in, and picking the same reference a second time lands on it again instead of doing nothing.
  Arabic: صار كتابة مرجع آية في صندوق البحث تعرض تلك الآية في الصف الأول: 2:255 أو 2.255 أو 2 255 أو «surah 2 ayah 255»، بالأرقام الغربية أو الهندية، واختيارها يفتح الآية. ويسمّي الصف السورة باللغة التي تقرأ بها، واختيار المرجع نفسه مرة ثانية يهبط على الآية من جديد بدل ألا يفعل شيئًا.
  Date: 2026-12-07

## v5.17.244 - A verse link lands on the verse

- Opening a verse from the search palette now lands on that verse. The link used to scroll once, at a moment when the page could still refuse to move, and never tried again: the reader arrived at the top of the surah. It now keeps trying until the verse is actually on screen, stops the moment it is, and never pulls you back once you have scrolled away yourself. If the verse never appears it gives up quietly, exactly as before.
  Arabic: صار فتح آية من لوحة البحث يهبط على الآية نفسها. كان الرابط يمرّر الصفحة مرة واحدة في لحظة قد ترفض فيها الصفحة الحركة، ثم لا يعيد المحاولة، فيصل القارئ إلى أول السورة. صار الآن يواصل المحاولة حتى تظهر الآية على الشاشة فعلًا، ويتوقف في اللحظة التي تظهر فيها، ولا يعيدك إليها إن كنت قد مرّرت بعيدًا بنفسك. وإن لم تظهر الآية أصلًا فسكت عن المحاولة بهدوء كما كان من قبل.
  Date: 2026-12-07

## v5.17.243 - The loading screen names the verse you tapped

- A verse link now says which verse it is opening while the chapter loads: one line above the skeleton naming the surah and the verse, or the plain 2:255 form when the chapter list has not loaded yet. It disappears the moment the text arrives, so there is never a second heading.
  Arabic: صار رابط الآية يقول أي آية يفتح أثناء تحميل السورة: سطر واحد فوق الهيكل يسمّي السورة ورقم الآية، أو الصيغة 2:255 عندما لم تُحمَّل قائمة السور بعد. ويختفي في اللحظة التي يصل فيها النص، فلا يظهر عنوان ثانٍ أبدًا.
  Date: 2026-12-07

## v5.17.242 - The saved-state stamp moves to schema 3

- The app now stamps saved state and library documents as schema 3. Nothing you already have is affected: a payload stamped 2 still loads, keeps your notes, and is re-stamped on the next save. What changes is which side refuses: a build from v5.17.239 onward that meets a schema-3 payload keeps it and stops writing over it instead of reading it as empty. A backup exported from this build is refused by v5.17.241 and earlier rather than half-restored.
  Arabic: صار التطبيق يختم الحالة المحفوظة ومستندات المكتبة بالإصدار 3 من المخطط. لا يتأثر شيء لديك: ما هو مختوم بالإصدار 2 يُقرأ كما هو ويحتفظ بملاحظاتك ويُعاد ختمه عند الحفظ التالي. الذي تغيّر هو جهة الرفض: البناء من الإصدار 5.17.239 فصاعدًا إذا صادف بيانات مختومة بالإصدار 3 يبقيها ويمتنع عن الكتابة فوقها، بدل أن يقرأها فارغة. وللسبب نفسه، نسخة احتياطية صدّرت من هذا البناء يرفضها الإصدار 5.17.241 وما قبله بدل أن يستعيدها ناقصة.
  Date: 2026-12-07

## v5.17.241 - The data section offers each backup action once

- The backup card on the data settings screen no longer repeats a button the same section already lists a few rows below. On a fresh install the screen showed "Import Backup" twice; with a snapshot it showed "Restore from automatic backup" twice. The Offline page keeps its own button, because there it is the only one.
  Arabic: لم تعد بطاقة النسخ الاحتياطي في قسم البيانات تكرّر زرًّا يسرده القسم نفسه في الأسطر التالية. كان التطبيق عند أول تثبيت يعرض «استيراد نسخة احتياطية» مرتين، ومع وجود نسخة تلقائية يعرض «الاستعادة من النسخة التلقائية» مرتين. وتبقى صفحة المكتبة دون اتصال تحتفظ بزرها، لأنه الزر الوحيد هناك.
  Date: 2026-12-07

## v5.17.240 - The status strip no longer collapses the page on a wide screen

- On a laptop or tablet, a notice at the top of the page used to squeeze the whole page into a 41px column. The strip now sits as a band above the page content, beside the menu and below the top bar, and the page keeps the full width it has with no notice at all.
  Arabic: على الحاسوب أو الجهاز اللوحي، كان التنبيه أعلى الصفحة يضغط الصفحة كلها في عمود بعرض 41 بكسل. صار التنبيه الآن شريطًا أعلى محتوى الصفحة، بجانب القائمة وتحت الشريط العلوي، وتبقى الصفحة بعرضها الكامل الذي تكون عليه دون أي تنبيه.
  Date: 2026-12-07
- The notice is no longer stretched to the height of the page behind it: its text and its buttons now sit together at the top, sized by what they contain.
  Arabic: ولم يعد التنبيه يمتد بطول الصفحة التي خلفه: صار نصّه وأزراره متجاورين في الأعلى، بحجم ما يحتويانه.
  Date: 2026-12-07

## v5.17.239 - Notes saved by a newer version are no longer overwritten

- If your notes were saved by a newer version of the app than the one you are running, the app now leaves them exactly as they are and tells you so, instead of showing an empty notes page and saving over them. The notes page explains what happened and the app does not write anything until it is updated.
  Arabic: إذا كانت ملاحظاتك قد حُفظت بإصدار أحدث من التطبيق، صار التطبيق يتركها كما هي ويخبرك بذلك، بدل أن يعرض صفحة ملاحظات فارغة ويكتب فوقها. وتشرح صفحة الملاحظات ما حدث، ولا يكتب التطبيق شيئًا حتى يُحدَّث.
  Date: 2026-12-07
- If the saved notes are damaged rather than newer, the app keeps a copy of them and starts fresh, so you can carry on using it. The notice says whether a copy was kept.
  Arabic: وإذا كانت الملاحظات المحفوظة تالفة لا أحدث، احتفظ التطبيق بنسخة منها وبدأ من جديد حتى تستطيع متابعة الاستخدام. ويذكر التنبيه ما إذا كان قد احتُفظ بنسخة منها.
  Date: 2026-12-07

## v5.17.238 - A search hit shows the words around your match

- A journal or notes hit in the search palette now shows the words around what you typed instead of the opening of the note. A match past the first line and a half used to land in a row with nothing marked in it.
  Arabic: صارت نتائج البحث في ملاحظاتك تُظهر الكلمات المحيطة بما كتبت بدل بداية الملاحظة. كان ما يطابقه بحثك بعد السطر الأول والنصف يظهر في سطر لا يبدو فيه شيء مطابق.
  Date: 2026-12-07

## v5.17.237 - My notes lists hadith notes

- Notes you write on a hadith now appear on the My notes page, after your ayah notes, each linking back to its hadith. A hadith note was saved and searchable before this, but the page only ever listed ayah notes.
  Arabic: تظهر الآن ملاحظاتك على الأحاديث في صفحة ملاحظاتي، بعد ملاحظات الآيات، وكلٌّ منها يعود بك إلى حديثه. كان التطبيق يحفظ ملاحظة الحديث ويجدها في البحث، لكن الصفحة لم تكن تعرض إلا ملاحظات الآيات.
  Date: 2026-12-07

## v5.17.236 - A slow page load no longer hides a linked verse

- A verse link now lands on the verse even when the mushaf page takes seconds to load. The reveal used to give up while the page was still a skeleton, so the verse stayed below the fold.
  Arabic: صارت روابط الآيات تصل بك إلى الآية حتى إذا استغرق تحميل صفحة المصحف ثوانٍ. كان الانتقال إلى الآية يتوقف قبل وصول الصفحة، فتبقى الآية أسفل الشاشة.
  Date: 2026-12-06

## v5.17.235 - A linked verse stays where it lands

- A linked verse now stays where it lands. Once you start reading, the page never pulls you back.
  Arabic: تبقى الآية التي تفتحها من رابط ظاهرة على الشاشة. كانت الصفحة تعيد رسم نفسها أثناء تحميل المصحف، وقد يترك ذلك الآية المحددة خارج مجال الرؤية؛ وصارت تعود إلى الظهور. وبعد أن تبدأ القراءة، لا تسحبك الصفحة إليها مرة أخرى.
  Date: 2026-12-06

## v5.17.234 - The tajweed loading flag is only cleared when nothing is loading

- Nothing changes on screen. The tajweed practice pool's loading flag was cleared while its own fetch was still running, the same fault the Qur'an list had; it now clears only when no fetch is in flight.
  Arabic: لا تغيير مرئي. كان علم تحميل مجموعة تدريبات التجويد يُصفَّر بينما طلبه ما زال جاريًا، وهو الخطأ نفسه الذي كان في قائمة القرآن؛ وصار يُصفَّر فقط عندما لا يكون هناك طلب جارٍ.
  Date: 2026-12-06

## v5.17.233 - The loading latch is only cleared when nothing is loading

- Nothing changes on screen. An internal loading flag was being cleared while its own fetch was still running, so a slow load could look like it had restarted and the automatic checks could not tell a real start from a stale one. It now clears only when no fetch is in flight.
  Arabic: لا تغيير مرئي. كان علم تحميل داخلي يُصفَّر بينما طلبه ما زال جاريًا، فكان التحميل البطيء يبدو كأنه بدأ من جديد. صار يُصفَّر فقط عندما لا يكون هناك طلب جارٍ.
  Date: 2026-12-06

## v5.17.232 - Retry works straight away

- Retry now works straight away on the word-roots, full roots, tafsir and tajweed screens. After a failed load, tapping Retry used to do nothing for up to 30 seconds; it now tries again at once, as it already did for the Qur'an list.
  Arabic: يعمل زر إعادة المحاولة فورًا في شاشات الجذور والجذور الكاملة والتفسير والتجويد. كان الضغط عليه بعد فشل التحميل لا يفعل شيئًا لمدة تصل إلى 30 ثانية؛ وصار يعيد المحاولة في الحال كما كان يفعل في قائمة القرآن.
  Date: 2026-12-06

## v5.17.231 - The app says when it has finished starting

- Nothing changes on screen. The page now marks its own startup as finished, so the automatic browser checks wait for a ready app instead of a fixed delay.
  Arabic: لا تغيير مرئي. صارت الصفحة تعلن انتهاء تشغيلها، لتنتظر اختبارات المتصفح جاهزية التطبيق بدل مهلة ثابتة.
  Date: 2026-12-06

## v5.17.230 - The fullscreen fit reports when it has committed

- Nothing changes on screen. In fullscreen, the mushaf's fit engine now marks the page wrapper once it has committed its measured scale, so the automatic checks can tell a settled fit from a measurement still in progress. A check that used to read the scale a frame too early now waits for the commit.
  Arabic: لا يتغيّر شيء على الشاشة. صار محرّك ملاءمة صفحة المصحف في وضع ملء الشاشة يضع علامة على غلاف الصفحة عند تثبيت مقياسه المحسوب، ليتيح للاختبارات الآلية التمييز بين ملاءمة مستقرة وقياس لا يزال جاريًا. والاختبار الذي كان يقرأ المقياس مرة واحدة قبل اكتماله صار ينتظر إتمام التثبيت.
  Date: 2026-12-06

## v5.17.229 - Prayer names are never split

- The six prayer times on Home take a second row of three when a prayer name no longer fits its column, so a name like Maghrib is never broken across two lines mid-word; on a roomy screen the ribbon stays one row of six, and the switch is decided before the card is first drawn.
  Arabic: أوقات الصلوات الست في الرئيسية تصبح صفّين من ثلاثة عندما لا يتّسع اسم الصلاة لعموده، فلا يُقطع اسم مثل «المغرب» في منتصف الكلمة، وتبقى صفًّا واحدًا من ستة على الشاشات الواسعة، ويُحسم الاختيار قبل أول رسم للبطاقة.
  Date: 2026-12-06

## v5.17.228 - Release notes that stop early say so

- Notes that stop early now end with an ellipsis instead of reading as complete. The build also fails when an in-app note drops part of its release text without saying so.
  Arabic: ملاحظات الإصدارات التي تُختصر صارت تنتهي بعلامة «…» بدل أن تُقرأ كأنها كاملة، وصار البناء يفشل إذا أسقطت ملاحظة داخل التطبيق جزءًا من نصّها دون أن تدلّ على ذلك.
  Date: 2026-12-06

## v5.17.227 - Play works again after a failed load

- Play now restarts a surah whose load failed, instead of a button that did nothing. In the Arabic About panel, the line saying older notes are in English now sits directly above the entries it applies to.
  Arabic: بعد فشل تحميل التلاوة كان زر التشغيل في شريط المشغّل لا يفعل شيئًا عند الضغط عليه، وصار الآن يعيد تشغيل السورة من جديد. وفي صفحة «عن نور الذكر» بالعربية صار سطر التنبيه بأن ملاحظات الإصدارات القديمة بالإنجليزية يظهر فوق الإصدارات التي تنقصها الترجمة العربية تحديدًا، لا فوق القائمة كلها.
  Date: 2026-12-06

## v5.17.226 - Two tabs keep each other's work

- Two open tabs no longer overwrite each other. The second tab says so and offers a reload; what you write there is kept in its own copy, two stale tabs never erase each other, a restore keeps what it replaces, and if storage is full the line says so instead of promising a copy. A reload offers the kept copy back.
  Arabic: عند فتح التطبيق في تبويبين، يُنبّهك التبويب الثاني إلى أن البيانات تغيّرت في تبويب آخر ويعرض إعادة التحميل. وما تكتبه هنا يبقى في نسخة منفصلة بدل أن يمحو ملاحظاتك وسجلّك في التبويب الآخر، ولكل تبويب قديم نسخته الخاصة فلا يمحو أحدهما الآخر، وإذا امتلأت مساحة التخزين نبّهك السطر بوضوح إلى أن شيئًا لا يُحفظ بدل أن يعدك بنسخة. وعند إعادة التحميل تُعرض عليك النسخة، والاستعادة تحفظ ما تحلّ محلّه في نسخة فلا يضيع شيء دون أن تعلم.
  Date: 2026-12-06

## v5.17.225 - Failed playback stays stopped

- After a failed recitation load the player no longer claims to be playing. When a surah file could not load, the "Playback failed" message appeared but the play button and the saved state could flip back to playing a moment later. They now stay stopped, and Retry with a working connection starts playback normally.
  Arabic: بعد فشل تحميل التلاوة يبقى المشغّل متوقفًا ولا يظهر أنه يعمل، وعند الضغط على إعادة المحاولة مع اتصال سليم تبدأ التلاوة بشكل طبيعي.
  Date: 2026-12-06

## v5.17.224 - What's new in About

- About now has a What's new section listing the last five releases, each with its version and the first sentence or two of its note. It is closed until you open it, works offline and sends nothing anywhere. When an update is ready, the notice now names the version and tells you where to read what changed.
  Arabic: في صفحة «عن نور الذكر» قسم جديد «ما الجديد» يعرض آخر خمسة إصدارات، وعند توفر تحديث يذكر الإشعار رقم الإصدار.
  Date: 2026-12-05

## v5.17.223 - Extra checks for the palette result count

- Nothing changes on screen. The search palette's result count line now has extra automatic checks: the Arabic number forms for 3 to 10 results, the Qur'an text being named only when it is searched, and the line following your chosen language.

## v5.17.222 - Search palette tells you the result count

- The search palette now says how many results the search found, once the results settle (for example "18 results"), and a screen reader announces that line politely instead of on every keystroke. When nothing matches, it names what was searched: Qur'an text and tafsir when they are loaded, adhkar and duas, hadith books, and your own notes and journal. The results, their order and your saved data are unchanged.

## v5.17.221 - Download one hadith book for offline

- Any hadith book can now be downloaded for offline use on its own, from its tile in Ahadeeth or from the book's page. The button tells you how many hadith are in the book, not a size, and shows progress with a Stop button. Only that book gets the Offline badge, the whole-library download works as before, and the downloaded text is exactly what the app already loads, with nothing changed or uploaded.

## v5.17.220 - Pick up listening where you stopped

- When you listen verse by verse and then pause, switch apps or close the page, the app remembers the surah and ayah. For a week afterwards, the Continue where you left off panel on Home has a "Continue listening" row; tapping it starts the recitation from that ayah. Nothing ever plays on its own, the place is kept only on your device, and it travels with your backup like your other saved places.

## v5.17.219 - Smoother typing in search

- On slower phones the search palette no longer stutters while you type. Each letter appears at once and the results catch up a moment later; pressing Enter shows the latest results straight away, and Arabic keyboards are not delayed. The results and their order are the same as before.

## v5.17.218 - Your notes in the search palette

- The command palette now finds your own ayah and hadith notes as well as your journal. Type a word from a note and its row shows where it belongs (surah and ayah, or book and number); tapping it opens that ayah or hadith. The group is now called "Journal & notes". Nothing is uploaded and nothing about your saved notes changes.

## v5.17.217 - Keep the screen on while counting

- Tasbih has a "Keep screen on" switch for long sessions. It starts off every time, turns itself off when you leave the page, asks again if the tab was hidden, and says so honestly when the browser cannot keep the screen on. Nothing is saved.

## v5.17.216 - The review panel switch stays on

- Turning on the "Due for review" panel in Settings > Home panels now actually keeps it on. Since that panel was added, its switch silently forgot itself because the panel's id was missing from the settings safelist; nothing else about the panel changes.
- In the new Hadith review panel, a chip's hint now shows the review date in your language and date style instead of the raw yyyy-mm-dd form.

## v5.17.215 - A Home list for hadith review

- Memorized hadith now have their own Home panel: a calm count of how many are ready for review, with up to three chips that open the exact hadith in its book. Like the other optional panels it starts hidden; turn it on under Settings > Home panels. It appears only after you have memorized a hadith, and nothing leaves your device.

## v5.17.214 - The minimized pill resets when audio ends on its own

- The small minimized player pill now resets when audio ends without you closing it: a recitation that plays out to its last ayah, a track whose reciter could not be loaded, or removing the reciter that is playing. Before, the next session could open as the small pill instead of the full player. Closing the player already reset it.

## v5.17.213 - A correction about restoring a backup

- One note in the v5.17.208 release was wrong: restoring a backup on the same device can ask the one-time question about keeping your saved things safe once more, because backup files never carry that answer. It still never asks more than once without a restore in between. Nothing else changed; this release only corrects that note and tightens two backup tests.

## v5.17.212 - Suhoor reminder follows your clock format

- The Suhoor reminder during Ramadan now shows the Fajr time in your chosen clock format, with the right AM/PM wording for your language. It still fires at exactly the same time as before.
- Devices whose language or region prefers a 24-hour clock now show times in 24-hour form while the Clock format setting follows the device. Choose 12-hour in Settings to keep AM/PM times.

## v5.17.211 - Choose 12-hour or 24-hour clocks

- A new Clock format setting (Settings, next to Theme) chooses how prayer times and other clocks are shown: follow the device, 12-hour, or 24-hour. Prayer rows, the Home prayer strip, the Ramadan panels, the printable month, and your reminder times all follow it. Prayer alerts fire exactly as before.

## v5.17.210 - A closed player opens in full next time

- Closing the audio player while it was collapsed to its small pill no longer leaves the next session collapsed. The player now always opens in full after being closed, exactly like a fresh visit does.

## v5.17.209 - The minimized player stays minimized

- Collapsing the audio player to its small pill now keeps it collapsed when you move between pages, including turning a Mushaf page. Before, any page change brought the full player bar back. A fresh visit still opens the full bar.

## v5.17.208 - Backups no longer carry a per-device note

- Backup files no longer carry the note that your browser was already asked to keep its storage. Restoring a backup on a new phone or browser now lets that device ask once for itself. Nothing changes for the backup you restore on the same device.

## v5.17.207 - Asked once, quietly, to keep your saved things safe

- Once you have a few saved things (favorites, notes, bookmarks), the app now asks your browser one time to keep its storage from being cleared when the device runs low on space. It waits until you have been reading for a little while. If the browser agrees, you see nothing. If it says no, or cannot be asked, you get one short note saying so and reminding you to keep a backup. It never asks again on that device, and nothing is sent anywhere.

## v5.17.206 - A gentle reminder to keep a backup

- If you have saved favorites, notes or bookmarks and have not saved a backup file in a while, the Azkar page now shows one quiet card inviting you to save one. It has a single button, the same "Export backup" you already have in Settings, and a close button that hides it for the day. If this device cannot keep an automatic copy, the card says so. Nothing is uploaded and no account is needed.

## v5.17.205 - The floating counter button tells the truth

- The Float button on the Tasbih page now shows whether the floating counter window is really open. If you left the page and came back with the window still open, it read "off" and the next tap closed the window instead of acting like a switch; now it shows "on" and one tap closes it.

## v5.17.204 - Switching hadith books keeps the right page

- Moving from one open book to another with a number (for example from a search in Nawawi to Hadith Qudsi number 1) could open on the wrong page with the old search words still in the box and the hadith missing. The new book now starts clean and lands on the hadith.

## v5.17.203 - The mute button no longer forgets

- Pressing M (or the mute button) right after turning a Mushaf page could leave the sound off while the button still showed it on. The button now keeps its state when the page changes.

## v5.17.202 - Jump to a hadith number inside the book

- The "go to hadith number" box inside a book now turns to the right page, scrolls to the hadith and highlights it, the same way a shared link does. Before, it only changed the address, so a number past the first page left the reader where they were with nothing highlighted.
- A hadith card taller than the screen no longer scrolls its own header out of sight when it is revealed.

## v5.17.201 - Hadith links land on the hadith

- A shared Hadith link (a book plus a hadith number) now opens straight on that hadith: the page scrolls to it, centred, and the screen reader lands on it. Before, the right page opened but you had to hunt for the highlighted card. If you have reduced motion on, it jumps instead of gliding.

## v5.17.200 - Qur'an headers, tested

- The Qur'an page title and the surah reader's "All Surahs" back link are now visible on phones. Both were hidden since v5.17.23 (fixed in v5.17.199); this release adds the tests that keep them that way, including Arabic and the smallest phone width.

## v5.17.199 - Qur'an title visible

- On phones, the Qur'an page title ("The Holy Qur'an") is no longer hidden behind the Mushaf View and Reciters buttons. The buttons now sit on their own row under the title.

## v5.17.198 - No retry storm

- The Qur'an reader no longer keeps re-requesting its surah list in a loop when it cannot load. It tries once, waits, and the Retry button tries again right away.

## v5.17.197 - Fewer duplicate downloads

- The Ahadeeth library no longer downloads its book index several times on one page load. It is fetched once and shared, which saves data and speeds up the first open.

## v5.17.196 - Export my writing, smoother

- Export my writing now warms up the surah and book names while Settings or the journal is open, so the download starts the moment you tap (this also keeps Safari happy, which only allows a download straight after a tap).
- If the export ever fails unexpectedly, it now says so with a message instead of doing nothing.
- A journal entry with no date no longer shows an empty "[]" line in the file.

## v5.17.195 - Export my writing, names fixed

- Export my writing now shows real surah and hadith book names even when you start it straight from Settings, for example "Al-Baqarah 2:255". If the names cannot be loaded, the file still exports and reads "Surah 2, ayah 255".
- Journal duas and reflections in the file now run oldest first, the same order as your notes.

## v5.17.194 - Export my writing

- New "Export my writing": one plain-text file of everything you wrote yourself. Journal duas (with the answered mark), weekly reflections, your notes on ayahs (by surah and ayah number), your notes on hadiths (by book and number) and your calendar notes (with their dates).
- Find it in Settings > Data, and behind the journal's export link, which now gives you the same file. If you have written nothing yet, it says so instead of downloading an empty file.
- Only your own words go in the file: no Qur'an text, no hadith text. It is built on this device and saved through your browser's normal download, and nothing is uploaded. The JSON backup is unchanged.

## v5.17.193 - Listen says what it is doing

- Listen now tells you when it reads the transliteration instead of the Arabic, because this device has no Arabic voice. The switch to Latin letters is no longer silent.
- New Settings > Spoken voice: choose which installed Arabic voice Listen uses and how fast it reads (0.75x, 0.85x, 1x, 1.15x), with a preview you can hear.
- The chosen voice is checked against the device's own voice list every time it is used, so a voice that was uninstalled falls back to another Arabic voice instead of going silent. When there is no Arabic voice at all, Settings says so plainly.
- Recorded recitation is untouched: this only covers the Listen button's text-to-speech.

## v5.17.192 - Private notes on any ayah

- The ayah study panel now has an Add note control: write a private reflection on any ayah, and it appears in the panel whenever you study that ayah again.
- A new My notes page (in the You section) lists every ayah note in order, each linking back to its ayah. Notes can be edited or deleted from the panel or the list.
- Notes stay on this device only - they are never uploaded, shared, or synced anywhere.

## v5.17.191 - Audition a reciter before choosing

- Each reciter row in Reciters & Audio now has a small play/stop control that streams a fixed short sample - Surah 112 from that reciter's own server - so a voice can be heard before it is chosen. One sample plays at a time; the playing row shows its state.
- The sample stops when another row's sample starts, when any other audio begins, when a reciter is selected, and when leaving the view. An unreachable or blocked server shows "Sample unavailable" instead of failing silently.
- Auditioning never changes the chosen reciter, never marks downloads, and never writes history or statistics.

### v5.17.190 - Install invite and reminder label polish

- The install invitation now hides the moment the browser's install prompt is accepted, instead of lingering until the app-installed event lands.
- In the iOS install steps sheet the Share glyph sits inline with the steps text instead of on its own line above it.
- The adhkar reminder lead-time labels read naturally in English: "When the window opens", "15/30/60 minutes after it opens".

## v5.17.189 - Install invitation on Home

- A fourth Home invitation (below the adhkar grid, with the Hijri/Friday/Ramadan cards) invites a returning reader - three or more distinct active days, never a first run - to install the app. The action follows the device: the browser's own install dialog where it exists, otherwise a steps sheet per platform; the iOS sheet shows the real Share glyph and says plainly that only Safari can install.
- "Not now" stamps the existing 7-day deferral memory and the persisted day-dismissal; the dismiss X rests the card for the day. No new storage, no server, the About/Settings install rows are unchanged.

## v5.17.188 - Adhkar window reminders

- New opt-in reminders in Settings > Notifications: one toggle each for morning and evening adhkar, plus a lead-time select (at the window start, or 15/30/60 minutes in - default 30). Each window fires once per day and tapping the notification opens that adhkar category.
- Windows follow your real prayer times when a location is set (morning Fajr-to-Dhuhr, evening Asr-to-Isha, the same windows the Home badge uses) and fall back to fixed clock windows (4:00-12:00, 15:00-21:00) without one. If quiet-hours cancel is on, quiet hours win; a window that has closed or whose times can't be computed stays silent rather than firing late.

## v5.17.187 - Memorize mode polish

- Memorize bar on the Mushaf wraps cleanly at very narrow widths and 200% zoom: the label takes its own row and the Hide-again/End chips share the row below instead of squeezing or overlapping.
- Hidden-word blanks now paint as even rectangles (same geometry as the classic reader's cloze blanks) instead of uneven stacked tints. The blank paints on a pseudo-element over the untouched inline word span, so every word keeps its exact place and the printed line never re-wraps - locked by a new layout regression test at 390/320/195px.
- Internal: the renderAyahWords documentation block sits back on its function.

## v5.17.186 - Memorize mode on the Mushaf (first slice)

- Word-level memorize hide now works right on the Mushaf page: start it from the action sheet (or end it from the slim bar that appears under the top bar), and the session surah's words blank out in place on the page you are reading.
- The hide is display-only: every word keeps its exact span, tap target, keyboard order and tajweed markup, masked by a violet blank, so the printed line never reflows. Tap a blank to reveal the word (same reveal/Hide-again semantics as the classic reader), tap a revealed word for word study as usual.
- Ayah-end markers stay visible, hidden words stay labelled for screen readers, and the mask holds under forced colors. Ayah-level hide stays in the classic reader for now.

## v5.17.185 - Prayer month summary direction fix

- The "month · n prayers this month" line under the new prayer-log month grid now uses dir="auto" instead of a forced dir="ltr", so in Arabic it right-aligns with the panel instead of sticking to the left edge.

## v5.17.184 - Prayer log month view

- The Prayer log panel gains a read-only month grid: every day of the focused month shows its logged-prayer count (0-5) in fixed neutral buckets — 0, 1-2, 3-4 and all five — so a cell means the same thing in every month.
- Month navigation and a Today button browse back through the last twelve months (same window rule as the Statistics heatmap); the focus is ephemeral and a fresh open always lands on the current month.
- Same accessibility contract as the heatmap: labelled grid, per-cell role and aria labels, hidden day-of-week row, today ring, forced-colors preservation. Read-only by design — no editing from the grid, no streak mechanics.

## v5.17.183 - Meaning at the counter

- The Tasbih counter offers a quiet "Meaning" button for the active phrase. It sits outside the tap-to-count stage, so reading never increments, and the dismissible card opens inline below the controls — never over the dial.
- Every byte shown comes from the library as the user sees it (the content-visibility lens): translation and transliteration for each preset; virtue and source only for the exact matches astaghfirullah, la hawla and salawat; the three glorifications close with an honest link to General Remembrance; a custom phrase gets an honest "your own words" state. Nothing is authored or invented.
- English and Arabic chrome, aria-expanded/region wiring, and unit tests covering resolution, lens deletes and overrides, the open flag, view wiring and the no-authored-text rule.

## v5.17.182 - Undo the last count

- Tasbih and Focus offer a quiet "Undo last tap" for about a minute after a count tap made on that view. One level, no redo, no per-tap toast; the control simply disappears when the window passes.
- The undo rewinds the counter and that tap's counting statistics — per-day and lifetime totals, the favorite-category tally, and the streak recomputed. A tap that completed a cycle restores the count to target-1 and completedCycles-1, and saturation caps are honoured: a tap that hit a cap rewinds only what it actually added.
- Cross-midnight safe: the undo rewinds the day the tap landed on, never the day it runs on. Disclosed limits: the tap's history entry, the reading position and the day's itemIds stay — the undo rewinds counting, not the record that the reading happened.

## v5.17.181 - Every Hijri year calendar-note recurrence

- Calendar notes can repeat every Hijri year: the note fires on its start date's Hijri month and day in each following Hijri year, with the same optional end-date cap as the other repeating types. A note set on the 30th of a 29-day Hijri month fires on the month's last day.
- Offered in the existing recurrence select in English and Arabic. Unit tests cover the month+day match, the end-date cap and the short-month case.

## v5.17.180 - Never strand a paused speech engine

- Pausing Listen to all and then stopping, navigating or tapping another Listen left the speech engine paused, so the next utterance was silent. Per the Web Speech spec cancel() keeps the paused flag; every end path now resumes first. Both test stubs hid this by resetting the flag on cancel — they now match the spec, and regression tests cover pause then Stop, pause then navigate and pause then another Listen tap.

## v5.17.179 - Listen to all on the adhkar category view

- The category view offers Listen to all: the existing per-item Listen engine reads the visible items aloud in list order, once each, skipping hidden items exactly as the list does. An inline bar reports "Listening n of total" with pause and stop, and the current card keeps its usual playing highlight.
- The session stops on route change, on any other Listen tap and on any other speaker claim. Counters, targets and stats are untouched. Text-to-speech only, not recorded recitation; collections and favorites are a later slice.

## v5.17.178 - Make existing Zakat field notes visible

- Asset and debt notes appear under their inputs and are associated with aria-describedby. The existing Fitr per-person note has the same input association. Short help stays visible without tooltips or extra disclosure controls.
- Existing English/Arabic wording, calculations and disclaimer are unchanged. Narrow-phone, doubled-text and keyboard checks cover the notes and their input associations.

## v5.17.176 - Keep unsaved custom-authoring edits before closing

- Dirty custom item, category and library forms ask whether to keep editing or discard when closed with X, Cancel or Escape. Keep editing is focused by default, and the live form retains values, text selection, field focus and scroll. Reverted and untouched forms close immediately.
- Successful Save still closes directly, validation failure stays editable, and bundled-content overrides and other modals are outside this opt-in. No automatic saving, persistent drafts, browser history interception or before-unload prompt.

## v5.17.174 - Keep prayer timetable context on screen and in print

- Monthly prayer tables show the saved-coordinate context, resolved calculation and Asr labels, effective minute adjustments and an estimate/verify reminder. Unbound place names fall back to rounded coordinates. Valid saved zones are named without a misleading single DST offset.
- Settings and language changes rebuild the selected month together. Closing or replacing the modal removes its subscription. Print retains context and all day rows while hiding controls. Prayer calculations and calendar exports are unchanged.

## v5.17.173 - Share independent audio ownership tickets

- File playback, file resume attempts, verse source lookup, verse echo waits and recitation mirror attempts now use independent opaque tickets. Element identity and source intent remain separate checks.
- An explicit verse pause, speaker displacement or sleep expiry cannot be undone by a late offline lookup. Resuming an unresolved ayah starts a fresh owned lookup and publishes only after dispatch.
- Late file-resume completions cannot overwrite newer pause/play intent. Test resets never reuse ownership. No scripture, audible policy, pool or retry-order changes.

## v5.17.172 - Exercise same-document route readiness in smoke tests

- Core-route smoke uses hash navigation and waits for the matching active route before checking rendered content, avoiding WebKit fetch aborts caused by full page navigation. All console-error and uncaught-exception assertions remain unchanged. No production behavior changes.

## v5.17.171 - Share lazy-resource request ownership

- Eight singleton lazy tiers share request deduplication, generation/identity guards and configured cooldowns while retaining tier-specific validation, failure returns, logging and retry UI.
- Search bulk owners share abort lifecycle. Exiting and returning before old work settles cannot publish stale chunks or clear a replacement controller. Quran supports Search and look-alike study; tafsir keeps Search-only scheduling and bundled-edition rules.
- Deterministic tests cover synchronous reentry, stale success/failure ordering, empty data, cooldowns and bulk exit/return. English/Arabic browser tests cover meta and roots retry recovery and stale study-modal completion.

## v5.17.170 - Keep player settings reachable in short landscape

- Limit the file-player More panel height in short viewports and allow vertical scrolling, keeping the first controls on-screen and all later controls reachable. Portrait and desktop settings remain unchanged.
- English and Arabic regression checks cover 568x320, 667x375, 844x390 and 1280x500, including scrolling each control into the visible panel.

## v5.17.169 - Keep file-player settings inside narrow screens

- Anchor the More settings panel to the full player header at narrow widths in both writing directions. Remove the inherited 42vw strip cap so every control fits within the panel. No playback behavior changed.
- Browser regression covers 320, 360, 390, 700, 701 and 1280px in English and Arabic, including every control and volume slider.

## v5.17.168 - Share one sleep-timer controller

- File and verse playback share one sleep-timer controller, deadline, owner and interval. Countdown labels update each second; expiry pauses once and keeps position.
- Speaker ownership loss clears the previous timer and restores its base volume, including paused or docked owners. Same-owner track/ayah changes and the arbiter keep-list preserve it. File absolute fading and verse base-volume multiplication remain unchanged.

## v5.17.167 - Confirm nonempty counter resets

- Tasbih page/menu and adhkar Focus ask before resetting a nonempty counter, naming the phrase and showing count, target and completed cycles. Cancel is the default; truly empty counters do nothing. Only the existing counter reset is described, not history deletion.
- Review blocks counting and target changes, cancels pending Focus auto-advance, rechecks the exact live item before confirmation and rejects stale or duplicate confirms. Escaped long phrases, RTL count order, keyboard/modal cancellation and focus return are covered.

## v5.17.166 - Adjust Arabic reading size from Focus

- Adhkar Focus has a Reading size sheet using the existing shared Arabic-size preference, with 5% steps from 85% to 160%, current size, labeled controls and disabled bounds. The shared effect is explained in English and Arabic; Mushaf sizing is untouched.
- The final Focus style now honors the shared Arabic-size setting on phone and desktop. The sheet updates without replacing the reading view, preserves count/position/scroll and returns focus to its opener. Tests cover keyboard, modal containment, background swipe and route teardown.

## v5.17.165 - Save selected need-based duas to a collection

- Browse by need offers explicit temporary selection, with no items preselected, select-all, a live count and native labeled checkboxes separate from card controls.
- Create a named collection or choose an existing destination with a missing-item count preview. Cancel changes nothing; commit rechecks read visibility, preserves displayed order and appends only missing IDs. Selection clears on navigation or reload and never records mood history.

## v5.17.164 - Continue calendar events and Home recents

- Upcoming calendar events show exact counts for the remaining events in the current Gregorian year, with Show more in batches of five. Calendar month context and the estimate disclosure stay in place.
- The optional Home recents panel now counts the full eligible deduplicated history before taking its initial three cards, with Show more in batches of three. Missing and completed/dismissed entries no longer consume the initial slots. Browsing does not alter stored history.

## v5.17.163 - Continue root and study matches

- Root look-alike pairs page through the complete computed loaded-text pool, 12 pairs per page, with exact counts and explicit previous/next controls. Root and tab stay in the URL; hostile pages clamp to the available pool.
- Study-mode hadith previews show five of the exact loaded-index matches and link to all matches with the derived text query intact. The text-match and loaded-book disclosures remain unchanged.

## v5.17.162 - Browse hidden hadiths and older gifts

- Hidden-hadith recovery has an independent number/text filter, exact matching count and Show more in batches of 40. The reader's query, page and chapter stay separate; recovery state resets when changing books.
- Gift history has note/amount/date filtering, exact matching and total counts, and older entries in batches of 20. Browsing and deletion preserve the unsaved gift form; save and deletion preserve history filters. No bulk actions or currency totals added.

## v5.17.161 - Search every matching loaded hadith

- Cross-book hadith search counts every match in the loaded index, without the former 200-result cutoff. Ten cards render per page; the loaded-book scope remains explicit and missing-book downloads still require consent.
- Rebuilding or resetting the index invalidates cached queries so newly loaded books update totals. Pager targets follow the rendered clamped page. EN/AR regressions reach result 237, retain queries and verify no missing-book fetch.

## v5.17.160 - Expand every palette result group

- Capped palette groups show exact matching totals and See all. Expansion stays in the palette, preserves the query and other groups, and renders in batches of 60 without selecting, playing or navigating.
- Quran, tafsir, library and reciter providers supply complete matches before display windows apply. EN/AR tests cover isolated expansion, zero matches, keyboard/mouse and phone/desktop. No religious data changed.

## v5.17.159 - Browse the complete reciter catalog

- Audio catalog reports exact shown/matching totals and offers Show next 60 or Show all. Show all adds bounded batches, retaining filter, selected voice and scroll without starting playback.
- A selected voice outside the shown matches stays visible in a labeled, deduplicated row. Bilingual tests cover expansion, zero/boundary totals, Arabic normalization and selection/playback preservation. No reciter data changed.

## v5.17.158 - Full-width navigation submenus

- Expanded navigation sections put their child links below the section header instead of squeezing the parent label beside them. The parent link and disclosure remain separate controls; collapsed desktop rail and mobile drawer behavior are preserved.
- EN/AR regression checks cover every expandable section, parent text ranges, submenu geometry, keyboard disclosure and sidebar collapse. No religious content changed.

## v5.17.157 - Collection counts match the readable queue

- Home collection chips, collection tiles and detail totals now count the same read-eligible, deduplicated entries as Focus. Missing, hidden and deleted content is excluded without removing stored collection membership.
- Collection search shows matched-of-total, without changing the queue. Tests cover each hide/delete level, duplicates, missing entries, restoration and EN/AR phone/desktop rendering.

## v5.17.156 - Begin a collection again without losing progress

- Collection detail offers a quieter Start from beginning action alongside Continue only when the saved reading position differs from the first readable entry. It follows saved order, skips unavailable entries and ignores collection search.
- Existing Focus routing updates only the reading position. Counters, lifetime cycles, today's progress, history and collection order are preserved. Live-state click resolution, bilingual phone layout and keyboard activation have regression coverage. No religious data changed.

## v5.17.155 - Readable reciter identities

- Audio catalog names and metadata wrap instead of hiding behind ellipsis. Translation and whole-surah badges sit below the name instead of interrupting it. Selection and custom-delete controls remain separate. Other pickers are unchanged.
- EN/AR phone and desktop checks measure actual text fragments for all visible catalog rows and exercise custom selection and deletion. No catalog data or playback behavior changed.

## v5.17.154 - Continuous physical Mushaf page swipes

- Dragging the paper right reveals the next page from the left; dragging left reveals the previous page from the right, independent of UI language. Next/previous arrow and keyboard actions keep their book-navigation meaning. The swipe hint explains the distinction in both languages.
- Current and adjacent paper surfaces track the finger together and settle from the exact release position, without restarting an entrance animation. Cancel, reversal, boundaries, vertical scroll, pinch, route exit, reduced motion and disabled animation preserve navigation safety.
- Real Chromium touch input checks multiple in-flight frames, both page bounds, explicit page numbers and release continuity in EN/AR. Quran/Mushaf data is unchanged.

## v5.17.153 - Readable phone Mushaf location header

- Gives the phone Mushaf location title its own wrapping row above the six controls, keeping the full surah and Juz position visible without shrinking controls. Desktop layout and reading behavior are unchanged.
- Bilingual phone and desktop browser tests measure text fragments, control bounds, tap sizes and sequence order. No Quran or Mushaf content changed.

## v5.17.152 - Phone prayer times stay inside their cells

- Home prayer ribbon clocks wrap at the AM/PM space when a phone cell is too narrow. The complete time stays readable without shrinking text or overlapping the next prayer.
- Bilingual phone and desktop browser coverage measures actual text fragments, not only element boxes. No religious data changed.

## v5.17.151 - Keep the screen awake in Focus

- Adds an explicit session-only, default-off screen-awake toggle to adhkar Focus and collection reading sessions. Active status appears only after a browser grant; unsupported, denied, hidden and system-released states stay honest.
- Releases the Focus lock on exit, session change, page hide or visibility loss. A visible return re-requests only for an opted-in ongoing session. Generation guards release late grants after navigation or toggling off.
- Existing Mushaf fullscreen and Ambient wake-lock owners are unchanged. Nothing is persisted. Unit and EN/AR phone/desktop browser coverage checks denial, visibility return, collection continuity and late grants.

## v5.17.150 - Corpus-located LPMQ class treatments

- Adds 70 corpus-located annotations for two idgham groups under LPMQ only, supported by Pedoman Chapter II rule-level citations. All per-site visual checks remain Unknown; 11:42 is excluded. This is not a complete printed palette.
- Both reader surfaces, word inspection, course extension, answer keys, distractors, review, rule statistics and teaching rows use the selected convention. DAM remains observational only with no new rule colors.
- Stable rule-ID color overrides coexist with existing family choices and survive convention changes. Baseline detection and Quran/Mushaf text bytes are unchanged.
- Credits pin source attribution, PDF hash and exact locators. Corpus-unit, convention-isolation and bilingual browser checks guard the overlay.

## v5.17.149 - Tajweed convention preference and registry foundation

- Adds a canonical rules registry and parity-tested runtime mirror, named predicates, stable IDs and per-convention citation records. No classifier migration or Quran/Mushaf text changes.
- Saves a teaching-convention preference: Dar Al-Ma'arifah by default for new and existing users, with LPMQ one tap away. Existing per-rule toggles and family-color overrides survive switching.
- EN/AR settings and legend disclosures name both references, the recitation profile, source disagreement and the need for a teacher. The selector explicitly states that rendering is unchanged while verification is pending. This is a foundation, not completed dual-convention coloring.
- New rule families remain pending and shipping-disabled. Unverified sites are not annotated, taught or added to practice.

## v5.17.148 - read a collection as a Focus session

- Collection detail now offers Start or Continue, reading the saved collection order across categories. Hidden, removed and missing entries are skipped.
- A per-collection item bookmark survives exit, reload and reordering independently of ordinary category Focus. Arrows, keyboard, swipes and auto-advance use the same collection-aware queue; exit returns to the collection.
- EN and AR labels, recovery for deleted/empty collections, and unit/browser coverage for queue integrity and resume. Religious corpus bytes unchanged.

## v5.17.147 — saved-only scope in global search

- Adds a Saved chip beside All in global search: saved mode searches only favorites and collection items through the same index and ranking (domain savedIds option), with Quran/tafsir/roots/hadith sections excluded.
- The scope persists in settings.searchScope (sanitized), restored across navigation; distinct empty states for "nothing saved yet" and "no saved match". EN+AR.

## v5.17.146 — declarative noon/tanween prototype and cross-rasm evidence (candidate; not certified)

- Adds a small, test-covered declarative lookup for the mutually exclusive noon-sakinah/tanween next-letter family; contextual detection remains in the shared classifier.
- Incorporates cross-rasm audit instrumentation and corpus-backed regression candidates for variant tanween and hamza spellings. Canonical Qur’an/Mushaf text is unchanged.
- This is not a full Tajweed rewrite or scholarly certification. Full-corpus mismatch triage, remaining rule families, Node/CI, browser-glyph and source-backed review gates remain required.

## v5.17.145 — prayer names never break mid-word (ribbon, times list, resume card)

Phone-QA follow-up (2026-11-23): after the badge-crush fix, prayer NAMES
still wrapped mid-word in three places at 390px.

- Home ribbon ("Sunr ise", "Dhu hr", "Mag hrib"): the phone cell-tightening
  media rule was declared above the base cell rule, so source order silently
  discarded it and phones kept desktop padding. Moved after the base rule,
  plus a 3px track gap, 1px side padding and a 12px panel inset — all six
  names measured on one line, badges on their own line, no clipped times.
- Prayer times list ("Maghri h"): 16px flex gaps starved the 700-weight
  name by a pixel; phone rows now use an 8px gap (name measured at 86px).
- "Continue where you left off" ("A/d/h/k/a/r" stacked letters): a long
  nowrap resume value claimed the whole row; the name collapsed to 0px and
  the value overflowed the card. The name keeps a 10ch floor and the value
  wraps — verified with the exact reported state (Mushaf page 561 + Morning
  Adhkar · Surah Al-Ikhlas (×3)).

## v5.17.144 — set your city: Alexandria + seven more, and a Change-city button

Phone-QA report (2026-11-23, item 2): the one-tap city path "couldn't be
used" — the reporter's own city was not in the directory, and with a
location saved there was no way back to the picker at all. Alexandria
(الإسكندرية, Africa/Cairo) joins Cairo's row, plus Sanaa (Asia/Aden),
Tripoli (Africa/Tripoli), Mogadishu (Africa/Mogadishu), Kano (Africa/Lagos),
Lucknow (Asia/Kolkata), Dushanbe (Asia/Dushanbe) and Bishkek (Asia/Bishkek):
80 one-tap cities, each named EN+AR with a validated IANA zone. The
Alexandria row is pinned in the directory contract test, and the prayer
hero's place name now carries a Change-city button (EN+AR) opening the
location editor — the city select there applies the preset's zone, so it
composes with the v5.17.143 location-clock fix. Preset-chosen locations
also carry the preset id now, so the hero name re-localizes when the app
language changes (AR mode no longer shows a frozen Latin city name);
GPS and manual entries keep their own name.

## v5.17.143 — prayer times follow the saved location's clock

- Phone-QA fix (2026-11-23, item 3): `settings.prayer.timezone` was written by every location path (GPS, city preset, manual form) but never read — every view computed the UTC offset from the device, so a city saved abroad rendered times on the phone's clock and the "timezone setting" felt dead.
- New `js/domain/timezone.js`: `prayerClock()` resolves the stored IANA zone's offset and wall time via Intl (DST-correct per date), with an honest device-clock fallback when no zone resolves.
- Prayer view, Home ribbon, adhkar window ranking, live countdown tickers, Ambient, Ramadan suhoor/iftar, and the month timetable/ICS export all compute and compare on the location clock. The Prayer view names the zone beside the place name, and when the location's clock differs from the device's by 45+ minutes an honest note says which clock is on screen (EN+AR).
- Prayer alert scheduling still follows the device clock (unchanged, internally consistent); zone-correct alert arming is tracked as follow-up.
- Religious corpus bytes unchanged.

## v5.17.142 — Azkar cards: long adhkar stay scannable on phones

- The elder-mode x1.3 Arabic boost composes with the cap (body.is-elder override in the same 560px media query): an elder phone at scale 1.0 renders 36.4px, pinned by a spec assertion — the boost is never silently bypassed.
  Phone-QA report: on the Azkar list, long adhkar (Ayat al-Kursi) rendered
  oversized — at the maximum Arabic font scale a single card grew to ~1450px,
  three words per line. Scrolling card lists (azkar and hadith cards, the
  reflection panel) now cap the effective Arabic scale at 1.25 below 560px
  via --fs-arabic-card-list; the mushaf reader, focus mode and the tasbih
  stage keep the full 0.85-1.6 range. Desktop is unchanged. Pinned by
  tests/e2e/azkar-arabic-cap.spec.js (phone cap + full desktop range + full
  Quran-reader range on the phone).

(v5.17.140 and v5.17.141 are held by branches still in review.)

## v5.17.141 — prayer ribbon: badges no longer crush prayer names on phones

User report from a phone QA pass: on the Home "Today's prayers" card, the two
cells carrying a live Now/Next badge (Sunrise and Dhuhr at that hour) rendered
their prayer names as one-letter-per-line vertical strips, the times overlapping
the neighbours. Six columns at phone width leave ~45px per cell; the badge pill
cannot shrink, so the flex topline starved the name to its minimum (a single
letter, `overflow-wrap: anywhere`). The topline now wraps: when name and badge
do not fit side by side the badge drops to its own line, and the name renders
exactly like its unbadged neighbours. Pinned by a new EN+AR phone-viewport e2e
spec that fails on the old CSS and passes on the new.

(The jump from v5.17.139 past v5.17.140 is deliberate: that number is held by
the tajweed-interpreter integration branch, still in review.)

## v5.17.139 — cross-rasm Tajweed alignment, and what it did not fix

Lands the crew's fix for ledger row 99. Three branches attempted it; the
single-commit mainline candidate was adopted because it is the only one whose own
alignment test passes.

- **Madd Badal no longer depends on which rasm you read.** The Qur'an corpus spells
  hamza+madd as `U+0623 U+0653` (alef-with-hamza + madda-above); the Mushaf spells it
  `U+0654 U+064E` (hamza-above + fatha) after a tatweel. The old `signaled` test looked
  only for madda-above, so Badal silently fell through to `madd_2` on 267 ayahs in the
  Mushaf. Both spellings are now recognised, and the span is anchored to the untouched
  source glyphs rather than to the hamza's letter cell.
- **Madd Iwaḍ accepts both tanween-alif encodings.** The corpus ends these words with
  `U+0657`, the Mushaf with a full `U+064B U+0627`. Only the latter read as an
  ayah-final stop, which added a spurious Iwaḍ to 716 Mushaf ayahs. The inverted form
  is now honoured **only** in the final shape, so its ordinary dammatan meaning
  elsewhere is untouched.
- **U+06E2 is read as an Iqlab signal in its own right.** It was previously honoured
  only when a separate tanween mark accompanied it, so the same boundary resolved
  differently depending on which file the ayah came from.
- **Glyph offsets are now identical across both rasms** — 0 divergences, down from one
  per Mushaf-only tatweel+dagger-alif sequence.
- **The same ayah is now coloured the same way in both readers** on 6,126 of 6,236
  ayahs, up from 5,015. Measured, not estimated: `npm run audit:tajweed-rasm` over all
  114 surahs and all 604 Mushaf pages.
- **The practice pool was regenerated** from the corrected classifier, so the
  pool-coverage gate in `tests/tajweed-corpus-sweep.test.js` holds.
- **The corpus sweep's collision inventory was re-pinned at seven pairs.** Four are new
  and they are the fix working, not new defects: now that U+06E2 can stand alone,
  words like `صُمُّۢ` and `بَصِيرُۢ` legitimately carry Iqlab on the same written unit as
  ghunnah or tafkhim — the same two-phenomena-one-unit class the pre-existing
  `ghunnah+idgham_*` pairs already documented. Both spans stay enabled and
  independently toggleable.
- **A CI job now runs the cross-rasm diagnostic** and publishes the JSON as a 30-day
  artifact, so a future rasm divergence surfaces on every change instead of at review
  time.
- **Religious corpus bytes unchanged.** No Qur'an or Mushaf text was edited, no
  citation was invented, and no row was closed by this release.

**Still open, and not fixed here.** 110 ayahs still differ between the two readers,
all of the same family: a tanween whose Iqlab mark is attached in one rasm and
expressed structurally in the other (`أَبَدَۢا` vs `أَبَدًۢا`). Ledger row 99 stays
OPEN for that residue plus browser and scholarly review; this release is not a
certification that the classifier is correct.

## v5.17.138 — the Tajweed integration branch, merged and made honest

Resolves the interrupted merge of `integration/tajweed-clean-mainline-2026-10-09` into
main (8 conflicted files, unmerged at the start of this session) and repairs the
defects the union exposed. v5.17.137 was committed with a red test; this release
is the first one in the series whose `npm run check` I have actually read.

- **The merge itself.** Both sides had worked the same files. Where they disagreed on
  _content_, both changes were kept: the `--tw-user-*` colour-override layer from the
  integration branch, and the `madd_4_6` rule, the exact Muqaṭṭaʿāt skeleton guard and
  the Kaf recognition from main. Where they disagreed only on prettier's line
  wrapping, the house style won. The three docs conflicts were reconciled by union:
  the longer corpus report and handoff history are both preserved, with the superseded
  mainline checkpoints kept as audit trail under an explicit correction banner.
- **Alternate citations are visible again.** The runtime mirror had reduced each
  registry `also` entry — stored canonically as `{work, lines, review}` — to a bare
  work id, which indexed `TAJWEED_WORKS` to `undefined` and silently dropped every
  alternate citation from the Mushaf legend. The mirror now preserves the whole
  record, adds the work's URL when it has one, and the registry test compares complete
  runtime objects against canonical JSON rather than a hand-picked field list.
  Citation locators are localized: `ch. 5` → `الفصل 5`, `qalqalah section` → `باب القلقلة`.
  (`OPEN-ISSUES` 92, 94.)
- **A user's Tajweed colour can no longer be shadowed by a dark paper.** `applyTajweedColors()`
  wrote `--tw-*` at the document root while night/amoled/royal-black papers declare the
  same property names locally, so the paper default could win over the learner's pick.
  Picks now live in an isolated `--tw-user-*` layer that no paper scope declares, and
  each coloured rule reads `var(--tw-user-*, var(--tw-*))`. All 18 override variables are
  pinned, along with the paper defaults they must not override. **No browser cascade
  evidence yet** — that gate stays open. (`OPEN-ISSUES` 95.)
- **Lesson examples can no longer point at ayahs that do not exist.** The pool filter
  only checked the global 1–114 / 1–286 envelope, so 114:286 survived although An-Nas
  has 6 ayahs. Examples are now validated against canonical per-surah counts and fail
  closed when metadata is unavailable. No Qur'an text and no ayah count was edited.
  (`OPEN-ISSUES` 96.)
- **The practice pool is regenerated from the merged classifier**, so it gains the two
  rules the merge introduced (`izhar`, 1,323 ayahs; `madd_4_6`, 2 ayahs) and loses the
  rows the merge invalidated. The old `>= 5 rows per rule` gate could not be met for
  `madd_4_6`, which the Qur'an reaches at exactly 19:1 and 42:2 — five rows would mean
  inventing drill material. Both pool gates now require _complete corpus coverage_
  instead, which is strictly stronger, and `tests/tajweed-corpus-sweep.test.js`
  re-derives every rule's count across all 114 surahs so the clamp cannot hide a pool
  that silently lost or gained rows.
- **`izhar` is a real rule now** in both the canonical registry and the runtime mirror,
  with the metadata parity check that was missing when the lesson pointed at
  `izhar_shafawi`. (`OPEN-ISSUES` 79.)
- **Two stale test fixtures corrected, not weakened.** The Mutashabihat cache guard gave
  surah 1 and surah 2 identical text inside one corpus, so the pair it called spurious
  was correct — the guard now varies each ayah and additionally pins that a forced
  rebuild returns the same result. The backfill expectation hard-coded an older
  classifier's Fatiha row; it is re-derived, and the comment records that the divine
  name's lām is _not_ tafkhīm after `بِسۡمِ`.
- Ledger reconciled to **94 rows** (was 88/92 across the two branches); rows 91 and 92
  from main were renumbered 97 and 98 to make room for the integration branch's 91–96.
  No row was closed by this merge: every OPEN row still needs the native, browser, or
  scholarly evidence its own text names.
- Religious corpus bytes unchanged.

## v5.17.137 — actionable navigation sections and a reachable rail collapse

Merges the two open branches from the other agent and repairs what they needed.

- **Nav sections are actionable.** Each hierarchical door is now a real link with a separate chevron disclosure control beside it, so a section label is never a control that only looks tappable (`OPEN-ISSUES` 74). `nav.expand`, `nav.collapse` and `nav.toggleSection` ship in EN and AR.
- **Desktop rail collapse is reachable** (`OPEN-ISSUES` 73): the collapse control existed in code with no working affordance.
- **Prayer-method provenance restored** (`OPEN-ISSUES` 63): `compactPrayerMethodLine` appends `prayer.methodSource` whenever the method carries a source body, in both languages, so the hero no longer states an uncertified calculation source as fact.
- The v5.17.136 disclosure fix holds through this change: `open` on `<details>` is user-owned, and the nav sections keep state-driven semantics via `data-open-controlled`.
- One raw `z-index` from the merged branch was moved onto the existing `--z-raised` token, whose comment already documents exactly this use ("local stacking above a sibling").
- Religious corpus bytes unchanged.

## v5.17.136 — adopt v5.17.135, then fix the regression it shipped with

Adopts the v5.17.135 source ZIP (checksum `5e724741e5ebaf5…23252` verified against the published value) and repairs what it carried. Real Chromium evidence, not source reading, drove every item.

- **REGRESSION FIXED — every `<details>` on `#/audio` collapsed when you touched anything inside it.** v5.17.135's new `audio-sleep-cycle` button dispatches `setAudioPlayer`, which re-renders the route, and the patch engine stripped the `open` attribute because the view never modelled it. Measured against v5.17.126, which preserved it: 5 disclosures open before an interaction, **0 after** at 135. The sleep ladder was therefore one rung per panel opening — **5 re-opens per 6-tap walk** at all twelve viewport × language × theme cells. `open` on `<details>` is now treated as a user-owned toggle like `value`/`checked`; the Settings accordions, nav doors and prayer panel opt back in with `data-open-controlled`.
- **REGRESSION FIXED — the Home panel switch was a dead control.** `resolveHomePanels()` only places a panel on Home if it is in the saved order, and only the up/down buttons ever wrote that order. Unticking a panel's switch changed `hiddenHome` and nothing appeared: nine of twelve panels were unreachable by any labelled action. The switch now reports where the panel actually is, and ticking it appends the panel to the order.
- **Binary/geometry claims re-measured:** the sleep control is one line and unclipped in EN and AR at 360/393/1024 (79–114px of content in a 258–641px box); the first harness pass reported wrapping because it divided the button's height by its line-height, which counts padding.
- **Six browser specs re-pointed** to the real user path rather than the pre-v5.17.122/133 DOM: open the Setup disclosure, the Tasbih options, the player bar's "more"; tap the Azkar _door_ instead of a collapsed sub-row; count on a counter whose target exceeds 1; follow the word-study step into Study Mode; accept `#/settings/onboarding`.
- **`touch-targets` now derives its census from the DOM** instead of requiring a sub-44px control to exist — it had been failing whenever the compact controls grew, which improves the pointer contract.
- **Known red, deliberately:** `smoke.spec.js` expects the `Source (unverified):` qualifier on the prayer method line. `data/prayer-methods.json` records MWL as `verified: false` and `data/SOURCES.md` documents that only secondary corroboration exists, but the v5.17.x compact hero line dropped the qualifier and now states an uncertified source as fact. Restoring the qualifier is a worship-surface copy decision and is left to the owner; the test stays red rather than have the guarantee edited away.
- Religious corpus bytes unchanged: the only `data/` files touched are `SOURCES.md` and the generated `data/manifest.json`.

## v5.17.135 — Offline Essentials moved into the primary decision surface

The owner-machine Chromium evidence showed the essentials switch could be below the initial viewport on the Offline route. The switch is now rendered immediately after the route lead, before detailed storage meters, audio cache and management information. This is a hierarchy correction, not an addition of another control layer. Browser recertification remains required.

## v5.17.133 — evidence-driven Home/navigation deslopification

This local release responds directly to the supplied v5.17.126 Chromium evidence and the v5.17.132 hostile review. The mobile seven-door shell again uses an indicator rather than a filled active pill, and the Home single-item resume state no longer consumes dashboard-sized vertical space.

Browser certification is still pending; these changes must be recaptured by the owner-machine Chromium matrix before being called visually verified.

## v5.17.132 — Hostile import-boundary hardening

- Local JSON backup and family-plan files above **8 MiB** are rejected before the app invokes `FileReader`/`JSON.parse`, reducing memory-pressure and parse-DoS exposure on low-end devices.
- Family-plan Tasbih target maps reject `__proto__`, `constructor`, and `prototype` keys.
- Added hostile boundary regression coverage.
- In-app Hadith provenance wording no longer makes a blanket CC0 claim while the exact upstream translation/source rights chain is under review.
- No religious corpus bytes changed.

## v5.17.131 — Offline storage honesty

Offline → Manage offline storage now exposes a user-controlled persistent-storage request where the browser supports the Storage API, and reports granted / declined / unsupported outcomes in EN + AR. The UI explicitly warns that persistent storage is not unlimited and recommends recent backups. README documents browser-managed storage eviction and the limits of exact background prayer alarms on web platforms. No religious corpus bytes changed.

## v5.17.130 — Accessible last-resort error screen

The unrecoverable render-error surface now uses the app's semantic typography/colour tokens instead of inline hardcoded styling, declares its active language/direction, and keeps its emergency controls legible in forced-colors mode. Reload and Reset behavior are unchanged. No religious corpus data changed.

## v5.17.129 — Action-affordance audit continuation

The action-affordance audit continued only where a failed operation has a direct, idempotent recovery path. Full-surah playback startup failures, lazy modal chunk loads, custom Adhan import failures, offline-download attempts made while offline, single-surah audio downloads, and verse-pack downloads now expose a localized **Retry** action. Validation failures, known-missing media, quota/storage conditions, generic delegated-handler errors, and ordinary status toasts intentionally remain without actions. No religious corpus bytes changed.

## v5.17.128 — recoverable load failures get direct Retry actions

- Qur’an metadata and surah lazy-load failures now offer a direct **Retry** action that re-runs the same load path.
- Mushaf navigation, Find-result, jump, and surah-entry page-load failures now offer a direct **Retry** action for the exact requested page.
- Ordinary status/success toasts remain transient and actionless; this pass only adds recovery actions where the next safe action is unambiguous.
- Added source-level regression coverage for the retry contracts.
- No religious corpus bytes were intentionally modified.

## v5.17.127 — Settings palette/typeface affordances and Offline essentials hierarchy

- Palette selectors visibly use their palette colour token instead of being flattened to the surface colour.
- Arabic reading typeface choices are specimen cards with readable preview, name, and explanatory copy; the Mushaf font remains separate.
- Offline essentials is promoted into the primary Offline decision surface; detailed cache/group management remains progressive disclosure.
- No religious corpus bytes were changed.

## v5.17.126 — hostile-review remediation: Home, invalid Qur’an routes, and picker resilience

- **Home composition restored:** identity/orientation now precedes Today, Start Here follows Today, and Next for you follows the daily core. Today’s Progress stays inside Today instead of appearing under Next.
- **Desktop Home geometry:** removed the stale two-column desktop.css rule and pinned a late single-column Home guard so wide screens use the available content rail without becoming a dashboard.
- **Invalid Qur’an deep links:** numeric IDs outside 1–114 now resolve immediately to an explicit not-found state with an accessible heading; they no longer enter an indefinite skeleton path.
- **Audio / reciter resilience:** long reciter names and whole-surah mode badges wrap in the reciter picker, onboarding picker, and Mushaf page-play picker instead of forcing one-line clipping.
- **Hostile-review lint defects:** imported QUIZ_LIBRARY_ID correctly, removed the duplicate mushafPageFind i18n import, and replaced the browser-global HTMLDetailsElement reference with a tag-name check.
- **Evidence discipline:** added the v5.17.125 hostile-review assessment and a browser rerun packet for v5.17.126. The local Chromium run remains the authority for final visual certification.
- No religious corpus bytes were modified.

## v5.17.125 — Tajweed Practice retry affordance

- When a Tajweed practice round cannot load any questions, the failure toast is now assertive and offers a direct **Retry** action using the exact same rule and answer mode.
- Ordinary status toasts remain transient and actionless; this pass only adds an action where the user has an obvious recovery path.
- Added bilingual regression coverage for the retry affordance.
- No religious corpus bytes changed.

## v5.17.124 — Open-issues ledger reconciliation

- Re-verified `OPEN-ISSUES.md` against the current source and moved the Tasbih counter-integrity item (#19) to RESOLVED, backed by `tests/tasbihCaps.test.js`.
- Reconciled the old search-loading item (#48) to RESOLVED after the v5.17.103/119/120 search honesty and root-panel fixes; the proof now lives in the search regression tests.
- Updated the ledger counts so the durable issue document no longer claims two already-fixed defects remain open.
- No application corpus data changed.

## v5.17.123 — Reduced-motion press feedback

- Suppressed active-press scale transforms for navigation and shared buttons when either the in-app **Reduce Motion** setting or the OS `prefers-reduced-motion` preference is active.
- Preserved ordinary press feedback for users who have not requested reduced motion.
- Added a motion regression contract covering the shared interactive chrome.
- No religious corpus bytes changed.

## v5.17.122 — Settings setup hierarchy

- Renamed the Settings shelf from “Setup & about” to **Setup** so it no longer implies that About lives inside Settings.
- Collapsed the optional first-run doors behind one native disclosure; setup links and the re-show-introduction action remain unchanged and bilingual.
- Kept the disclosure separate from the twelve setting accordions so the Settings index does not gain another peer-level configuration row.
- Preserved the exported `deferredSetupHTML` contract for existing callers/tests.
- No religious corpus bytes changed.

## v5.17.121 — Settings Compare C hierarchy

- Replaced a nested second `<summary>` inside the Compare `<details>` with a non-interactive subsection heading for Compare C.
- Removed the misleading disclosure affordance while preserving Compare B/C controls, translation selection, and default Tafsir settings.
- Added regression coverage; no religious corpus bytes changed.

## v5.17.120 — Global Search root-panel cleanup

- When root-aware search finds no related root family, the global Search view now omits the empty Roots panel entirely.
- Preserved matched-root expansion and existing root chips.
- Removed the obsolete `search.scopeRoots` EN/AR strings and updated the root-aware view contract.
- No religious corpus bytes changed.

## v5.17.119 — Global Search Hadith honesty

- While the Hadith catalog exists but its cross-book search index is still empty during first build, the global Search breakdown now shows `Hadith: —` instead of falsely claiming zero results.
- Genuine zero-result queries still report `Hadith: 0` once the index contains records.
- Added regression coverage; no religious corpus bytes changed.

## v5.17.118 — RTL disclosure affordance

- Fixed About and Audio/Reciters disclosure chevrons so the collapsed state points toward hidden content in RTL as well as LTR.
- Opening a disclosure still points downward in both directions.
- Added regression coverage; no religious corpus bytes changed.

## v5.17.117 — Audio/Reciters hierarchy

- Kept reciter search/selection and the selected full-moshaf download surface as the immediate listening task.
- Moved verse voices, playback defaults, verse-pack management, saved queues, and custom-reciter authoring behind one progressive-disclosure grammar.
- Preserved all playback/download handlers, data, and bilingual labels.
- Added regression coverage; no religious corpus bytes changed.

## v5.17.116 — About hierarchy

- Kept About identity and capabilities visible as the human-facing entry point.
- Moved the feature guide, privacy explanation, source/provenance details, and install/offline guidance into native progressive disclosures.
- Preserved all links, provenance copy, installation behavior, and bilingual content.
- Added EN/AR hierarchy regression coverage; no religious corpus bytes changed.

## v5.17.115 — Category action hierarchy

- Kept **Focus session** as the single category-header action.
- Moved By-heart and Quiz modes into the existing section options menu so reading entry is not surrounded by competing mode buttons.
- Added bilingual menu labels and regression coverage.
- No religious corpus bytes changed.

## v5.17.114 — Offline management hierarchy

- Kept Download all + storage meter + progress as the primary offline task.
- Group-by-group downloads, storage mode, study-data clearing, compression/essentials preferences, and audio downloads now live under one **Manage offline storage / إدارة التخزين دون اتصال** disclosure.
- Added bilingual summary copy and responsive styling.
- No religious corpus bytes changed.

## v5.17.113 — Settings reciter metadata wrapping

- Fixed the Settings reciter/translation/tafsir selector rows so the row title can actually wrap long bilingual names instead of inheriting the global single-line ellipsis rule.
- Preserved 44px+ touch height and constrained the row/name widths so the fix does not reintroduce horizontal overflow.
- Added a regression trap for the exact CSS cascade defect.
- No religious corpus bytes changed.

## v5.17.112 — Checklist history hierarchy

- Kept today’s checklist progress, streak, and the Prayer / Adhkar check-in groups immediately usable.
- Moved the seven-day history strip behind **Last 7 days / آخر ٧ أيام**.
- Added bilingual disclosure copy and restrained responsive styling.
- No religious corpus bytes changed.

## v5.17.111 — Statistics hierarchy cleanup

- Reduced the visible Statistics overview to four high-signal metrics: total recitations, reading today, current streak, and active days.
- Moved longest streak, rolling-month totals, average/day, daily goal, streak coaching, top surahs, memorization digest, weekly chart, heatmap, and most-read breakdown behind one native **Detailed activity** disclosure.
- Kept Garden and Certificate as compact navigation links instead of competing with the metric overview.
- Added bilingual EN/AR regression coverage and responsive disclosure styling.
- No religious corpus bytes changed.

## v5.17.110 — Tasbih focus cleanup

- Keep phrase selection, the Arabic dhikr, counter, progress, and reset in the immediate counting flow.
- Move target editing, floating-counter setup, and custom-phrase authoring behind **Counter options / خيارات العداد**.
- Preserve all existing targets, custom entries, persistence, and counting behavior.
- Add bilingual progressive-disclosure coverage; no corpus data changed.

## v5.17.109 — Qibla hierarchy cleanup

- Keep the compass, direction, and distance as the primary Qibla surface.
- Move location accuracy and magnetic-declination methodology into a progressive Details disclosure.
- Preserve the live heading-error row and calibration walkthrough.
- Add EN/AR regression coverage; no religious corpus data changed.

## v5.17.108 — Zakat progressive disclosure

The annual Zakat calculator remains the primary working surface. Zakat al-Fitr and saved assessment/hawl history are now progressive disclosures with compact bilingual summaries, preserving their existing calculations and actions. No corpus data changed.

## v5.17.107 — Ramadan secondary disclosure

- Kept the live Ramadan state prominent while moving the night-worship planner and Suhoor/Iftar reminder controls behind native progressive disclosures.
- Collapsed summaries retain useful status: Taraweeh/I'tikaf/last-ten counts and active reminder count.
- Converted Explore from a generic panel into compact navigation.
- Added bilingual EN/AR summary copy and regression protection.
- No bundled religious corpus bytes were modified.

## v5.17.106 — Calendar fasting progressive disclosure

- The Calendar remains focused on the dual-date month grid instead of presenting voluntary fasting management as three consecutive panels.
- Voluntary fasting is now a native **Fasting** disclosure with a concise collapsed summary showing today's state and fasting count.
- Existing category toggles, reminder time, notification controls, today logging, upcoming days, and history remain unchanged inside the disclosure.
- Calendar-sheet navigation to fasting now opens the disclosure before scrolling to it.
- Added regression coverage for the disclosure structure and landing behavior.
- No Qur’an, Hadith, Azkar, or other bundled religious corpus bytes were modified.

## v5.17.105 — Mushaf location hierarchy cleanup

- The Mushaf top bar location (surah + juz) is now a quiet, read-only context label instead of a pill-shaped button.
- The adjacent **Jump** control remains the single explicit navigation entry point, eliminating duplicate controls for the same Jump surface.
- Preserves the existing location text, bilingual rendering, page turning, fullscreen controls, bookmarks, Find-on-page, and Jump behavior.
- Added a regression contract requiring exactly one explicit `mushaf-open-jump` control in the top-level reader surface.
- No Qur’an, Hadith, Azkar, or other bundled religious corpus bytes were modified.

## v5.17.103 — Search result availability honesty

- Global Search no longer reports `Quran: 0` or `Azkar: 0` while the corresponding corpus is unavailable/loading; unavailable searchable tiers display an em dash.
- Added regression coverage for loading-state count honesty.
- No religious corpus data changed.

## v5.17.102 — Qur’an search → Mushaf continuity

- **Search → Mushaf:** Tafsir search results now offer the same exact Mushaf page/ayah continuation as direct Qur’an hits whenever the canonical ayah→page map resolves.
- **Search honesty:** root-expanded Qur’an hits explicitly disclose the related root that caused the expansion instead of appearing indistinguishable from exact text matches.
- **Mushaf link clarity:** search results now label the visible destination as `Mushaf · p. N` / `المصحف · ص N` rather than an unexplained page abbreviation.
- **Navigation safety:** reader and Mushaf links remain sibling anchors; unresolved/corrupt page mappings produce no dead link.
- No Qur’an, Hadith, Azkar, or other bundled religious corpus bytes were modified.

## v5.17.100 — Hadith contents + provenance cleanup

- Replaced the permanent chapter-chip wall in the Hadith reader with a native, progressively disclosed Contents section. The current chapter remains visible in the summary so readers retain orientation without consuming the reading surface.
- Preserved All chapters and Bookmarked as the first navigation targets; chapter rows remain simple list controls rather than card/chip tiles.
- Added compact book coverage metadata to About this book.
- Clarified Hadith text provenance in the book details using the existing CC0 hadith-api source record; no new religious attribution was invented.
- Added bilingual strings and regression coverage for the new disclosure grammar.
- No bundled religious corpus bytes were modified.

## v5.17.99 — Home theme preference moved to Settings

- Removed the Daily Ayah theme filter chips from the Home verse surface so the reading card stays focused on the verse rather than exposing configuration inline.
- Added the same theme control to Settings → Content with bilingual explanation; the underlying `dailyAyahTheme` setting and selection logic are unchanged.
- Removed the now-unused `home.verseTheme` translation key.
- Cleaned a stale CSS comment that described the removed decorative Shahada treatment.
- No religious corpus bytes were modified.

## v5.17.98 — Hadith references and reader-depth refinement

- **Hadith reader:** added an explicit, source-native Reference line inside Details (collection + hadith number).
- **Arabic/English:** reference label is available in both UI languages.
- **Prayer:** preserved the reading-first Prayer hierarchy and calculation disclosures from v5.17.97.
- **Integrity:** no sacred corpus bytes were changed.

- **Prayer surface:** removed the duplicate six-tile Prayer tools grid from the main Prayer page; the existing Prayer view menu remains the single secondary navigation point.
- **Next-prayer focus:** the hero now shows only the concise calculation method + Asr convention summary; provenance and adjustment detail stay in the deliberate calculation sheet.
- **Calculation transparency:** calculation settings now progressively disclose method definition, provenance, local calculation basis, fine-tuning offsets, and iqama display settings instead of presenting every control at once.
- **Bilingual correctness:** Standard and Hanafi Asr conventions now have explicit English/Arabic labels instead of raw internal enum names.
- **Regression repair:** restored the missing bilingual `hadith.grading` key exposed by the previous reading-first refactor.
- No religious corpus data or prayer calculation constants were changed.

## v5.17.96 — Reading-first Hadith, Azkar details isolation, and sacred-text cleanup

- **Hadith reading surface:** book-reader metadata is now progressive disclosure. The default hadith surface foregrounds the number, Arabic/translation and useful action controls; collection, chapter, narrator, grade explanation and personal notes move behind native **Details**.
- **Hadith book context:** author, book description and source/provenance are available behind **About this book**, keeping the reader header focused on the text.
- Keeps the manually validated Azkar tap/count timing unchanged while separating the reading surface from metadata.
- Makes the Azkar `Details` disclosure independent from counting and moves supplementary metadata into it.
- Removes the Home Shahada decorative banner and the intrusive onboarding strip.
- Fixes mobile Settings title wrapping, compact English header pressure, invalid Qur’an route handling, and clipped audio metadata.
- Regenerates the agent map and repairs its route-label parser so labeled routes remain represented in the generated spine.
- Removes obsolete orphan i18n keys left by retired Home/You grouping surfaces.
- Updates regression fixtures so optional Home panels are tested only when explicitly opted in.
- No religious corpus data was changed.
- Browser/Chromium certification remains **NOT VERIFIED** in this workspace because the environment blocks local/file URLs and Playwright dependencies could not be installed from the available npm cache.

## v5.17.94 — Focused Azkar reading surface and Home reverence cleanup

- **Azkar reading surface:** category reading now foregrounds the Arabic dhikr and live count while moving translation, transliteration, virtues, grade, repetition target, reference, notes, and review metadata behind a native **Details** disclosure.
- **Interaction correctness:** the Details summary is no longer swallowed by the card's counter-tap delegation, so opening Details never increments the dhikr. Existing tap/count timing is preserved.
- **Bilingual:** the expanded metadata labels are paired in English and Arabic.
- **Home reverence:** removed the decorative Shahada footer/banner from Home. Sacred text is no longer used as ornamental chrome there.
- **Home focus:** removed the intrusive onboarding/setup strip from the worship surface rather than making Home another dashboard.
- **Mobile repair:** fixed the 360px Settings title collapse, tightened the English mobile topbar, and prevented the audio reciter badge from clipping.
- **State repair:** invalid Qur'an routes such as `id=99999` now resolve to an explicit not-found state instead of a permanent loading skeleton.
- **Offline shell:** added `js/views/studyContext.js` to the service-worker APP_SHELL and stamped the release cache version to v5.17.94.
- **Regression coverage:** added Azkar Details/counter separation tests, bilingual reading-surface tests, Home sacred-text/onboarding contracts, and the mobile Settings safeguard.

Browser/Chromium certification is **not claimed from this workspace** because the repository dependencies could not be fully installed from the available npm cache/network.

No religious data was changed.

## v5.17.93 — Tafsir becomes a clearer part of ayah study

- **Study continuity:** the Tafsir surface now opens with an explicit ayah context (`surah:ayah`) so the commentary is visibly attached to the exact text being studied rather than looking like a generic source browser.
- **Source transparency:** the active edition's name, author and category are presented together above the commentary. The author is no longer duplicated inside the body.
- **Responsive:** the source metadata collapses cleanly on narrow screens and uses existing design tokens only.
- **Bilingual:** the new source-context label is EN/AR paired; the Qur'anic reference remains numeric and direction-safe.
- **Regression:** focused Tafsir/Qur'an/Mushaf suites pass, including English/Arabic direction and source rendering.

## v5.17.92 — Full Word Study from the contextual rail

- **Word-study depth:** selecting a word inside the Mushaf Study rail now exposes a deliberate **Open word study** action for the complete lexical surface; the inline rail remains the quick contextual layer rather than trying to duplicate the entire Word Study view.
- **Exact-word continuity:** the action carries the exact surah, ayah, word index, and tapped surface into the existing Word Study modal, using the same resolver as direct word taps.
- **Bilingual:** the new action is localized in English and Arabic with no new data or religious copy.
- **Regression:** 29/29 focused tests pass, including Study Tray, Mushaf Study Rail, Study Context, and the new v5.17.92 tests.

## v5.17.91 — Qur’an study context survives the learning loop

- **Mushaf study context:** exact ayah origin is preserved when the learner moves from the inline study tray into Roots, Tajweed Course, or Look-alike Ayat.
- **Return-to-ayah control:** related study views expose one quiet, bilingual return path to the originating ayah instead of relying on browser-history luck.
- **Context propagation:** Tajweed lesson examples and study-tray journey links keep the originating ayah context intact.
- **No route/dashboard sprawl:** the context is URL-backed navigation metadata, not a new dashboard or persistent panel.
- **Regression:** 289 tests / 58 suites pass in the focused Qur’an/Mushaf/Tajweed/Word Study run.

## v5.17.90 — Tajweed lessons become real teaching examples

- Tajweed rule lessons now show **real Qur'anic ayah text**, loaded from the app's own bundled corpus, instead of presenting example ayahs as reference numbers alone.
- The same deterministic Tajweed classifier used by practice marks the relevant span inside each lesson example, so **Learn → See → Practice** uses one source of truth.
- Each example keeps a direct **Open ayah** path back to the Qur'an reader.
- Lesson examples remain Arabic in both interface languages; only surrounding UI chrome is localized.
- Added regression coverage for bilingual lesson rendering, rule highlighting, and the expanded lesson surface.
- Fixed an Arabic course-copy typo discovered during the audit.

## v5.17.89 — Mushaf contextual study rail

- Ayah taps now open the contextual Study rail beneath the Mushaf paper.

## v5.17.88 — Unified ayah study journey

- Added a compact **Continue studying** strip to the inline ayah study tray.
- From the same ayah, the user can move directly to **Tafsir, the selected word's root, Tajweed course, memorization, or Mutashabihat** without losing the ayah context on routes that support it.
- The root destination appears only when a selected word has a real root; no fabricated fallback is shown.
- Added English/Arabic labels and restrained Mushaf/Qur'an styling for the new study bridge.

## v5.17.87 — Qur'an study gateway + teach-before-drill Tajweed

- The classic Qur'an index now exposes a restrained study gateway for the four major study depths already shipped: Mushaf, Word Study, Tajweed course, and Look-alike Ayat. This improves discoverability without moving them into a generic dashboard or changing the settled Qur'an navigation hierarchy.
- Tajweed course rule rows now expose two distinct intentions: **Learn** opens the sourced teaching lesson; the existing rule action remains the drill. A learner no longer has to infer that tapping a curriculum rule immediately starts a quiz.
- Tajweed rule lessons now surface their citation directly beside the definition, before the example ayahs and drill CTA.
- All new user-facing strings are bilingual; mobile collapses the Qur'an study gateway to a compact two-column link grid.

## v5.17.86 — Focus completion-state handoff

Focus now preserves the completed repetition visually for the brief transition after a cycle completes. The shared counter service still resets persisted live progress to zero for the next cycle, while the Focus renderer derives a transient completed presentation from its existing celebration stamp. This makes the intended flow explicit: **0/1 → 1/1 → next** and **0/3 → 1/3 → 2/3 → 3/3 → next**, without changing counting semantics elsewhere. Added regression pins for the presentation contract.

Browser certification is still not claimed from this workspace; the authoritative local Chromium matrix remains required.

# Release notes — Nūr al-Dhikr

## v5.17.85 — Home discipline, Azkar library doorway, Focus handoff, quieter player

- Home is now intentionally sparse by default: the daily core is Continue + Today progress; optional reflective panels are never auto-inserted into a fresh/default Home. Explicit saved panel choices remain available below the core.
- Home quick actions default to Morning + Evening only; Qur’an, Tasbih, Prayer and other destinations remain in their proper top-level menu instead of turning Home into a launcher wall.
- The identity Shahada strip remains available but is rendered at the end of Home, after supporting content, rather than interrupting the daily task flow.
- The Azkar browser gains a dedicated search doorway, while Morning and Evening receive a subtle featured treatment without changing the underlying corpus or routes.
- Focus completion handoff is shortened to a brief 220ms default with bounded delay, so a one-tap completion of a one-count dhikr advances promptly to the next visible dhikr while retaining the duplicate-tap guard.
- The full-surah audio player now keeps transport as the primary visible control surface and moves repeat/speed/mute/sleep/mode/volume into a native disclosure. This removes the “row of settings” appearance while preserving every existing action.
- Added regression contracts for the new Home/Azkar/Focus/product-player grammar.
- Full corpus remains authoritative: **2,350 data files**.

No religious data was changed.

## v5.17.84 — real expandable main menu and deliberate Home reading order

- Restored the intended main-menu hierarchy: Home remains a direct landing, worship/product domains can expand to reveal their direct child destinations, and Zakat, Offline, Settings, then About remain standalone siblings at the application tail.
- Removed the visual fall-through from native `<details>/<summary>`: no browser disclosure marker, no dashed hierarchy line, no accidental legacy grouping. Child rows are quiet, target-sized, and RTL-safe.
- Settings and About are no longer presented as a semantic family with Zakat/Offline; the distinction is product meaning, not merely styling.
- Home now has an enforced vertical product argument: identity/orientation → Today and prayer context → Start Here actions → Shahada context → next task → reflection → contextual/onboarding/supporting material.
- Home mobile heading scale is reduced so the first useful content does not get pushed below the fold by oversized typography.
- Added regression pins for the flat application tail, menu disclosure chrome, and Home reading order.

No religious data was changed.

## v5.17.83 — Focus handoff, Settings control language, legacy default migration

- Focus now treats auto-advance as the product default even for legacy persisted snapshots that still carry the old shipped `false` default; a hidden explicit-choice marker preserves a real opt-out after the user changes the setting.
- The Focus counter ignores duplicate taps during the 360ms completion handoff, preventing a completed dhikr from being incremented again while the next item is entering.
- Settings navigation is no longer styled as plain hyperlink prose: the You index uses compact target-sized control tiles with semantic icons and a clear active state.
- Long Settings metadata now owns a flexible row column and wraps instead of being clipped by the row/ancestor.

Moved out of README.md so the README stays the product face. Newest first.

## v5.17.82 — Home order, Focus progression, and settings controls

The owner-facing review identified a deeper interaction problem: Focus behaved like a full-screen counter rather than a sequential reading session, Home opened with decorative chrome before orientation, and Settings selection rows still resembled legacy hyperlinks.

- Focus now auto-advances to the next visible dhikr after completing the current target by default; the existing setting remains an opt-out.
- Home now reads in an explicit order: identity/orientation → prayer context → today → quick actions → supporting content → quiet Shahada footer.
- Settings reciter/translation/tafsir selection rows now render as full-width controls with visible selection state and wrapping bilingual metadata.
- Removed the duplicate palette color definitions from `deslopify.css`; `js/core/config/views.js` is the source of truth and `theme.js` applies it.
- Added regressions for the Focus default and Home order.

No religious data was changed.

## v5.17.80 — resilient data-absence landmarks after the real-browser audit

The v5.17.78 full-browser run exposed an accessibility edge case that source-level
reviews could not see: when a Qur'an surah or Mushaf page entered a data-absence
error state, the normal reading heading disappeared with the failed payload.
The page remained usable, but its heading landmark vanished.

- Quran surah-load failure states now retain a screen-reader-only page heading.
- Mushaf metadata/page-load failure states retain the Mushaf heading landmark.
- Added a regression contract covering both data-absence paths.

No religious data was changed.

## v5.17.79 — section navigation rails and settings index refinement

The browser-evidence review of v5.17.78 showed that the section switches were the
most obvious remaining generic segmented-control element, while Settings still
spent too much of its first screen on secondary navigation. This release keeps
the underlying routes and touch contracts intact but changes the presentation:

- Azkar, Qur’an, Prayer and Practise mode switches are semantic navigation rails
  with a restrained active underline rather than filled pills.
- Settings now leads with its title and search, followed by a compact grouped
  section index; the control groups below retain their existing behavior.
- Audio-manager voice lists keep a readable editorial measure on wide screens.
- Added regression tests for the section rail and Settings hierarchy.

No religious data was changed.

## v5.17.78 — release-contract repairs, and the accessibility failures the v5.17.77 handoff never saw

This release exists because the v5.17.77 handoff archive **could not pass this
repository's own gates** on a full-corpus build. Adopting it surfaced three
contract defects and then — once Chromium could actually be launched — a set of
accessibility failures that no static gate had caught.

### Release-contract defects in the archive

- **`manifest.json` shipped split version markers.** The handoff carried
  `"version": "5.17.72"` beside `"version_name": "5.17.77"`. AGENTS.md §2 requires
  both bumped in lockstep; the version-marker contract silently allowed it
  because it asserted `!manifest.version || manifest.version === fromPkg`, so a
  _wrong_ marker read the same as a _missing_ one. Both markers now assert exact
  equality, and `package-lock.json`'s root `version` is pinned as a sixth marker
  (the v5.17.66 tree carried lock `5.17.2` against package `5.17.66`).
- **A raw `z-index: 1` shipped in `assets/css/deslopify.css`** (Garden timeline
  node icon), in the one stylesheet the design-system contract never scanned
  because it arrived after the contract was written. Now `var(--z-raised)`, the
  token that exists for exactly this local-stacking case. The contract now also
  scans inline `<style>` in `index.html`, which the stylesheet-only scan could
  not see; the file-protocol emergency notice is the one documented exception.
- **The archive failed `prettier --check` with 24 files**, proven on the pristine
  archive before any edit. Fixed with the sanctioned `npm run format`.
- **The handoff's `data/manifest.json` described a 26-file slim seed**, not the
  2350-file corpus it is meant to certify. The handoff is a seed package by
  design, so this is not a defect in the archive — but it means the archive's own
  "data manifest: 26 files, valid" line is **not** evidence of a passing
  full-corpus gate. Regenerate against the real corpus.

### Accessibility defects found by running the browser

The v5.17.77 review recorded browser certification as "open" because its
environment could not launch Chromium. On a machine where it launches, the full
suite reported **21 failing axe assertions**. All were `serious`
`color-contrast`, and light theme failed on views where **dark passed** — one
class, not twenty-one bugs.

- **The contrast gate was certifying a token the cascade had already
  overridden.** `tests/cssDesign.test.js` asserted text tiers hold AA and
  **passed**, while the browser rendered a failing colour: `blockTokens()` read
  `variables.css` alone, but the handoff added a second `:root` in
  `deslopify.css`, which `index.html` loads last, so the dead value kept being
  certified. Token resolution now follows the shell's real cascade order. This is
  the finding that mattered most — a gate that reads an overridden token reports
  green for a defect that is on screen.
- **`--color-text-muted` measured 4.22:1** on the paper background. Darkened to
  `#616961` (5.04:1) rather than exempted.
- **`midnight` palette primary text measured 4.43:1** in dark mode — reachable
  only once the gate above was fixed, and invisible to the browser run because
  the e2e matrix does not sweep palettes. `#111827` → `#1a2338` (4.75:1).
- **Gold text on a gold chip**: `.home-hero__hijri` mixed gold at 88% onto its own
  10% gold tint, measuring 3.72:1. Now 70%, measuring 4.74:1.
- **`opacity` on text voided a measured token.**
  `.taj-course__stage-count` dimmed a colour that `deslopify.css` assigned in
  another file, compositing to 3.00:1 light and 2.13:1 dark. The alpha is gone;
  the token already says "secondary".
- **A chip's hit-area apron was clipped by the chip itself.**
  `.card__meta > .chip { overflow: hidden }` truncated the label correctly and
  silently deleted the `.chip::after` apron's 8px of reach top and bottom,
  because the apron is a descendant of the clipped box. The chip looked 40px and
  _was_ effectively 40px. Now `overflow: clip` + `overflow-clip-margin: 8px` —
  `overflow-clip-margin` is a **no-op** on `overflow: hidden` in Chromium, so the
  pair only works together. A new structural contract stops this class returning.
- **A segmented control widened the whole page — in English only.** At 360×800
  the Qur'an mode switch measured `scrollWidth` 413 against `clientWidth` 334
  with `overflow-x: visible`, giving the entire page 66px of unintended
  horizontal scroll and leaving 4 of 5 options visible. Arabic measured 334/334
  and was never broken. `.segmented` now wraps at ≤480px; `overflow-x: auto` was
  rejected because it only hides the fifth option behind a scroller.

### Verification

- Every fix above is pinned by an assertion that was proven to **fail on the
  reintroduced defect** before being trusted. One first attempt — a contrast pin
  that hardcoded the corrected percentage — would have passed with the rule
  reverted, and was rewritten to parse the real declaration.
- `npm run check`: **2730/2730**, exit 0, full 2350-file corpus.
- `npm run e2e -- --project=chromium`: **173 passed, 3 skipped, 0 failed**,
  exit 0. Before the fixes: 21 failed, 152 passed.
- Screenshots, geometry sweep and per-defect before/after evidence:
  `evidence/LOCAL-AGENT-RESULTS/`. Two defects remain **open and unfixed**
  (`reciter-row__meta` clipping in Settings; the inert duplicate palette source
  of truth) because both are visible design decisions — see `OPEN-FINDINGS.md`.

## v5.17.77 — feature interiors: utility surfaces without card-stack slop

This pass deliberately moved beyond the shell and audited the remaining feature interiors as products in their own right. The design target is the restraint and direct task entry visible in azkar.me: the tool itself is the hero, while supporting information behaves like a rail, timeline, list, or quiet reference layer.

- **Azkar utilities:** Favorites, Collections, Collection detail, Search, Category, and Mood now share a library-like grammar. Sorting is a source rail, collection entries are quieter index items, and search results no longer become nested card stacks.
- **Qibla:** the compass is the focal instrument; bearing/distance/accuracy facts are an information rail instead of miniature dashboard cards.
- **Calendar:** today’s Hijri date is a small hero, the month grid stays the object, and events read as a timeline.
- **Khatma:** progress bits are compact supporting evidence rather than a dashboard wall; planning remains secondary to the reading-progress signal.
- **Garden:** the living illustration remains special, while milestones become a quiet progression rail.
- **Offline:** download/status surfaces read like an operational list rather than marketing panels.
- **Zakat:** calculation inputs stay functional, while the result receives the single visual emphasis.
- **Mutashabihat:** one drill stage with a flat answer ladder; pair comparison is editorial rather than boxed.
- **Ramadan:** seasonal identity remains intentionally distinct, but supporting panels are quieter so the hero remains dominant.
- **Kids:** keeps its own tactile/warm language instead of inheriting adult dashboard styling.
- **Ambient:** transport controls use restrained glass only where the interaction benefits from it.

### Verification

- Feature-interior contracts: **15/15 passing** (expanded suite; see `tests/feature-interiors.test.js`).
- Release-focused source/static suite: **137/137 passing** across 13 suites.
- Browser screenshot certification remains explicitly open because the supplied execution environment cannot reliably launch the repository's Chromium stack.
- Bulk Qur'an/Hadith/tafsir corpus files remain intentionally omitted from this handoff archive; corpus-dependent tests must be run against the full-data build.

## v5.17.73 — feature interiors: Focus, listening, and Tajweed

This pass treats deep features as products in their own right instead of utility pages wearing the home shell. The aim is the same restraint seen in azkar.me: a clear reading stage, quiet chrome, one primary action, and secondary controls that stay out of the way.

- **Focus mode:** category identity + position now sit together in a quiet top rail; a thin session-progress line replaces the old badge-like progress treatment; the Arabic reading stage gets a more generous editorial measure; the counter becomes a simple circular primary action; the bottom control tray is intentionally lighter.
- **Azkar browser:** category tiles are smaller and quieter, mood browsing is compact rather than a second wall of cards, and the single-tile/one-action rule remains enforced.
- **Qur'an audio:** the persistent player is now a compact dock with a restrained glass surface, grouped secondary controls, no redundant mode-note text, and a cleaner mobile seek row.
- **Tajweed course:** the course gets a deliberate progress/header treatment, a visible Continue focus, flatter session rows, and less admin-dashboard chrome while preserving all existing scholarly/provenance behavior.
- **No feature logic removed:** existing actions, routes, settings, downloads, playback, drills, and source/provenance contracts remain intact.

### Verification

- Static/source contracts for the feature-interior pass: pending final run.
- Browser visual certification remains a separate gate; this environment may still fail to launch the full Chromium matrix.

## v5.17.72 — hostile-review pass: calmer Home, grouped You, and bilingual label discipline

This pass removes another class of generated-looking UI: duplicate Home launchers,
flat ten-button personal navigation, arbitrary word breaking, and active-state pills.

- **Home is a landing, not a launcher warehouse:** the standalone Tasbih Home panel is retired; Tasbih remains a first-class Practise door and may still appear as one of the four configurable quick actions.
- **You is grouped by purpose:** Practice, Growth & progress, and Tools & app replace the old ten-item segmented wall while preserving all ten routes and their direct links.
- **Mobile navigation reads as one dock:** the seven top-level doors share one calm surface; the active state is a small semantic indicator rather than a filled pill.
- **No arbitrary word splitting:** mobile door labels and You links now preserve whole words and Arabic joining rather than using `overflow-wrap:anywhere`.
- **Source hygiene:** stale comments that described the retired Home Tasbih panel were corrected, and dead `nav.more` / `home.readNow` translations were removed with their obsolete test expectations.

### Hostile review

Design/code review score: **9.4/10**. The information architecture, shared visual language, Home composition,
secondary navigation, and responsive text rules now meet the project's deslopification target.
Browser screenshot certification remains explicitly open because this environment cannot reliably execute the
project's Chromium/Playwright stack. That is an evidence limitation, not a claimed green visual gate.

### Verification

- Release-focused validation suite: **241 tests passed, 0 failed** (53 suites).
- Pass-specific deslopification/navigation/Home suite: **66 tests passed, 0 failed**.
- Release markers updated to v5.17.72.
- Full corpus-dependent browser/data gates remain subject to the supplied archive's omitted bulk datasets/tooling.

## v5.17.71 — Shared browse surfaces and Home focal hierarchy

This fifth deslopification pass removes the remaining legacy decorative drift from shared browse components and strengthens Home as a deliberate landing surface.

- **Browse surfaces are quieter:** category, mood, collection, surah and hadith tiles share the same paper/ink silhouette; semantic icons remain, but rainbow tile chrome no longer competes with the product identity.
- **Mood tiles lose decorative gradients:** the browse-by-need surface now relies on spacing, typography and the primary accent rather than background effects.
- **Home gets a stronger focal welcome:** the greeting/brand hero has a clearer type scale, stronger editorial measure and restrained accent surface.
- **Cross-section heading rhythm is tightened:** major landing surfaces now share the same typographic cadence without flattening specialized Mushaf UI.
- Added regression coverage for shared browse-surface convergence and the Home focal hierarchy.

### Verification

- Deslopification regression suite: 10/10 passed.
- Release markers updated to v5.17.71.
- Browser screenshot certification remains open in this environment; no visual claim is made from unavailable Chromium evidence.

## v5.17.70 — Quiet controls, tighter editorial rhythm, and mobile legibility

The fourth deslopification pass removes the remaining “component demo” feel without changing the information architecture or content model.

- **Controls are flatter:** primary/secondary actions no longer carry unnecessary gradients and floating shadows; hierarchy comes from fill, contrast and placement.
- **Content containers share one silhouette:** panels, cards, Qur'an index entries, hadith books and statistic tiles now use the same restrained radius/elevation family outside the specialized Mushaf.
- **Editorial width is respected:** long supporting copy is constrained to a readable measure instead of stretching across desktop monitors.
- **Mobile navigation is legible:** the seven direct doors get a slightly larger label floor while preserving the compact dock.
- **You navigation reads as navigation:** the ten internal destinations remain a matrix, not a row of oversized pills.
- **Tasbih supporting controls recede:** the dial remains the dominant interaction; secondary controls are visually quieter.
- **Small screens lose padding before type size:** the UI gets denser without sacrificing readable bilingual text.

### Verification

- CSS design contract: checked by the dedicated deslopification suite.
- Release metadata, shell snapshot and data manifest regenerated for v5.17.70.
- Browser screenshot certification remains open in this environment; no visual claim is made from unavailable Chromium evidence.

## v5.17.69 — Cross-section visual convergence

This pass extends the deslopification system beyond Home/Azkar/Settings so the main feature doors read as one product while keeping their domain-specific character.

- **Qur'an landing:** surah index tiles now use one quiet library-entry silhouette, clearer number/name hierarchy, and responsive 3→2→1 columns. The Mushaf remains intentionally specialized rather than being flattened into the generic card system.
- **Ahadeeth landing:** book tiles, offline badges, search, and result surfaces now use the same paper/ink hierarchy as Azkar instead of independent card styling.
- **Prayer:** the next prayer is the single focal moment; timetable rows are quiet, readable ledger rows; secondary prayer tools are visually subordinate.
- **Statistics:** metric cards are restrained and consistent rather than a wall of competing colored dashboard tiles.
- **Tasbih:** the counter remains the visual center while supporting controls become secondary surfaces.
- Added a cross-section visual regression contract so future route-specific styling cannot silently reintroduce unrelated card silhouettes.

### Verification

- Changed JavaScript syntax remains valid.
- The deslopification contract suite remains the primary deterministic gate in this archive.
- Browser screenshot verification is **not claimed** for this environment: the bundled Playwright dependency install is incomplete here and the standalone Chromium process hit the execution ceiling.
- No visual defect is labeled fixed solely from an unavailable browser run.

## v5.17.68 — Empty-state calm, functional palettes, and quieter mobile chrome

This is the second visual remediation pass. It keeps the IA and component architecture from v5.17.67, then removes three remaining sources of product slop that static screenshots repeatedly exposed:

- **First-use Home is no longer a scoreboard of zeroes.** When daily recitation is still zero, Home shows a calm invitation with an honest route into Azkar. The numeric progress bar appears once real activity exists. Qur'an and dhikr cells likewise say `Not started` instead of presenting redundant zero counters.
- **Palette settings remain functional without bringing the rainbow back.** The house paper/ink surfaces stay consistent, while every existing palette now changes only the controlled primary/accent pair. Dark mode has the same palette-specific treatment. This fixes the accidental palette clobber introduced by the v5.17.67 presentation override.
- **Mobile active navigation is quieter.** The active top-level door uses a small indicator instead of a large rounded filled sticker, keeping all seven direct doors visible without turning the dock into a row of pills.
- **Settings shelves are calmer.** Group headings, accordion surfaces and appearance swatches now read as one hierarchy instead of nested cards.
- **New regression pins** cover palette functionality, the Home empty branch, bilingual copy, mobile active-state treatment, and the one-action Azkar tile contract.

### Verification

- Targeted visual/design/navigation/settings suite: **214 / 214 passing**.
- New deslopification regression suite: **5 / 5 passing**.
- Node syntax checks for changed JavaScript: passing.
- Full `npm run check` and browser matrix remain unclaimed because this execution environment cannot finish the repository's npm/browser installation reliably; no false green is reported.

## v5.17.67 — Visual deslopification: one product, not a pile of screens

This release addresses the owner's central complaint: the application had useful features but too many independent visual decisions. The change is intentionally a system pass rather than a one-screen polish.

- **Seven real mobile doors.** The mobile bar now exposes Home, Azkar, Qur'an, Ahadeeth, Prayer, Practise and You directly. The hamburger remains available as the secondary hierarchical drawer, so no top-level destination is hidden behind an arbitrary More bucket.
- **One house palette.** The general UI now derives its visible identity from manuscript ivory, deep emerald and restrained gilt. Category/icon color is semantic and quiet instead of rainbow decoration.
- **Home is a landing page.** The existing Today information architecture remains, but the hierarchy is calmer: brand/date first, prayer strip, daily status, a deliberately limited four-shortcut action row, and supporting panels. The full adhkar browser remains in Azkar.
- **Azkar tiles are one action.** The previous tile + separate “Read now” slab was a duplicated interaction and visually read as a rendering bug. The whole tile is now the action, with the directional cue inside it.
- **Glass is reserved for chrome.** Floating shell surfaces may use blur/translucency; content cards remain legible paper/surface rather than translucent layers.
- **Settings keeps its power but gains hierarchy.** Existing controls are retained; section headers, groups and rows now share one quieter silhouette.
- **Bilingual geometry is treated as a product constraint.** Changed surfaces allow translated content to wrap rather than clip and avoid fixed text boxes.

### Verification

The archive supplied for this release does not contain `.git`, `node_modules`, or the original browser evidence runner. Node syntax checks plus targeted/contract Node gates were executed locally; the full `npm run check` and Chromium browser matrix could not be completed because the supplied archive lacks the installed npm/browser tooling required in this environment. No browser-pass claim is made from that limitation.

## v5.17.66 — The "You" switch was ten segments in a component built for three

The You section's in-chrome switch holds **ten** inner modes. It was rendered as
`.segmented--wrap`: `flex-wrap: wrap` over `flex: 1 1 22%`. A 22% basis caps the
row at **four segments at every width**, which is invisible in the source and
obvious on screen:

| viewport       | before                                                                  | after                                                |
| -------------- | ----------------------------------------------------------------------- | ---------------------------------------------------- |
| 1440px desktop | 4/4/2 in **3 rows**, 150px tall, 337px per button                       | **1 row**, 61px tall                                 |
| 1024px tablet  | 4/4/2 in 3 rows, 157px tall, 4 labels broken                            | 3 rows, even columns                                 |
| 393px phone    | 4/4/2 in 3 rows, 172px tall, **all ten labels broken across two lines** | 2 columns, 5 rows, only 2 labels wrap — at the space |

A segmented control implies a handful of mutually exclusive peers. Ten is a
navigation surface, so it gets a grid: `repeat(auto-fit, minmax(min(100%, 9.5rem),
1fr))`, so the column count follows the room available instead of a fixed basis,
plus a `min-width: 1100px` breakpoint carrying all ten on one line where there is
room for them. Labels wrap at the **space**, never mid-word (`overflow-wrap:
break-word`) — the tracks are narrower than "Memorization Certificate", and a
broken word is worse than a second line.

The `10` in that breakpoint is a literal, so it is pinned rather than trusted:
`tests/nav-reachability.test.js` derives the You door's member count from
`core/config/nav.js` and fails if the two disagree, so an eleventh segment
breaks the gate instead of silently orphaning a row. The same test refuses a
return to any percentage flex-basis, which is the actual defect.

This also generalised the earlier lesson rather than repeating it: the phone
switch **grew** 172px → 253px, so the touch-target and heading gates were run
before committing rather than after. Both stayed green — the growth lands at the
top of the section, and unlike v5.17.65 it does not reach the onboarding card.

### Left open, unreproduced

`overhaul-orthography.spec.js` (ORTH-01) failed in **2 of 4** full
`--project=chromium` runs and passed in 5/5 isolated runs, in a loaded 3-spec
run, and in a passing full run. Runs measure 17–40s against the spec's own 120s
budget — and that budget _is_ enforced: a probe confirmed `test.setTimeout()`
called mid-body sets a real deadline (an 800ms budget failed at 802ms), so these
were not timeouts. The mushaf CSS is untouched by this release, and the selectors
changed here are scoped to `.home-*` and `.segmented--wrap` /
`.you-mode-switch`, none of which the mushaf route uses. **Cause not found.**
Deliberately _not_ fixed by raising the timeout or adding a retry: the runtimes
are far inside the budget, so that would trade a real red for a fake green
without ever naming the cause. Reopen with a captured failure.

## v5.17.65 — Home was hiding two of the five daily prayers

Both fixes came from looking at the rendered app rather than the source: a
Chromium measurement, not a grep.

**1. Maghrib and Isha were off-screen on every phone.** The Home prayer ribbon
was `display: flex; overflow-x: auto` with `flex: 1 0 auto` cells. Measured at
393px: **319px of track for 474px of content** — Fajr, Sunrise, Dhuhr and Asr
showed, and Maghrib and Isha sat past the edge behind a scroller with no
affordance, no gradient and no scrollbar to hint at it. At 360px only **3 of 6**
were visible. The cells are now a grid of six columns, and all six are visible at
360px, 393px, 1024px and 1440px (re-measured: `fullyInside` 6/6,
`scrollWidth == clientWidth`, `overflow-x: visible`). The container keeps
`dir="ltr"` from the markup, so Fajr → Isha reads in order in Arabic too.

A phone 3×2 grid was tried first and **reverted on evidence**, which is the more
useful half of this change. Two rows grew Home ~64px, which pushed the onboarding
card's dismiss button to the bottom edge of the inner scroller, where `#main`'s
overflow clipped the button's 44px `::after` apron from 5px to **1px** —
`touch-targets.spec.js` failed on it, and the app was genuinely worse, not just
red. Six columns at every width, with the cells tightening (`gap: 4px`,
`padding-inline: 2px`) under 560px, keeps the strip to one row and the apron
intact (re-measured 5px, with 53px of clearance at 390×844). The lesson is
narrower than "six columns are nicer": **growing a page's height is a change with
a reach**, and the thing that breaks is rarely the thing you edited.

**2. Two labels were being silently trimmed.** `.home-today__label` and
`.home-prayer-ribbon__name` were both `white-space: nowrap` +
`text-overflow: ellipsis` inside rows that also held nowrap values and nowrap
siblings. Three stat cells plus their values cannot share one 393px row, and six
prayer names cannot share 319px, so instead of wrapping, both were cut:
**101px lost** from "Qur'an reading", **26px** from "قراءة القرآن", and a prayer
name was the first thing to go. The labels and names now wrap. Trimming the
_name of the prayer a time belongs to_ is the worst version of this bug, which
is why the gate now covers both selectors.

Three traps in `tests/cssDesign.test.js`, all mutation-tested against the old CSS
(proved by reverting: **3 failed / 20 passed**, restored: **23 passed**). The
first draft of the ribbon test asserted `repeat(3)` was present and `repeat(2)`
absent across _all_ CSS, which failed on the weekday strip and both calendars —
the assertion was wrong, not the code, and it is now scoped to the ribbon's own
rules.

Also measured and found **not** broken, recorded here so nobody re-chases them:
the mobile bottom bar is `position: static`, so nothing is hidden behind it (an
earlier reading of a screenshot mistook the viewport fold for an overlap), and
the `+4px` `scrollWidth` deltas the clip sweep reports on `.chip` are sub-pixel
rounding, not truncation.

## v5.17.64 — The gate that could not see, and two bugs it was hiding

**The a11y matrix had never audited dark mode.** `a11y-matrix.spec.js` and
`a11y-all-routes.spec.js` both seeded `settings.theme`, which is not a settings
key — the setting is `themeMode` (`js/core/theme.js:25`). The seed was silently
discarded, so the entire "dark" half of a 33-route axe sweep had been re-scanning
LIGHT. Two audits where one was claimed, and dark mode never measured at all. A
gate that fails open is worse than no gate, because it reports a pass it did not
earn. Both specs now seed `themeMode` and **assert `html[data-theme]` resolved**
before trusting any result. `a11y-all-routes.spec.js` also moved to one browser
context per theme: `addInitScript` is cumulative, so a light seed and a dark seed
on the same page both re-ran on every later navigation and light won.

Fixing it surfaced the real bugs. Both were invisible to every existing gate.

**1. The Zakat basis selector was white on white — 1.02:1.** `zakat.js` emits
`class="chip chip--basis chip--basis-active"`, and `.chip--basis` was declared
_after_ `.chip--basis-active` at equal specificity, so the base won on source
order: the SELECTED chip painted `--color-surface` while keeping
`--color-on-primary` text. The state selector is now compounded
(`.chip.chip--basis-active`) so it outranks its base whatever order the file is
edited in.

**2. A completed worship row looked identical to an incomplete one.**
`.worship-row__value--done` (green) sat ~1,380 lines before `.worship-row__value`
at equal specificity; the base won, so the "done" state gave no visual feedback
at all. Also compounded.

Both are the same class, and the class now has a gate:
`tests/cssDesign.test.js` derives which class pairs actually co-occur on one
element in the markup, scopes every rule to its enclosing at-rule, and fails when
a base re-sets a property a state already set. Scoping matters — a global byte
offset is not a position in the cascade, and an unscoped version reported a
`.nav__item--active` conflict that does not exist because both rules live inside
the same `min-width: 960px` block with the active one later.

**Text hierarchy now uses colour tokens, not `opacity`.**
`.taj-course__session--locked { opacity: 0.62 }` faded a locked session's
_inherited_ text with it — title, source line and lock note all fell under AA.
Opacity composites toward the backdrop, so it made contrast a side effect of a
number nobody measured. Twelve rules did this; all twelve now name a measured
token (`--color-text-muted` clears AA on every surface in both themes, worst case
4.64:1). Ambient keeps its own near-black/gold system and uses `color-mix`
against its own ground rather than borrowing a palette token.

Gates: `npm run check` green; full chromium e2e green, including
`a11y-matrix` (33 routes × 2 themes) and `a11y-all-routes`, both now auditing
dark mode for the first time.

**Both new gates were mutation-tested, and both were broken first.** The
ordering gate reported zero conflicts forever because `bySel` is keyed by
selector (`.chip--basis`) while the co-occurrence pairs are bare class names
(`chip--basis`); and an earlier version indexed nothing at all, because a rule
preceded by an explanatory comment parses as `/* why */ .chip--basis-active`
and fails the single-class shape test. The at-rule scanner also never popped its
stack, so scopes accumulated and suppressed real conflicts. A gate that cannot
fail is worse than no gate, which is the whole subject of this release.

## v5.17.63 — Settings, professionally shelved

Settings was one long accordion list with two orphan blocks (the deferred
first-run doors on top, the About door at the bottom). It now reads as
seven labelled groups — Setup & about · Language & display · Content &
library · Audio & recitation · Prayer & reminders · Access & family ·
Offline & backup — each a shelf holding its accordions (`SETTINGS_GROUPS`
partitions `SETTINGS_SECTIONS` exactly once, rule 6, so a reorder can
neither orphan nor duplicate a setting). The deferred doors and the About
door slot into Setup & about; the install row and the backup summary stay
single-sourced inside the data section (shared builders reused, never
copied); the search box is kept as-is (cheap, already there) and now hides
whole group shelves on a total miss. Every toggle-style row renders through
the ONE `settingRow` builder (label + control + optional hint, same
`.toggle-row` chrome, same data-action contracts — byte-identical controls).

- Arrangement only: no setting added or removed, no default changed, no
  handler touched. All 12 section ids/slugs, deep links (`#/settings/<slug>`),
  the persisted open-section pin and the sanitizer allowlist are untouched;
  accordion order is unchanged (shelves follow the existing order).
- Constraints held: bilingual EN+AR (14 twinned keys — 7 titles + 7 hints;
  parity and orphan gates green), 19/19 renderer budget intact (no new view
  import, no new data-action), Elder/a11y intact (44px targets kept, native
  `<details>`/`<label>`/`<button>` controls, labelled shelves, group CSS is
  spacing-only with logical properties and no fixed heights), no
  gamification (new copy adab-scanned), offline-safe (edited files only,
  shell re-stamped).
- Tests: `tests/settings-groups.test.js` (23 cases — group partition pin,
  EN+AR hierarchy render, deep-link landing inside its group, every toggle /
  set / bind / action reachable in both languages, shared rows render exactly
  once, search kept + whole-group hiding, one-builder pins, parity, adab,
  budget, a11y/CSS pins), plus the suites that pin the untouched contracts
  (`settingsSection`, `counter-flow`, `gestures`, `palette`,
  `backup-summary`, `install-path`, `onboardingWizard`), and the
  settings e2e subset green on Chromium.
- Ledger: no OPEN-ISSUES row tracks Settings organisation, so none changes
  status — the enforced header counts are untouched.

## v5.17.62 — Warm paper, night lamp, one glass

HANDOFF §5d applied to the chrome (palette + liquid glass; the mushaf page
itself is untouched — the B2.2 review holds it as the standard, not the
patient). Light mode is cream paper with deep green ink (`--color-bg`
`#f7f1e2`, `--color-text` `#1f2318`); dark mode is a warm night lamp, not
botanical slate (`--color-bg` `#141109`, `--color-text` `#f0e9d6`); gilt
stays restrained (`--color-gold` `#b8912a`, decorative only). Token names
unchanged — values retuned, no parallel system.

- One shared liquid-glass treatment for every floating surface: topbar,
  bottom nav, player bar, modals and both sheet groups read the same warm
  tint + `18px` blur + hairline (`--glass-bg` / `--glass-bg-strong` derive
  from `--color-surface`, so both themes follow with no override block;
  sheet rows stay transparent so the tint reads through). Four new tokens,
  all resolution-gated.
- Fallbacks with the treatment, not after it: reduced-transparency and
  forced-colors resolve every glass surface opaque with a system edge, and
  Elder mode reads fully opaque — the release-gate reader never reads
  small text through translucency. Glass itself animates nothing, so the
  global reduced-motion kill stays sufficient.
- One trap repaired honestly: `language-switch-coverage` derived
  "chrome-hiding" from every `body.is-X #topbar` selector, so the new Elder
  glass fallback (which styles the bar, never hides it) read as a fifth
  hiding mode. The derivation now requires `display: none` in the same
  rule — same strength, no false positive.

- Constraints held: bilingual EN+AR (no user-facing strings added or
  changed — parity gate untouched), 19/19 renderer budget intact (CSS +
  test only, no new view, no new data-action, theme.js never touches the
  glass tokens), Elder/a11y intact (44px targets kept, opaque Elder
  fallbacks, axe clean both themes), no gamification, offline-safe (edited
  files only, shell re-stamped).
- Tests: `tests/palette-glass.test.js` (16 cases — glass token resolution,
  consensus values, full contrast audit inline for both themes × all 11
  palettes × 19 category families, shared-treatment pins, raw-blur ban,
  all three fallback pins, no-motion pin, budget + pure-CSS pins),
  `tests/language-switch-coverage.test.js` (hiding derivation repaired),
  `npm run check` green, axe + shell-chrome + AR-overflow e2e subset
  green on Chromium.
- Ledger: no OPEN-ISSUES row tracks §5d chrome application, so none
  changes status — the enforced header counts are untouched. What remains
  of B1 (mushaf fidelity gaps, adhkar card, counter) stays open where it
  was.

## v5.17.61 — Home is a landing: seven hierarchical sections

Owner IA ruling: HOME IS A LANDING (not the azkar grid), and the menu is
HIERARCHICAL SECTIONS with subsections — Home · Azkar · Qur'an · Hadith ·
Prayer · Practise · You. The section→members pattern generalizes from the
DOORS map (AGENTS.md rule 6: extend members, never hardcode parallel
lists — the drawer, the rail, the mobile bar, the switches and the
reachability trap all read the same map).

- Home is Today only: the prayer ribbon, the moment, the today strip, the
  resume rows and an explicit tasbih entry. The azkar grid moved to its own
  Azkar section (#/library), which reuses the same browser component
  (ranked tiles, mood row, invitations, reference) — one component, one
  grid, its own door (`nav.azkar`: EN Azkar / AR الأذكار). Manage mode keeps
  the full banner authority under the same Azkar switch.
- Seven sections, one tap each (30 membered routes + 3 documented internals
  - kids scope = all 34 routes; member counts pinned 1·6·6·1·4·2·10): the
    Qur'an section carries its study depths (the Tajweed course and
    look-alike ayat moved from Practise — the switch is five segments now),
    Practise keeps Tasbih + the 99 Names quiz, Prayer and You are unchanged,
    Hadith stands alone, `nav.library` retired as a nav noun.
- Hierarchical drawer (the mobile More-sheet): one block per section with
  subsection rows for direct members. Tile-depth members (CATEGORY,
  COLLECTION — their views need an id and answer bare links with an honest 404) carry `direct: false` in the map and resolve through the browser
  tiles instead of a drawer hop. Rail and mobile bar stay flat (entries
  only); active states light the entry plus the member row.
- All 34 routes + deep links keep working; the palette offers Azkar beside
  Home; back-links in the Azkar depths point at the section, not Home.

- Constraints held: bilingual EN+AR (one new key twinned — `nav.azkar`;
  `nav.library` retired in both — parity and orphan gates green), 19/19
  renderer budget intact (no new view import — the library reuses the home
  browser builder; no new data-action — every row reuses `navigate` /
  `nav-drawer-go`), Elder/a11y intact (existing segmented/nav/chip styling
  only, 44px targets kept, no new CSS custom properties, logical properties
  untouched), no gamification (adab scan on every switch), offline-safe (no
  new precache bytes beyond edited files).
- Tests: `tests/nav-reachability.test.js` (IA-7 pins — seven sections in
  order, member counts 1·6·6·1·4·2·10, tile-depth `direct:false`, Azkar
  depths, course + look-alikes under Qur'an, trap stays GREEN),
  `tests/nav-chrome.test.js` (Azkar section chrome, hierarchical drawer
  derivation + rows + active states, five-segment Qur'an switch, two-segment
  Practise switch, rail stays flat), the suites that asserted the moved
  grid updated to the new contract (`adhkar-browser`, `home-design-c4`,
  `home-today-ribbon`, `library-jump`, `contentManage`,
  `content-authority-depth`, `kidsScope`, `content-i18n-audit`), and the
  shell/deep-links/routes e2e subset green on Chromium.

## v5.17.60 — Root-aware search: a word finds its own family

Merged-plan item 13. Querying رحمة now also finds ayahs holding
الرحمن/رحيم (same root رحم, different surface forms), and an English
"mercy" reaches the رحم family through the recorded classical meanings
in data/quran-roots-meaning.json (read, never invented). A Latin "sabr"
reaches a "ṣabr" transliteration through the same fold on both sides.
Exact hits keep their scores and lead — expansion only ADDS ayahs, each
flagged with its root. Tiers that failed or are still loading are named
(pending/failed), never counted as zero; empty states name the scope
actually searched. New pure module `js/domain/rootAwareSearch.js`
(transliteration fold, romanized skeleton bridge, root-family expansion,
unifiedSearch tier combiner), wired into the library + Qur'an tiers and
a new roots-result section with door chips into the roots view.

- Constraints held: no data changes (reads the bundled roots corpus),
  bilingual EN+AR (7 twinned keys), 19/19 renderer budget intact, Elder/a11y
  intact, offline-safe (pure, index-local, nothing fetched), no gamification.
- Tests: `tests/root-aware-search.test.js` (12 cases — folding, bridges,
  key/form/meaning/romanized expansion, hostile keys, merge order+dedupe,
  tier honesty, view render incl. door chips and named empties).

## v5.17.59 — One offline+backup summary card on both surfaces

Merged-plan item 12. The Offline library and the Settings data section
finally say what each other knows: one shared summary card
(`js/views/backupSummary.js`, rule 6 — one builder, two surfaces, so the
two can never drift) states the last off-device export age, the rolling
on-device auto-snapshot age plus its size, the stale nudge past 30 days
(returning users only — strangers are never nagged), a restore entry,
and the cross-link binding the pair (Offline → Settings data section,
Settings → Offline library). The restore entry is honest by
construction: the snapshot restore shows only when a snapshot exists,
otherwise the file-import path; the size line renders only when a real
byte count is known; "never" and "nothing saved yet" are stated, never
implied away.

- Constraints held: bilingual EN+AR (4 keys twinned —
  `backup.summaryTitle/summarySize/openData/openOffline`; the fact lines
  reuse the existing data-health copy — parity and orphan gates green),
  19/19 renderer budget intact (the builder is a `ui/` module importing
  no view; no new data-actions — every CTA reuses an already-handled
  one), Elder/a11y intact (labelled section, native links/buttons,
  existing panel classes only, no new CSS, no inline styles), no
  gamification (no counts-as-scores, no streak/shame words in either
  language), offline-safe (the new module rides APP_SHELL like every
  other `js/` file).
- Tests: `tests/backup-summary.test.js` (20 cases — facts per state
  never/fresh/stale, card render per state on both surfaces, Offline↔
  Settings link wiring, restore gating, reducer/sanitizer byte honesty,
  EN+AR parity, adab scan, budget + a11y pins), plus the suites that
  assert the refactored copy updated to the shared contract
  (`backupAuto`, `dataHealth`, `offline-library`), and the
  offline/settings e2e subset green on Chromium.

## v5.17.58 — Kids mode degamified, parent gate kept

Merged-plan item 11. Kids mode stops scoring worship: the stars total,
the Seed→Crown level ladder, the week chart, the per-surah breakdown,
the erase path and every quiz award are gone. Listening keeps a plain
lifetime count of finished listens ("3 surahs listened" / "٣ سورة
استُمع إليها" — no points, no levels, no charts), the surah-name quiz
is play without awards (the result line is the whole feedback), and
there are no stats, comparisons or galleries anywhere in the mode.
The parent gate is untouched: Settings entry in, 2-second hold plus
the grown-ups-only arithmetic question out.

- Constraints held: bilingual EN+AR (reworded `settings.kidsHint`,
  `kids.listenHint/quizHint/quizWin`, new `kids.heard/heardHint/
heardDone`; retired 21 strap keys in both languages — stars, levels,
  week, by-surah, erase, parent dashboard — parity and orphan gates
  green; AR carries no Latin), Elder/a11y intact (native buttons,
  existing classes and tokens only, no new custom properties, logical
  properties untouched), no data invention (legacy `kidsStars.total`
  migrates once into `kidsHeard.total`, days/bySurah dropped),
  offline-safe (no new precache bytes beyond edited files).
- Tests: `tests/kids-degamified.test.js` (14 cases — no ladder/week/
  award exports, plain-count reducer, quiz walks without awards, no
  star/level/week/erase markup or CSS, retired keys gone EN+AR, gate
  strings + Settings-in + hold-to-exit + gate handler pins), the
  rewritten `tests/kids.test.js` (heard accumulation, restore
  migration, render) and `tests/kidsLevels.test.js` (quiz rounds +
  award-free session), and the kids e2e subset green on Chromium.

## v5.17.57 — The gentle queue: Available review on Home, counts in the private ledger

Merged-plan item 10. The memorization queue stops counting on Home and
starts inviting: the hifz card and the review digest are retitled
"Available review" / "مراجعة متاحة", chips carry names only (no +N
overdue, no due-today line, no total badge), and the progress panel drops
its streak KPI. Every count those panels used to show still exists — one
tap away in the private practice ledger, the Statistics memorization
panel, which keeps the honest surah/ayah numbers under the same gentle
header.

- **Pause, not fail.** Every touched surface states the same promise in
  both languages: pause anytime, your place is saved. Khatma verdicts
  lose "behind" and the daily catch-up (and their warn styling), the
  prayer insight becomes "a gentle return to" with no miss count, and
  streak coaching keeps its milestones with a pause clause. No red
  badges, no catch-up copy, no new heat map, no loss implied anywhere.
- Constraints held: bilingual EN+AR (retitled `hifz.cardTitle`,
  `home.reviewTitle`, `stats.reviewDue`; reworded `hifz.memorizedBadge`,
  `hifz.dueToday`, `stats.reviewDueEmpty`, `stats.streakToGo/Eve`,
  `khatma.behind/behindSchedule`, `plog.mostMissed`; new
  `hifz.availableHint`, `hifz.openLedger`, `home.reviewGentle`; two
  count-coupled Home keys retired with their badges — parity and orphan
  gates green), Elder/a11y intact (native links/buttons, existing
  classes only, no new custom properties, logical properties untouched),
  no data changes (domain math and record shapes byte-identical — copy +
  placement only), offline-safe (no new precache bytes beyond edited
  files).
- Tests: `tests/gentle-ledger.test.js` (14 cases — banned
  overdue/shame words on full Home EN+AR, counts-hidden-on-Home +
  present-in-ledger pins, ledger empty-state tone, khatma/prayer/coaching
  pause-not-fail), plus the three suites that asserted the retired copy
  updated to the new contract (`homePanels`, `review-v3.21-fixes`,
  `p2-roadmap-fixes`), and the home/statistics e2e subset green on
  Chromium.

## v5.17.56 — Browse-by-need below the fold + seasonal invitations

Merged-plan item 9. The 12 mood chips move BELOW the adhkar grid — the
dhikr owns the fold, the needs wait one scroll beneath it — and three calm
invitation cards join them there: a Hijri date note (today's date plus the
next occasion from the calendar's own event list, with the ±1–2 day tabular
caveat said out loud), a Friday invitation into Surah Al-Kahf (shown on
Fridays, dated by the same anchor the Jumu'ah preset recurs from), and a
Ramadan invitation (Day N in-season, an honest countdown inside 60 days,
silent the rest of the year).

- **Invitations, not banners.** Each card carries one honest door —
  calendar, Surah Al-Kahf (#/quran/18), the Ramadan companion — through the
  existing `navigate` action. The dismiss button is the single new
  data-action (`home-invite-dismiss`): it stamps the device's own today
  into persisted settings, so "no today" survives a reload and the next
  trigger day starts clean. Dismissal is a day's rest, never a mark.
- **Adab, test-pinned.** Invitational language only — no missed-day
  counting, no urgency words (no hurry/overdue/last-chance), no
  streak/shame vocabulary, in either language. Classical need labels
  untouched, no name or history read (no personalization), no notification
  armed from anywhere on these cards (no push).
- Constraints held: bilingual EN+AR (11 keys twinned —
  `home.invite.hijriTitle/hijriBody/hijriCta`,
  `home.invite.fridayTitle/fridayBody/fridayCta`,
  `home.invite.ramadanTitleIn/ramadanBodyIn/ramadanTitleNear/ramadanBodyNear/ramadanCta`;
  parity gate green; strict AR separation — AR carries no Latin outside
  placeholders), 19/19 renderer budget intact (invitations live in a domain
  module, home imports no view), Elder/a11y intact (native buttons with
  bilingual labels, the existing 44px dismiss apron, logical properties,
  no new custom properties, no headings stolen — the nudge's aside
  precedent), no data changes, offline-safe (no new precache bytes beyond
  edited files).
- Tests: `tests/home-invites.test.js` (27 cases — mood order on home,
  per-trigger render incl. Gregorian year-boundary Hijri event and
  derived-not-pinned Ramadan countdown, dismiss-today/tomorrow/hostile
  shapes, handler registration + device-today stamp, sanitize pins,
  bilingual copy scans, 19/19 + CSS + no-personalization pins), plus the
  browser's navigate-only contract updated for the one intentional dismiss
  action, and the home e2e subset (smoke, home-fold) green on Chromium.

## v5.17.55 — Nightstand lamp mode

Merged-plan item 8. The nightstand gains a fourth display mode — a warm
low-light lamp shelf for recitation at the bedside. Near-black warm ground
with amber text (the existing fullscreen glass-bar tokens, no new custom
properties, luminance-capped, no pure white, no blue), big 56–84px
transport (previous ayah, play/pause, next ayah — pinned `direction: ltr`
so the order never mirrors), the listen-mode sleep-timer chip with its
live countdown label, and the compact prayer countdown ticking beneath.

- **A shelf, not a second player.** The transport reuses the verse
  engine's existing actions (`recite-ayah-prev`, `recite-pause-toggle`,
  `recite-ayah-next`) and the sleep chip reuses the shared ladder
  (`recite-sleep-cycle`, off → 5 → 15 → 30 → 45 → 60 → off) — no new
  data-action, no new settings key, no new static view import. With no
  session running the buttons disable and an honest note says to start
  one from the Qur'an or Audio view.
- **Adab: no endless loop.** Auto-advance defaults OFF and stays off —
  the lamp renders no listen/loop/repeat controls, and the session ends
  at its last ayah the way every surah-scoped session does. The wake lock
  stays auto-held by the existing ambient pair; no visible toggle, so the
  chrome stays a single exit plus the mode chips.
- Constraints held: bilingual EN+AR (5 keys twinned — `ambient.modeLamp`,
  `ambient.lampHint`, `ambient.lampNoSession`, `ambient.lampNow`,
  `ambient.lampTransport`; parity gate green; strict AR separation —
  AR carries no Latin), 19/19 renderer budget intact (ambient stays a
  lazy dynamic import), Elder/a11y intact (native buttons with
  bilingual labels, 44px+ targets, logical properties, reduced-motion
  honored, heading order unchanged), no data changes, offline-safe (no
  new precache bytes beyond edited files).
- Tests: `tests/ambientLamp.test.js` (12 cases — palette luminance caps
  - no-white/no-blue pins, existing-tokens-only CSS scan, transport +
    sleep-chip render idle/active, handler-backed actions, shared sleep
    ladder, auto-advance-OFF policy + no listen/loop/repeat emission,
    allowlist + hostile-mode fallback, EN+AR parity + AR purity, no
    gamification scan, 19/19 budget pin), the ambient e2e extended with
    the lamp stop (`tests/e2e/depth-upgrades.spec.js` — 4-mode switcher,
    lamp transport + sleep chip visible).

## v5.17.54 — The inline Qur'an study tray

Merged-plan item 7. Tapping a word used to leave the reading row for a
modal; now every ayah row carries its own Study control that renders the
SAME study panel inline UNDER the tapped row — in the classic reader's
ayah cards and under the mushaf translation-tray rows. Arabic first in
the large Uthmani face, the translation beneath it in small secondary
text with its edition named on every panel (`Translation · English —
Sahih International`), per-word chips with lemma/root/grammar summaries,
a selected-word detail with the shared sources block, and the tabbed
tafsir panel with authors, compare slots and download actions verbatim.

- **One panel, two homes, no drift.** The tray reuses
  `buildAyahStudyExtras` and `wordSourcesHTML` (now exported) instead of
  copying them, and the word-tap handler selects inside the open tray
  instead of opening a modal there — rule 6, so tray and modal can never
  disagree. The modal path (`tafsir-open`, `mushaf-ayah-tap`, word taps
  with no tray open) is byte-for-byte untouched: no route, handler or
  deep-link breakage.
- **Honest absence, same pattern.** Missing translation and empty tafsir
  ayahs speak through the ONE missing-data builder (item 6); AR stays
  silent on translation absence and carries no translation line, exactly
  the disclosure rule. Unloaded word tiers state loading; hostile
  surah/ayah/word payloads render nothing and dispatch no-ops.
- **Calm and plain.** Translation can never read as Uthmani (small
  secondary class vs the Arabic typeface, test-pinned in CSS and HTML).
  No scores, streaks, badges or celebrations anywhere in the tray.
- Constraints held: bilingual EN+AR (4 keys twinned — `study.trayTitle`,
  `study.trayClose`, `study.trayTranslation`, `study.trayWords`; parity
  gate green; strict AR separation unchanged), 19/19 renderer budget
  intact (no new view, no new static import — the tray is a shared
  module, extracted so `mushafReader.js` stays under its 800-line cap at
  ~760), Elder/a11y intact (native buttons throughout, tray heading
  takes focus on open, logical properties only, existing tokens only, no
  new custom properties), no data changes, offline-safe (one small
  already-precached module).
- Tests: `tests/study-tray.test.js` (21 cases — tray state incl.
  NAVIGATE-close, under-the-row render in both readers, word chips +
  detail + shared sources, edition/author/source labels, missing-data
  honesty incl. AR silence, translation≠Uthmani CSS/HTML pins, parity +
  no-gamification scans), the tray-open states added to the
  `tests/mushaf-reorg.test.js` surface inventory, plus the
  directly-affected e2e subset (smoke, routes-extended, study-mode).

## v5.17.53 — One honest-absence pattern for every gap

Merged-plan item 6. Absence used to speak in five dialects — an Unverified
chip here, a bare paragraph there, a row badge, a polar footnote, a meter
line — each hand-rolled at its call site. Now `js/ui/missingData.js` owns
all of it: one dashed warm-gray frame with plain words, calm and never
red, bilingual EN+AR through six `missingData.*` keys (rule 6 — callers
pass a kind, never their own strings, so the tree cannot drift into
parallel copy).

- **Six states, one source.** Unknown grade, missing translation, missing
  audio, missing tafsir, missing location, offline-not-downloaded. The
  tafsir empty-ayah and uncached-remote blocks render through the builder
  (their download actions preserved); the disclosure states a missing
  translation in EN instead of silently omitting the row; the Unknown chip,
  polar note, offline rows, storage meter, surah-missing cells and the
  load/notFound frames carry the shared frame hook while keeping their
  load-bearing exact words (prayer names, reciter reasons, Retry/Go-home
  context). Two retired keys (`tafsir.emptyAyah`, `tafsir.remoteHint`).
- **Calm is test-pinned, not asserted.** The suite scans the pattern's CSS
  for danger/red styling, checks AR carries no Latin, and fails if a call
  site reintroduces a parallel absence string.
- Constraints held: bilingual EN+AR (6 keys twinned + 2 retired in both,
  parity gate green; strict AR separation unchanged — AR never expects a
  translation), Elder/a11y intact (existing tokens only, no new custom
  properties, logical properties, plain text — no new data-action, the
  19/19 renderer budget holds), no data changes, no behavior changes
  beyond presentation, offline-safe (one small already-precached module).
- Tests: `tests/missing-data.test.js` (22 cases — six kinds × two
  languages, calm contract, grade/disclosure/tafsir/prayer/offline/audio/
  frame migration pins incl. rule-6 source scans), the disclosure honesty
  update in `tests/adhkar-session.test.js`, plus the directly-affected e2e
  subset (smoke, routes-extended, study-mode).

## v5.17.52 — The adhkar session player with progressive disclosure

Merged-plan item 5. The Focus stage showed everything at once —
translation, virtue, grade and transliteration always expanded under the
Arabic — and a category had no way to be read through: position said
where you were, but nothing said how much of the pass was done. Now the
Arabic leads alone with the supplements one tap behind a collapsed,
labelled `<details>` (one shared `disclosureHTML` builder in
`js/ui/card.js`, so the card and Focus cannot drift from each other),
and every category carries a session: a "Read through in Focus" entry
that starts — and resumes — at the first item not yet done today, with
an x-of-n done-today line under the stage and a plain completion line
when the pass is finished.

- **Progressive disclosure, honestly graded.** Transliteration,
  translation, virtue and a source-backed grade ride the collapsed block
  with labelled rows; the reference line and notes stay open as
  provenance. An explicit `Unknown` grade is never hidden — its
  Unverified chip stays in the open header in both surfaces — while
  missing/malformed grades render nowhere, as before. Empty items emit
  no hollow block, and banner-level field toggles still gate every row.
- **A queue, not a game.** Session progress reuses the category's own
  `listCompletion` math over the same visible items prev/next walks, so
  the stage, the counter and the queue always agree. Completion is
  stated in plain caption text — no animation, no success color, no
  badge, no confetti anywhere. Prev/next keep walking a finished queue;
  an all-done category restarts at the head instead of dead-ending.
- Constraints held: bilingual EN+AR (3 new keys twinned — `card.details`,
  `focus.sessionComplete`, `category.sessionStart`; row labels reuse the
  existing `content.field*` / `card.virtue` keys; strict AR separation
  unchanged), 19/19 renderer budget intact (no new view, no new static
  import — the session-start handler is a thin navigate), Elder/a11y
  intact (`<details>` is natively keyboard-operable and announced, the
  summary meets the touch-target floor, logical properties only, no new
  custom properties), no data changes, offline-safe.
- Tests: `tests/adhkar-session.test.js` (14 cases — collapsed-by-default
  disclosure in both languages incl. the Unknown-stays-visible and
  valid-grade-inside contracts, session progress incl. completion with a
  no-gamification scan, first-pending resume math, the category entry
  target in EN+AR), plus the directly-affected e2e subset
  (routes-extended: category + focus).

## v5.17.51 — The active method, stated where the times are

Merged-plan item 4. The calculation method lived only in the calc sheet
and onboarding: the prayer hero and the home prayer strip showed times
with no word about which convention computed them. Now one plain-text
line — method · Asr convention · offsets · source — rides the hero and
the ribbon wherever computed times appear, built by the single
`prayerMethodLine` helper in `js/domain/prayer.js` (rule 6 — both views
call it, so the tree cannot drift from itself). The honest-absence
variants (no location, no times) deliberately carry no line: a method
beside —:— placeholders would dangle, and the setup action leads
exactly where the method and offsets live.

- **Reused, not reinvented.** Localized method and region names come from
  the existing `prayer.method.*` / `prayer.methodRegion.*` keys, the
  source through the existing `prayer.methodSource` (unverified)
  qualifier — the institution body stays verbatim in both languages (the
  deliberate MEMORY.md §4 proper-noun exception, as in the calc sheet).
  The Asr token renders raw (`Standard` / `Hanafi`), exactly as the
  existing Asr select does. Offsets render per prayer with the localized
  minute unit (`Fajr +5m` / `الفجر +5 د`); all-zero reads as absence via
  the one new twinned key `prayer.offsetsNone`, never as "+0".
- **Hostile prefs degrade like the engine.** Unknown method → MWL,
  unknown Asr → Standard, out-of-range/non-numeric offsets ignored —
  the same own-property fallback the timetable uses, so a crafted backup
  can never print a method the app did not compute with.
- Constraints held: bilingual EN+AR (1 new key twinned, parity gate
  green), Elder/a11y intact (existing type scale and tokens, logical
  properties only, plain text — no new data-action, the strip stays
  navigate-only), no new static view import (the 19/19 renderer budget
  holds; home extends its existing domain import), no data or angle
  changes, offline-safe (no new module — the helper lives in the
  already-precached prayer domain).
- Tests: `tests/prayer-method-line.test.js` (16 cases — line content in
  both languages incl. offsets and the unverified qualifier, hostile
  degradation, hero + full ribbon render with the no-line-no-time guard
  on the honest-absence variants, rule-6/19-19/no-action contracts), plus
  the directly-affected e2e subset (smoke incl. a new pick-a-city-states-
  the-method test, home-fold).

## v5.17.50 — Time-aware Today: the six-prayer ribbon and a window label

Merged-plan item 3. The Home hero knew only the next prayer, and the
adhkar browser ranked itself by the sun without ever saying so. Now the
hero carries all six prayers of the day as one tap each into the Prayer
view — the prayer in effect marked current (aria-current plus the shared
"Now" badge), the upcoming one marked next — and the browser names the
window its order follows.

- **One ribbon, six honest cells.** The order derives from the canonical
  `PRAYER_ORDER` in `js/domain/prayer.js` (rule 6 — no pinned copy in the
  view), times render through the same localized 12-hour clock the Prayer
  view uses, and the live countdown keeps its `data-home-countdown` hook
  so the per-second ticker still patches the DOM directly without
  touching the store. The new `currentPrayer` helper (most recent time
  at/before now; before Fajr it is yesterday's Isha, flagged as such)
  drives the highlight beside the existing `nextPrayer`.
- **No location, no fakes.** Without saved coordinates — or when the
  engine yields nothing — all six cells read —:— beside an inline setup
  action into the Prayer view, where the city presets and manual offsets
  already live. A placeholder stated beats a clock invented.
- **The ranking speaks.** `adhkarWindowLabel` maps the existing
  `nowWindow` ('morning' / 'evening' / none) to one visible line under
  the browser subtitle, so the reader sees why morning adhkar leads in
  the morning.
- Constraints held: bilingual EN+AR (5 new keys twinned, parity gate
  green; times keep the localized ص/م markers), Elder/a11y intact
  (64px cells, labelled section, logical properties only, the cells row
  flows left-to-right in both languages like the Prayer timeline),
  navigate-only (no new data-action, no new static view import; the
  19/19 renderer budget holds), no gamification, offline-safe (no new
  module — the helper lives in the already-precached prayer domain).
- Tests: `tests/home-today-ribbon.test.js` (16 cases — current/next
  resolution incl. the overnight edge, 6-cell render with highlight and
  deep links, both honest-absence variants with a no-clock-time guard,
  window-label mapping in both languages, rule-6/19-19/no-shame
  contracts, renderHome spot-check), plus the directly-affected e2e
  subset (home-fold, smoke).

## v5.17.49 — One honest "where was I": the unified last-position service

Merged-plan item 2. The app remembered fragments — a Qur'an surah, a
Mushaf page, a history head — scattered across slices, with no memory at
all of the adhkar set, the tasbih phrase, the hadith book, or the tajweed
lesson and rule. Now `js/domain/lastPosition.js` reads all seven slots
as one pure record, honest-empty when nothing was ever touched.

- **Five new persisted slots, zero new slices.** `state.lastPosition`
  carries adhkar (category+item, stamped by HISTORY_PUSH), tasbih phrase
  (stamped by TASBIH_SET_ACTIVE), hadith (book+number, stamped on hadith
  navigation), and tajweed lesson + rule (stamped by course touches and
  practice results). Qur'an/Mushaf keep their long-standing bookmarks;
  the service reads all seven together. The key rides PERSISTED_KEYS and
  the restore sanitizer, so backups round-trip it and hostile blobs
  degrade to absence, never to markup.
- **Home resumes in words+numbers, never pressure.** The `continue`
  panel keeps its id (saved orders and hides untouched) and the Qur'an
  one-shot card keeps its exact shape and session latch; every other
  lived place renders as a quiet row — label words from i18n, positions
  as numbers — through existing routes and existing actions only (no new
  data-action, no new static view import; the 19/19 renderer budget
  holds). No streaks, no absence counts, no shame vocabulary in either
  language. Nothing touched yet reads "No previous place — begin with
  al-Fatihah" (AR: «لا مكان محفوظ بعد — ابدأ بالفاتحة»), linking to the
  opening chapter instead of inventing a position.
- Constraints held: bilingual EN+AR (10 new keys twinned, parity gate
  green), Elder/a11y intact (existing panel/row classes, labelled
  sections, logical properties only), no gamification, offline-safe (the
  new domain module rides APP_SHELL).
- Tests: `tests/lastPosition.test.js` (18 cases — 7 slots set/unset,
  hostile-shape degradation, backup file round-trip, resume-card render
  in both languages, action allowlist), plus the directly-affected e2e
  subset (home-fold, smoke).

## v5.17.48 — Onboarding, non-blocking: three decisions, the rest waits

Merged-plan item 1. The 8-step first-run wizard asked for setup,
permissions, installation and a first reading before the reader had even
seen the dhikr. Now the wizard asks three decisions — language,
location-or-offset, reciter — then it is done, with a one-tap skip that
leaves a complete home behind (prayer times work from defaults, audio
plays from the default voice).

- **Deferred, never auto-reshown.** Comfort, prayer alerts, calculation
  method, daily goal, install and first reading moved to a passive
  "Finish setup when ready" block at the top of Settings — six doors
  with their existing hints, each deep-linking where it already lives.
  Nothing pops up on its own; the introduction itself re-opens from the
  same block ("Show the introduction again").
- **Every old step still resolves.** The legacy 8-step order is kept as
  a resolver (`resolveOnboardingStep` in `js/domain/onboarding.js`):
  live ids render their new step, moved ids redirect to their route, a
  stored legacy position falls back to the first incomplete step.
  Upgraders who finished the old setup keep the default voice without
  being asked (restore-time grandfathering, pinned by test).
- **Reciter list derived, not pinned.** The new step renders every
  voice in `QURAN_RECITERS` through the shared `set-setting` pipeline,
  with Done keeping the current voice and a "More voices" door into
  Settings. Counts, labels and routes all derive from their sources
  (rule 6); the two orphaned comfort-button keys were removed, the five
  other freed hint keys now caption the deferred doors.
- Constraints held: bilingual EN+AR (parity gate green, all eight new
  keys twinned), Elder/a11y intact (the comfort door still lands on the
  Accessibility section; buttons keep their floors and labels), no new
  data-action except `onboarding-reshow` (handler + wiring pinned), no
  gamification (no progress bars or badges on the deferred doors), home
  complete with defaults.
- Tests: `tests/onboarding.test.js` + `tests/onboardingWizard.test.js`
  rewritten for the 3-step model (resolver, migration, reshow, deferred
  block), `tests/install-path.test.js` §5 re-pinned on the deferral,
  `tests/home-design-c4.test.js` counts moved 8→3, new e2e subset
  `tests/e2e/onboarding.spec.js` (walk-through, skip, AR switch,
  deferred + reshow).

## v5.17.47 — Home, designed: ranked dhikr, one-line chrome

C4 home design pass (HANDOFF B2.4, §5d). The review correction stands —
home is 9 sections / 80 category tiles, not 560 items — so this pass
ranks them instead of re-chunking them, and collapses the chrome that
was still shouting above and below the dhikr.

- **Ranked, not alphabetical.** Sections order by the reader's reality:
  the section left off, then most-opened, then the sun-based adhkar
  window (morning/evening leads at its hour), then live corpus size —
  fresh readers meet Duas (527 items) first through the window boost,
  not catalog order. Tiles rank the same way inside each section, so
  the most-used categories surface. An explicit user order still wins
  (it is the user's data). Rule 6: counts come from the corpus and the
  reader's own history — `rankBrowserDocuments` / `rankBrowserCategories`
  in `js/views/home.js`, pinned by `tests/home-design-c4.test.js`.
- **"How am I doing" as one slim strip near the top.** Prayers n/5 ·
  pages · dhikr count, same sources and same three doors as the worship
  panel (navigate-only), instead of a full panel at the very bottom.
- **Hero demoted to one quiet line** below the grid: name, tagline,
  greeting and Hijri chip in caption scale on paper with a gilt leading
  edge. The shahada banner stays first.
- **The 8-step wizard collapses to one line** — "N of 8 · current step
  · dismiss" — with the full step body, Back/Next and every deep link
  intact inside a native `<details>`. No new data-action, no new
  handler, zero new i18n keys (every string reused in both languages).
- Measured: grid at **y=381** (1440×900, gate <450 holds), y=439 on a
  390px phone with no sideways scroll. Before/after pair under
  `assets/screenshots/home-c4-before|after.png`.
- Constraints held: no data/route loss (deep-link hashes unchanged),
  Elder/a11y intact (44px floors, both themes, 200% wrap), bilingual
  EN+AR, no new static view import, no gamification, language switch
  untouched. Tokens only — 247 in `variables.css`, none added, no
  hardcoded colors.

## v5.17.46 — Six doors, flat: the filing cabinet comes down

Phase 8 (HANDOFF PART A1, REORGANISATION-PLAN.md §2a). The reachability work
held — every route was already within 2 taps — but the top-level chrome was
still twelve entries in the same four taxonomic groups the plan called the
problem. Now **6 flat doors**: Home · Qur'an · Ahadeeth · Prayer · Practise
· You.

- **Retired as doors, untouched as routes.** Library (the grid is home — a
  second door to the same tiles was the redundancy the reorganisation was
  meant to remove; `#/library` stays behind the grid's all-view), Word
  roots (absorbed into the Qur'an door), Ramadan (into Prayer, as the 4th
  switch segment), Zakat and the Offline library (into You beside settings,
  switch 8→10), and Search (doorless-by-design: the topbar palette honestly
  names itself as the launcher, so no chrome entry lies about its tap).
  Every existing deep link keeps working.
- **Promoted properly.** The fifth door is the TASBIH entry wearing the new
  bilingual `nav.practise` label (EN Practise / AR الممارسة); the entry
  segment keeps `nav.tasbih`, so each label promises exactly its tap.
- **Derived, not pinned (rule 6).** `js/core/config/nav.js` is the single
  source of truth — order, entry view, icon, labelKey, members with
  route/taps/via, importing VIEWS only. NAV_GROUPS, the mobile bar, the
  active-door lookup and all four section-switch member lists derive from
  it; the reachability test imports the real map and keeps its old parser
  as a drift-check. It asserts EXACTLY 6 entries in order and fails if
  `nav.library` returns.
- Retired dictionary keys: only the `nav.group.*` taxonomy (both
  languages). Every retired door key stays as a segment or view label —
  zero drift, i18n parity intact.

## v5.17.45 — The dhikr was below a whole screen of chrome, and search lied when offline

Phase C. Three things, one release, because each is small and each is honest
about what it is.

- **THE FIRST DHIKR SAT AT y=1073 IN A 900px VIEWPORT.** Above it: a shahada
  banner, a 216px hero of mostly empty green with a dot pattern, a location
  prompt, an 8-step onboarding wizard and a quick-tile row. A reader scrolled
  past more than a full screen of chrome before the reason the app exists had
  said anything. On the design standard in `HANDOFF.md` §5d — _"the text is the
  interface"_, _"chrome should bow to the Qur'an"_ — that is the design
  backwards, and it is why the page read as careless even though every tile on
  it was correct.
  - The order is now: shahada, where you are today, **the dhikr**. The hero
    keeps its greeting, Hijri chip and tagline and moves below the grid, slimmed
    from 216px to 131px. Nothing is removed — reordering, not deletion.
  - Measured after: **y=299**. On the first screen.
  - The grid also spans the full width on desktop. It was in a 562px column of
    a two-column dashboard, so half the canvas was empty; fixing the earlier
    2533px blowout had _revealed_ that rather than caused it. Now 1144px of a
    1144px column.
  - **And the Read-now buttons sat on three different baselines.** "Morning
    Adhkar" wrapped to two lines, "After-Prayer Adhkar" to three, and the
    action was a sibling following its tile rather than a child of the row. One
    missing `margin-block-start: auto`. Now `distinct === 1` across a row.
  - `tests/e2e/home-fold.spec.js` pins all of it: fold position, grid width
    against the column, one baseline per row, no clipped tile, no sideways
    scroll, the hero demoted but present, and every category still carrying a
    live count and an openable action.

- **SEARCH SAID "NO RESULTS" WHEN THE TRUTH WAS "NEVER LOADED".** `renderSearch`
  checked the Qur'an tier and the tafsir tier and rendered an error + Retry for
  both. It did not check the library tier. So a cold cache with no network
  answered a real query with an empty list — a claim about the corpus when the
  corpus was never fetched. The same query on the Library view was honest,
  because `library.js:282` checks the same flag.
  - Now the library tier gates the result list, the search is not run at all
    against a corpus that failed to load, and the breakdown count passes `null`
    rather than claiming 0.
  - `tests/search-offline-honesty.test.js` holds the generalised rule: a section
    that could not load must never render as a section that loaded and found
    nothing — and it enumerates the tiers, so a new searchable corpus without a
    failure branch fails the test. 4 of its 5 assertions fail without the fix.

- **I WAS WRONG ABOUT THE HOME PAGE, AND THE RECORD IS CORRECTED.** I had
  written, in two documents, that home put _"the entire corpus on it: 560
  tiles"_. **False** — it was my own bad selector, `[class*="tile"]`, which also
  matches the icon, chip and label nested inside each tile. Counted properly it
  is **9 named sections, 80 category tiles, 9,875px**. That is already the right
  shape: category-shaped, with a live count and a "Read now" action on each.
  The first design call I had written for this section — _"show categories, not
  items"_ — was written against a problem that does not exist, and is struck.
  The two claims of mine that did survive measurement are the ones fixed above.

## v5.17.44 — The language switch, on the four surfaces that were hiding it

A relational audit of the shell found the always-present language switch
missing or inert in exactly the modes where a reader is most likely to be
lost. For the 70-year-old Arabic-only reader who is the release gate, that is
the difference between a feature and a wall.

- **The switch was hidden in all four chrome-hiding modes.** Immersive focus,
  mushaf fullscreen, the classic reader's immersive mode and the ambient
  nightstand each set `display: none !important` on `#topbar`, and the switch
  went with it. An Arabic-only reader who reached one had no way back to
  English.
  - The earlier repair for the bare `#/focus` picker was a special case: it
    simply stopped engaging immersive mode. One surface fixed, two left — and
    then a fourth, which the first pass of this fix also missed.
  - Now: `languageToggleHTML()` is a component, rendered once in the topbar
    and once into `#immersive-chrome` — a deliberate **sibling of `#app`**,
    because every container inside `#app` is hidden by some mode. One derived
    CSS rule reveals it. A fifth chrome-hiding mode now needs one class in one
    selector list and nothing else.
- **`tests/language-switch-coverage.test.js` is the completeness trap.** It
  derives every body class in the app that hides `#topbar` and asserts each one
  also reveals the switch — and the reverse, so the rule invents no modes that
  do not exist. This is what caught the fourth mode. It also pins that
  `#immersive-chrome` lives outside `#app`, and that the kids guard does not
  govern configuration.
- **Kids Mode: a visible control that did nothing.** The switch rendered, was
  announced by assistive tech, and returned early from a kids scope guard —
  a guard whose job is stopping a child navigating outside an allowlist of
  VIEWS. A language preference is not navigation. The rule is now stated once:
  **the guard governs WHERE YOU MAY GO, never WHAT YOU MAY CONFIGURE.** The
  test asserts the reader is still in Kids Mode afterwards, because that
  distinction is what the guard is actually for.
- **Every mode in the e2e test is entered the way the app enters it.** The
  first version poked `document.body.classList.add('is-ambient')` and failed
  for an instructive reason: `renderer.js` OWNS body classes and re-derives
  them from state on every render, wiping an externally added class within
  300ms. Driving the real route is both honest and stronger — it would catch a
  mode the switch rule had missed, which is exactly what happened.

## v5.17.43 — One voice at a time, for all five voices instead of the two we looked at

`docs/PROJECT-PICTURE.md` §3 lists **"One voice at a time"** as a standing
product decision, and the code carried the comment at every start path. A
relational audit of every surface pairing showed the decision was true for the
pairings anyone happened to be looking at and false for the rest.

- **What was actually broken.** Five voices can hold the speaker — a moshaf
  file, a recitation session (which also owns a single-ayah tap), TTS
  narration, a per-dhikr clip, and a prayer alert. Each start path stopped only
  the engines its author was already thinking about, so:
  - TTS narration spoke over a recitation, a verse session, and an adhan;
  - a dhikr clip played under a live recitation;
  - starting a verse session or tapping an ayah never stopped TTS or a clip;
  - a scheduled adhan silenced four voices and not the fifth;
  - the prayer-time **preview** only knew about the full-surah player.
- **The fix is one function, not seven edits.** `claimSpeaker(voice)` in
  `js/app/audioEngine.js` arbitrates all five, and every start path calls it.
  Adding `speech.stop()` to four call sites would have fixed today's symptom
  and left the same trap for the sixth voice — which is exactly how this bug
  arrived five times.
- **It found a start path I had already missed.** `tests/audioQueue.test.js`
  went red on `prayer-test-sound`: the prayer preview in `worship.js` was a
  sixth site still hand-rolling its own yield. Fixed, and that is the clearest
  argument for the arbiter.
- **`tests/one-voice.test.js` holds the matrix.** Every voice has a documented
  set of voices it must displace, and the matrix is checked for symmetry
  _except_ where the adhan outranks everything: prayer time is the one moment
  the app must not talk over, so the adhan displaces everything and nothing
  displaces the adhan. My first cut asserted full symmetry and was wrong;
  naming the exception stops the next reader "fixing" it.
- **Resumable vs single-shot is preserved.** A full-surah track is paused and
  left docked — one tap resumes, position kept. A single-shot clip or a
  narration simply ends, with no auto-resume, because restarting someone's
  recitation unasked is worse than silence.
- **Three tests were pinning the shape, not the behaviour** — they grepped for
  the literal `yieldFullSurahPlayer()` / `stopDhikrAudio()` calls that the
  arbiter replaced. `tests/adhanYield.test.js` in particular passed _while_
  narration talked over the adhan, because a grep cannot tell you whether a
  voice was actually silenced. All three now assert arbitration instead, and
  the adhan one says so in a comment.
- Also: `AGENTS.md` was committed unformatted by the previous session, so
  `npm run check` failed on formatting alone.

## v5.17.42 — The desktop home was clipping a third of every tile row

Found by screenshotting the app at 1440x900 and 390x844 and actually looking,
after the owner reported the desktop home broken and the mobile "somewhat
okayish". One of those was a real bug. The rest is design debt, now written down
rather than patched over.

- **`.home-browser` was 2533px wide inside a 1144px column.** The right-hand
  third of every tile row was cut off mid-word - "After the Pro", "Evening
  Adh", "Du'a of Dh". `assets/css/desktop.css` had
  `grid-template-columns: 1fr 1fr`, and a bare `1fr` is really
  `minmax(auto, 1fr)`: that `auto` minimum resolves to the item's MIN-CONTENT
  width, and the adhkar browser contains a deliberately non-wrapping scroller
  (`.chip-row--scroll`), so the track grew past its container. `.view`'s
  `overflow-x: clip` swallowed the 1389px of overflow silently.
  - Now `minmax(0, 1fr) minmax(0, 1fr)`. The identical idiom was already used
    nine lines above in the same file; this one rule was simply missed.
    `.tasbih-controls` had the same latent bug (`auto 1fr auto`) and is fixed.
  - **Why every gate missed it:** the grid lives inside a `min-width` media
    query, so the rule is unreachable below it - which is exactly why it read as
    "mobile is fine, desktop is broken". Document overflow was 0, so no reflow
    check fired, and the axe sweep only runs mobile-sized viewports.
  - `tests/desktop-blowout.test.js` parses the stylesheet and fails on any bare
    `fr` track. Verified in Chromium: 0 cut-off tiles at 1440px.
- **The mushaf was checked and is GOOD.** The desktop spread has its ornamental
  frame, corner diamonds, juz medallion, ayah-end roundels and surah cartouche,
  and reads as paper. The cartouche counts are correct (`الفاتحة · ٧`,
  `البقرة · ٢٨٦`) - I misread them from a screenshot, verified before reporting,
  and there is no bug. Recorded so the next agent does not "fix" it.
- **The immersive exit pill was covering the Arabic it floats above.** Found
  while chasing a red spec, and the more serious of the two problems.
  `tests/e2e/esc-order.spec.js` presses and holds an ayah to open the quick
  sheet; the sheet never opened. The handler was fine — `pointerdown` on
  `.ayah-card`, 550ms threshold. At 390x844, `elementFromPoint` at the ayah's
  centre returned `BUTTON.reader-immersive-exit__label`: the fixed bottom pill
  sits on top of the reading column, nothing reserved space for it, and the app
  correctly ignores presses on buttons. So the long-press could never reach the
  text, and the pill was also covering Arabic a reader was trying to read.
  - `body.is-reader-immersive #main` now reserves the block-end space the pill
    occupies, honouring the safe-area inset. Logical property, per the RTL rule.
  - The spec now centres its target before pressing, which is what a reader
    does; `scrollIntoViewIfNeeded` parked the Arabic at the viewport edge,
    underneath the pill, so the press could never land.
  - Worth recording how this looked: a red test that read as "the press-hold
    feature is dead" was actually "a floating control is sitting on the text".
    Probing the element at the press point is what separated the two.

- **The rest is sloppiness, and it is now named rather than quietly tolerated.**
  The home screen is the whole corpus: 560 tiles, 8486px, nine screenfuls, with
  categories and single items sharing one visual treatment. Above the fold a
  reader meets a shahada banner, a 216px hero, a location prompt and an 8-step
  onboarding wizard - and no dhikr. Today's Progress sits nine screens down.
  The two-column desktop dashboard, designed for the old panel home, leaves half
  the canvas empty; fixing the blowout revealed that rather than causing it.
  - `docs/HANDOFF.md` PART B2 carries the visual review and the six specific
    design calls to make: show categories not items, rank the grid, demote the
    hero, collapse onboarding to one line, reshape the desktop home, and sweep
    the other routes at 1440px the same way.
  - A CSS fix is not a design review. This release fixes the bug and refuses to
    pretend the design is finished.

## v5.17.41 — Ten safe hostile findings in one commit: honest labels, dead code out, lint clean

- **Prayer source line stops endorsing.** The calc-sheet provenance label now
  carries its own qualifier — `prayer.methodSource` is `Source (unverified):
{body}` / `المصدر (غير مؤكد): {body}` in both languages — so an unverified
  body can never render as an endorsement. The triple pin moves with it
  (`tests/prayer-methods.test.js`, the UP-06 block in
  `tests/p2-roadmap-fixes.test.js`). The Latin institution name in the Arabic
  sheet stays verbatim by design, now documented as the MEMORY.md §4
  proper-noun exception (surah/reciter names): transliterating an official
  body name would invent a translation, which is worse — the no-leak gate
  scopes to the method options.
- **Graduation is greened, not red.** The provenance tests assert the source
  shape plus an honest boolean instead of pinning `verified:false`, so a
  method that earns a cited official publication plus scholar sign-off flips
  to `verified:true` without a red gate (`SOURCES.md` records the path).
  No angles change; institution names canonicalize to their full forms
  (Egyptian General Authority of Survey; Institute of Geophysics, University
  of Tehran) in `js/domain/prayer.js`, already canonical in
  `data/prayer-methods.json`.
- **Copy honesty, both languages.** `nav.you` in Arabic drops the
  account-implying `حسابي` for the literal `أنت`; the three Garden-as-place
  strings become Growth-treatment copy (`garden.invite/subtitle/seeStatistics`,
  EN+AR); `sifat_18` is now reported speech (`al-Amid reports…` /
  `العميد عن…`); the `sifat_17` caveat no longer names the unshipped 14/15
  counts (the shipped spread is 17/18/20/44).
- **Dead code out.** The deprecated `resolvePage` re-export leaves
  `js/services/surahPlayback.js` (one implementation in `services/mushaf.js`;
  `tests/mushaf-search.test.js` now pins the absence) and the unemitted
  `search-more` handler leaves `js/app/handlers/items.js` (absence was
  already pinned by `tests/search-pagination-pages.test.js`). Orphan and
  registry traps re-checked first — both green.
- **Lint clean.** The 8 unused-var warnings go: dead `mushafReader`
  `ayahCountLabelOf` and the `hizbStartPage`/`MUSHAF_PAGE_COUNT`/`PATH_MODES`
  imports removed, the four unused params underscored (`mushafJump` key,
  `tajweedCourseView` lang/hintKey, `tajweedCourse` mode).
- **Docs.** `AGENTS.md` cap text corrected 22/22→19/19 to match the enforced
  gate (`tests/startup-budget.test.js:48`); ledger row 24 notes it.

Full ritual: five markers to 5.17.41, snapshot-shell, manifest:generate,
compress-data, RELEASES entry. `npm run check` FULLY green with 0 lint
warnings. evidence/overhaul-* left unstaged.

## v5.17.40 — Prayer-method provenance: every method names its source, nothing new ships

- **Provenance infra, zero new angles.** Research found no further method
  verifiable to official-publication standard, so the seven shipped methods
  stay the seven shipped methods — shipping secondary angles as
  authoritative would violate the never-invent rule. What ships instead is
  the structure for honesty: each method in `data/prayer-methods.json`
  carries optional `source:{body,document,url?,verified}`, mirrored in the
  domain `METHODS`, with the body surfaced in the calculation sheet beside
  the existing region/note explainer through the bilingual
  `prayer.methodSource` label (one new key per language, institution proper
  nouns render verbatim in both).
- **Honestly unverified.** `SOURCES.md`'s prayer section cites only
  secondary corroboration, and the data mirrors it: `verified:false` on all
  seven, so no method claims official status it has not earned. The shape
  (non-empty body/document, explicit boolean, optional non-empty url, no
  unpinned keys) and the JSON↔domain↔i18n equality are pinned by
  `tests/prayer-methods.test.js` and the extended UP-06 block in
  `tests/p2-roadmap-fixes.test.js`.
- **The research is recorded, not lost.** The 20 candidate bodies reviewed
  and found unverifiable are listed in `docs/BACKLOG.md` §4 as an
  explicitly UNVERIFIED, not-shipping table — no angles recorded, so there
  is nothing to un-invent later and nobody needs to re-research from zero.
  A candidate graduates only with a cited official publication plus scholar
  sign-off.
- **Arrangement of trust, not of routes.** No control, route, nav entry or
  angle changes; the orphan trap stays green with 0 unjustified orphans.

## v5.17.39 — The orphans, one by one: four doors, two documented internals (reorganisation Phase 7)

- **Four doors** (`docs/REORGANISATION-PLAN.md` Phase 7, §4): `FOCUS` is
  Adhkar depth — the immersive one-item recitation stage behind every
  card's Open-focus, resolving to the HOME door in 2 taps (door →
  category tile → card Open-focus, no interstitial); `COLLECTIONS` rides
  the home collections panel in 1 tap and `COLLECTION` follows it in 2
  (door → collections panel → collection tile); `AUDIO` is Qur'an
  listening — the reciter/voice picker + offline downloads, resolving to
  the MUSHAF door in 2 taps (door → in-chrome List/Word/Audio switch).
  All four stay real routes with working deep links — active state
  resolves from the route, so a deep link into any of them still lights
  its door. Chrome entries hold at 12: no new nav entry anywhere.
- **The listening switch inside** (plan §2.3): the Qur'an mode switch
  grows from two segments to three — List reading, Word study,
  Listening — reusing the bilingual `nav.audio` label that already names
  its destination. Rendered in the mushaf, reader, roots AND audio views
  with existing `navigate` actions only — no new view, no new handler,
  no new static view import (renderer budget stays 19/19), no
  interstitial in any flow. Every segment keeps its 44px target.
- **Two documented internals** (plan §4 Phase 7: "a route with no door
  and no justification is a finding"): `EDITOR` is a tool, not a
  destination — invoked from content surfaces that already have doors
  (the Library banner sheet, the Category manage row, the card menu), so
  a nav door would promise a place for what is an action on a place;
  `AMBIENT` is a kiosk, not a section — the nightstand display hides the
  entire chrome by design (`body.is-ambient`, same contract as mushaf
  fullscreen), so a nav door would promise chrome the route deliberately
  removes (entry: the Prayer sheet; exit: the in-view close link back to
  `#/prayer`). Both keep working deep links and claim no chrome slot;
  both justifications are recorded in `js/ui/shell.js`
  (`INTERNAL_ONLY_ROUTES`) and in the reachability map. The orphan trap
  goes GREEN asserting 0 unjustified orphans.
- **Arrangement only.** No content, corpus, data or route change; deep
  links all keep working; no interstitial in any recitation; language
  switch, Elder/a11y (44px segments, zero under 24px, both themes, 200%
  text) and no-gamification targets are untouched — every rail is a
  door, never a scoreboard. Bilingual EN+AR throughout with no new i18n
  key (all segments reuse labels that already name their destinations).
- **Measured, not asserted:** the reachability trap maps the four to
  their doors (HOME ×3, MUSHAF ×1) and records the two internals;
  doorless routes drop 6 → 2, unjustified orphans 6 → 0, and both former
  traps (the orphan list + the map-coverage finding check) go green.
  Pinned by the Phase 7 blocks in `tests/nav-chrome.test.js` and
  `tests/nav-reachability.test.js`.

## v5.17.38 — Garden, tracker, counts, keepsakes and settings in one You section (reorganisation Phase 6)

- **The You section** (`docs/REORGANISATION-PLAN.md` Phase 6, §2.5):
  Garden + Checklist + Statistics + Favorites + Journal + Certificate +
  Settings + About collapse behind a single `nav.you` door — the daily
  tracker, which carries today, streaks and the section entry. The other
  seven stay real routes with working deep links — active state resolves
  from the route, so a deep link into any of them still lights the You
  door. Chrome entries 17 → 12.
- **The section switch inside** (plan §2.5): a minimal wrapping segmented
  switch in all eight views links My adhkar, Growth, Favorites, Journal,
  Statistics, Certificate, Settings and About-and-sources with existing
  `navigate` actions only — no new view, no new handler, no new static
  view import (renderer budget stays 19/19), no interstitial in any flow.
  The segments reuse bilingual labels that already name their
  destinations; only the renamed entries ship as new bilingual keys
  (`nav.you`, `you.myAdhkar`, `you.growth`, `you.about`), so each label
  promises exactly its tap. Eight modes wrap onto two rows; every button
  keeps its 44px target.
- **The naming pass** (plan §2.6): `Garden` and `Checklist` retire as nav
  nouns — the plant visual survives only as a treatment inside the Growth
  view, never as chrome. The §1.6 Search/palette mismatch closes by
  repointing: nav Search navigates to the real search view (the palette
  stays one tap away on the top-bar button, which honestly names itself).
  Document titles track the renames.
- **Arrangement only.** No content, corpus, data or route change; language
  switch, Elder/a11y and no-gamification targets are untouched — the rail
  is a door, never a scoreboard.
- **Measured, not asserted:** the reachability trap maps the seven members
  to the You door in 2 taps each (door → switch); orphans close two more
  (8 → 6: `FOCUS`, `COLLECTIONS`, `COLLECTION`, `AUDIO`, `EDITOR`,
  `AMBIENT`) for Phase 7, and the SEARCH mismatch test goes green. Pinned
  by the Phase 6 blocks in `tests/nav-chrome.test.js` and
  `tests/nav-reachability.test.js`.

## v5.17.37 — Tasbih, course, quiz and look-alikes in one Practise section (reorganisation Phase 5)

- **The Practise section** (`docs/REORGANISATION-PLAN.md` Phase 5, §2.4):
  Tasbih, the Tajweed course, the 99 Names quiz and mutashabihat live in
  one section behind a single `nav.tasbih` entry. The course's Phase 1
  read-group door was temporary and is re-homed here. All four of
  `#/tasbih`, `#/tajweed-course`, `#/quiz` and `#/mutashabihat` stay real
  routes with working deep links — active state resolves from the route,
  so a deep link into any of the three still lights the Tasbih door.
- **The stage rail inside** (plan §2.4): a minimal segmented switch in the
  Practise chrome (tasbih, course, quiz and mutashabihat views) links the
  four inner modes with existing `navigate` actions only — no new view, no
  new handler, no new static view import (renderer budget stays 19/19), no
  interstitial in any flow. The segments reuse bilingual labels that
  already name their destinations (the two nav entries plus the two views'
  own titles); only the group name ships as one new bilingual key
  (`practise.label`), so each label promises exactly its tap.
- **Arrangement only.** The course's stage ladder and progress model are
  untouched; no content, corpus, data or route change; language switch,
  Elder/a11y (44px segments) and no-gamification targets are untouched —
  the rail is a door, never a scoreboard: progress display, never ranking
  or shame.
- **Measured, not asserted:** the reachability trap maps `#/tajweed-course`,
  `#/quiz` and `#/mutashabihat` to the Tasbih door in 2 taps each (door →
  switch); orphans close two more (10 → 8) for Phases 6–7, and the SEARCH
  label mismatch stays pinned for Phase 6. Pinned by the Phase 5 blocks in
  `tests/nav-chrome.test.js` and `tests/nav-reachability.test.js`.

## v5.17.36 — Prayer, qibla and calendar behind one door (reorganisation Phase 4)

- **The Prayer doors merge** (`docs/REORGANISATION-PLAN.md` Phase 4, §2.1):
  times + qibla + the Hijri calendar live in one section behind a single
  `nav.prayer` entry. The calendar is a tab, not a peer door. Both
  `#/qibla` and `#/calendar` stay real routes with working deep links —
  active state resolves from the route, so a deep link into either still
  lights the Prayer door.
- **Times / Qibla / Calendar switch inside** (plan §2.1): a minimal
  segmented switch in the Prayer chrome (times, qibla, calendar views)
  links the three inner modes with existing `navigate` actions only — no
  new view, no new handler, no new i18n key (the segments reuse the three
  entries' own bilingual nav labels), no interstitial in any flow.
- **Arrangement only.** Wake-ups, storage eviction and every handler are
  untouched; no content, corpus, data or route change; the renderer static
  budget stays 19/19 and language switch, Elder/a11y and no-gamification
  targets are untouched. Ramadan keeps its own door.
- **Measured, not asserted:** the reachability trap maps `#/qibla` and
  `#/calendar` to the Prayer door in 2 taps each (door → switch); orphans
  hold at 10 for Phases 5–7, and the SEARCH label mismatch stays pinned
  for Phase 6. Pinned by the Phase 4 blocks in `tests/nav-chrome.test.js`
  and `tests/nav-reachability.test.js`.

## v5.17.35 — Home becomes the adhkar browser (reorganisation Phase 3)

- **The front page is the browse** (`docs/REORGANISATION-PLAN.md` Phase 3,
  §2.2): Home carries a grid of named category tiles — every daily section
  with its live item count, the kept section-level completion counter, and
  an explicit "Read now" action per tile. Taps to reach the adhkar grid: 0.
- **The 12 moods move to a filter row above the grid** — the same
  browse-by-need feature that lived at Home → Library → mood, now the front
  door. One tap from Home into any need.
- **The 99 Names, Zakat and Certificates leave the daily grid** for a
  labelled Reference row: reference, not a daily worship sequence. Their
  routes are unchanged — the Names keep their category route, Zakat and
  Certificates their views, all deep links working.
- **No data, corpus or route change.** The browser reads the same lensed
  documents as the Library view (hides, order and deletes respected) and
  emits only the existing `navigate` action — no new handler, no new view
  import (renderer static budget stays 19/19), no interstitial in any
  reading flow, language switch and Elder/a11y targets untouched, no
  gamification copy in either language.
- **Measured, not asserted:** the reachability trap maps `CATEGORY` and
  `MOOD` to the Home door in 1 tap each (via the adhkar browser); orphans
  drop 12 → 10 for Phases 4–7, and the SEARCH label mismatch stays pinned
  for Phase 6. Pinned by `tests/adhkar-browser.test.js` (13 subtests).

## v5.17.34 — One book, one door (reorganisation Phase 2)

- **The Qur'an doors merge** (`docs/REORGANISATION-PLAN.md` Phase 2): a
  single `nav.quran` entry opens the mushaf; the classic reader stops
  competing for a chrome slot. Both `#/mushaf` and `#/quran` stay real
  routes with working deep links — active state resolves from the route,
  so a deep link into `#/quran` still lights the Qur'an door.
- **List reading vs Word study switch inside** (plan §2.3): a minimal
  segmented switch in the Qur'an chrome (mushaf, reader, roots) links the
  two inner modes with existing `navigate` actions only — no new view, no
  new handler, no interstitial in any recitation flow.
- **ROOTS keeps its Phase 1 door** as the Qur'an depth; the bilingual
  switch labels (`quran.modeList` / `quran.modeWord`) ship EN+AR together.
  No content, corpus or data change; the renderer static budget stays
  19/19 and Elder/a11y targets are untouched.
- **Measured, not asserted:** the reachability trap maps `#/quran` to the
  Qur'an door in 2 taps (door → switch); orphans hold at 12 until Phases
  3–7, and the SEARCH label mismatch stays pinned for Phase 6.

## v5.17.33 — The flagships get a front door (reorganisation Phase 1)

- **Two nav doors, no structural change** (`docs/REORGANISATION-PLAN.md`
  Phase 1): the Tajweed course lands in the read group as its own entry
  (temporary home until Phase 5's Practise section), and Roots/word study
  sits beside the two Qur'an doors as the _depth_ of the Qur'an, not a
  separate top level (until Phase 2 merges them behind one door).
- **Bilingual from the first commit** (plan naming rule §2.6): new
  `nav.tajweedCourse` / `nav.roots` keys ship in EN+AR together, reusing
  the exact strings of the views they open so each label promises its tap.
- **No route changes, no deep-link changes.** All 34 routes stay reachable;
  active state resolves by equality so both new doors light correctly.
  Nav entries are config, not imports — the renderer static budget stays
  19/19, Elder/a11y targets and gamification rules untouched.
- **Measured, not asserted:** the Phase 0 reachability trap
  (`tests/nav-reachability.test.js`, committed here) drops from 14 orphans
  to 12 — the two closed are exactly the flagships §1.5 called out. The
  trap stays strict for the remaining twelve until Phases 2–7.

## v5.17.32 — Makharij and sifat stages: the spread, not a verdict

- **Two new course stages before mixed recitation** (`makharij`, `sifat`;
  8 stages, 17 sessions): the 17/16/14 makharij counts each with its
  authors and mechanism (Khalil → Jazari 17; Sibawayh + Shatibi 16 with
  al-jawf deleted and redistributed; Farra + Qutrub + Jarmi + Ibn Kayyan
  14 with lam/nun/ra merged), and the sifat 17/18/20/44 spread with Ibn
  al-Jazari's own parity reason for seventeen. Quoted from Ibn
  al-Jazari's _al-Tamhid_ ch. 8 and _al-Muqaddima_ vv. 9/19–26 via
  `docs/TAJWEED-RESEARCH-DOSSIER.md` §§3–4 — never resolved by the app,
  because there is no TAJ-09 ruling in the tree.
- **Spread rows are for study, not drills**: a dedicated renderer branch
  shows each count's label, citation, contested badge and disagreement
  note, and no drill button is emitted for spread rows, rule chips, or
  the continue block. The drill handler refuses non-drivable sessions as
  a second guard.
- **A third makharij session** separates what the brief conflated:
  ghunnah has one articulation point (al-khaysum, Jazariyya v. 19) while
  ikhfa has fifteen letters (Tuhfat v. 15–16).
- **Session titles now reach the screen**: the runtime spine omitted
  them, so every course row rendered an empty heading. The mirror carries
  all seventeen titles and the parity test enforces them.
- Pinned by `tests/tajweed-makharij.test.js` (contested review+caveat,
  all-three-counts render with attributions in both languages, no
  lone-17-default, no drill button, search/progress inclusion) and
  strengthened parity in `tests/tajweed-course.test.js` /
  `tests/tajweed-sources.test.js`.

## v5.17.31 — The install path a reader actually walks

- **Prompt deferral with a memory.** "Not now" (`install-later`) and a
  dismissed browser dialog stamp `{ at, count }` into persisted
  `settings.installDeferral` (sanitized, capped, future-proof) and hide
  the offer without consuming the one-shot `beforeinstallprompt` event —
  the re-offer path (`install-reoffer`) resurfaces it after a 7-day
  cooldown. Accepted vs dismissed are recorded distinctly from
  `userChoice`; a fresh install clears the memory. Pure logic in
  `js/domain/install.js`, flags in `state.install`
  (`promptReady/installed/outcome/shellReady`, still ephemeral).
- **Per-platform instructions, both languages.** iOS Safari gets its
  Share → Add to Home Screen steps, Android its menu steps, desktop its
  address-bar steps (new `onboarding.install*` keys, parity-gated) —
  replacing the one generic line (removed; the i18n audit gates orphans).
- **One persistent install row** (`js/views/installRow.js`) on About and
  in Settings → Data, reusing the wizard copy, so the offer survives
  past first-run.
- **An offline-ready signal.** The worker posts `precache-complete`
  beside `precache-failed`; the page latches `install.shellReady`
  (silent — no toast on every fresh install) and the rows badge it.
- **Stale comment fixed:** `initial.js` now names `rt.js` as the event
  owner, not `app.js`.
- Pinned by `tests/install-path.test.js` (deferral maths, platform
  matrix, reducer idempotence, panel/row variants, fake-prompt runs,
  live-handler consumption, parity) and
  `tests/e2e/install-path.spec.js` (manifest/SW/offline asserts). The
  real dialog, the iOS sheet, and the airplane relaunch need a physical
  phone — `BLOCKED:device` in `docs/DEVICE-TEST.md`, not claimed here.

## v5.17.30 — Per-dhikr audio infra, with zero clips on purpose

- **The player is ready; the clips are honestly absent** (OPEN-ISSUES #15
  infra only, still OPEN — #37's scholar ruling and a licensed source are
  still the gate). Items may now carry optional
  `audio:{url,reciter?,source?,license?}|null`, validated https-only
  (`normalizeDhikrAudio` in `js/core/schema.js`, mirrored at the restore
  boundary in `sanitizeDhikrAudio`), and a "Play recitation" button renders
  in cards and Focus ONLY where a verified clip exists — no button
  otherwise, never a dead one, and never TTS wearing recitation's name
  (Listen keeps its synthesis label, with a distinct icon and wording).
  Playback is single-shot and streaming-only (`js/services/dhikrAudio.js`:
  one shared element, `preload="none"`, never IndexedDB, no session
  semantics borrowed from the full-surah engine), failures toast with a
  Retry that replays the same item, and one voice wins at a time
  (recitation yields synthesis, synthesis yields recitation, the adhan
  stops both). Pinned by `tests/dhikr-audio.test.js` (shape fixtures,
  card/Focus render with and without, driver play-once/failure,
  handler Retry wiring — all fixture urls, no real audio).

## v5.17.29 — Roundel on every paper, and the page reads as a sheet

- **The ayah-end roundel now wears all eleven papers.** The tight-roundel
  technique from the Madinah edition (tint on the content-box only, an
  inward-offset outline ring, pill radius — the marker's padded 30px+
  hitbox untouched) already dressed Madinah green and cream print-red;
  ivory, sepia, parchment, pure white, mint and rose take it in antique
  gold, night, true black and black-and-gold in pale gilding, each tint
  resolving per paper through the wrap-scoped `--mushaf-gold`. Every
  marker ink holds WCAG AA on its own ground (worst: sepia 4.67:1),
  Arabic is explicitly never letter-spaced so no spacing mode can unjoin
  it, and forced-colors falls back to a system-color ring. Pinned by
  `tests/cssDesign.test.js` (per-paper roundel, hitbox, AA on all 11,
  forced-colors) — note `scripts/css-contrast-audit.mjs` does not exist;
  the audit math lives in that test instead.
- **The windowed page is a page-height sheet.** `.mushaf-page` outside
  fullscreen owns `min-block-size: clamp(420px, 75dvh, 960px)` — a short
  page fills the viewport like paper, a tall page still grows and scrolls
  with the document, and both facing pages of a spread stretch to one
  height. TRUE fullscreen is untouched (`layout.css` still floors at 0,
  the auto-fit engine still runs on fullscreen sessions only), and the
  floor is pure viewport units so the deliberate 200%-exclusion
  (OPEN-ISSUES #49) cannot fight it. Pinned by
  `tests/e2e/mushaf-sheet.spec.js` (390px floor, desktop spread parity,
  fullscreen geometry).
- **The backlog told two stories about the sheet; now it tells one.**
  G-3 claimed the page-height sheet shipped in v5.17.21–23 while §4 said
  not started. It ships here, and both rows say so.

## v5.17.28 — Search chips that know which page they open

- **One `resolvePage`, and Search prefetches the map it resolves through**
  (OPEN-ISSUES #46, still open — this narrows it, it does not close it).
  The ayah→page reader existed twice — `services/mushaf.js` (the route,
  the follow-along flip) and a stricter twin in `services/surahPlayback.js`
  (the Search chip) — and Search only rendered its mushaf chip when the
  map happened to be loaded already. Now `mushaf.js` is the single
  canonical implementation (the playback copy is a deprecated re-export of
  the same function), corrupt map entries refuse with null instead of
  clamping onto a wrong page, and opening Search with a query prefetches
  the mushaf meta so a cold search renders chips, not reader-only rows.
  No new strings — the chip already shipped EN+AR. Pinned by
  `tests/mushaf-search.test.js` (unification identity, resolve/route
  units, chip href with page AND ayah, no-chip-when-null, AR label).

## v5.17.27 — The picker says what the player already knew

- **Whole-surah voices are labelled in the picker itself** (OPEN-ISSUES #13).
  Voices without per-ayah timings were marked after selection (the
  `audio.fileModeNote` line under the player) but the two pickers showed
  bare names — nothing told anyone _before_ tapping that highlighting,
  page turns, repeat and compare need ayah mode. Every moshaf row in both
  pickers (the in-player `buildReciterPick` and the Audio view's
  `renderAudio`) now carries a short chip — `audio.wholeSurahBadge` in
  both languages, with the existing `fileModeNote` sentence as its title.
  The 16 ayah-by-ayah voices carry no chip. Pinned by
  `tests/audio-picker-timing-badge.test.js` (moshaf rows carry it, ayah
  rows do not, EN+AR), written failing first.

## v5.17.26 — What a broader review found, including in my own writing

Review 4 came back at **8.7 against 8.8** — a regression, and the first honest
one in the score history. It ran a wider probe than the last round and found
more than the last round did. Two of its findings were in religious data, and
one of those was the worst defect this project has shipped.

- **The Basmala printed twice on Al-Fatiha, mushaf page 1.** The gilt header
  guard excluded only At-Tawbah. In Al-Fatiha the Basmala _is_ ayah 1, so the
  page rendered an unnumbered header **and** the numbered verse — the same
  words twice, on the most-read page in the mushaf. `data/mushaf/1.json` was
  correct throughout; the renderer was corrupting it. Now excludes chapter 1 as
  well. `tests/mushafBismillah.test.js` pins the rule against the _data_ (4/4,
  and 2 fail with the fix reverted) and an e2e assert proves exactly one
  header for the surah, failing with `headers: [1, 2]` before the fix.
  - Two of my own first attempts at that e2e were wrong and would have shipped
    a green test over a broken claim: one counted every Basmala on a
    two-page spread, and one counted one entry per _tappable word_ instead of
    per printed header. Both passed. The negative run is what caught them.
- **59 records denied the grading of the collection they cite** (row 40). Not
  the 13 first sampled: a corpus-wide sweep found `grade: "Unknown"` beside
  `reference.collection: "Sahih al-Bukhari 6306"`, so the UI showed an
  _Unverified_ chip next to a precise citation into a collection that asserts
  exactly that grading. The information was already in the data; two fields
  disagreed.
  - `scripts/repair-grade-vs-collection.mjs` resolves it _from the citation_,
    scoped to the two collections that self-certify in their own titles. It is
    a report-then-`--write` script, and it round-trips the files byte-identical
    so the diff is 59 grade lines and nothing else.
  - `my-06-011` (Musnad Ahmad, which contains da'if and mawdu') and
    `my-13-004` (al-Adab al-Mufrad, where al-Albani's grading is a note) were
    deliberately left `Unknown`.
  - `tests/grade-consistency.test.js` pins **both directions**, because a
    grader that only ever promotes records is its own kind of defect. It also
    asserts the corpus is non-empty, so it cannot pass vacuously.
- **A 16x16px tap target survived Elder Mode** (WCAG 2.2 SC 2.5.8). The
  chevron into the hadith of the day carried no class at all, so it collapsed
  to the icon's own size. It now carries the same target class as the shuffle
  button beside it; a browser probe measures **0 targets under 24px** in both
  default and Elder Mode.
- **Unknown routes said the wrong thing.** `#/bogus` redirected home with a
  toast reading "Something went wrong." Nothing went wrong — the link points
  nowhere, and that is a different sentence. New `common.unknownRoute` string
  in both languages. The router docstring also promised a "not found" view
  that does not exist; it now describes what the code does.
- **"42 hadith · 1 chapters"** — added `hadith.bookCountOne` in both languages.
  Arabic's `باباً` is a counter and stays singular for one, so it is the same
  string in both keys.
- **Six claims in `docs/BACKLOG.md` were wrong and are corrected in place.**
  "Elder Mode raises them all" (it did not), a hand-written corpus total that
  had already rotted, two descriptions of proofs I had not read, "install
  story: not started" when the manifest and prompt wiring were done, and an
  omission — the doubled Basmala was not on the list at all.
- **Two findings were not acted on, on purpose.** The "search counts read 0
  while loading" report did not reproduce for me: the loading panel prints an
  explicit loading line and a skeleton and no zero, so it is logged as
  OPEN (unreproduced) rather than "fixed". And "completing a dhikr removes its
  card" is the deliberate v5.2.24 session dismissal, animated rather than
  snapped — a product disagreement, not a defect, and not mine to make.
- **The score-history test now accepts a regression that is NAMED.** It
  previously demanded non-decreasing scores, so 8.7 failed it and the tempting
  fix was to round up. The score is the score. The gate is now "never regress
  quietly".

## v5.17.25 — The adhan leaves the precache

- **`assets/audio/adhan/adhan.mp3` (~2.4MB) is no longer precached**
  (OPEN-ISSUES #8). It was roughly 40% of the install for a file only
  needed when a prayer alert fires. The service worker now caches it
  cache-first on first play (`isAdhanRequest` in `sw.js` routes it to the
  same `cacheFirst` — with the same store-only-200 guard, so a 206 range
  slice can never poison the entry): install stays lean, the first alert
  fetches it, and every later alert plays from cache, offline included.
  - `tests/adhan-cache.test.js` pins all three halves: not in `APP_SHELL`,
    not in the committed shell snapshot, an explicit runtime path to
    `cacheFirst`, and playback still resolving to the bundled file that
    still ships on disk.
  - The ledger row closes as **RESOLVED (verified)**; the backlog's open
    table loses it.

## v5.17.24 — The backlog becomes a real artefact, and stops lying

- **`docs/BACKLOG.md` exists.** The owner's goals, where each one stands, the
  score history, every review finding and what happened to it, and the known
  non-fixes with their reasons. It was previously living in one agent's
  memory, which is exactly the thing a second agent cannot read.
  - `tests/backlog-consistency.test.js` fails if the backlog and the ledger
    disagree, if the stated version is not the tree's version, if an OPEN
    ledger row is missing from the open section, if a row marked "fixed" does
    not name a test that exists, or if the 9.1 gate is ever recorded as met
    without a review number that says so.
- **The consistency test immediately found four things I had got wrong.** Two
  "fixed" rows — the recitation Retry and the widened `roomySpacing` — had
  **no test at all**. They were real changes and they were claims, not
  closures. `tests/audio-recovery-and-spacing.test.js` now covers both, and
  the same test caught a `.ayah-card__reference` selector I had invented and
  that matched no markup, removed on the commit that introduced it.
- **Ledger row 7's stated blocker was false.** It said no action-bearing
  toast API exists. It has existed all along, with several call sites using
  it — the audio path simply used none. A false blocker in a ledger is worse
  than no blocker, because it stops the next person from looking.
- **Heading order on list views.** Card titles are `<h3>` by design, meant to
  sit under an `<h2>`, and three views put an `<h1>` and then the cards with
  nothing between — so the sequence was h1 → h3. The list now has the `<h2>`
  it was always missing, and the existing heading sweep checks order as well
  as clipping.

## v5.17.23 — The second review's ten findings, closed

A second independent review scored 8.8 and raised ten points. This closes
them. The two most severe were ours again.

- **The tajweed course rendered six EMPTY stage headings.** The bilingual
  titles and rationales existed in `data/tajweed-course.json` and did not
  exist in the runtime mirror the view reads — so a reader saw "Stage 1 …
  Stage 6" with no names, in either language, on a six-stage course. The
  mirror-parity test compared `id`, `order`, `focus` and `citation` and **not
  the text**, so it stayed green throughout. Parity now covers every field,
  and a second test asserts the rendered symptom.
- **The mushaf deep link's mark was invisible.** My own stylesheet refactor
  had swept every "tajweed" rule out of `quran.css` into a course stylesheet
  that is injected on the tajweed course route **alone** — so on the mushaf,
  the only surface that uses `.mushaf-ayah--target`, the rule simply did not
  exist. The element was in the DOM with a transparent background: the reader
  was told to open 2:255 and shown a page with nothing marked. The rule is back
  in the sheet the mushaf loads, with the reason recorded at the top, and a
  browser test asserts the mark is _painted_, not merely present. The reveal
  also waited for the real page instead of consuming its token on the skeleton,
  and focuses a real tab stop.
  - One finding here is **not** a defect and is left as is: turning the page
    drops the mark, because the verse is no longer on screen. Carrying the
    params through a page turn would fight a reader who moved on. A test pins
    the intended behaviour.
- **The Ahadeeth header overclaimed.** It read "{n} authentic sayings of the
  Prophet ﷺ from the most trusted collections" over a corpus where 19,217 of
  34,239 narrations come from the four Sunans — books the app itself grades
  Hasan and Daif. That is the most religious sentence in the app making a
  claim its own data contradicts. Both languages now say the accurate thing,
  and a test reads the corpus to prove the old wording was false.
- **A recitation failure offered no way back.** The action-bearing toast API
  has existed all along (3 of 243 call sites used it), so `OPEN-ISSUES` row 7's
  stated reason — that no such API exists — was **false**. The audio path used
  none of it. Both the pre-playback failure and the mid-stream drop now carry
  a Retry that replays the surah that was playing.
- **The course was three taps deep** — mushaf, action sheet, Settings, Study
  aids. It is in the palette now, which is the app's all-access launcher.
- **A page heading read "The …".** The Qur'an view's H1 rendered 229px of text
  in a 98px box at 390px, so both sighted and screen-reader users got a
  truncated page name and a screenshot looked fine. It wraps now, and
  `heading-clipping.spec.js` sweeps ten routes for the whole class.
- **The nightstand view had no heading at all** without a location — a
  paragraph and a link, 66 characters. It has a name now.
- **`search.quranCount` had no plural.** "1 ayahs" was reachable by searching
  any single word. The Arabic rule the mushaf kept privately is now a shared
  helper: the plural covers 3–10 and 11+ takes the singular accusative, which
  is Arabic grammar rather than a template.
- **The ledger disagreed with itself**, and a review found it: the summary
  claimed 20 open where the header said 11, named three resolved items as
  "release-gating", and attached an honest-absence claim to three libraries
  that contain **zero** Unknown grades — the real 18 are in `adhkar.json`.
  `tests/open-issues-ledger.test.js` now fails if the header, the summary and
  the table ever disagree, or if a gate that already exists is named as
  highest-risk again.
- **Not changed, deliberately:** the 200%-type scale still does not reach the
  mushaf's Arabic. The mushaf owns its typography, has its own slider and
  pinch, and Elder Mode now does reach it. Letting the app-wide scale fight
  the mushaf's own control would make neither predictable.

## v5.17.22 — A hostile review found four things, and three of them were mine

An independent review at v5.17.21 scored 8.2/10 and was right about every
number it gave. Four findings needed work, and three were regressions this
project shipped earlier.

- **The mushaf deep link silently showed the wrong surah.** `?s=2&ay=255`
  opened Al-Fatihah. The `s`/`ay` params were read and used to add a CSS
  class, but **nothing resolved the page from them** — the reader still read
  `activeParams.page` alone. A silent wrong answer about scripture position,
  which is the one failure class this product exists to avoid. The same
  one-line rule was stale in three more places (the data loader, the
  recitation picker, the sheet), so the fix had to reach the app layer, not
  only the view. The resolver now lives in `js/services/mushaf.js` beside the
  `clampPage`/`resolvePage` it composes, and nine sites call it.
  - **The test for it could not fail.** The v5.17.21 commit asserted only
    `{ page: 1 }`, so the feature was untested in the one way that mattered —
    in a commit whose own message said "a test that cannot fail while the app
    is wrong is worse than no test." Twelve cases now, each reading the real
    `ayahPages` map, and each verified to fail when the fix is reverted.
- **The tajweed course shipped for a release rendering as bare text.** Its CSS
  had been written into `quran.css`, which the renderer injects only for the
  mushaf, the reader and the roots route — so a headline feature looked like a
  broken prototype. Its rules now live in their own `tajweed-course.css`,
  loaded on that route alone: a course visitor downloads a ladder, not a book.
- **The journal was invisible in dark mode at 1.19:1.** Its textareas carried
  `class="journal-textarea"`, which matched **no rule in any stylesheet**, so
  they fell back to the browser's white background while the app sets light
  text. The reader's own words, unreadable, on the one screen where they
  write them. They now sit on the shared `.input` base like every other field.
- **Thirty-one hadith strings printed `<br>` inside the Arabic.** An upstream
  line-break convention met the app's (correct) escaping of scripture-derived
  text, so four characters were visible in the middle of the Arabic on the
  home screen. The mark is not deleted — it is a real line break in the
  printed source — so it becomes a newline and the stylesheet renders it.
- **Elder Mode and 200% type were ignored by the mushaf.** A mushaf owning its
  typography is correct, but owning it _silently_ meant the app's
  accessibility promise lapsed on its most important screen: chrome measured
  9.4px and did not move at all. Elder Mode now raises the mushaf's own scale
  by the same step the rest of the app uses, and the smallest mushaf text has
  a real floor.
- **`roomySpacing` was a control that did nothing where it mattered.** It
  reached translations, virtues and the journal — the supplementary text —
  and left the main reading surfaces byte-identical, which is the signature of
  a dead switch. It now reaches the reader, the tray, tasbih phrases and
  field labels. The mushaf is deliberately excluded: it has its own
  line-spacing control, and two settings fighting over one line box leaves the
  reader unable to predict which wins. Arabic gets word-spacing only —
  letter-spacing would break the joins.
- **The paramless `#/focus` picker was hiding the topbar**, taking the
  language switch with it (measured at 0x0). Focus _mode_ now needs a focus
  _target_; the picker keeps its chrome. Ambient stays chrome-free: it is a
  nightstand clock.
- `docs/CAPABILITY-PARITY.md` had G1 and G2 as open gaps. Both shipped long
  ago. They are now marked shipped **with the evidence that re-verified
  them**, because a comparison document that is confidently wrong is worse
  than no comparison document at all.

## v5.17.21 — The mushaf: a link that can name a verse, a jump drawer that knows where you are

- **"Open the mushaf at 2:255" now exists.** All 13 mushaf links in the app
  passed a page and nothing else, so search's "open in mushaf" and any shared
  link dropped the reader at the **top** of a page, with the ayah they asked
  for below the fold and nothing to say it was there. The route now carries
  `s` and `ay`, the target ayah is marked and scrolled into view with focus
  moved to it, and a 280ms settle draws the eye without breaking the project's
  300ms motion contract. `data/mushaf-meta.json` already held all 6,236
  ayah→page entries; the route simply could not express the target.
- **Fullscreen can jump.** Enter fullscreen — the mode you read seriously in
  — and you could turn pages by one and nothing else. Reaching surah 36 from
  surah 2 meant leaving fullscreen, opening the drawer, and re-entering,
  losing the auto-fit, re-running its bisection and re-arming the wake lock.
  The same existing action, so no new handler and no allowlist entry.
- **The drawer says where you are.** 204 destinations across three scrollers
  and not one carried `aria-current`. Now the surah and juz you are reading
  are marked, which is orientation for a screen-reader user and a fact
  everyone else can see too. Derived from the same first-page maps the jump
  buttons already use, so it cannot disagree with where a jump lands.
- **An approximation no longer wears the authority of printed data.** The
  page header printed "Juz 1 · 1/8" — the eighth being derived by dividing
  the juz's page span, not read from a margin — with no marker, while the
  hizb drawer one screen away said plainly that positions are approximate.
  One convention now, applied twice: the running head is marked as an
  estimate, and the drawer's note was corrected, because "exact marks are
  shown on the page" described something the app never did.
- **Deleted `data/mushaf-annotations.json`.** Nothing in the app ever loaded
  it, and a test asserted on it — so it would have stayed green if the sajdah
  accent had been deleted from the reader, or if the double-underline list had
  drifted. The test now reads the live sources the renderer actually uses.
  A test that cannot fail while the app is wrong is worse than no test.
- **Extracted `js/views/mushafJump.js`.** `mushafReader.js` crossed its
  documented 800-line cap at 810, and AGENTS.md is explicit that a file near
  its cap gets a module rather than a growth. The drawer was the clean seam:
  pure navigation, no state of its own. Re-exported from the facade, so every
  existing importer is untouched.

## v5.17.20 — Nothing is a dead end, nothing is half-checked, and one finished feature is finally reachable

- **Every route is now proven accessible, not four of them.** A new gate scans
  all 30 views in both themes. Widening it immediately found four serious
  violations the narrow gate could not see, and all four are fixed: an
  `aria-label` on a role-generic `<span>` in Zakat (ARIA forbids labelling
  one; the `title` already carried the same text), an About version line that
  failed contrast only because of `opacity: 0.7` — the token alone passes at
  4.98:1, the opacity took it to about 3.4 — and the amber chip at 4.39:1,
  now `#9a4708` at a measured 5.60:1. Colour tokens were measured, not guessed.
- **A bare `#/mood` and `#/focus` were dead ends.** `#/focus` is launched with
  no parameters from the app's own palette, so tapping it in the launcher
  produced "Item not found". Both now answer the question instead of refusing
  it: a picker of the twelve needs, and a picker of categories that have
  visible items. A _mistyped_ id still says not-found — a picker there would
  dress a broken link up as a working page, which is the one thing this app
  must not do.
- **The language switch exists on every view.** It used to live only at first
  run and in Settings, so a reader who mis-picked at onboarding had no
  in-context way back: an audit counted zero language controls across the
  reader, library, mushaf, prayer and tasbih. One icon, always present, labelled
  with the language it switches _to_.
- **The classify round is reachable.** `buildClassifyQuestion` has been
  written, tested and provenance-tagged since the quiz engine landed, and no
  user could ever get to it: the answer-mode allowlist excluded 'classify' and
  the picker's mode switch offered two buttons. A complete, curated
  multiple-choice generator was sitting in the codebase doing nothing. It is
  now a third round type — deliberately not a third answer mode, because
  "which rule is this?" has a different answer shape from "tap the letters",
  and it shares the pool, the stats dispatch and the summary so neither simple
  mode grows a branch it never takes. A wrong answer names the rule, cites it,
  and offers to read the ayah.
- **The Elder Mode finding was half wrong, and the copy now says so.** The
  audit reported the wizard never offers Elder Mode. It does: the comfort
  step's button already sets `elderMode`. The real gap was that the wizard
  called it "large text" while promising only text, when it also raises
  contrast. The wording now matches the behaviour in both languages.
- **Two look-and-feel findings were false positives, verified and left alone.**
  The home hero is full-width above a 2-up grid (984 = 482×2 + a 20px gap),
  which is a deliberate magazine layout, and the reader's ~92px side margins
  are a centred reading measure — widening it would give the Arabic too long a
  line. Both were measured in a browser before deciding not to touch them.

## v5.17.19 — A tajweed course, in six stages, with a plan or free access

- **There is a course now.** Six stages, fourteen sessions, ordered the way
  Arabic101's published 30-day programme orders them — madd first, because
  madd is the most audible thing in a beginner's recitation and the
  foundation the rest builds on. The same gradient is independently the one
  the classical texts use, and the one Imam Muhammad ibn Saud Islamic
  University's free intermediate curriculum follows.
  - **No religious prose was written to build it.** The course is order and
    progress over material that was already sourced: every session points at
    rule ids whose bilingual name, description and citation live in
    `data/tajweed-sources.json`, and every drill is generated at run time by
    the app's own classifier over the app's own Uthmani text. No exercise or
    answer key is hand-written anywhere in it.
  - **Arabic101 is credited for the pedagogy, not the syllabus.** Their exact
    stage names were never verifiable from a public source, so the grouping
    here is the matn gradient arranged in the shape they publish, and the
    data file says exactly that rather than implying a reproduction.
- **Two ways to follow it, and the reader picks.** _Guided_ unlocks sessions
  in order, so the rules accumulate; _open access_ opens everything at once,
  for someone who came for ikhfa and should not have to walk a ladder to
  reach it. It is a preference, not a capability gate: switching between them
  never touches progress, and a finished course never locks itself out of
  revision.
- **Search over sessions by rule.** Knowing you want a rule is the common
  case; not remembering which stage it lives in should not stop you. The
  query lives in the route, so a search is a link you can send someone.
- **A rule chip is the precise action.** The practice engine drills one rule
  per round, so a session with several rules shows a chip per rule instead of
  quietly picking one and calling it the session. A session-level button
  appears only where a session honestly maps to a single round.
- Locked sessions say what unlocks them rather than just dimming, because a
  greyed row with no reason reads as broken.
- Two bugs found and fixed on the way, both the same class as the dead
  storage switch: the mode radios were click-handled, so the handler read
  `ds.value` — an HTML attribute, not a dataset key — and the switch silently
  did nothing. And one browser assertion was passing against the boot
  skeleton rather than the lazy view, which had turned a real check into a
  false pass; it now waits for a course-specific element.

## v5.17.18 — Every rule now says where it came from

- **A false attribution, removed.** The tajweed palette was described in five
  places as "the standard chart", and two of those were user-facing strings
  in the legend and Settings. A research pass
  (`docs/TAJWEED-RESEARCH-DOSSIER.md`, 141 URLs, every claim marked
  verified / contested / unverified) found that **no authority publishes a
  rule→colour table under that name** — the widely circulated "KFGQPC colour
  legend" is a third-party font's scheme, and the Complex publishes no such
  table. The colours stay: they are familiar and defensible. The claim does
  not, because a reader told these are standard colours will trust them for
  something they are not. The app now says the palette is its own.
- **All 20 rules carry a citation.** `data/tajweed-sources.json` cites each
  rule to Tuḥfat al-Aṭfāl or Ibn al-Jazārī's al-Muqaddima al-Jazariyya with a
  verse-level locator, so a reader can check the line — and so the app can
  honestly say where its rule descriptions come from. This satisfies the
  sourcing rule without rewriting wording that was already correct.
- **Disagreement is shown, not resolved.** Six of the twenty entries are
  marked `contested` and render the disagreement in the legend: qalqalah's
  five-or-six letters with all three named expansions, the four madd lāẓim
  types against a `madd_6` id that no matn supports, and where texts differ
  on whether ʿiwāḍ and ṣilah belong to the lāẓim class. The app has no
  standing to pick, so it shows the spread.
- Two claims the research corrected in our own favour: ghunnah has **one**
  articulation point (al-khaysum) — the figure 15 counts ikhfāʾ letters — and
  the palette convention that _is_ citable is Indonesia's LPMQ _Pedoman
  Tajwid Sistem Warna_ (2011), a government standard with exact CMYK values.
- `tests/tajweed-sources.test.js` fails if a rule ships without a citation, if
  a citation points at an undefined work, if the runtime mirror drifts from
  the canonical JSON, or if a "standard chart" claim reappears anywhere.

## v5.17.17 — "Works offline" becomes true, and a switch that was never a switch

- **The About screen stopped overclaiming.** It says "Everything lives on
  your device and works offline." That was false for the corpus people
  actually recite from: the only route to the data was a Download button on
  a screen nobody had been told about, so a worshipper opening the app in a
  field with no prior signal got a dead Qur'an. The Qur'an text and all 604
  mushaf pages — 2.7 MB gzipped, measured — now download once by default.
  - **It is not a precache.** Adding 1,436 corpus files to the service
    worker's install-time `addAll` would be all-or-nothing, so one flaky
    fetch would fail the entire app install. This reuses the existing
    tolerant, cancellable, per-group-counted batch engine, so a group's
    "downloaded" row is measured the same way whether it was tapped or
    automatic.
  - **The reader can see it and turn it off.** Offline → Storage mode, with
    the measured size in both languages. Big study corpora (hadith, tafsir,
    word study) stay opt-in — that choice was always honest; it was only
    the headline corpus that was missing.
  - **Bandwidth is never spent unasked.** Skipped when offline, when a
    batch is already running, when `save-data` is on, and on a 2G link. A
    partly-finished batch resumes; a finished one is left alone.
- **Fixed: a settings switch that did nothing.** "Store downloads compressed"
  had never worked. The delegated click listener calls `preventDefault()`
  before dispatching — correct for links and buttons, but on a checkbox it
  _cancels the native state toggle_. The handler then read its own
  pre-toggle value, wrote the same value back, and the switch sat inert.
  Nothing threw, no test was red, and it looked correct in every screenshot.
  - Both storage switches now live in the change pipeline, which reads
    `el.checked` after the browser has toggled it — the pattern the other
    eleven switches in this app already use.
  - The click pipeline no longer cancels a toggle's own state change, so the
    failure cannot silently repeat.
  - `tests/checkbox-pipeline.test.js` audits **every** checkbox and radio in
    the app for ownership by the change pipeline, so a thirteenth dead
    switch fails the gate instead of shipping.

## v5.17.16 — Arabic typeface choice, and an independent score of 8.0

- **The reader can finally choose the Arabic typeface.** The Mushaf has always
  had one; the adhkar, the duas, the reader and the tasbih stage did not — Arabic
  reading text outside the Mushaf was locked to a single Amiri-first stack, so
  a reader who prefers a Medina-print Naskh or a modern face had no way to say
  so. Four choices now sit beside the Arabic size slider: **Amiri** (the
  default), **Amiri Quran**, **Scheherazade New**, and **the device's own
  font** for the clean modern look.
  - **Zero new bytes.** Every family is already bundled (all OFL, already in
    APP_SHELL) or is the device's own — a new typeface would cost install size
    on a 3G phone for a preference.
  - **The Mushaf is untouched.** It always sets its own family and `quran.css`
    prefers it, so a page of the Qur'an can never inherit this choice.
  - **The default changes nothing.** It reproduces the previously hard-coded
    stack exactly, so an upgrade is visually a no-op.
  - It is an **enum in the sanitizer**, not a raw family string: a crafted
    settings blob trying to inject a font stack (`Cairo; } body {…`) is
    rejected and falls back to the default.
  - Thirteen surfaces follow automatically by overriding one custom property
    from a root `data-arabic-font` attribute, so there is no per-view plumbing
    to keep in sync.
- **An independent scoring agent put the app at 8.0/10** (±0.6), measured by
  execution against azkar.me as the benchmark: look and feel 7.5, feature depth
  8.5, data honesty 9.0, offline truth 7.0, accessibility 7.0, bilingual 8.5.
  Its five findings are recorded in `docs/OPEN-ISSUES.md` — including the
  correction that the "missing manual minute offset" is in fact shipped and
  pinned, while the real gap is methodology _depth_ (7 methods against 23, two
  Asr rules against four madhab conventions).

## v5.17.15 — The counter becomes the hero, and a floating window for it

- **The counter was redesigned against a measurement, not a taste.** Ours was a
  10px ring around a 41.6px numeral: the ring dominated and the number did not
  read as the thing being counted. Measured against azkar.me's counter (a
  hairline ring, a 72px/700 numeral, almost no other chrome), the dial is now
  240px with a **72px/800 tabular numeral sized as a third of the dial** — so
  the 200% type scale can never push the numeral out of its own ring — and the
  ring is a **6px hairline whose tip carries a faint halo**, so the eye follows
  the leading edge of the progress.
- **A tap now feels like a bead moving.** The numeral punches on press
  (`scale(1.08)`) and a soft bloom lifts behind it, both pure CSS so they can
  never drift out of sync with the count the way a scripted animation would.
  The dial also gained an inner highlight and its own shadow, so it reads as a
  physical medallion rather than a flat outline. Under `prefers-reduced-motion`
  — and under the app's own `data-reduce-motion` switch — the punch and the
  bloom are removed while the ring fill and the number change remain, so less
  motion costs no feedback.
- **The ring's geometry now has one source of truth.** The SVG draws at a fixed
  200-unit viewBox and is scaled by CSS, so changing `--tasbih-dial-size` moves
  the ring, the bloom and the numeral together instead of leaving a stale
  200px ring inside a 240px dial.
- **The counter can now be a floating window** — the one competitor feature we
  cannot ship natively (no build step, no app store) but can match on the web.
  Document Picture-in-Picture puts the count and target in an always-on-top
  window with **no permission prompt and no native code**. The affordance is
  feature-gated: on a browser without the API there is no button at all rather
  than a dead one, and a refused request is reported instead of swallowed. The
  window follows the count, the target and the phrase from the state
  subscription — it is never a second, stale source of truth — and one control
  both opens and closes it.
- **The counter's feel is now a test, not a screenshot review.** A feel nobody
  re-checks is a feel that quietly regresses: `tests/counter-feel.test.js` pins
  the numeral's scale and weight, the ring's weight and halo, the punch, the
  bloom, the reduced-motion behaviour and the single-source geometry. The 200%
  type spec now walks the tasbih route too, since the dial grew.

## v5.17.14 — The audio-resume spec now waits on the app's own signals, and the azkar.me goal is written down

- **`tests/e2e/audio-resume.spec.js` was reporting a product failure that was
  not one.** It polled a raw `.dl-cell--done` count against a 120s budget and
  failed at 86/114 under parallel e2e workers. Two intermediate fixes were also
  wrong, and the reasons are now in the spec so nobody repeats them: the view
  renders **two** `.panel--dl` grids by design (114 surah files + 114 verse
  packs, so `.dl-cell` is 228 and is not the surah total), and the resume banner
  clears when the batch **starts** — it is suppressed by `batchRunning` — so it
  is not a completion signal. The spec now waits on the two signals the app
  actually owns: the Stop button appearing while a batch runs and disappearing
  when it ends, then the panel's own `114 / 114` counter. It is a stronger test
  than before (it now also proves a running batch can be stopped) and takes 30s
  instead of timing out at 90s.
- **The azkar.me capability-parity goal is now a written plan.**
  `docs/CAPABILITY-PARITY.md` holds a measured like-for-like comparison against
  the live site, the five things we are genuinely behind on (prayer madhab and
  manual minute offset, per-city prayer pages, native distribution, a floating
  counter, install friction), and the two we decline to copy — their
  leaderboard and their logged-in paid AI assistant — with the principle each
  refusal protects. Linked from `docs/ROADMAP.md`, `docs/OPEN-ISSUES.md` and
  `docs/PROJECT-PICTURE.md`.

## v5.17.13 — Two more stale claims closed, and the last of the "hidden" Bismillah

- **The riwaya mismatch note was already shipped and now has a test.** When the
  chosen moshaf's catalog entry states a `rewaya` that is not Hafs, the player
  says so, in both languages, naming the actual riwaya — because the on-screen
  mushaf text is Hafs. It stays silent for a Hafs voice _and_ for the 110
  catalog entries that state no riwaya at all: unknown is not a mismatch, and
  guessing one would be inventing religious data. `tests/recitation-honesty.test.js`
  now pins all three cases plus the data premise.
- **The last of the "hidden" Bismillah style is gone.** The preference enum had
  already dropped it, so the option was unreachable — but two views still
  branched on a state the sanitizer cannot produce, a comment still advertised
  it, and an orphaned `mushaf.bismillah_hidden` string pair sat in both
  languages. All four are removed. Whether a Bismillah appears at all is now
  solely the caller's decision, and At-Tawbah still correctly carries none. A
  legacy stored `hidden` falls back to `auto`, so nobody can be left looking at
  a textless page.

## v5.17.12 — 200% text, and the layout fixes that made it real

- **The in-app type scale can now reach 200%.** The slider stopped at 140%, so
  WCAG 1.4.4 was only reachable through browser zoom — a real failure for a
  low-vision reader, not a preference. The sanitizer clamp and the slider both
  move to 2.0. The mushaf's own scale was already wider and is untouched.
- **Raising the ceiling exposed three layout defects, which is why it was
  raised honestly rather than quietly.** At 200% the home quick-action grid
  pushed the document 98px sideways (grid tracks could not shrink below their
  min-content width), long section names spilled out of their library tiles
  instead of wrapping, a row of worship action chips refused to wrap, and a
  few pixels leaked from the library route's own scrollers. Each is fixed at
  the layer that caused it, and a new browser spec walks seven core surfaces
  at 200% on a 390px phone asserting zero document overflow — with the
  detection deliberately ignoring elements inside horizontal scrollers, since
  a chip row that scrolls is supposed to be wider than the screen.
- Two claims that audits kept reporting as open were verified by execution and
  were **already shipped**: the `http://` custom-audio gate
  (`js/services/audioCatalog.js` blocks cleartext servers outside localhost and
  LAN) and Elder Mode's first-run prompt (the onboarding "bigger text?" step
  sets Elder Mode, a 1.25× type floor, a 1.5× Arabic scale and high contrast).
  Both are now in `docs/OPEN-ISSUES.md`'s stale list with their evidence, so
  nobody spends time on them again.

## v5.17.11 — Memory, honest backup errors, and the project's own documentation

- **Backup failures now carry a code, not an English sentence.** Restoring a
  corrupt or future-version backup used to be translated by matching the English
  wording of the error — so rewording a message silently sent raw English to an
  Arabic-only reader again. `parseBackup()` now returns a stable code alongside
  the human sentence, and the UI maps that code to a translation. The sentence
  remains as a fallback for any caller that renders it directly, and an unknown
  failure degrades to the generic error rather than leaking anything.
- **The first-launch language behaviour is now pinned by execution, not by
  claim.** The OS language has been honored on a fresh install since v5.13.0;
  it had no test, and an earlier audit wrongly reported it as missing. Five
  cases now prove it: a fresh install on an Arabic OS starts in Arabic, a
  non-Arabic OS stays English, and a returning reader's explicit choice wins in
  both directions. The test runs the store in a child process, because the
  storage layer memoizes its localStorage probe at import time and an in-process
  fake would silently prove nothing.
- **The project gained a memory, and the documentation set it was missing.**
  `MEMORY.md` records what this project is, the decisions that are settled, and
  the traps — so a compacted or lost session can recover from disk instead of
  from conversation history. `AGENTS.md` states the machine-readable contract
  for any agent or new maintainer. `docs/PROJECT-PICTURE.md` holds the macro and
  micro picture of who the product is for and what was asked for and rejected.
- **New documentation, in the shapes the ecosystem actually uses:** an ADR
  directory recording the seven decisions that are expensive to reverse (zero
  account, no build step, the content lens, one voice two engines, honest
  absence, opt-in pagination, AI-assistance disclosure), plus `docs/OPEN-ISSUES.md`
  (what is open and what it is blocked on), `docs/RUNBOOK.md` (releasing,
  rollback, data-corruption repair, reset paths), `docs/TESTING.md`,
  `docs/STYLEGUIDE.md`, `docs/ACCESSIBILITY.md`, `docs/PERFORMANCE.md`,
  `docs/DATA-SCHEMA.md`, `docs/GLOSSARY.md`, `docs/ROADMAP.md`, `CHANGELOG.md`,
  `CODE_OF_CONDUCT.md`, `SUPPORT.md`, and `CLAUDE.md` as a pointer to the
  vendor-neutral rules.

## v5.17.10 — Fix wave: scripture repair, Tajweed coherence, content authority, honest states

- **Scripture integrity (P0):** repairs all 180 U+FFFD characters that had crept into 14 Mushaf pages (recovered from the bundled Qur'an corpus with per-verse alignment checks) and 75 Hadeeth rows (recovered from `fawazahmed0/hadith-api`, cross-checked against sunnah.com, with English-number alignment verified first). Adds `scripts/repair-scripted-text.mjs` plus a permanent gate that no shipped scripture carries a replacement or control character and that every `.gz` twin matches its plain JSON byte for byte.
- **Tajweed coherence:** one shared rule-family/colour registry across the Mushaf, the classic reader, the ayah detail modal, the legend, settings and practice/lesson swatches; the previously unreachable plain-text rules are now toggleable; rule classification reads the raw token (diacritics included) and overlap is resolved deterministically instead of double-wrapping; the corpus Basmalah and its variants share one constant; the dead `tajweedInspector` setting is removed rather than silently ignored.
- **Content authority:** banner and section reordering now spans the bundled/custom boundary (a custom library can move, and the last bundled banner can move below it); the card editor merges onto the stored item, so an English-only edit no longer blanks the Arabic translation, virtues or custom grade nor drops audio/notes/tags; the library view no longer re-sorts a user's chosen order away; per-library field toggles cascade to Home, Moods, Favorites, Collections and Focus.
- **Honest states:** a missing gold price no longer reports "no zakat due"; prayer and ambient countdowns run on one lifecycle with real data; the offline Words inventory includes word-study, dictionary and root-meaning files; audio cache eviction is awaited and reported instead of silently dropping downloads; the "verse of the day" pool is an allowlist of devotional libraries, so study and calendar material can never leak onto the card.
- **Interactions:** Focus ignores keys and swipes aimed at interactive controls, overlays and modals; one tap is one haptic and one tick; the ripple lands on the effective count target; cards opt out of double-tap zoom and text selection; reduced motion restores the reader and Mushaf idle controls; the certificate never claims "0 surahs" and counts a page only after it loads.
- **Search:** `highlightMatch` matches the original text in one pass, so multi-term queries can no longer match the `<mark>` markup they generated a moment earlier (and regex metacharacters are literal).
- **Labels:** per-item review wording and the corpus-level AI-assistance disclosure are honest about what the data can and cannot prove, in `data/SOURCES.md`, `CREDITS.md` and About.

## v5.17.9 — Word-study UX and data-integrity hardening

- Rebuilds the word-study card around a visible header, verse context, ordered sections, consolidated source disclosure, and a responsive sticky continuation action.
- Routes materialized word-study fields through shared provenance resolvers, rejects incomplete citations as authoritative, preserves tafsir metadata, and exposes bilingual source/review labels.
- Makes cold word-study opens visible and stale-open-safe, shares word text separately from ayah images, keeps bookmark state live, and distinguishes empty tafsir from loading.
- Fills trusted city coordinates and curated city timezones on selection, cancels stale Mushaf turns, shares in-flight page/data promises, and wipes all app IDB stores during reset.
- Keeps a fullscreen exit reachable while idle, makes search pagination Back/Forward-safe, removes the redundant Settings TOC, adds a saved-word browser, and exposes find-word/review Tajweed practice.
- Adds a versioned full/seed data manifest with sorted SHA-256 and byte-size integrity checks, plus localized pending-scholarly-review warnings that never expose internal review notes.

## v5.17.8 — Inquisition fix-plan implementation (identity, overflow, grades, lazy views)

Implements the 2026-09-22 Inquisition fix plan (`PLAN-Nur-al-Dhikr-Inquisition-Fix-Plan-2026-09-22.md`):

- Identity (SYM-01): the PWA icon family (all PNG sizes, maskables,
  apple-touch, favicon) is regenerated as the plain rayah banner on the
  product teal — zero crescent/star identity instances remain. The live
  topbar brand routes through the canonical `rayah` glyph instead of the
  inline crescent SVG. Pinned by `tests/symbols.test.js`. Scholarly
  sign-off on the replacement family is still recorded as a handoff.
- Startup (PERF-01A): statistics, audio manager and roots join the lazy
  view registry (renderer-only, no handler edges); the Mushaf-only
  AmiriQuran font no longer preloads on cold Home. Pinned by
  `tests/startup-budget.test.js`. Full data-library deferral (PERF-01B)
  and the bilingual-dictionary tradeoff stay tracked follow-ups.
- Tablet (BIF-01): `#main` stops combining `width:100%` with the desktop
  rail margin in RTL — it is now the flexing content region
  (`flex:1, width:auto, min-width:0`), killing the 93px overflow at
  1024×768. Pinned by the RTL geometry spec in
  `tests/e2e/routes-extended.spec.js`.
- Touch targets (A11Y-01): the `::after` hit-area aprons become an
  explicit contract (static gate) plus a pointer-level
  `elementFromPoint` e2e (`tests/e2e/touch-targets.spec.js`).
- Volume (VOL-01): the owner-reported slider path is locked by
  `tests/e2e/volume-regression.spec.js` (55 → native 0.55 → persisted
  → reload restores 55).
- Grades (DATA-01/02): `js/domain/grades.js` renders chips only for
  source-backed values (`Unknown` stays visibly "Unverified",
  missing/malformed render nothing); `audit-content.mjs` gains a
  machine-readable per-field provenance report with N/A separated.
- Data payload (PERF-01B): `compressedDownloads` defaults ON for fresh
  installs (stored opt-outs untouched, plain-JSON fallback intact).
  Measured cold Home in real Chromium: 225 resources / 3.28MB total vs
  the 5.24MB evidence baseline; the 9 catalog libraries land as
  458KB gzipped instead of 2.32MB raw. The 500KB budget stays a
  documented exception — reaching it needs per-route library deferral,
  which conflicts with Home's full-corpus verse-of-day and instant
  search index by current product design.
- Route CSS (PERF-02-ARCH): `quran.css` (~100KB, zero matching rules
  outside mushaf/reader/roots, probed live) loads on first route entry
  via the renderer instead of every cold boot; `desktop.css` is
  media-gated to ≥960px (all its rules already are). Measured cold
  Home: 3.28 → 3.18MB. Deeper JS code-splitting needs a bundler and
  stays an architectural exception.
- Resumable audio batches (NF03-RESUME): Download All persists its
  pending queue to a new IDB store before work starts and rewrites it
  per finished file; reloads rehydrate an honest Resume/Dismiss prompt
  on the Audio view. Quota stops stay resumable; moshaf wipe clears
  the queue.
- Study Mode surface (NF01-STUDY): the ayah study modal is explicitly
  named and gains a Hadith section of honest text matches (scope line
  always visible, results link to the browser). No semantic
  ayah↔hadith relation is claimed — no such source dataset exists.
- Offline/cross-engine (OFFLINE-01/CROSS-01): transition-matrix e2e plus
  a `CROSS_ENGINE=1` Chromium/Firefox/WebKit CI job over the
  prioritized suite.
- Icons (KILL-01): `moon` removed after the audit learned to follow
  `iconName:` descriptors, row-builder positionals and FIELD_ICONS —
  which proved `feather`/`gauge` live (journal row, translit toggle,
  mushaf speed row), so they stay.
- Delights (GROWTH-01): calm checklist completion, one-shot
  return-to-recitation, per-ayah study-tab memory — each independently
  removable, ≤50 lines, no gamified or symbolic chrome.

## v5.17.7 — every crescent out (rayah / star / bed take over)

The last crescent-moon glyphs leave the UI: night prayers (Isha,
tahajjud, witr, qiyam, odd nights) and the night-phase hero use
`star`; the sleep timer everywhere uses `bed`; the suhoor row uses
`utensils`; the dark-mode toggle uses `star`; the ambient feature
uses `rayah`; the icon picker no longer offers the crescent; the two
remaining `moon`-iconed collections (`munajat`, `the-other-side`)
move to `star`/`sunset`. The glyph stays defined but unreferenced
(the kids `moon` level id is data-only and renders a trophy).

## v5.17.6 — Shahada banner atop Home

A black Rayah-style strip carrying the fixed Arabic wording (never
translated — it is quoted, not UI chrome) now opens the Home view,
above the hero. Ivory Amiri between two thin gold rules;
theme-independent and ~15:1 by construction, so no high-contrast
override needed. The wording, RTL/Lang/role contract is pinned by
`tests/shahada-banner.test.js`.

## v5.17.5 — verse-volume slider actually works + rayah banner (no crescent-as-symbol)

From a real-device report: the recitation console's loudness slider
rendered but did nothing. Root cause was a dropped merge —
`quranAudio.js` exported its `changeHandlers` (the `[data-bind=
"recite-volume"]` commit arm) but `events.js` never spread it into the
change registry, so release events matched nothing. The arm is merged
now, and the slider also live-applies through a new input arm
(`surahPlayback.setBaseVolume`, zero dispatches per tick — the thumb
can't die to a mid-drag re-render), while persistence still waits for
release. The registry gate pins the new counts (36 change + 18 input)
and a new completeness test compares every feature module's exports
against the merged registries by selector, so a dropped merge fails
loudly instead of shipping another dead control.

Also: the crescent moon no longer poses as a religious symbol. A new
`rayah` glyph (the plain banner of the Prophet's ﷺ time) replaces it
on identity surfaces — Ramadan nav/tile/banner, Jumu'ah preset,
Sunnah tiles, khatma preset, streak badges (now `flame`), zakat
silver (now `coins`) — while literal-night usages (Isha, tahajjud/
witr, suhoor, sleep timer, dark mode) keep the moon.

## v5.17.4 — real-phone touch pass (paper drag, touch identity, input zoom)

From real-phone reports. The Mushaf swipe now feels like paper: the book
follows the finger mid-pull (translate + lift, direct style writes, no
store churn) and either commits into the turn or eases back onto the
spine — gated by the flip-animation pref and reduced-motion, and skipped
for pinches, guarded controls and vertical scrolls. Touch identity is
tracked end to end (a `touchcancel` disarms everything): a second
finger's touchend can no longer measure against the first finger's start,
killing a whole class of phantom page turns and minimizes. The compass
gate resolves true where no prompt exists (Android proceeds to start
instead of showing a false "denied"). Form fields return to 16px so iOS
stops auto-zooming on focus. Gates: `mushaf-drag.spec.js` (follow +
snap-back), touch-identity and drag-math unit tests, compass gate tests.

## v5.17.3 — axe-clean accessibility (zero critical/serious)

Runs axe-core over home / reader / mushaf / settings in light AND dark
themes and fixes everything it found — no rule disabled, no exclusion
list. The three programmatic file inputs gain a named region and the
same labels as the buttons that drive them (re-localized every render);
the nav keeps a single "Main navigation" landmark (the inner wrappers
are plain divs now — nested same-name navs failed `landmark-unique`);
light `--color-primary-text` darkens 78% toward ink so it holds ≥5.8:1
on surface and on its own active tint for every bundled palette
(raw sat at ~4.50:1, an axe fail). New gates: `tests/e2e/a11y-axe.spec.js`
(axe + keyboard traversal, both themes) in the CI `accessibility` job,
and a token test pinning tinted-surface contrast per palette.

## v5.17.2 — Omniview audit follow-ups (provenance, storage, evidence CI)

Builds the six audit proposals into the tree: a lexical provenance schema
(`data/lexical-provenance-schema.json`) pinning cited-vs-honestly-unknown
semantics for lemma/root tiers without fabricating scholarship; an explicit
"clear downloaded study data" budget action beside the storage meter (text
corpora only — audio and settings survive); a bounded service-worker cache
migration (3,000-entry cap, old caches dropped only after a complete copy);
a 4-viewport browser-evidence CI matrix with retained traces; accessibility
static budget gates (44px targets, visible focus, reduced-motion, RTL,
named player controls); and a 7-scenario chaos harness with no-white-screen
and no-data-loss invariants. Includes the audit's own FIX-01 (truthful
audio fallback manifest) and FIX-02 (SOURCES dedup).

First matrix run (112 browser tests: 28 specs × 4 viewports) paid for
itself immediately: in the 960–~1250px band the docked player bar slid
under the 264px side rail — `components.css`'s `inset-inline` shorthand
was clobbering `layout.css`'s rail offset — so the rail's links swallowed
the bar's own mode chips on tablet (desktop survived only by accident of
max-width centering). The bar now keeps explicit rail-clearing longhands
plus the collapsed-rail variant. Spec-side: the long-press probe centers
its card before holding (a card resting under the phone bottom nav takes
the press on the nav, correctly ignored — no sheet), three fixed-sleep
flows (`follow`, `lazy-sheets`, `player-chrome`) take `test.slow()` under
matrix load, and the matrix web server is threaded (`ThreadingHTTPServer`:
single-threaded `http.server` serialized 4 parallel browsers into phone
timeouts). Matrix: **112/112 green**; unit **1883/0**; lint clean.

## v5.17.1 — Quran corpus, study coverage, Tajweed and offline search

Completes the Quran word-study layer across all 77,429 token rows using compact
per-ayah study files plus shared lemma/root tiers, including contextual meaning,
i'rab, antonym state, English glosses, and root etymology/ Qur'anic bridges.
Adds full-corpus Tajweed quiz pools with three levels, restores the exact
32:15 sajdah annotation and configurable Madd double underlines, adds ayah-first
audio provider/fallback metadata, and upgrades search with uncapped counts,
pagination/load-more state, and Quran/Hadith/Azkar breakdowns. The seed build
is now a deliberately small 3-surah/15-adhkar/sample-hadith offline fixture.

## v5.17.0 — Inquisition round 5 (city directory)

The one-tap directory grows 29→72 cities with EN+AR names, grouped by
6 regions in native disclosures (zero JS, zero state — works for the
grandmother on first paint), pinned by a coordinate-validity gate plus a
real-browser smoke pin (6 groups, 72 city buttons, disclosure opens).
Hijri ±1d disclaimer verified prominent; prayer estimate disclaimers
hold. No commits by the inquisitor — owner commits.

## v5.16.0 — Inquisition round 4 (e2e proof, wider cities)

First real-browser e2e evidence: 26/27 Chromium (the 1 timeout is a
CDN-dependent flake — the pristine baseline fails identically, proven
via stash). City presets 12→29 across the Muslim world. Prayer alert
reliability row verified wired per-mode (triggers/tab/permission +
calendar fallback); the native bridge itself stays impossible in a
static PWA and is documented as such. No commits by the inquisitor —
owner commits.

## v5.15.0 — Inquisition round 3 (kills, volume, wizard, honesty)

Killed 13 dead exports + the unwired IDB backend + an orphaned traveler
arm (~200 lines net-negative). Verse sessions gain a loudness slider in
the shared console (all hosts; yields under sleep, persists
`audio.verseVolume`). Wizard grows language-first + elder-comfort steps
(8 steps; OS-detect from v5.13 still covers non-wizard entry). Kids stars
gain a danger-confirmed parent wipe; milestone-eve lantern delight;
streak badges swap flame→moon. Data honesty: asma-003 0:00 typo gone,
SOURCES no longer cites a nonexistent build script, `npm run measure`
prints canonical numbers. Report-evidence disputes documented below —
several verdicts don't reproduce on the full tree (slim-zip artifacts).
No commits by the inquisitor — owner commits.

## v5.14.0 — Inquisition round 2 (budget, city, discovery, parent gate)

Audio budget slider (50–500 MiB) in the Offline library with live cap +
eviction; 12 one-tap city presets with honest approximate-times label;
palette now lists all 9 orphan leaf views (mood, focus, quiz, roots,
mutashabihat, journal, certificate, ambient, editor); kids exit gains an
arithmetic parent gate after the 2s hold; hosting honesty (local server
is dev-only) in README + launchers. .ics export verified pre-existing.
No commits by the inquisitor — owner commits.

## v5.13.0 — Omniview inquisition fixes (trust, adab, honesty)

Small, safe, tested. Language: fresh installs honor the OS language once
(Arabic-detected → Arabic chrome). Backup errors speak the reader's
language (no more English leak on corrupt restores). Kids sandbox refuses
imports. Reset-all now wipes IDB + auto-backup keys (no more partial
wipe). Custom audio servers require https (localhost/LAN exempt).
Audio cache cap 2 GiB → 200 MiB. Echo + infinite-repeat dead cell closed
at the engine layer. Bismillah `hidden` retired (no textless mushaf).
Streak copy de-gamified, patience prompt de-shamed, wudu adab line added,
Sunni scope disclosed, tab title follows language switches, loop chip
gains its own glyph, speed chip names its next rung, blank-page empty
state invites instead of hinting, first-seed delight, orphan-action
registry test, corpus manifest. No commits by the inquisitor — owner
commits.

## v5.12.1 — UI/UX design audit fixes (touch, glass, empty states, numerals)

Token/CSS-only sweep from the design audit, no layout-contract breaks. Touch:
palette rows 39→44px, juz cells gain a 44px hit box (32px visual kept),
player chips reach 44px effective, `button.toggle-row` regains its 52px
floor, mushaf nav buttons stop squeezing to 41px, console stack gaps rise
to the 8px inter-target floor, manage actions 36→44px. Glass: library-jump
gains the missing `-webkit-` prefix; the reduced-transparency kill now
covers bottomnav, focus bar, reader bars and library-jump (opaque tokens).
Scroll: library-jump and the ≤390px mushaf bars gain the 28px scroll-fade
hint. Type: `--radius-badge` replaces the 11–16px icon-radius ladder;
`--glow-primary` merges the twin play glows; dead `.icon-btn--recite-follow`
rule removed; action-sheet icon padding 9→8px. Numerals: qibla distance,
calendar and review dates pin `numberingSystem: 'latn'` (engine-independent
digits matching the Western chrome). Empty states: focus dead-id migrates
to the shared recovery block; collections, bookmarks, review, stats and
mutashabihat empties gain CTAs from existing handlers/views/keys. Motion:
idle auto-fade holds steady under reduced-motion; components/layout carry
an explicit motion-contract note. Forced-colors: switch, slider, dial and
progress fills gain system-color edges. Hadith retry confirmed already
present (no change). Gates: unit + lint green, shell re-stamped.

## v5.12.0 — one player every side: minimize, idle fade, shortcuts, from-here

Minimize: the player bar (both engines) collapses to a slim pill via the
chevron next to quit — audio and position untouched, restore beside it.
The fullscreen consoles carry the same chevron (swipe-down works on the
whole glass cluster), and the pill overlays the book while the rows yield,
so exactly one chrome shows. Swipe-down on the bar minimizes instead of
killing playback (an accidental scroll used to stop the audio; quitting
stays on the explicit X). Idle fade: while any audio plays, 5s without
pointer/key/touch activity fades the bar to a ghost (opacity only — still
operable, screen-reader visible); any activity wakes it. The minimized
pill never fades.

Unify: the consoles were already one builder over one engine — the hole
was the whole-surah player going control-less in mushaf fullscreen (bar
hidden, verse console absent), which read as "the player is gone" and
ended in restarts-from-1. Fullscreen now renders a file transport row in
the same glass host (play/pause, prev/next, quit) with the engine
untouched. Reader-immersive already kept its bar; verified, unchanged.

From-here: the mushaf ayah sheet gains "Recite from here" (continuous
session from the tapped ayah); the multi-surah picker and the fullscreen
play button start from the page's first ayah when it opens mid-surah
(same-surah stop toggle preserved — an active row still stops). The
classic reader already had it via long-press; the windowed surah banner
keeps whole-surah-from-1, matching its label.

Shortcuts (audio context only — quiet reading keeps Space/arrows for
scroll): Space play/pause, M mute (element.muted, so the sleep fade never
fights it; chip in both bars with aria-keyshortcuts), ArrowLeft/Right
next/prev ayah in verse mode (matching the console's chevron icons) and
∓10s seek in file mode. Typing, buttons, sliders, and modifier chords
are never hijacked. Honest remainder: mode toggles still restart (file
bytes carry no ayah offsets — physics, not UI).

Hostile-review hardening (same version, uncommitted tree): verse sleep
expiry now pauses keeping position like the file engine (one
mornings-after contract, pinned by a fake-driver session test); verse
stop() clears an armed timer so no fade leaks onto the next session;
echo refuses ∞-repeat with the reason said out loud (chip note +
handler guard + auto-off when repeat reaches ∞); blocked play()
reverts the optimistic icon at all four toggle sites; the 5s ghost
yields to fullscreen/immersive sessions (single wake path) and rests at
0.55 instead of 0.08; fs idle chrome rests at 0.12 instead of invisible;
the immersive bar gains minimize (yielding to the pill like the mushaf
console); minimize buttons advertise swipe-down; ayah/word/drill arrows
yield the player drills while focused (no more double action); mushaf
ayahs and drill units rove to one tab stop per page/round; focused
buttons survive re-renders via unique-match focus salvage; the skip link
localizes on boot; book-order chevrons announce their rule in LTR
accessible names; tasbih restore rejects non-slug ids (second XSS layer
behind the render escapes); 46 collection-inferred "Sahih" grades
(28 duas + 18 adhkar, no per-hadith citation) withdrawn to Unknown with
provenance kept in reference.source.

## v5.11.0 — tap-parallel warm, word-follow spike verdict, gap telemetry

A. Session-start latency: the lookahead horizon now warms at tap time,
concurrent with the first ayah's own storage probe, instead of waiting
behind it — same URLs, same caps, pool-deduped, so quota is unchanged
(1 audible file + at most 5 warms still fits the ~6-connection window).
The audible first ayah itself is never pre-warmed: when a stored Blob
exists that fetch would be pure waste. Physics floor stands: nothing
can buffer before the tap.

B. Word-level follow spike (run: `node scripts/spike-word-follow.mjs`):
FEASIBLE with conditions — probed live with no credentials anywhere.
api.quran.com serves words + per-word segments keyless and CORS-open;
audio.qurancdn.com serves the matching ayah files keyless, CORS-open,
and Range-capable (audio.quran.com itself is dead — the cdn host is the
live one). All 12 sampled recitations carry segments with 4/4 coverage
on spot-checked verses, overlapping verse voices (Sudais, Shatri,
Rifai, Husary, Alafasy, Minshawi, Shuraym). Conditions, all load-bearing:
play quran.com files ONLY with their own segments (timings are measured
per encoding and must never drive another CDN's bytes), restrict voices
to segment-backed recitations, and bundle segments as a data pack
(offline-first) instead of hot-querying thousands of endpoints. The old
"auth wall" premise is retired — verified, not assumed.

C. Follow-gap telemetry (Statistics, opt-in, local-only): per-advance
dispatch → follow-effect delay, effect cost, and longtask counts, with
p50/p95 readouts and one-tap clear. Default off, samples never leave
the device. The gap stops at effect execution, not paint — stated in
the panel, not oversold.

## v5.10.9 — console layout repair, 16 ayah voices, unified 312 picker

Three screenshot-driven repairs: (1) the consoles were horizontal flex
rows, squeezing transport + settings side by side into a giant blob —
all three hosts are vertical bottom sheets now, with the settings list
scrolling inside; (2) word labels are gone everywhere (shape carries
meaning, aria keeps announcing; voice names and ×N counts stay as
identity); (3) the verse bar's ayah counter no longer duplicates the
header counter. Voices grow 10 → 16 from the CDN's own census
(Minshawi, Shatri, Shuraym, Hani Rifai, Sowaid, Basfar — every rung +
mirror HEAD-verified), with per-voice bitrate ladders that skip missing
rungs instead of burning doomed fetches. The voice picker unifies both
worlds: 16 ayah voices plus a live-searched 312-moshaf section —
picking either flips the playback mode to match, announced by toast,
so no pick ever looks broken.

## v5.10.8 — follow-along proof + file-mode honesty

Page-turn follow verified live in-browser (reciting across 2:5 → 2:6
flips mushaf page 2 → 3, zero errors) and pinned by a dedicated e2e
spec so it can never silently regress. Clarified for the surah default:
the whole-surah file carries no ayah position by construction, so
follow/highlight/repeat/compare need ayah mode — the file bar says so
in one line with the toggle right beside it. Study actions (recite
buttons, ranges, drills) always use the ayah engine regardless of the
pref, so follow keeps working wherever study happens.

## v5.10.7 — surah-file default, honest file notes, Sadaf player port,

prime-to-parked, k∈[2,8]

Default playback is now the whole-surah file (one request, zero
handoffs, every voice) with ayah mode one toggle tap away. Timing
investigation, stated plainly: NO keyless source publishes per-ayah
offsets inside surah files (mp3quran/quranicaudio/islamic.network all
checked; quran.com word-segments exist only for ayah-files of its own
recitations) — so file mode ships without fake highlighting, with an
honest one-line note pointing to ayah mode, and nothing ayah-dependent
breaks (study actions route to the ayah engine by design). Buffering:
lookahead seed 5 / bounds [2,8] (a bigger stampede would throttle the
audible file on ~6-connection pools), plus prime-to-parked playback —
buffered spares play muted and park at ~0, so promotion resumes a hot
pipeline (iOS falls back to buffered swap silently). Player visuals
ported from the winning external design onto the real DOM/tokens
(monochrome transport, file-bar wrap fix, seek restyle, focus rings),
and fullscreen consoles go icon-only (shape carries meaning).

## v5.10.6 — starve-proof buffering (k=5, fast-up, prune), audio-first dispatch, pro console

The remaining pause lived where measurement said: a sagging network
outruns any fixed lookahead, and each handoff paid for two full renders
plus a render-blocked play call. Now: the buffer pool holds up to 5
with a k=5 startup seed (a continuing session consumes every warmed
file — zero waste on the common path); a swap-miss fast-forwards the
estimator immediately (one stall max, never a series) while quiet
networks glide back down via k-smoothing; skips prune stale prefetches
instead of burning quota. Every advance path dispatches audio before
the store mirror, and the mirror carries the card key in the same
batch — one render per ayah, deterministic. Proven under a forced
12s-per-file delay on short ayahs: gaps [3,3,2]ms with exactly 4
requests for 4 ayahs (before: a 12.3s stall). The player console is
restructured professionally everywhere at once (shared builder):
transport row (prev, hero play/pause, stop, next, speed, reciter) plus
a "more" overflow for repeat/loop/follow/listen/echo/sleep/compare/
file-mode — same actions, same handlers, zero dead buttons.

## v5.10.5 — playback-mode toggle (ayah engine vs surah file) + smoothed lookahead

Two ways to listen, one visible toggle in both players: ayah-by-ayah
(highlight follow, repeat, compare, echo) or one continuous file per
surah (zero gaps by construction, 312 voices). Plain play taps follow
the persisted pref; study actions always use the ayah engine, which is
also what ayah-level features require. Research verdict: this mirrors
the industry (Quran.com documents chapter-vs-verse audio for exactly
these two use cases; the Flutter quran_audio package runs both behind
one facade). Lookahead k now smooths directly — k = α·k_prev +
(1−α)·target — so band-edge noise glides instead of flapping; cap
stays 3 (measured sufficient to a 12s/file regime; each unit is real
quota).

## v5.10.4 — gapless recitation: pooled spares, adaptive lookahead, single-ayah mirrors

Continuous recitation paused between ayahs because every handoff
re-fetched, re-decoded and re-spun the pipeline on one shared element.
The driver now alternates pooled elements: while one ayah plays, upcoming
ayahs buffer on spares, and each advance swaps onto already-loaded media
(volume/rate carried over). The next file is requested before the store
dispatch + re-render, so heavy views can never hold the handoff hostage.
Lookahead depth adapts to measured throughput — no synthetic speed test,
no quota waste: every preload reports its preload-start → canplaythrough
time (zero extra requests), folded into an EWMA against played ayah
durations; fast networks settle at k=1, slow ones hold up to 3 files
ahead (pool cap 3, dropped on stop). Proven under a forced 12s-per-file
delay on short ayahs: gaps stay ~60–110ms with exactly 4 requests for 4
ayahs (before: a 12.3s stall). Same surgery fixes the per-ayah استماع
button: it played ONE primary-CDN URL with no fallback, so one hiccup
meant «تعذّر التشغيل» — it now walks the full mirror chain silently,
toasting only when every mirror is spent.

## v5.10.2 — reciter playback repairs: verse-pack CORS rescue, catalog triage, one-button cells

Streaming always worked (<audio> needs no CORS) but every verse-pack
download failed: the primary verse CDN sends no Access-Control-Allow-Origin,
so fetch() died with net::ERR_FAILED on all 6,236 files. Downloads now
lead with the CORS-open EveryAyah mirror (same files, verified ACAO: *),
proven live in-browser (5×200, zero failures, pack cell flips to done).
Full-catalog triage: all 314 moshaf servers HEAD-checked — 309 alive, 3
repaired (Jibreen subpath, Saad/Ghamdi remapped to live mp3quran servers),
2 dead rows removed (312 total). Audio-grid cells are one-button now: a
downloaded surah plays on tap (unified toggle, offline-blob aware) with
delete kept as the trailing button.

## v5.10.1 — depth upgrades: kids, nightstand, prayer, statistics, hadith, tajweed

Six thin areas grow real depth. Kids mode gains levels (Seed → Crown),
a surah-name memory quiz that earns stars, per-surah stars, and a parent
dashboard (week chart + per-surah breakdown). The nightstand adds three
display modes (countdown, verse of the day, rotating dhikr) switched
in place. Prayer rows show iqama waits (display-only, per fard prayer)
and the log panel adds 30-day insights (completion rate, jamaah share,
most-missed prayer, best streak). Statistics gains a daily-goal panel,
streak coaching toward 7/30/100/365-day milestones, and a most-read
surahs breakdown derived from the mushaf page log. Hadith cards show
narrator lines (75% corpus coverage, high-confidence patterns only —
ambiguous rows show none rather than a wrong name), enriched grade chips
when graded files ship, and every book carries a grade-vocabulary guide.
Tajweed drill rows gain Learn buttons opening guided lessons: the rule's
definition plus pool-drawn example ayahs that deep-link into the reader.

## v5.10.0 — ayah-audio mirrors, tajweed-underline toggle, search pagination

P0 Mushaf/audio: the verse engine walks an ordered mirror chain per ayah
(128kbps primary → 64kbps same-CDN mirror → EveryAyah for mapped voices)
before admitting failure, with per-hop logging; full-surah fallback stays
a caller decision after every ayah mirror is spent. New persisted
`mushafPrefs.tajweedUnderlines` toggle (Settings → Study aids) drops the
per-family tajweed underlines for a plain page while keeping colors; the
dotted word-tap underline now yields via CSS `:has()` wherever a tajweed
underline already marks the word. The surah banner gains SVG diamond
flank ornaments, a double-ruled frame and a compacted band; fullscreen
CSS now matches the layout/auto-fit no-vertical-scroll contract (manual
zoom is the sole scrolling mode); idle fullscreen bars re-reveal on
keyboard focus; narrow-phone (390px) rules keep bars, banner and tray
unclipped.

P1 search: no hard truncation — Qur'an/Tafsir/Library groups paginate via
Load More triggers with "Showing x of n" counters, counts ride the URL
(qn/tn/ln, shareable, never persisted), and a per-corpus match breakdown
(Qur'an · Tafsir · Library) heads the results. Deep-link jump +
keyword highlight behavior unchanged.

P2: Settings gains stateless section-shortcut chips (shared pin state,
smooth-scroll to top); "Practice this ayah" falls back to the nearest
same-surah ayah with marked rules instead of dead-ending; the mushaf
page store is LRU-capped at 48 docs with explicit recency order.

## v5.9.0 — manual zoom returns, merged with auto-fill + slider control

The old pinch-to-zoom is back, merged with the fill engine instead of
replacing it. Fullscreen now has two honest modes under the persisted
`mushafPrefs.autoFit` switch (default on): AUTO fills the page
(unchanged v5.6.0 engine); MANUAL hands the scale to the person and
the text column scrolls internally (the v5.2.87 contract). The first
pinch, ctrl+wheel, or slider move in fullscreen flips to manual by
itself (guarded transition, no gesture spam); the Mushaf settings
toggle flips back, and the engine re-measures on the same dispatch.
The existing text-size slider IS the zoom slider — in fullscreen it
now visibly zooms via the same takeover. Pinch/ctrl+wheel ranges and
sanitization unchanged; zoom still persists into windowed reading.

Markers 5.8.0 → 5.9.0 plus re-stamp (248 files).

## v5.8.0 — syn/ant depth, reciprocal pairs, ARCHITECTURE catch-up

Synonyms on 44 → reciprocal completion + validated pairs (antonyms
167 → 257): every symmetric relation now completes both sides, plus
hand-checked pairs (هدى↔ضلال، نار↔جنة، حي↔ميت…). Fold-duplicate
chips (باطل/باطِل) deduped across all arrays.

Docs: ARCHITECTURE.md documents the word-study data tiers (dict /
roots-meaning / grammar records), the absolute-fill engine (with its
three measured traps), and the review digest + juz milestones.
SEED-README counts corrected (dict size, roots-meaning tier, 151
test files, 1,702 tests).

Markers 5.7.0 → 5.8.0 plus re-stamp (248 files).

## v5.7.0 — full word-study coverage: every lemma, every root

Dictionary 625 → 4,763 entries (100% of corpus lemmas, 0 bad keys):
all 51 function words with grammatical explanations, ~1,100
hand-curated content senses, root-anchored transfer for inflected
forms (same root + same POS + shared English stem guard), and
root-derived senses for the long tail — composed only from covered
data, never invented. Synonyms on 44, antonyms on 167+, every
cross-reference byte-validated as a real corpus lemma. Coverage
11.6% → 100% of tapped words.

Roots 1,074 → 1,651 (100% of the index): every remaining root
grounded in its actual occurrences first, polysemy kept honest
(oath+blessings, Hud+Jews, war+prayer-niche, black+mastery).

No word taps into missing data anymore: definition always resolves
(dict → corpus gloss → root sense, structurally), i'rab from record
fields, root meaning nearly always present. Remaining honest
empties are syn/ant for words that genuinely have none recorded.

Markers 5.6.0 → 5.7.0 plus re-stamp (248 files).

## v5.6.0 — fullscreen truly fills, root meanings, review digest, juz milestones

Fullscreen fit (measured per page at 390×844, zero console errors):
the engine capped rendering at the slider default (short pages could
never grow past 1.0) and the #main→view→wrap chain never actually
filled the viewport (658px of 844px; dense pages grew the wrap to
1571px and the fitter converged on its own runaway box). Three real
fixes: (1) #main gets a definite `flex: 1 0 100dvh` + min-block 0 —
a 0% flex-basis against the content-sized #app re-inflated everything;
(2) the engine commits absolute fill, clamped [0.6, 2.2] — fullscreen
is a "fit the page" mode, the slider keeps governing windowed reading;
(3) the box is the text's own constrained clientHeight (wrap-minus-
chrome over-counted ~50px of padding), with a viewport clamp and a
one-step post-search undershoot instead of a tolerance band (which
biased every trial to the floor — scrollHeight never reads below
clientHeight). Verified: pages 1/416/604 fill 0.83 with 0px overflow.

Word study: root blocks now carry the root's core conceptual meaning
(AR+EN, e.g. branching/intertwining for ش-ج-ر) from a new curated
140-root dataset (`data/quran-roots-meaning.json`, own lazy tier +
honest empty state for uncovered roots). Dictionary 81 → 118 lemmas
(coverage 27.3% → 32.5%, syn/ant on 38/52 entries, every
cross-reference byte-validated as a real corpus lemma); floor test
stays at 80.

Roadmap gaps closed: B-1 review-due digest Home panel (hifz lapses +
quiz misses + tajweed weak rules → one count with a deep link each,
silent until anything is due, density-cap test updated); B-4 juz
milestones (reducer stamps newly-completed juz with the day, Track
panel blooms fresh ones once and counts the rest — "Juz X of 30");
B-3 chunk-persistent corpus builds (each 24-wide chunk lands in the
reader cache, so interrupted builds resume instead of re-scanning;
tafsir already did this); B-5 offline heatmap PNG export (canvas
redraw, theme-sampled colors, static fallback); R-3 sajdah-accent
regression spec across all four typefaces with archived screenshots.

Markers 5.5.0 → 5.6.0 plus re-stamp (248 files).

## v5.5.0 — rectangle banner, live Bismillah, word-study truthfulness

Surah banner (measured, not guessed): was 313×78px = 1.38 text lines
at 390px with the frame inheriting the page font (ballooning further
at high scales). Now a decoupled slim rectangle — 313×40px = 0.71
lines, aspect 7.7:1 at default, capped with the band so it budgets
~1 line at any scale. Slim 2px cartouche, compact rhythm, full-width
hairline band kept. Pinned by CSS tests.

Bismillah is live quranic text: both readers render the four words
through `renderAyahWords` (tappable, tajweed-colored, one tab stop),
sized and spaced exactly like the surrounding text (Mushaf: page
size/rhythm; classic: ayah-card size/rhythm — Madinah 1.12em exception
removed). Taps carry `data-ayah="0"` and redirect onto the real 1:1
grammar records — identical words, genuine i'rab/sarf/root, nothing
invented. No new study plumbing; the popup ref honestly reads 1:1.

Word study: (1) the i'rab line ignored the record `subtype`, printing
coarse "Noun" for proper nouns, participles, verbal nouns and missing
adjectives — now subtype-first with the `adj` flag, same precedence
as the grammar summary (which also let the popup drop its duplicated
summary line). Particles/pronouns/particles-of-certainty etc. all read
correctly now. (2) The syn/ant block mislabeled "Meanings" (المعاني)
next to "Definition" (المعنى) — now "Synonyms & Antonyms /
المرادفات والأضداد" with مرادفات/أضداد sub-labels; antonyms render
whenever the entry has them (34 of 81 entries do). (3) The corpus
gloss fallback was suppressed in Arabic, leaving Definition
permanently empty for uncovered words — renders in both languages
now. (4) Dictionary 54 → 81 curated lemmas (top corpus-frequency
content words: اللَّه، قال، رب، جعل…), every syn/ant validated as a
real corpus lemma, every key byte-matched to the Uthmani lemma order;
hit rate 11.6% → 27.3%, floor pinned at 80. Remaining emptiness is
honest: function words and rare lemmas have no entry, and the popup
says so per block.

Markers 5.4.0 → 5.5.0 plus re-stamp (248 files).

## v5.4.0 — unification: v5.3.0-audit P0 × v5.2.89 local work, best of each

Two lines of work unified with no bias — every contested feature
measured against the other implementation and the winner taken:

Word study (audit wins): the popup renders four labeled blocks —
definition (dict AR+EN, corpus-gloss fallback), synonyms/antonyms,
root (count + occurrences + #/roots deep link), i'rab (one line
composed ONLY from structured grammar fields via `wordIrabLine`) —
each with an honest dashed empty state. The UP-01 legacy
`word-study__meanings` anchor rides the definition block only with
real dict content. `wordStudy.noMeanings` retires into the four
`*Data` keys (EN+AR parity-gated).

Orthography (audit wins, two fixes): ornament tokens classify into
three visual families (`ornamentTokenKind`: sajdah ۩ gold / hizb ۞
primary-tint / waqf small soft-gold, forced-colors fallbacks) with a
marks legend in Mushaf settings — kept ALONGSIDE the v5.2.89 waqf
stop-meaning legend (different information, both print reference).
The sajdah accent is the printed over-word line (`::before`), matched
harakat-folded (`matchesAccentWord`) — with the fold widened for the
full-corpus rasm (small-high madda U+06E4 et al.), which the audit's
seed-only run never met, and default 32:15 scoping restored inside
`renderAyahWords` so the classic reader keeps the accent the audit
port dropped. Per-typeface line floors + ligature fixes land as
audited; `flex-wrap` on the root head stays (audit dropped it —
regression). The v5.2.86 `isSajdaWord`/`qword--sajda` retires;
`CLASSIFY_MEMO_CAP` stays (audit dropped the bound — defense in
depth, test-pinned).

Auto-fit (audit wins): `js/app/autoFit.js` replaces the v5.2.87
dispatch engine (`readerFit.js` deleted): effective scale =
min(userScale, fitScale) committed as `--mushaf-fit-scale`, so the
engine can never rewrite the person's own slider again; fullscreen
is truly no-scroll (flex column, `touch-action: pan-x`). The 0.6–2.2
clamp, SEARCH-exit bulk abort (now owner-aware: SEARCH and
MUTASHABIHAT share the corpus build), tier-log hygiene, retry
cooldowns, window-scroller restoration, library jump chips and the
category FAB all stay — local wins, untouched.

Tajweed drills (audit wins, pool corrected): 5-question rounds with
HUD + streak, end-of-round summary, persisted weak-rule memory
(`tajweedMissRecords`, same {m,l}/200-cap/sanitizer as the 99-names
quiz) with most-missed-first Review, derived level badges
(Learning/Steady/Strong). Two audit bugs fixed in port:
`practice-this-ayah` gains `mode:'single'` (+results/roundStreak
shape, so check/advance never branch on undefined) and the reducer
skips the weak map for non-rule ids ('mixed'/'review' would have
polluted it). DATA CORRECTION: the v5.2.86 pool's tafkhim (21/25)
and madd_iwad (25/25) rows do not re-derive from the classifier —
replaced with the audit's verified rows (50/50 re-derive).

Also ported: mutashabihat partial-corpus render (no more infinite
spinner) + `quran-corpus` retry branch, daily-hadith fallback to any
bundled book, seed-mode test guards (inert on the full tree),
`--mushaf-fit-scale` design token, `scripts` unchanged (the audit's
tooling scripts never shipped in the seed archive). Pool file keeps
its minified single-line shape; only the two corrected rule arrays
changed. Markers 5.2.89 → 5.4.0 plus re-stamp (248 files).

## v5.2.89 — real scroll restoration + waqf legend + retry parity

Scroll restoration actually works now: the window is the scroller
(#app grows with content, #main never scrolls), so every scroll-memory
read/write against `mainEl.scrollTop` was a silent no-op — forward
views opened at stale offsets and Back never restored. New
`readScrollTop`/`writeScrollTop` helpers centralize the real scroller
for memory, top-jumps, settings landings and the router's same-hash
tap. Measured: category opens at 0 after a deep scroll, Back restores
2500 → 0 → 2500, zero errors.

P0-2 closes: the Mushaf settings carry a waqf & portion-marks legend —
all seven true Uthmani codepoints (مـ U+06D8, صلى U+06D6, قلى U+06D7,
ج U+06DA, ∴ U+06DB, ۞ U+06DE, ۩ U+06E9) with EN+AR names, hizb/sajdah
as deliberately distinct rows, text-glyph styling that survives
forced-colors. Screenshot-verified at 390px, no tofu, no overlap.
Per-typeface madd tuning stays device-gated: one shared 2.15×
line-height serves all four fonts and blind per-font overrides risk
more than they fix — the floor is pinned by test.

P2: floating back-to-top FAB on long (>6) card lists — 48px circle,
window-scroll listener attached once at boot, Back-restored offsets
untouched. Retry parity: 30s cooldowns + timeout demotion for the
tafsir catalog and tajweed pool (boot-critical metas stay loud).
Markers 5.2.88 → 5.2.89 plus re-stamp.

## v5.2.88 — bulk-build abort on SEARCH exit + library jump chips

SEARCH-exit now aborts in-flight bulk chunks immediately: the v5.2.82
latch only stopped inter-chunk scheduling, so a 24-wide chunk kept
saturating connections + the main thread after a same-document hash
"navigation" (observed: roots index timing out 15s+ behind the search
build; typing e2e red). `loadSurahDoc`/`fetchTranslationOverlay` take an
optional signal, both corpus builders run under per-build
AbortControllers, the subscriber aborts on SEARCH→else, and aborted
chunks reject silently (`isBulkAbortError` — even a warn would spam 24
lines per cancel). Measured: roots lands in 325ms after leaving a live
bulk build (was 15,250ms), zero console output. Same slice fixes the
retry side: 30s cooldowns on both roots-index fetches (per-notify
re-fire spammed ~10 timeout errors per typing run) with timeout demotion
to warn; typing e2e green (42.8s), roots allowance 45s → 60s.

P2: library section jump chips — one sticky row under the topbar (one
chip per rendered section, buttons not anchors so the router is never
hijacked), landing with the topbar offset (`scroll-margin-top`) and
focus moved to the section. Measured: 10 chips, landing at 76px with
focus, zero errors. Vector E closed with proof: 0 DOM mutations in 12s
of idle fullscreen (tickers patch text nodes directly by design; the
fit observer is silent once settled). Markers 5.2.87 → 5.2.88 plus
re-stamp.

## v5.2.87 — fullscreen no-scroll auto-fit + quiet missing tiers

P0-3. The Mushaf fullscreen auto-fit engine: while a fullscreen session
is on, a debounced ResizeObserver measures every `.mushaf-page` box and
settles the worst sheet through `updateMushafPrefs({ fontScale })` — the
single source of truth, so pinch/ctrl+wheel and the slider stay
consistent (manual edits re-anchor). The pure core
(`js/domain/readerFit.js`) shrinks proportionally off the live
measurement, restores toward the anchor only when the estimate proves it
fits, and goes silent inside a 0.025 hysteresis band — at most 3
dispatches to a fixed point, then nothing. The render clamp widened
0.8–1.6 → 0.6–2.2 to match the store sanitizer (the old clamp silently
pinned fit results); the slider already spanned the full range. Worst
case a page still can't fit: the engine pins at 0.6 and stops — no worse
than today, never a loop. Markers 5.2.86 → 5.2.87 plus re-stamp.

P1-1. Missing optional tiers (seed bundle, pruned install) warn instead
of erroring: `isMissingResourceError()` in `js/app/net.js` classifies
the fetchJSON 404 shape, and all 9 prunable lazy-tier catches (hadith
index/book, word data/dict, roots/full, tafsir editions/text, tajweed
pool) demote to `console.warn` — the e2e zero-console-error hygiene
catches real defects again on seeds. Core boot tiers (quran/mushaf
meta+docs) still error: a 404 there means a corrupt install. The typing
e2e roots allowance rises 45s → 60s (cold-SW + bulk-build contention on
loaded machines; app-side AbortController follow-up filed).

## v5.2.86 — Agent-3 P0 slice: honest word meanings, sajdah-line accent, bounded tajweed memo

P0-1. The word-study popup no longer goes silent when the word is known
(grammar + root render) but the 54-lemma study dictionary has no entry:
a one-line honest hint (`wordStudy.noMeanings`, EN+AR) via the
sanctioned empty-hint idiom — `.word-study__meanings` keeps its
"renders only with real content" contract. Root-head row wraps at 390px.

P0-2. The prostration word سُجَّدًا in As-Sajdah:15 alone carries the
printed sajdah-line accent (solid 2px gold underline, `qword--sajda`,
text-decoration so forced-colors keeps it), scoped strictly to 32:15 —
the same skeleton elsewhere stays unaccented. Distinct from the ۩
sajdah-place mark the Mushaf reader already renders. Madd-collision
guard pinned: Mushaf body line-height floor stays 2.15×.

P0-4. Bismillah rhythm is proportional (1.2× body; Madinah print keeps
its 1.12em convention via higher specificity).

P0-5. The tajweed classifier memo is hard-capped at the 6,236-ayah
corpus size with oldest-first eviction — bounded memory, identical
answers. The drill pool now covers all 20 rules (tafkhim + madd_iwad
were missing → `practice.noneAvailable` dead end): 25 classifier-derived
entries each, plus 6 stale entries repaired (4 madd_badal, 1 madd_246,
1 madd_6) where the classifier had drifted past the curation — every one
of the 500 entries re-verified to genuinely contain its rule, so the
quiz can never disagree with the coloring. Markers 5.2.85 → 5.2.86 plus
re-stamp.

Also: `data/SEED-README.md` pruning manifest + `npm run build-seed`
reproducer for the audit slim bundle (strict subset: drops only
data/tafsir, data/quran-words, data/hadith — everything the contract
gates check stays).

## v5.2.85 — quiz remembers weak items across sessions

UP-08 (SRS-lite). New persisted `quizMissRecords` (`{ [itemId]: { m, l } }`,
capped 200, slug-shape + prototype-pollution sanitized like hifz maps):
wrong answers upsert, later correct answers clear (re-learned). The quiz
start screen shows Practice weak items (n) backed by a most-missed-first
selector, building a review deck through the existing includeIds path
(stale ids drop out, empty toasts). Shame-free copy throughout. Markers
5.2.84 → 5.2.85 plus re-stamp.

## v5.2.84 — tolerant bulk loops log warnings, not errors

Follow-up to BUG-09: per-surah skips inside the two corpus builders are
recovered inline (skip + continue + retry-next-query), so error-level
logging per skip was both dishonest and self-defeating — it tripped the
e2e console-error hygiene that exists to catch real defects. Both loops
now warn; total build failure still errors. Markers 5.2.83 → 5.2.84 plus
re-stamp.

## v5.2.83 — background index builds cancel on navigation

BUG-09 (found via the typing e2e): the Search-view corpus builders
fetched up to 114 surahs + 114 tafsir files in 24-wide chunks with no
cancellation — navigating away left ~200 requests saturating
connections and the main thread, starving the view actually opened
(roots index timing out behind the bulk job). Both loops now stop
scheduling chunks off-search with the latch reset, so returning resumes
where it left off; the tafsir latch is declared in rt.js (was an
undeclared dynamic prop). Markers 5.2.82 → 5.2.83 plus re-stamp.

## v5.2.82 — lock-screen artwork + honest reciter names

UP-08 (audio). Media Session metadata gains precached local artwork
(the app's own SW-cached 192/512 icons — offline-safe, no backend, no
new assets) on both verse and full-surah sessions, and
fullSurahMetadata resolves reciter ids through the display-name map
with a lang passthrough (callers now pass the UI language), so lock
screens never show raw voice ids. Markers 5.2.81 → 5.2.82 plus re-stamp.

## v5.2.81 — quiz review-mistakes round

UP-08. Missed answers stop evaporating: QUIZ_ANSWER records the deck
item id into ephemeral `wrongIds` (deduped, deterministic — forged
payloads can't inject), and the finish screen offers Review mistakes (n)
whenever the list is non-empty. The round rebuilds through
buildQuizDeck's new `includeIds` filter (quizReady-filtered, order kept,
fresh distractors; stale ids drop out), dispatched as a normal
QUIZ_START so the miss list resets for the new round. EN/AR key
`quiz.reviewMistakes` with matching placeholder. Markers 5.2.80 → 5.2.81
plus re-stamp.

## v5.2.80 — statistics closes the loop: khatma % line

UP-05. The statistics memorization panel grows a khatma progress line
(read/total/pct reduced through the khatma machinery's own planStatus —
no new math) linking back into the Mushaf at the bookmarked page, above
the existing juz strip. Shame-free copy (counts of what was done, never
of what was missed), EN/AR keys `stats.khatmaProgress/Line` with
matching placeholders. Also: prettier-clean `scripts/build-hadith.mjs`
(the last `prettier --check .` warn). Markers 5.2.79 → 5.2.80 plus
re-stamp.

## v5.2.79 — honest roots errors + flake-tolerant typing e2e

BUG-02 completion: the newly-flagged roots tiers get their UI — the
roots index shows error + Retry (`quran-roots` tier) instead of a
forever skeleton, and the detail view's partial hint carries a Retry for
`quran-roots-full`. The typing e2e allows 45s for the roots case (1MB
index behind a cold 246-file SW precache can starve the first fetch
past the 15s timeout; the app self-heals via retry). Markers 5.2.78 →
5.2.79 plus re-stamp.

## v5.2.78 — compare-N: third translation + third tafsir

UP-06. Translation compare grows a second slot (C): up to two compare
lines (B then C) in the classic reader, mushaf tray and ayah-study
modal, each with its own direction/label and independent skip rules
(unset/primary/B/inline). Own `translationC` slice + in-flight set so B
and C never collide; card memo deps extended. Tafsir compare grows a
matching third-source slot with mutual exclusion (C picker excludes the
active tab + B). Settings gains a second compare picker; EN/AR keys
`tafsir.compareC`, `settings.compareTranslationC/HintC`. Markers 5.2.77
→ 5.2.78 plus re-stamp.

## v5.2.77 — the 360° audit wave: no lost speech, honest loaders, bounded scroll

Hostile-audit fixes. BUG-01: per-second tickers no longer abuse
`setSpeakingItem(null)` as a render pulse — new ephemeral `TICKER_NUDGE`
bumps `tickerSeq` only, so prayer/day/phase rollovers re-render without
killing live TTS. BUG-03: home/Ramadan countdowns show an honest
set-location hint instead of a frozen placeholder. BUG-02: word/roots/
roots-full/tajweed-pool/word-dict tiers join the `loadErrors` + Retry
machinery. BUG-05: reset/restore clears in-flight lazy-fetch Sets.
BUG-04/06/07: same-view Back restores scroll, `scrollMemory` LRU-50,
same-hash nav scrolls to top. UP-03: GPS accuracy badge on Qibla
(`locationAccuracy`, sanitized, EN/AR). UX-02/07: dense-button 44px
`::after` expansion + tajweed non-color underlines. Markers 5.2.76 →
5.2.77 plus re-stamp.

## v5.2.76 — the M/L wave: offsets, cross-links, quizzes, word depth, hadith pipeline

Final overhaul wave from the v5.2.72 agent roadmap. UP-06: manual
±60-minute prayer offsets (sanitized, applied at the single
`calculateTimes` choke point so timetable/alerts/triggers/fasting
inherit them), localized method names, per-method explainer
(`data/prayer-methods.json`, triple-pinned to domain + i18n), offset
steppers in the calc sheet. UP-09: roots ↔ mutashabihat cross-linking
(confusables tab per root, deep-linkable; look-alike chip in the word
popup) plus lapse-weighted drill pool from real hifz lapses. UP-10:
quiz generalization — any loaded library, Arabic/meaning directions,
configurable size, persisted picker prefs. UP-01: word-study 2.0 —
54-lemma app-authored dict (`data/quran-dict.json`, every key pinned
against the corpus) with Meanings + synonym/antonym sections, plus
per-word listen/copy/share/bookmark (persisted, sanitized; share reuses
the ayah canvas; TTS honors the sound toggle). UP-07: hadith pipeline
unlock — validator passes enriched grade/narrator rows (strict
vocabulary, unknown dropped), `scripts/build-hadith.mjs` merges grades

- Arabic chapters and FAILS loudly on junk (nothing invented, ever);
  grade-chip UI and per-book toggles wait on real graded data, stated
  plainly. Markers 5.2.75 → 5.2.76 plus re-stamp.

## v5.2.75 — the P2 wave: races, consent, honesty, polish, pace

Second overhaul wave from the v5.2.72 agent roadmap. BUG-08: single-ayah
`play()`/`resume()` carry a sequence guard (mirroring the continuous
engine's `playSeq`) so a superseded tap stays silent; `stop()` retires
pending rejections. BUG-09: cross-book hadith search ranks loaded books
until an explicit "index all" tap records consent in the ephemeral
hadith slice (RESET/restore re-arm the question). BUG-10: polar-fallback
times never arm lock-screen triggers. PERF-02: the IDB audio cache gains
a 2 GiB oldest-first budget (recordings exempt), a once-per-session
`storage.persist()` probe, and a usage line in the Offline meter.
BUG-11: the error-screen reset wipes state, auto-backup, notif dedup
and the content IDB — matching its label. UX-04: 12px type floor.
UX-02/03/05/06/07/08/09: deep-link focus landings, tafsir-tab focus
retention, animated modal exit, True Black palette, dyslexia×RTL
composition, tokenized glass bars with transparency/forced-colors
fallbacks, change-guarded qibla live region. PERF-01: reference-keyed
per-ayah card memo (an advance rebuilds only touched cards). UP-05:
review-due digest + 30-cell juz strip in Statistics (reader-only users
count). UP-03: qibla figure-8 card + live degrees-off readout. UP-04:
opt-in quiet-hours alert cancel. UP-11: queue rename/reorder + compare
voice swap. UP-12: garden counts pages, statistics links the
certificate, journal footers its month. UP-13: per-line zakat explainers
(`data/zakat-notes.json`, i18n-mirrored and contract-pinned) + qada
offer when a logged prayer is un-logged. P3: kids Back reroute
replacement, stale surah-flag clear, reset memo hygiene, BUG-14 verified
already-fixed, doc re-stamp. New `tests/p2-roadmap-fixes.test.js`.
Markers 5.2.74 → 5.2.75 plus re-stamp.

## v5.2.74 — the P1 backlog: version gates, Arabic voices, one tab stop, honest skeletons, swipes that turn, buried features surfaced

Second wave from the v5.2.72 agent overhaul roadmap. BUG-07: the
`navigator` stub in `audioQueue.test.js` uses defineProperty so the gate
stays green on Node ≥21. BUG-05: `lang="ar"` on every Arabic run (reader
Arabic, surah names, bismillah, word spans, occurrence chips, kids
tiles). BUG-06: roving tabindex on `.qword` (~500 stops collapse to one
per ayah) with a named word-study action label (new `wordStudy.open`
EN+AR) and Left/Right word walking in `events.js`. BUG-03: persisted
snapshots are version-stamped and `parseBackup`/`hydrate` refuse
future-schema payloads instead of mangling them (legacy version-less
blobs still load). BUG-04: the surah list and Kids home render error +
Retry when `quran-meta` fails. UX-01: the mushaf swipe guard exempts the
`.mushaf-ayah`/`.qword` text column (true controls and overlays still
win). UP-08: tafsir full-text hits gain a Search-view group (auto-built
index, readiness-gated); compare-second-tafsir gets its own explicit
download; translation-compare threads into the study modal and mushaf
tray via one shared resolver with overlay prefetch; the dead-code
`ramadanKhatmPlan` ships as a Ramadan khatm-pace panel fed by
`mushafPagesRead`. New `tests/p1-roadmap-fixes.test.js` (24 tests).
Markers 5.2.73 → 5.2.74 plus re-stamp.

## v5.2.73 — the P0 overhaul backlog: no lost favorites, no bricked resets, settings links that land

First three P0s from the v5.2.72 agent overhaul roadmap. BUG-01:
`loadLibraries` tracks per-library fetch failures and
`refreshLibraryIndex` refreshes the index but skips the dangling-ref
prune while any failure stands (or the library tier errored) — favorites
and collection refs can no longer be permanently deleted by a 503, and
the next successful retry re-arms the prune with a complete valid set.
BUG-02: `resetStaleFetchGuards` (extracted from `stateSub` for tests)
also resets the hadith index, small roots index and Qur'an-search corpus
guards — plus the cached hadith book promises and the domain search
index — so RESET_ALL / RESTORE_STATE no longer bricks `#/hadith`,
`#/roots` or Qur'an search until reload. UP-02: `#/settings/<slug>`
arrivals scroll the target section under the sticky topbar and focus its
summary (Back-restored offsets win; same-view slug changes re-scroll
only on a new slug). New `tests/p0-roadmap-fixes.test.js` (6 tests).
Markers 5.2.72 → 5.2.73 plus re-stamp.

## v5.2.72 — the adhan owns the speaker

Real prayer alerts used to layer over Quran audio: a single-slot
`onAdhanStart` hook in `services/prayerSound.js` (fired by `playAlert`
after the silent-hours/mode-off early returns, never allowed to break
the alert itself) now pauses the full-surah track (docked, resumable),
freezes verse sessions in place, and stops single-verse taps via an
`audioEngine` subscription — no auto-resume, one tap resumes. Previews
ride the same hook. New `tests/adhanYield.test.js` (4 tests, incl. a
live store+engine chain). Markers 5.2.71 → 5.2.72 plus re-stamp.

## v5.2.71 — editor cites fully: book, chapter, notes, Arabic source

Completes audit rank 7 (the sanitizer already passed everything —
only the form was thin): the item editor gains book, chapter,
reference-notes and Arabic-source-name inputs, prefilled like the
rest, collected through the same save path (over-long dropped,
hostile shapes sanitized, blank references still clean up) with the
dead `url` write gone. The Arabic source rides into `reference_ar`,
so user-added content gets the same choke-point preference in AR as
shipped data. New `tests/editorReference.test.js` (5 tests). Markers
5.2.70 → 5.2.71 plus re-stamp.

## v5.2.70 — reference_ar first light: folded matching, ten backfills, dead url dropped

Audit §5.4, engineering track complete (schema/sanitizer/choke
precedence already landed earlier). Collection matching now folds
diacritics + curly quotes before the prefix table (Ṣaḥīḥ Muslim,
Musnad Aḥmad, Jami’ at-Tirmidhi, Qur’an all share their plain keys;
remainders slice from raw so mixed tails survive byte-identical),
which retires ~17 unmappable sources with zero data invention. Ten
`duas.json` classical titles gain real `reference_ar.collection`
(proper-noun Arabic, each corroborated by the item's own notes;
full list + deliberately-skipped ambiguous/generic/descriptive
classes in data/SOURCES.md). Dead `reference.url` leaves the schema
(empty in all shipped items, read by zero renderers). Process note:
mid-work the coverage gate caught a grading+narrator loss on
`my-11-010` (plus two narrators) from an over-broad data edit —
restored from git, then machine-verified the final data diff is
purely additive (10 reference_ar keys, zero field changes). Citation
convergence (19/45/39 quranic shapes) deferred with rationale: no
display-neutral convergence exists without renderer changes (EN would
lose surah context). New `tests/referenceAr.test.js` (7 tests).
Markers 5.2.69 → 5.2.70 plus re-stamp.

## v5.2.69 — hadith deep links fail honestly to the number

Completes audit rank 8 (unknown-book half shipped in v5.2.32): a
followed `?n=` whose number exists in no hadith of the book now names
the number in a `role="status"` notice (new `hadith.unknownNumber`
EN+AR) instead of landing silently with nothing highlighted. Checked
against the raw book, not the filtered list, so a merely-hidden hadith
never false-alarms; unconsumed `?n=` stays silent. New
`tests/hadithDeepLink.test.js` (3 tests, incl. the unknown-book
regression pin). Markers 5.2.68 → 5.2.69 plus re-stamp.

## v5.2.68 — study in your language + audit fixes F1–F4

Language choice stops being hardcoded. Settings → Compare gains a
default-tafsir picker over the bundled editions (Arabic sources plus
the English Mukhtasar, native names, offline-first — remote editions
stay out) wired through a new `mushaf-set-tafsir` action into the
existing tab fallback, so the commentary you chose is the tab that
opens. Word study renders in the UI language: Arabic POS/case/mood
(data-complete at 77,429/77,429) in Arabic UI, English gloss and
romanization English-only (no Arabic gloss data ships — omitted, never
invented). Same rule applied down the line: reader translit,
surah/reader/kids tile names and palette secondaries carry no Latin in
Arabic UI, and ayah detail honors the translation toggle. Translation
lines keep following the chosen edition (Urdu/French/Turkish/Indonesian
overlays ride the existing pipeline) — choice legitimizes display.
Proper-noun bilingualism (reciter/surah names in both scripts, same
principle as the edition pickers' native names) is kept deliberately
and recorded in the audit trail. Also closes audit F1 (recovered e2e
spec expands accordions if-closed instead of blind-clicking) with the
F2–F4 fixes above. New `tests/studyLanguage.test.js` (15 tests).
Markers 5.2.67 → 5.2.68 plus re-stamp.

## v5.2.67 — one voice, one queue: audio engines stop fighting

The player/surahPlayback split-brain closes in four moves. One voice:
a `yieldFullSurahPlayer()` helper (pause + dock, position kept) now
runs where verse queues, TTS narration and adhan previews used to
layer over a playing surah; deleting the voice that is playing stops
the element (no more ghost audio from the store-only clear); and
`player.stop()` clears the sleep timer so no stale fade ducks the next
track. One queue: full-surah advance moves into the shared pure
`domain/audioQueue.js` (repeat one holds, repeat all wraps 114→1, off
ends at 114), the repeat chip cycles off → one → all with the active
mode named (tooltip, screen reader, visible badge), and the player
warms the next track's offline lookup into one bounded slot while the
current track plays (gapless-lite — streaming tracks warm nothing, a
failed warm falls back silently). Honest lock screens: the transport
state derives from the store in one `stateSub` derivation (verse wins,
echo waits count as paused) instead of going stale on toggles, and
failed tracks clear their slot. Three new EN+AR strings. New
`tests/audioQueue.test.js` (10 tests). Markers 5.2.66 → 5.2.67 plus
re-stamp.

## v5.2.66 — manifest handlers: share in, files open, links route

The manifest leaves 2021 behind: a `share_target` (GET title/text/url)
routes shared content at the app's own Search view with a
`share.received` EN+AR toast, `file_handlers` opens `.json` backups
straight into the existing import-confirm flow via `launchQueue`, and
`protocol_handlers` (`web+nurdhikr:open?view=<id>`, bare
`web+nurdhikr:<id>`) deep-links routes — all parsed by the pure
`domain/launchIntents.js` (capped, trimmed, fail-closed to the normal
boot route) and consumed once per load in `boot.js` (the one-shot query
is stripped so reloads boot clean). `launch_handler: focus-existing`
stops shortcut/share launches from duplicating windows. Everything
degrades silently where unsupported (no launchQueue, no registration);
no SW changes (GET intents need none). New
`tests/launchIntents.test.js` (9 tests). Markers 5.2.65 → 5.2.66 plus
re-stamp.

## v5.2.65 — kids mode gets a real scope: Kids + Tasbih only

Kids mode used to hide the bottom nav while leaving every destination
one tap away (drawer, topbar brand, palette, deep links, shortcuts).
Now the mode is a scope: a pure allowlist (`KIDS_ALLOWED_VIEWS` in
`core/config/views.js`) owns the answer, the NAVIGATE reducer reroutes
every out-of-scope route to the Kids home (covers deep links, history
traversals and search-debounce navigations silently), tap paths
(navigate, drawer, quick tiles, palette launcher) explain themselves
with one new `kids.blocked` EN+AR toast, and the nav chrome (rail,
drawer, mobile bar) offers only the Kids home and Tasbih. Entering and
exiting are untouched (Settings toggle → Kids, hold-exit → Home, mode
off). Also completes the v5.2.64 promise on the shared key twins:
by-heart and hadith-memorize reducers, handlers and buttons grade all
four grades (their two-grade clamps were item-21 fallout), with the
three red baselines repaired. New `tests/kidsScope.test.js` (9 tests).
Markers 5.2.64 → 5.2.65 plus re-stamp.

## v5.2.64 — ayah-level hifz SRS with four grades

Memorization drops to the ayah: per-ayah records (`s:a` keys in their
own persisted map, so surah counts never see them) with mark + review,
and all reviews — surah, ayah, and the shared key twins — grade
Again/Hard/Good/Easy on one step math (restart+lapse, hold, climb one,
climb two capped; Good inherits the old easy semantics). Ayah detail
pages mark and grade single ayahs; the reader toolbar grades four-wide
and grows a mistake heatmap strip bucketing per-ayah lapses (absent
when clean). Five new EN+AR strings. Updated `hifz.test.js`, new
`tests/hifzAyah.test.js` (17 tests). Markers 5.2.63 → 5.2.64 plus
re-stamp.

## v5.2.63 — English tafsir bundled: Al-Mukhtasar

The tafsir library reads English now: the Tafsir Center's English
Al-Mukhtasar (same already-attributed open source as every bundled
edition) ships all 114 surahs, 6,236 ayahs, with catalog credits and
SOURCES attribution. English bodies render LTR with plain paragraphs
(the Arabic section pass would misfire on English punctuation) while
Arabic editions render byte-identically; the loader already normalized
both shapes, so no fetch changes. Zero new UI strings. New
`tests/tafsirEnglish.test.js` (10 tests). Markers 5.2.62 → 5.2.63 plus
re-stamp.

## v5.2.62 — hadith standing: the Two Sahihs, honestly labeled

Per-hadith grades, isnads and takhrij need a graded-data pipeline
rebuild with sources that do not ship with the app — that gap is
tracked, not filled (nothing here invents a grade). What ships is the
uncontroversial part: collection-level standing for Sahih al-Bukhari
and Sahih Muslim, badged in the library grid and the reader header and
labeled as the collection's standing, never a hadith's; every other
book honestly carries none. One new EN+AR string. New
`tests/hadithStanding.test.js` (7 tests). Markers 5.2.61 → 5.2.62 plus
re-stamp.

## v5.2.61 — verse audio offline: packs, IDB-first playback, 10 voices

Per-ayah audio leaves streaming-only behind: ayah files store in the
existing IndexedDB beside full-surah blobs (no migration), the verse
engine and single-verse taps play stored Blobs first with CDN fallback
(sequence-guarded, object URLs revoked, prefetch skips local files),
and the Audio view gains per-surah verse packs for the active voice
with counts, delete, and an IDB-truth status rescan. No bulk download
— 6,236 files is not one tap. Voices grow 5 → 10, every id verified
live (edition list plus byte-serving HEADs; three 403s probed and
excluded, which is why the allowlist exists). Three new EN+AR strings.
New `tests/verseAudio.test.js` (13 tests). Markers 5.2.60 → 5.2.61
plus re-stamp.

## v5.2.60 — prayer alerts, honest path (no push infra)

TimestampTrigger stays Chromium-only, and Web Push would need a
backend, accounts, and secrets — against the offline-first rules. So
instead of infrastructure: the tracked-but-never-rendered reliability
state finally renders in the Prayer view (pre-scheduled count, tab-only
reality, one-tap permission ask; silence when nothing is armed), the
tab-mode row carries a calendar fallback (month ICS export now works
bare, and every event ships an at-time VALARM so imported calendars
actually alert), and the plan is recorded: push stays out unless
self-hosted infra is ever chosen. One new EN+AR string. New
`tests/prayerAlerts.test.js` (11 tests). Markers 5.2.59 → 5.2.60 plus
re-stamp.

## v5.2.59 — theming/a11y: contrast, transparency, reading comfort

Accessibility closes four gaps: OS `prefers-contrast` now hardens the
same borders and focus widths as the high-contrast setting (mirrored
rules, test-pinned together — no JS needed, answers live), OS
`prefers-reduced-transparency` resolves every frosted surface to
opaque tokens with blurs killed, and two new Settings toggles cover
dyslexia-friendly reading (legible stack, wider spacing — Arabic keeps
rendering via per-glyph fallback) and roomier long-form rhythm (WCAG
1.4.12 minima on reading surfaces). Two new EN+AR strings. New
`tests/a11yPrefs.test.js` (9 tests). Markers 5.2.58 → 5.2.59 plus
re-stamp.

## v5.2.58 — Mushaf parity: Hizb index + ayah-to-page links

The jump drawer gains a 60-entry Hizb index grouped by juz: exact
breaks are ayah typesetting with no shipped data (never invented), so
entries resolve by the established page-position rule and say so next
to the index. Search ayah hits grow a Mushaf page chip beside the
reader link (sibling anchors, resolved through the 6,236-entry map,
absent when unresolvable). Four new EN+AR strings from attested
vocabulary. New `tests/mushafHizb.test.js` (9 tests). Markers 5.2.57 →
5.2.58 plus re-stamp.

## v5.2.57 — cross-book hadith search

The grid searches all eight books at once now: a ranked index over
every loaded document (quranSearch honesty rules — AND terms, phrase
bonus, both languages — with the hadith fold pipeline both sides, no
alef elision), missing books loading in pairs behind an honest
"N of M books" scope line while the query stands. Results page at 10
with book labels and reader deep links; per-book substring search is
untouched. Grades stay absent by data reality (the scholarship
pipeline is separate work). Two new EN+AR strings from attested
vocabulary. New `tests/hadithSearch.test.js` (11 tests). Markers
5.2.56 → 5.2.57 plus re-stamp.

## v5.2.56 — roots browser: previews, glosses, pagination

Root families open up: occurrences whose surahs are already loaded
show ayah preview cards (text with the occurrence word marked,
per-word English gloss from the word data, translation behind the
reader's pref, jump on tap — zero surprise fetches, the rest stay ref
chips one tap away), ref chips cap at 12 per form behind a show-all
expander so 300-occurrence roots stay light, and the index paginates
past the old hard 60 with filter-preserving pages. Glosses are loaded
data only, never synthesized; mismatched tokenizations render unmarked
rather than mis-marked. Two new EN+AR strings from attested
vocabulary. New `tests/rootsBrowse.test.js` (12 tests). Markers
5.2.55 → 5.2.56 plus re-stamp.

## v5.2.55 — calendar recurrence: weekly to White Days

Notes repeat five more ways: weekly (start weekday), monthly
(month-day, short months skip — a 31st never fires a phantom 28th),
yearly (Feb 29 keeps leap years), Hijri-monthly (anchor Hijri day via
the tabular converter), and White Days (13/14/15 through isWhiteDay) —
all floored at startDate, all optionally end-capped through one shared
end-date input, all flowing through the existing reminder scheduler
untouched. The ui fallback mirror covers the Gregorian arms (it cannot
import domain by layer law — documented at the site). Four new EN+AR
strings from attested vocabulary; White Days reuses its label. New
`tests/calendarRecurrence.test.js` (12 tests). Markers 5.2.54 → 5.2.55 plus re-stamp.

## v5.2.54 — quick tiles editable + favorite-driven

The 8 hardcoded home tiles are a registry now: with no saved order
they sort by tap counts (stable ties keep the familiar layout), and
any move/hide in Settings writes an explicit order that wins — same
up/down/hide manager pattern as the home panels, reusing its strings.
Tile taps record visits; NOW-window suggestions survive; unknown ids
degrade to visible defaults. Zero new i18n keys. New
`tests/quickTiles.test.js` (18 tests). Markers 5.2.53 → 5.2.54 +
re-stamp.

## v5.2.53 — backups: auto-snapshot, file save-back, stale nudge

Manual JSON download/upload grows three companions: a rolling
on-device auto-snapshot (boot heartbeat banks a valid backup file to
localStorage for returning users past a 7-day interval, restorable
through the same import confirm; best-effort and total — quota or
failure never breaks startup), File System Access save-back (link a
file once, Export writes back to it instead of piling up downloads;
dead handles self-heal to the download path; non-Chromium keeps the
classic download), and a stale-export nudge in the Data panel
(returning users past 30 days or never get the export call-to-action
inline — the on-device snapshot explicitly never counts). Seven new
EN+AR strings from attested vocabulary. New `tests/backupAuto.test.js`
(19 tests). Markers 5.2.52 → 5.2.53 + re-stamp.

## v5.2.52 — onboarding wizard: six steps, permissions primed upfront

The 4-row getting-started checklist is a stepped wizard now (one step
at a time, Back/Next, position + done-count, dismiss intact):
geolocation priming (why + one-tap enable reusing the prayer handler,
manual entry beside it), notification priming (benefit copy, real
prompt from the button, honest blocked/granted states), prayer setup
(calculation method + Asr selects over the shared data-bind pipeline
with an explicit confirm), daily-goal setup (same), then the existing
install and first-reading steps. Setup confirms persist as seen-flags;
the wizard position is ephemeral (reloads resume at the first
incomplete step). Six new EN+AR strings from attested vocabulary; the
palette's settings rows were already deep-link consumers. Updated
`onboarding.test.js`, new `onboardingWizard.test.js` (13 tests).
Markers 5.2.51 → 5.2.52 + re-stamp.

## v5.2.51 — favorites bulk: sort, move, clear-all

The flat favorites list manages itself now: a sort control (recent /
A–Z / most-read — pure `sortFavorites`, locale titles for alpha,
all-time read counts with stable ties, `?sort=` via replaceGo so
paging never spams history and the search box preserves it), per-row
move-to-collection (single-destination picker, then a guarded
unfavorite completes the move; creating a collection mid-move moves
too), and a confirmed unfavorite-all (new `FAVORITE_CLEAR`). Six new
EN+AR strings from attested vocabulary. New `tests/favorites.test.js`
(15 tests). Markers 5.2.50 → 5.2.51 + re-stamp.

## v5.2.50 — collections manage: rename, reorder, share, bulk favorites

Collections grow past create/delete: rename (wires the long-dead
`COLLECTION_RENAME` path through the shared text prompt, prefilled),
per-item up/down reorder (new `COLLECTION_MOVE_ITEM`, edges no-op,
controls hide while filtering so invisible neighbors never move),
share-as-text (name + numbered titles via the locale choke point, Web
Share with clipboard fallback, honest toast when empty), and one-tap
bulk import of missing favorites (new deduped `COLLECTION_ADD_ITEMS`,
button shows only with news and counts them). Drive-by fix: restore
used to blank `{en,ar}` collection names to `''` (it only kept legacy
strings) — both shapes now survive, capped. Four new EN+AR strings
from attested vocabulary. New `tests/collections.test.js` (14 tests).
Markers 5.2.49 → 5.2.50 + re-stamp.

## v5.2.49 — journal edit-in-place + pagination

Duas and reflections both edit in place now: an edit control per row
opens a prefilled editor (`?edit=<id>` — no new state, Back exits it,
reloads never resurrect half-typed drafts), saving through new
`DUA_JOURNAL_EDIT` / `REFLECTION_EDIT` actions that rewrite text only
(creation order and timestamps untouched, entries never jump; empty
edits no-op with the existing empty-input toasts). The hard
`.slice(0, 50)` is gone — both tabs paginate at 10/page with a
prev/status/next pager that preserves tab + filter via `replaceGo`
(search-typing discipline: no history spam, URL stays deep-linkable,
hostile pages clamp). One new EN+AR string (`journal.pageStatus`,
mirroring the hadith pager); edit/save/cancel reuse existing keys.
New `tests/journalEdit.test.js` (15 tests). Markers 5.2.48 → 5.2.49 +
re-stamp.

## v5.2.48 — settings accordion persistence + section deep links

The open settings section survives reloads: it moved from session-only
module memory to a persisted `settings.settingsSection` slug (sanitized,
backed up, restored like any setting), so toggling a switch still
re-renders onto exactly the open section. `#/settings/<slug>` deep
links (all 12 slugs: language…data) open their section for the visit,
persist on navigation, and degrade to the pin/default on unknown slugs
— Back/forward and shared links land right. The palette's settings rows
now emit those deep links, which also repairs a latent key mismatch
(they read `titleKey` off entries that carry `title`, so non-empty
queries never matched and empty ones rendered "undefined"). Slug lists
in config + views are pinned equal by test. `counter-flow` accordion
tests updated to the stored mechanism; new
`tests/settingsSection.test.js` (11 tests). Markers 5.2.47 → 5.2.48 +
re-stamp.

## v5.2.47 — statistics CSV download + share

The Statistics screen's data leaves the app: the ⋯ menu gains Export
CSV (full-history daily grain — date, recitations, sessions, pages,
reading seconds — as a date-stamped download) and Share CSV (file
share where the platform allows, text share then clipboard otherwise —
the ayah-card fallback ladder). Empty history gets an honest toast
instead of a header-only file. The existing week-text share is
untouched. Deliberately no PNG: the bars and heatmap are DOM divs, and
re-drawing them on canvas would duplicate the charts to ship pixels —
the CSV carries the underlying data instead. Four new EN+AR strings
from attested UI vocabulary. New `tests/statsExport.test.js` (7
tests). Markers 5.2.46 → 5.2.47 + re-stamp.

## v5.2.46 — custom dhikr on the tasbih dial

The tasbih screen is no longer limited to its 6 presets: a "Custom
phrase" panel adds user-authored dhikr (free text + named goal, capped
at 500 chars / 50 phrases) as chips beside the presets, each driving
the same dial through the unchanged shared `increment()` on the generic
`'tasbih:'+id` counter key. Customs persist, restore, and back up like
the dua journal (new `tasbihCustom` slice + sanitize); deleting the
active custom falls back to the first preset instead of stranding the
dial. User text is stored verbatim and escaped at render (`dir="auto"`,
no language assumption — the app never translates or annotates it).
Five new EN+AR strings from existing UI vocabulary. New
`tests/tasbihCustom.test.js` (15 tests). Markers 5.2.45 → 5.2.46 +
re-stamp.

## v5.2.45 — honest streaks: no idle-today inflation, goal-gated, one freeze

`computeStreak` stops counting an idle today as active (the
`|| key === todayKey` inflation): empty history reads 0 (was 1), a run
ending yesterday reads its own length mid-day (was +1), and — like
`prayerStreak`/`readingStreak` — an idle today anchors the walk on
yesterday instead of breaking it. A streak day now meets the daily
dhikr goal (or carries Qur'an pages/reading seconds); mere entry
presence never counts, matching the review's presence≠activity
doctrine. One isolated miss per run is frozen (adds no length); a
second gap or two misses in a row ends it, both walks alike. The
reducer passes `settings.dailyGoal` in and computes from the post-write
history, so the persisted streak reflects the just-recorded tap instead
of lagging one dispatch behind. The v5.2.44 badge reuses the same
`isStreakDay` rule, so icon and engine agree on sub-goal days. Two
pinned expectations updated for the intended semantics (v4.3 current
4→3, v4.2 single-gap longest 1→2 frozen), new `tests/streak.test.js`
(20 tests). Markers 5.2.44 → 5.2.45 + re-stamp.

## v5.2.44 — app-icon badge: prayers left, streak at risk

The installed app's icon now carries a live badge via the Badging API
(`navigator.setAppBadge` / `clearAppBadge`, previously zero usage
repo-wide): remaining fard prayers count down 5 → 1 as the day's log
fills, a lone 1 flags a dhikr/Qur'an streak that dies at midnight once
the prayers are done, and the badge clears when everything is done or
no live streak needs protecting. Stale badges clear the moment the app
opens; the fresh count syncs after hydrate, on every state change
(change-deduped, so tasbih taps cost one integer compare), and on
return-to-visible. Silent no-op where the API is missing (Firefox,
desktop Safari, Node under test). New `js/services/appBadge.js` (pure
count + guarded sync, mediaSession-style) precached in APP_SHELL, 18
tests. Markers 5.2.43 → 5.2.44 + re-stamp.

## v5.2.43 — sleep timer for full-surah listening

The verse engine's fade-to-silence timer now covers the full-surah
player: same off → 15 → 30 → 45 → 60 ladder, 90-second linear fade,
pause (not stop) at zero so position is kept. Timer survives track
changes; player close clears it. Countdown chip on the player bar with
minute-granularity store sync; volume owned by the timer while armed
(no full-loud blips on track swaps). Markers 5.2.42 → 5.2.43 +
re-stamp.

## v5.2.42 — palette round 2: journal + settings providers

The overlay now searches device-local journal duas/reflections (rows
land on the filtered journal view) and settings sections (bilingual
title + hint match, rows open Settings). No new data paths — both read
what the views already render. Markers 5.2.41 → 5.2.42 + re-stamp.

## v5.2.41 — search the rest: settings, favorites, collections

Every remaining list view filters: settings sections (bilingual title +
hint match, non-matches hidden, matches auto-open), favorites and
collection cards (shared `filterEntries()`, match highlights via the
existing card path, honest empty states). Three debounced inputs join
the registry (tab/collection-id preserving). Markers 5.2.40 → 5.2.41 +
re-stamp.

## v5.2.40 — tafsir full-text search in the palette

The last unsearchable library opens up: the default bundled tafsir
edition (first bundled in catalog order) builds a 6,236-record index
lazily in 24-file chunks, ranked like Quran search, deep-linking to the
reader ayah. Remote editions are never bulk-fetched (their on-demand
rule stands). Palette gains the Tafsir group with edition refs; reader
cache doubles as index source. Markers 5.2.39 → 5.2.40 + re-stamp.

## v5.2.39 — nav search opens the palette

The main-menu Search item (rail + drawer, Home…Settings group) now
opens the command palette instead of jumping straight to the Search
view: one launcher for everything, consistent with the topbar magnifier
and Ctrl/⌘K. The full Search view is untouched and stays one pick away
(palette destination row + history rows). Per-item action overrides in
the nav renderer; opener shuts the drawer first. Markers 5.2.38 →
5.2.39 + re-stamp.

## v5.2.38 — match highlights everywhere + journal search + palette history

One shared `highlightMatch()` (literal-only `<mark>`, escape-first) now
runs in every result template: library cards, Quran rows, hadith cards,
reciter names, surah/root tiles, journal entries, and the palette. The
journal gains a debounced text filter (tab-preserving, both tabs,
generic empty state). Palette picks record their query into search
history, so history reflects searches that led somewhere. Markers
5.2.37 → 5.2.38 + re-stamp.

## v5.2.37 — command palette + unified search backends

Ctrl/⌘K (or the topbar magnifier) opens a Spotlight-style overlay over
everything: destinations, surahs by name/number in any script, Quran
verses, adhkar, reciters, hadith books, actions — grouped, ↑↓/Enter/Esc,
<mark> highlights, empty-query history. Underneath, all six searches now
share one normalizer (audio's weaker regex retired), the global index
gains virtues.ar + narrator/book/chapter/grading/notes, and the surah
list uses the same scored `searchSurahs()` as the palette. Markers
5.2.36 → 5.2.37 + re-stamp.

## v5.2.36 — one screen for every voice + translation-track badges

The Audio view now lists the 5 verse-by-verse voices alongside the 314
moshafs (streaming-only section, tap selects voice A through the global
setting path), closing the Settings-5 vs Audio-314 picker split from
both sides (Settings already linked here). The 10 recitation-plus-
translation mashups carry explicit `translation`/`translationAr` fields
(Saheeh/Pickthall/Muhsin Khan/Urdu) with badge + localized grid header
and search in both languages. Markers 5.2.35 → 5.2.36 + re-stamp.

## v5.2.35 — learned per-surah availability for moshaf servers

Translation/Taraweeh variants often lack surahs the catalog assumes
present. Availability is now learned, not probed: a 404 surfaces as
`missing` from `downloadSurah`, recorded per moshaf in
`services/moshafAvailability.js` (memory + localStorage). Download-all
skips known-missing and reports them (`audio.batchDoneSkipped`);
single downloads say `audio.surahUnavailable` without spending the
fetch; the grid disables missing cells (`.dl-cell--missing`); streaming
a known-missing surah goes straight to the CDN-voice fallback (offline
copies still win). Markers 5.2.34 → 5.2.35 + re-stamp.

## v5.2.34 — reciter unification: cross-engine audio fallbacks

The 314 moshaf servers only host per-surah files, so verse-by-verse can
never run on them — instead each engine now degrades onto the other.
Full-surah streaming retries once through the verse CDN's per-surah
files (`quranAudioSurahUrl`, default voice) with an honest
`audio.fallbackVoice` toast and lock-screen name; downloads never fall
back (a foreign voice under the moshaf's IDB key would poison offline).
A verse session dying on its first ayah (voice/CDN outage) auto-starts
the same surah full-surah with `audio.verseFallbackSurah`; mid-session
failures keep the plain toast. Error callbacks fire before teardown so
the fallback sees live state (pinned by test). Markers 5.2.33 → 5.2.34

- re-stamp.

## v5.2.33 — reciter reliability: voice allowlists, Arabic catalog, lock-screen names

Verse voices coerced to the 5-id CDN namespace in settings sanitizer and
engine (`start`/`setReciter`/`setReciterB`) — stale ids fall back to
`ar.alafasy` instead of 404ing per ayah. All 314 catalog rows now carry
Arabic names (38 `qa-*` backfilled) with a URL hygiene gate; riwaya
labels mapped to Arabic via `rewayaAr()` (19/19 catalog values, unmapped
omitted in AR). Lock-screen artist shows the voice display name, never
the raw id. New gates in `tests/audio.test.js`. Markers 5.2.32 → 5.2.33

- re-stamp.

## v5.2.32 — takeover-audit fixes: separation leaks, data flags, layer gates

Closes all 11 findings of the v5.2.31 takeover audit. Separation
contract finished at the uncovered renderers: quiz feedback
transliteration gated to EN, quiz choices strict-pick (no fallback),
locale-safe title fallback centralized in `contentTitleFor()` (card,
mini-card, category, editor), and the `The Qur'an` article prefix mapped
(A1–A4, A6). Hadith reader distinguishes unknown book ids from network
failures (B2, new `hadith.unknownBook` keys). Machine-readable `review`
flags in data + `reference_ar` support in schema/sanitizer/localeContent
(A5, B5; four al-Kubra citations corrected). Missing v5.2.31 notes added;
lockstep test now covers `docs/RELEASES.md` (B4). Gzip test no longer
statically imports `scripts/` (B6). Layer boundaries executable via
eslint + `backDepth`/notes-in caller params (L1). New
`tests/separation-renderers.test.js` (14). Markers 5.2.31 → 5.2.32 +
re-stamp.

## v5.2.31 — content & i18n audit: matn restoration + strict language separation

Fifteen corrupted Quranic matn restored verbatim from the bundled corpus
(`glm-quran-001…015` in `data/quranic.json` held Latin transliteration in
the `arabic` field; rebuilt from `data/quran/<surah>.json`, dua-portion
slices per the file's own convention — `004` ref corrected `14:39-40` →
`3:38, 14:40`, `001` ref narrowed `1:1-7` → `1:6-7`). `glm-quran-013`
rebuilt to its cited ref 23:97-98; its envy/evil-eye title still needs
scholar review (flagged in the audit doc). New single choke point
`js/domain/localeContent.js` (pure, unit-tested): transliteration and
translation never render in AR, virtues/sources read the active language
only, unmapped Latin sources omitted. Wired into five renderers
(`ui/card.js`, `views/focus.js`, `services/shareCard.js`,
`app/shared.js` clipboard, `views/hadithCard.js`) plus `pickStrict()` in
`core/utils.js`. Nine hard matn-integrity gates + six regression
baselines pinned in `tests/content-i18n-audit.test.js` (27 tests).
`node scripts/audit-content.mjs` exits 0. Markers 5.2.30 → 5.2.31 +
re-stamp. Full report: `docs/content-i18n-audit.md`.

## v5.2.30 — verse-of-the-day themes (B-4 buried-feature recovery)

The last buried item on the ledger. `domain/dailyAyah.js` (theme-keyword
pool narrowing, deleted as an F-005 orphan) is restored verbatim, and
the Home verse card grows a six-chip theme picker (Any, Mercy,
Patience, Gratitude, Guidance, Paradise) riding the generic
`set-setting` path — no new handler. Narrowing happens before the
deterministic seed pick, so a sparse theme falls back to the full pool
instead of blanking the card, and the v5.2.25 done-today fall-through
walks the narrowed pool so the card stays on-theme while skipping
finished items. New `dailyAyahTheme` setting (default `'any'`),
allowlisted in the sanitizer against an inline mirror of the domain
list — config never imports domain (layer rule), and the two lists are
pinned equal by test. Seven new EN+AR keys. Pinned by new
`tests/dailyAyah.test.js` (4: list parity, matching, determinism +
fallback, end-to-end render). Markers 5.2.29 → 5.2.30 + re-stamp.

## v5.2.29 — sadaqah editor (B-3) + plan sharing (B-5)

Two more buried features recovered. **Sadaqah:** the v3.19 "full
amount/note editor" follow-up is built — entries carry an optional
amount (positive cents, null otherwise; never summed across entries,
since gifts may mix currencies) alongside the note field the shape
always had but no UI ever wrote. The Home worship card gains a details
button opening an editor modal (amount + note form over the last 20
gifts with per-entry delete, rebuilt in place); new `SADAQAH_UPDATE`
reducer case and `sadaqah-entry` form, hostile-clamped at every edge.
**Plan sharing:** `domain/planExport.js` restored verbatim from the
F-005 deletion (pure `buildPlan`/`isPlanFile`/`sanitizePlan` — plan
keys only, never logs or history) with Settings → Data export/import
buttons, a confirm-then-`PLAN_IMPORT` file flow (non-destructive, so a
calm confirm instead of the backup's danger styling), dynamic imports
so the boot graph stays untouched, and its `sw.js` precache entry
restored. Pinned by 3 new `tests/worship.test.js` blocks and new
`tests/planExport.test.js` (5). Markers 5.2.28 → 5.2.29 + re-stamp.

## v5.2.28 — first-class reminder settings (B-2) + doc-drift corrections (D-1/D-8)

`jumuahReminder`, `dailyVerseNotification`, and `zakatFitrReminder`
were persisted and sanitized since v4.4 but never read and never shown —
the one-tap presets covered the same ground through generic reminders
and notes. All three now fire through `services/notifications.js` on
the existing 30s tick: Friday-gated Jumu'ah (Surah Al-Kahf copy),
any-morning daily verse (taps through to Home), and a once-per-year
Zakat al-Fitr ping on the morning of 28 Ramadan — silent
notifications with day-persisted dedup, no adhan audio (the generic
reminder path they parallel never plays sound either). Settings →
Notifications gains three toggles plus clock-time inputs for the two
daily ones (`toggle-jumuah-reminder` / `toggle-dailyverse-reminder` /
`toggle-zakatfitr-reminder` handlers, two new change-registry arms);
`tick`/`tickForTests` take an `appSettings` accessor plus an injectable
`now` seam, wired in `app/boot.js`. Ten new EN+AR keys. Pinned by new
`tests/reminder-settings.test.js` (4: Friday fire + dedup, Saturday /
disabled / garbage silence, verse fire + dedup, Fitr 28th-morning-only)
and the change-registry count 27 → 29. Docs: `APP-FLOW.md` route count
corrected to 33 routes / 34 rows, six stale `- [ ]` duplicates in
`AUDITS.md` annotated as superseded. Markers 5.2.27 → 5.2.28 + re-stamp.

## v5.2.27 — Ramadan planner UI (B-1 buried-feature recovery)

The store has persisted `taraweehLog` / `itikafLog` / `lastTenLog`
since v4.4 (actions, reducer, sanitizer, About-page copy) but no view
ever rendered them — the About screen advertised "taraweeh and
last-ten-nights logs" with no button anywhere. The Ramadan view now
renders a planner section in-season (same dot-grid idiom as the fasting
tracker, no new CSS): Taraweeh nights 1–30, I'tikaf days 1–30, and
last-ten-nights worship 21–30, each with a kept/total badge; elapsed
days backfill, future days stay disabled. New `ramadan-planner-toggle`
handler (dataset-clamped at the edge like the fasting toggle) drives
the pre-existing `RAMADAN_PLANNER_TOGGLE` action, whose reducer now
validates slice/key/day instead of writing blindly (hostile inputs
no-op, toggle-off deletes the key rather than storing false). Nine new
EN+AR keys (`ramadan.planner*`, `taraweeh*`, `itikaf*`, `lastTen*`).
Pinned by 4 new `tests/ramadan.test.js` blocks (sanitizer, counts,
reducer validation, 70-dot render). Markers 5.2.26 → 5.2.27 + re-stamp.

## v5.2.26 — hadith of the day: real spread + shuffle button

The card felt frozen for two compounding reasons: the pool is only
two small books, and the pick walked `seed % length` with a seed that
grows by exactly 1 per day — consecutive days marched lockstep. The
daily draw now goes through mulberry32 (new pure PRNG in
services/hadith.js): scattered across the pool, still identical all
day, still offline, still unit-tested — yes, we had heard of PRNGs,
the old walk was deliberate determinism, this keeps the determinism
with better spread. Plus a refresh button on the card
(`hadith-daily-shuffle`) that jumps to a different loaded hadith
(bundled now, downloaded Sahihs once opened — never a fetch);
session-only, so reloads return to the daily pick. Pinned by new
hadith.test.js blocks (PRNG determinism/range, 14-day scatter,
shuffle exclusion). Re-stamp 233.

## v5.2.25 — counter standards: session vs lifetime, daily completion, feed dedup

The reported "6 / 1" and instant-vanish behavior reproduced live: the
old pill rendered lifetime cycles as the first number (a completed
target-1 card showed cycles/target, and completions flashed
"1 / 3"), so the fix separates the two numbers everywhere. The pill
(and focus counter) now show ONLY live session progress; lifetime
rides its own `✓ N×` badge with the translated tooltip. Reloads
restore item counts to 0/target while cycles + completion day survive
— free tasbih-dial keys (`tasbih:*`) keep their live count for the
dial's reload gate. Completions stamp `lastCompletedDay`, which
drives "done today" (never lifetime cycles): the Home verse falls
through to the next fresh pick when done, verse/recent/favorites
never repeat an item down one screen, and category headers gain a
"done today" progress line (achieved styling at 100%). Dismissal
still fires exactly at count == target with the exit animation.
Pinned by `tests/counter-rules.test.js` (7); the old conflated-pill
tests were updated to the new contract deliberately. Re-stamp 233.

## v5.2.24 — accordion memory, card-header wrap, counter exit, focus polish

Five follow-ups, all verified on pixels in headless Chromium (390px,
zero console errors). (1) Settings accordion: toggling a switch
re-rendered the view and collapsed the section (native details state
is DOM state) — the open section id now lives view-local in
views/settings.js, so re-renders re-open exactly it; a capture-phase
toggle listener in app/events.js pins opens and enforces
single-expansion (verified live: switch toggle keeps Content open,
opening Appearance collapses it). (2) Home Reflections header: the
long category chip overflowed under the action buttons (shot with the
heart painted over "…the Righteous") — `.card__top` now wraps so
actions take their own row, chips truncate as last defense (re-shot
clean). (3) Responsive contract: footer/jump rows wrap, text
containers move to relative units (icon/touch-target/art px kept
deliberately), documented as the going rule in CSS. (4) Counter flow:
completing a target plays a fade/slide exit (`.card--exiting`) then
vanishes the card session-locally via new domain/completedCards.js —
counters and statistics untouched, reload restores resting ✓ state;
Focus keeps its auto-advance instead. (5) Focus rework: the grade chip
collided with the Arabic's diacritics (shot) — content is now a
gapped centered column; position becomes a "1 / 29" pill; counter
grows to 72px with larger numerals; item changes slide directionally
(RTL-mirrored, reduced-motion safe), stamped only on item change so
count taps never replay. Pinned by new `tests/counter-flow.test.js`
(7). Re-stamp 232.

## v5.2.23 — fullscreen session unity, compact player, TOC removal, offline grid

Follow-up wave, verified against the live app in headless Chromium
(zero console errors throughout). (a) The reported fullscreen
"crash" does not reproduce — entering/exiting fullscreen and turning
pages mid-recitation throw nothing and the engine session survives —
but the probe confirmed the real defect underneath: turning the page
away from the recited surah left audio playing with NO controls (the
player bar is CSS-hidden in fullscreen and the glass console vanished
with the surah). The console + position counter now ride the whole
session (`fsRecitationState` in views/mushafReader.js, unit-tested);
only the main play button still reads the visible page. (b) The
recitation bar measured 172px tall on a 390px phone — now a compact
status head (pause + dismiss always visible) over one
horizontally-scrollable chip strip, 114px, same 13 actions, no new
contracts. (c) Settings TOC jump chips removed (markup, handler, CSS,
both `settings.toc` keys) — redundant over the accordion. (d) The
Offline rows were still crushing titles to ~5 characters between the
status badge and the button (caught on a real screenshot, not by
reading CSS): rows are a two-line grid now — full title line, status

- action line — verified clean on pixels, as are the Azkar card
  headers in English and RTL Arabic. Pinned by extended
  `tests/gestures.test.js` (12). Re-stamp 231.

## v5.2.22 — bug-report wave: RTL gestures, accordion settings, overlap guards, player dismiss

Seven user-reported issues, one release. Swipe direction was audited
and pinned (the Mushaf swipe already followed RTL book order —
right-to-left is next, left-to-right is previous, in every UI
language — and `tests/gestures.test.js` now locks it); the real
gesture bug was conflict: swipes starting on the player bar, consoles,
or any button used to turn the page underneath and steal taps. New
pure `js/domain/gestures.js` (`mushafSwipeTurn`, `isSwipeGuardTarget`,
`isPlayerDismissSwipe`) wired into `app/events.js`. Settings is a
native `<details>` accordion (first panel open, TOC opens its target
before jumping — zero JS, keyboard-operable). Azkar/offline/global
overlap pass: card actions wrap with breathing room, offline titles
truncate against their status badges (rows wrap on narrow screens),
mini-card titles truncate, recite console wraps, plus a documented
overlap-guard rule in CSS. The recitation mini-player gains an
explicit dismiss X on the existing recite-stop path (stop + clear
metadata + unmount) and swipe-down-to-dismiss via
`data-player-dismiss`. Pinned by `tests/gestures.test.js` (10).
Re-stamp 231.

## v5.2.21 — permanent browser specs (audit debt)

The audits demanded kept-in-tree e2e and got temporary probes
instead — four of them across v5.2.15–5.2.20. All four are permanent
specs now (lazy-views, lazy-sheets, longpress, typing), plus the
missing Esc-layer-order spec the unit suite cannot cover: modal over
immersive reading takes two presses, one layer each (APP-FLOW I2),
and the mobile drawer closes without leaving its route. Suite grows
3 → 9 specs, all green first run. No app-code change in this release
— version bump + re-stamp only, per the markers-in-lockstep rule.

## v5.2.20 — F-015 first cut (safe slices)

Three duplications converged without touching tested contracts: the
modal trap and the drawer containment share `cycleTabFocus` (lists stay
with the callers, cycling lives once, DOM-free and unit-tested); the
two SW offline stubs are one `offlineStub()` builder (wire-identical,
v4.3 gate now asserts shape-once + uses-twice); the three
search-as-you-type navigations are one factory over their rt timer
fields (delays, views, focus restore identical — stateSub invalidation
untouched). Deliberately left: hadith/zakat/trigger debounces
(documented different shapes), Esc ownership (tested order), the
SW↔app stub split (separate scopes). Pinned by
`tests/focus-cycle.test.js` (6) + a temporary typing probe (all three
boxes navigate and keep focus; removed after the run).

## v5.2.19 — honest lazy sheets (v5.2.18 follow-up)

Self-review of the lazy wave found its own gap: fire-and-forget
`import().then(openModal)` chains (forms, the long-press quick sheet)
had no rejection path — a failed chunk was an unhandled rejection and
the tap silently died. New shared `ui/modal.js#openLazyModal`: chunk
failures toast instead of stranding the tap, and an optional viewGuard
drops timer-deferred sheets that outlived their view (the 550ms
long-press vs the v4.2 search-debounce lesson). Converted all four
sites (the pre-existing viewSheets chain included). Pinned by
`tests/lazy-modal.test.js` (4: stale guard, rejected chunk, sync
throw, empty content — all resolve false, never throw, DOM-optional).

## v5.2.18 — heavy views on demand (F-013 core)

The Mushaf, the classic reader, and the hadith browser load on first
visit instead of before first paint (12/12 lazy views out of the boot
graph: 184 → 179 static modules). Their last static app-layer edges
went dynamic with them: Mushaf modal builders (forms, lazyData,
handlers/quran, handlers/system, handlers/zakat) and the long-press
quick sheet (events.js) — async handlers surface chunk failures
through the existing rejection boundary. Two Home cards were
mis-homed: `hifzReviewCardHTML` moved verbatim into views/home.js and
the hadith cards into the new light leaf views/hadithCard.js (core/ui
only, shared by Home at boot and the browser on demand). Pinned by the
extended `tests/startup-budget.test.js` (static cap 22, whole-tree
zero-static rule for all lazy views). Precache unchanged in spirit
(+hadithCard.js); offline identical.

## v5.2.17 — reader window promoted to the store (B12)

The classic reader's window memory was the last module-scoped view
state (render mutated it while rendering). It is an ephemeral
`state.readerWindow` slice now: pure transition math in
`js/domain/readerWindow.js`, validated `READER_WINDOW_SET` /
`READER_WINDOW_EXPAND` reducer cases, derive-then-render in
`app/stateSub.js` (dispatch only on change — quiet ticks cost a few
integer comparisons), and a pure read in `views/quran.js`.
`_resetReaderWindowForTests` is deleted; tests drive the store.
Fixed en route: the sanitizer preserves a null ay param (`Number(null)`
is 0 — a 0-vs-null latch mismatch would have derive-dispatched
forever). Pinned by `tests/reader-window.test.js` (4: no latch, fixed
point, hostile reducer inputs, bounded reads) plus ported v4.2/v4.3
windowing cases.

## v5.2.16 — neutral reading tokens (F-013 prerequisite)

The two one-shot Mushaf animation tokens (flip direction, fullscreen
transition) move from `views/mushafReader.js` module state to the
neutral `js/ui/readingTokens.js` both layers may import. Five app-layer
setters (events ×2, fullscreen, recitationFollow, handlers/quran) no
longer import the whole book — the exact edge blocking lazy-loading
the heaviest view. The view re-exports the setters for compat and
consumes through consume-once readers; behavior is byte-identical.
Pinned by `tests/view-boundary.test.js` (3: single ownership, no
app→view token imports, consume-once semantics). Still module-scoped
by design: the classic reader's `readerWindow` (needs its own store
wave) — see ARCHITECTURE's known-compromise note.

## v5.2.15 — lazy leaf views (F-013 first cut)

Nine renderer-only leaf views (quiz, offline, about, ambient, garden,
mutashabihat, journal, kids, certificate — ~1.3k lines) load via dynamic
`import()` on first visit instead of before first paint. Skeleton while
loading, error + Retry through the existing `view-<name>` loadErrors tier
(no new data-actions). APP_SHELL entries unchanged, so offline is
identical; the F-005 reachability gate follows dynamic specifiers.
Pinned by `tests/startup-budget.test.js` (4: static-import cap,
dynamic loaders, precache guarantee, no app-layer re-coupling). Editor
stays static (handlers import its builders); heavy views (mushaf, quran,
hadith) stay static until their transients move to a neutral module.

## v5.2.14 — hostile-audit wave (report 2026-09-09)

External audit, independently verified finding-by-finding; every fix
lands with a regression test that fails on the old code.

1. **Pause race (P1, F-001).** `pause()` during a resolving track or a
   pending `play()` was overridden or misreported as failure. Play
   intent is declared before the first await and honored at every
   checkpoint — the pause wins, silently. `tests/player-pause.test.js`.
2. **Fetch discipline (P2, F-004).** New `core/fetch.js` kernel
   primitive (layer-honest: services never import app/*); the custom
   adhan probe, surah downloads (120s large-file budget), and reciter
   catalog ride it. Static gate: raw `fetch(` exists only there.
3. **Dead code (P2, F-005).** Removed the unread `dailyAyahTheme`
   setting, orphan `dailyAyah.js`/`planExport.js`, and their precache
   entries. Precache-hygiene gate: every shipped JS module is
   reachable from `js/app.js`.
4. **RTL (P2, F-002/F-006).** 21 unmirrored directional icons fixed
   (home CTAs, back links, month shifters, focus pager); book-order,
   media-transport, and CSS-mirrored sites pinned as explicit
   exemptions. `tests/rtl-mirror.test.js` (proven to bite on revert).
5. **P3s.** Cross-tab adhan dedup (storage-event invalidation +
   merge-on-write); favicon precached; tafsir h2→h3; audio title and
   This-Week casing unified; Scheherazade TTF→woff2 (786→208KB).
   Accepted with rationale: 32px player chips (40px effective via
   hit-expansion; enlarging risks neighbor overlap), fullscreen edge
   zones (labeled controls + arrow keys exist), existing-user Home
   density (stored settings win by design).
6. **Docs honesty (F-003).** Count-free badge; no all-green claims;
   `tests/docs-honesty.test.js` pins both.

## v5.2.13 — compressed downloads option

New storage mode in the Offline library: fetch data JSON as sibling
`.json.gz` (built at packaging by `npm run compress-data`) and cache
the small bytes — ~150 MB becomes ~27 MB on disk and wire, at gunzip
CPU per file open. Transparent with plain fallback (404-only, so hosts
without `.gz` and genuine failures behave exactly as before), shared by
`fetchJSON` and hadith bulk fetches, SW route extended, toggle wipes
the old encoding + resets measured rows. Pinned by
`tests/offline-gzip.test.js` (10, incl. a live dumb-server proof).

## v5.2.12 — offline library: one-tap full-text downloads

New dedicated **Offline library** view (nav drawer → Tools, Settings →
data section): one big button warms the service worker cache for every
on-demand text corpus (~150 MB, ~2,000 files across Quran text,
translations, Mushaf pages, 8 hadith books, bundled tafsir, word-study
data), with per-group status rows, a live progress bar, stop/resume,
storage meter, quota and offline preflights, and a pointer to
per-reciter audio downloads (unchanged, in Audio). Bodies are fetched
and discarded — state is never loaded — with a 3-wide pool, throttled
progress, and per-group completion persisted to settings. Pinned by
`tests/offline-library.test.js` + the e2e smoke walk.

## v5.2.11 — tajweed correctness: word taps, rules, palette

1. **Word-tap pop-ups (P0).** Mushaf pages, classic docs, and grammar
   records tokenized differently in 2,722 ayahs, so a tap answered the
   adjacent word. `data-i` is now canonical (ornaments never consume an
   index) across render, popup, and grammar, with a content-anchored
   fallback for the 6 true spelling-split ayahs. Verified on 100:5–9.
2. **Engine coverage.** Variant tanween (0656/0657/065E), small-high
   marks (yeh/noon/madda/iqlab), inert waqf/saktah signs; madd
   as-silah sughra on bare small waw/yeh; lam shamsiyyah after prefix
   particles; madd lazim via following shaddah/jazm ( الضَّآلِّينَ was
   miscolored badal). Silent-alif spellings excluded from lazim.
3. **Standard madd reds.** Cumin → orange-red → blood → dark red per
   the Dar Al-Maarifah chart (AA-verified both themes; dark uses a
   documented heat ramp), replacing the pink scale. Legend follows
   automatically.

## v5.2.10 — change/input registries (Blueprint D) + word-study refinements

1. **Declarative change/input (Blueprint D).** The ~40-arm
   `if/else` chains in `app/events.js` are now feature-owned
   `{ sel, run }` registries (27 change + 10 input arms across
   audio/content/system/worship/location/items/quran/navigation/zakat),
   dispatched first-match-wins through the same rejection boundary as
   click handlers — an async throw inside an arm can no longer escape
   as an unhandled rejection. File-import inputs stay app-wide in
   `events.js`, now boundary-guarded too. Pinned by
   `tests/event-registries.test.js` (7: completeness, shape,
   uniqueness, first-match order, round-trips, rejection boundary).
2. **Word-study refinements.** The tapped surface anchors popup
   resolution for spelling-split ayahs (`openWordStudy` carries a
   capped surface string); tafsir-tab call sites finish migrating to
   the `mushafSession` dispatch; tajweed gains canonical-token
   helpers for glued/split spellings.

## v5.2.9 — session transients in the store (§6.2 shadow layer)

The last multi-owner module state moves into `state.mushafSession`
(bookmark folder filter, study tafsir tab): sanitized reducer patch,
ephemeral (never persisted/restored), surviving in-app navigation like
the module vars did. All setters deleted; seven call sites dispatch.
The one-shot flip/fullscreen animation tokens stay module-scoped by
design (single writer→single render; store promotion would cost double
renders for zero probe value — see the ARCHITECTURE compromise note).
Pinned by `tests/mushaf-session.test.js` (defaults, ephemerality,
sanitize + no-op identity, view filtering, B12 no-write-back).

## v5.2.8 — capped Home for fresh installs (UX-1)

Fresh installs open on hero + prayer strip + quick actions + at most
five content panels (Ramadan banner when in season, continue-reading,
daily progress, verse and hadith of the day) instead of all eleven —
the getting-started steps and nudge already cover first-run guidance.
Everything else is one tap away in Settings (existing per-panel
toggles, now the opt-in path). Stored settings always win, so existing
users keep exactly the Home they already arranged. Pinned by new
`homePanels.test.js` cases (default set, fresh initial state, stored
hides verbatim).

## v5.2.7 — one audio session, touch honesty (UX-7, UX-8)

1. **One session (UX-7).** New `selectors.audioSession`: verse wins
   when active, so a surah tile can never claim "paused" while the
   other engine sounds. Tiles render the session glyph with
   engine-named labels ("Pause/Resume recitation" vs "Play/Pause"),
   and a tile tap owns its surah (verse pause/resume in place,
   player toggle, or fresh start) — no more guessing which engine
   wakes.
2. **Touch affordances (UX-8).** Polar-fallback times link to the
   footnote via `aria-describedby`; the console's icon-only buttons
   (ayah prev/next, follow, pause) carry short labels shown at
   ≥900px, phones unchanged.

## v5.2.6 — mushafReader decomposition (Blueprint E step 2)

`views/mushafReader.js` 1058 → 715 lines: bookmarks + folders move to
`views/mushafBookmarks.js`, the Khatma tracker + plan form to
`views/khatma.js`, the ayah-study modal to `views/ayahStudy.js — each
move render-verified byte-identical against the original before
deletion. `mushafReader.js`re-exports them (facade), so every importer
and test keeps working untouched. Also in this release: the stale
folder filter corrects read-only at render (B12 — no more mid-render
mutation), and`mushaf-toggle-bookmark`/`practice-this-ayah`clamp
dataset values at the handler edge (B11). Pinned by`tests/mushaf-structure.test.js` (anti-regrowth: size cap, import
allowlist, no back-edges, facade resolution).

## v5.2.5 — one recitation console (Blueprint E step 1, UX-5)

The fullscreen Mushaf bar, the immersive reader bar, and the player bar
rendered the same 13 recitation controls from three copy-pasted builders
that had already drifted (the player bar's ayah prev/next pointed the
LTR way). New `js/ui/recitationConsole.js` (snapshot + chips + echo
banner, precached) serves all three hosts with per-host classes and no
visual change; `reciterShortLabel` moves there too, ending the
view→view imports from `playerBar.js`. Ayah prev/next now follow mushaf
order on every host. Pinned by `tests/recitation-console.test.js`.

## v5.2.4 — declarative change/input wiring (Blueprint D)

The ~250-line `if/else` change/input chains in `app/events.js` are now
two feature-owned registries (`changeRegistry` 27 entries,
`inputRegistry` 10) with the same rejection boundary as click
handlers — an async throw inside an arm can no longer escape as an
unhandled rejection, and each arm is unit-testable as a `{ sel, run }`
pair (`tests/event-registries.test.js`). `events.js` shrinks 966 → 778
lines and keeps no feature knowledge; the two app-wide file inputs stay
at the dispatcher. Zero behavior change by construction (first match
wins, same order as the chains).

## v5.2.3 — service-worker, scheduler, and chrome-honesty fixes

1. **SWR recency (P2, B6).** The data cache's recency bump ran
   concurrently with network revalidation and could overwrite fresh
   bytes with the stale copy. Recency is now bookkept after
   revalidation settles.
2. **Ayah-study latch (P3, B9).** The study modal fetched quran-meta
   past the shared single-flight latch (duplicate fetch, silent empty
   modal on failure). One shared promise in `app/lazyData.js`; late
   joiners wait, failures toast.
3. **Trigger ports (P3, B10).** Every trigger arm leaked a
   MessageChannel with a live multi-fire handler. First reply wins,
   then the port closes; orphans reaped by timeout.
4. **UX honesty.** The "Recently read" panel is named what Settings
   calls it (the duplicate "Continue Reading" is gone); Home
   quick-actions use the corrected prayer-rug/compass pairing; all
   chrome chevrons mirror by UI language; the calendar sheet's dead
   self-link scrolls to the fasting panel; the Home H1 is the app
   name, not the tagline.

## v5.2.2 — the hostile-audit hotfix release

An independent hostile audit (1 P1 + 7 P2 + 5 P3, all verified
line-by-line against the v5.1.0 tree) found the defect class the green
suite is structurally blind to: concurrency races and cross-module
lifecycle clobbering. Every finding below ships with a regression test
that fails on the old code. Also closes the version-drift the audit
exposed: the v5.2.0/v5.2.1 work sat in the tree at markers 5.1.0, so
installed service-worker clients never received it — markers are now
5.2.2 everywhere and the worker bytes change, forcing the update.

1. **Player race (P1).** Rapid double-taps interleaved two `play()`
   calls at the IndexedDB await: ghost "playback failed" toasts while
   the other track played, a blob-URL leak per tap, and late `src`
   swaps to the older track. A monotonic sequence token now guards
   every async boundary; losers unwind silently.
2. **Catalog + fetch (P2).** `loadCatalog()` returned null mid-flight
   (cold first tap always "failed"); `fetchJSON` had no timeout, so a
   hung socket pinned skeletons forever with no Retry. The catalog
   caches its promise; every fetch carries a 15s timeout into the
   existing loadErrors machinery.
3. **Ramadan re-adhan (P2).** Suhoor/iftar used in-memory-only dedup
   while the prayer block used the persisted day-dedup — a reload in
   the window fired a second full-volume adhan. Now mirrors prayer.
4. **IndexedDB boundary (P2).** `openDB()` could hang forever on a
   blocked upgrade and memoized one transient failure permanently.
   New `core/idb/openDB.js` boundary (blocked/failure settle to null
   - retry, versionchange close + evict, abort-aware transactions);
     `core/storage.js` delegates to it.
5. **Verse-failure toasts (P2).** One callback slot shared by the
   toast wiring and the verse engine meant the first verse session
   killed single-ayah failure toasts for the rest of the session.
   Listener sets + unregister-on-stop; one toast per failure, never
   two, never zero.
6. **SW hygiene (P3).** Dead `cached || Response.error()` fallback
   removed; `core/idb/openDB.js` added to the precache manifest.

## v5.2.1 — player audit + fixes (shipped in-tree, unmarked)

Per `docs/AUDITS.md`: two real player defects found and fixed,
re-verified live. Suite 845/845 green at the time. Never versioned —
absorbed into the 5.2.2 marker bump above.

## v5.2.0 — feature audit + implementations (shipped in-tree, unmarked)

Per `docs/AUDITS.md`: echo mode, ambient display, language plumbing.
Never versioned — absorbed into the 5.2.2 marker bump above.

## v5.1.0 — the "it finally reads right" release

The answer to the v5.0.0 field review: two hard bugs that made the app
feel untested (both found by live browser measurement, both
root-caused to CSS rule conflicts), the topbar rebuilt to the exact
spec asked for across five prompts, and the focus counter shrunk from
a third of the screen to one slim bar. 813 tests green, eslint 0/0,
prettier clean; verified live on desktop 1440px and mobile 390px with
real scrolling.

1. **Focus mode scrolls again (THE bug).** The v5.0.0 ripple rule set
   `overflow: hidden` on the reading stage, silently overriding its
   `overflow-y: auto` — scrollHeight still reported the full text, so
   it LOOKED scrollable while the person saw one clipped line. The
   stage is now a scroll container again, with `overscroll-behavior:
contain`; the ripple anchors but never clips a scrollable surface.
2. **Focus counter: 180px dial → one 76px bar.** Reset, prev/next, a
   64px progress counter ("1 ✓ / 1"), and the card menu in a single
   footer row. The reading stage reclaims ~170px on phones
   (493px → 661px of text on a 390×844 viewport).
3. **Topbar order, exactly as specified.** Hamburger at the far
   start, the brand immediately beside it (never centered — the
   desktop inner row no longer caps to the centered content
   measure), search + theme at the far end, Back at the very end.
   Mirrors correctly in RTL.
4. **Collapsed rail icons: full size, finally.** The
   `@media (orientation: landscape)` safe-area rule matched every
   DESKTOP viewport (they're all landscape), silently padding the
   76px rail 12px per side; with the scrollbar the content box fell
   under 24px and `svg { max-width: 100% }` squeezed the icons to
   16-19px. The rule is now scoped to <960px, the rail is 84px, and
   nav icons carry an explicit 24×24 floor — same size collapsed or
   expanded, verified by measurement.
5. **Manage is a menu action, not screen furniture.** The persistent
   Manage button + hint bar is gone from reading mode; Manage lives
   in the "⋯" menu (where it already was), and the full toolbar —
   with a primary Done — appears only while you're actually editing.
   Applies to Library banners and Azkar sections.
6. **Ramadan's dead-looking toggles fixed.** The suhoor/iftar rows
   in the "⋯" sheet dispatched correctly but never re-rendered the
   sheet, so the switch never moved — the control looked broken.
   Sheet toggles (and the Schedules manager's) now rebuild in place.
   Outside Ramadan the countdown math is verified live (next Ramadan
   8 Feb 2027, Eid al-Fitr 10 Mar 2027) and every sheet link and
   dua link resolves.
7. **Prayer page reorganized.** One story in labeled blocks: the
   next-prayer hero, a "Today's prayer times" panel framing the six
   rows with the date, the log panel, and a "Prayer tools" tile grid
   (Sunnah, Qada', Adhan, Calculation, Places, Qibla) below the
   content. Desktop drops the half-empty two-column grid for one
   centered column.
8. **The modern-app polish pass (vanilla, not Next.js).** Two-layer
   elevation shadows, deeper frosted-glass topbar, molded primary
   buttons (darkening gradient only — white text keeps its audited
   4.5:1), title tracking, designed thin scrollbars, icon-button
   press states. The paper Mushaf is untouched and re-verified.

## v5.0.0 — the content-authority release

The answer to "why can't I edit ANY of it, and why did features
disappear in redesigns?" One principle applied at every level: **the
bundled book never changes; YOUR changes layer on top — and every level
carries a Restore.** 813 tests green, eslint 0/0, prettier clean.

1. **Four-level content authority.** Cards: full field editing (Arabic,
   transliteration, translation, reference, grade, repetitions, virtues,
   tags, notes) on ANY card — builtin included — plus reorder, hide,
   TRUE delete (not just hide), duplicate, and per-card Restore.
   Sections: rename/describe/icon/color, reorder, add and delete cards,
   Restore the whole section. Banners: rename, reorder sections, add
   sections to ANY library, hide/true-delete the banner, Restore.
   Tab: "Restore ALL content to defaults" from the Library menu and
   Settings. Everything lives in the contentPrefs lens
   (`domain/contentLens.js`), applied at the data-flow choke point so
   every surface (search, home, mood, focus) sees the same corpus.
2. **Scheduling at every level.** Any section, banner, or hadith book can
   carry a daily reminder; tapping the notification deep-links back to
   it. "Also add to the Hijri calendar" writes a recurring calendar note
   with the same reminder. A Schedules manager (Library menu, Settings)
   lists, toggles, and removes them all.
3. **Field visibility.** The Card-fields sheet (per banner) and the
   Settings defaults choose which JSON fields every card renders —
   "Arabic only, no clutter" is two taps. Banner toggles cascade down;
   absent toggles inherit the global defaults.
4. **The counter reads like a human counts.** "done / target ✓" — after
   finishing a target-1 dhikr the pill shows "1 / 1 ✓" (the completed
   count FIRST — never the old "0 / 1 ✓ 1"). Same contract in Focus mode.
5. **Counting feedback trio.** Every count tap: vibration (where
   supported), the soft tick sound, and a radial ripple bloom at the tap
   point — each toggleable, dead under prefers-reduced-motion.
6. **Ahadeeth get the azkar treatment.** Book-level reorder / hide /
   true-delete / restore, per-hadith hide with recovery, the Arabic-text
   display toggle, and per-book daily-reading schedules.
7. **Ayah-range recitation.** The reader's Range picker plays any
   "from ayah X to ayah Y" span; the session (and the follow-along)
   ends at the range's last ayah. Single-ayah play and full-surah
   recitation stay as they were.
8. **Settings, redesigned** — iconed sections with intent: Counting
   feedback, Card fields, Schedules, and the content restore live
   beside the familiar appearance/content/data panels.
9. **About, rewritten for humans** — what this is, what you can do,
   privacy, sources, offline-forever — no machine-facing sections.
10. **Nav icons that mean what they say** — Prayer carries the
    prayer-rug, Qibla the compass (the old pairing read backwards).

---

## v4.6.0 — the every-tab-owns-a-menu release

The hostile-UX-review answer to "this app is a slop factory." One idea
applied everywhere — every tab now owns a small "⋯" options sheet (the
same pattern the Mushaf's More sheet already used), pages got focused,
and the mushaf word-tap bug the review caught is fixed at the root.
812 tests green, eslint 0/0, prettier clean.

1. **Tapping a word in the Mushaf now answers tajweed — always.** The
   word-study panel's tajweed section silently never rendered in the
   mushaf (it reads the classic reader's surah docs, which the mushaf
   never loads): the review's "why don't I get the tajweed words?"
   Words are tappable with or without grammar data; the panel falls
   back to the colorized word + its rules; the surah text is fetched
   on demand.
2. **Tajweed rules & colors are user-settable** — every rule of the
   standard chart toggles on/off (all on by default), each family's
   color picks from a curated swatch row, applied as `--tw-*` custom
   properties at boot + on change, with a live sample line and a
   reset-to-standard button. Strictly sanitized on restore (rule ids,
   family ids, 6-digit hex only).
3. **Every tab owns a "⋯" menu** — Library, Azkar sections, Ahadeeth
   (grid + book), Prayer, Qibla, Ramadan, Calendar, Checklist, Tasbih,
   Zakat, Statistics, Garden: one `viewSheet` builder, one handler
   module (`viewMenus`), grouped rows that dispatch existing handlers.
   The Editor tab is GONE from navigation (folded into the Library
   menu; the route survives for deep links).
4. **Prayer is one calm page** — next-prayer hero with place, the
   times list, and the compact log. Sunnah tracker, qada' backlog,
   traveler mode, adhan & alerts, calculation settings and saved
   places moved into the menu as modals (same handlers, same data).
5. **Azkar Manage, redesigned** — the raw number input and floating
   icon buttons became joined pill segments: reorder (up/down), a
   real −/+ count stepper (still directly editable), circular
   hide/edit/duplicate/delete actions, honest copy ("Adjust this
   section in place — no separate editor screen needed." is gone).
6. **The Garden is alive** — layered organic SVG plants (gradient
   foliage, stems, berries, grass, drifting pollen motes), a gentle
   sway on every stem (desynchronized per layer, allow-listed in the
   motion contract, dead under prefers-reduced-motion), and a soft
   radial-glow hero.
7. **Ahadeeth get the azkar treatment** — every hadith card now
   carries copy / share / listen; book pages and the grid have their
   own menus (translations, reload, sources, copy book link).
8. **Chrome polish** — drawer rows at 56px with 24px icons and an
   iOS-style grab handle; topbar buttons on one 44px centerline; the
   home "Install the app" line no longer breaks one-word-per-line; the
   location-setup card is one row instead of a stacked chevron. New
   `checklist-reset-day`, `content-target-step` actions and the
   `CHECKLIST_DAY_RESET` reducer case.

---

## v4.5.2 — the review-driven repair release

The honest answer to a hard user review ("why are features always being
forgotten?"). Every complaint traced to a root cause, every fix gated by
tests, 812 green (41 new v4.5.2 tests), eslint 0/0, prettier clean.

1. **The azkar section names are back** — `data/adhkar.json`'s seven
   categories shipped nameless from the start (the normalizer silently
   filled empty strings), so the Library tiles and the category header
   rendered blank: "you deleted the names of sections". Names,
   descriptions, icons and colors restored (أذكار الصباح / Morning
   Adhkar…), a data gate now fails the build for any nameless category
   in any library, and `categoryDisplayName()` degrades to a prettified
   id so a section tile can never render nameless again.
2. **The desktop sidebar collapse actually collapses** — the renderer
   wrote `data-nav-collapsed="1"` while every layout.css selector
   matches `"true"`: the hamburger flipped an attribute and nothing
   moved (the "you destroyed it" report). Values now match the CSS
   contract; 240px rail ↔ 76px icon rail, labels fade, margins retract.
3. **The focus counter is truly concentric** — the ring SVG carried
   120×120 attributes inside a 180px button and sat anchored to the
   top-start corner, orbiting the count. It now stretches to the
   button's full box; centers coincide exactly (verified by geometry
   in the browser: offset dx=0, dy=0), same fix applied to the tasbih
   dial.
4. **Tajweed: the standard chart palette + the two missing rules.** The
   colors now follow the reference chart exactly (silent gray, ghunnah
   family green, qalqalah cyan, tafkhim blue, madd ladder pink → orange
   → deep pink → red; dark theme lifts each hue). New rules: **Tafkhim**
   (the heavy lam of لفظ الجلالة with or without prefixes + ra'
   mufakhkhamah) and **Madd 'Iwad** (the fathah tanween read as an alif
   at a pause). Idgham bila ghunnah and izhar shafawi are now honestly
   UNCOLORED — matching the printed books — and the legend groups rules
   by family with a plain-swatch note for the uncolored pair.
5. **"Arabic for Arabic, English for English"** in the mushaf chrome:
   "Juz 1 · 1/8" in English, "الجزء ١ · ١/٨" in Arabic, everywhere the
   interface speaks (topbar, medallions, fullscreen counter). The page
   ornaments that ARE the mushaf (ayah markers, page numbers, the
   cartouche count) stay Eastern always. Arabic grammar fixed too:
   "٧ آيات" for 3–10, "١١٠ آية" above (the old '{n} آيات' was wrong on
   100+ surahs).
6. **The Garden grows** — the omitted feature from the reference app,
   now real: every counted dhikr is a seed, the plant grows through
   seed → sprout → sapling → young tree → tree → grove (100/500/2k/8k/
   25k), with a growth timeline, a harvest row, and a Statistics
   invitation. Positive framing only, per the app's anti-guilt policy.
7. **A Back button, as a DFA demands** (APP-FLOW I9): the topbar shows
   Back whenever a forward navigation left somewhere to return to, and
   it rides the real browser history (I3). Two root-cause bugs fixed on
   the way: Chromium fires popstate for programmatic hash pushes (every
   forward nav was misread as a traversal), and the topbar rendered
   before the back-stack bookkeeping ran.
8. **The Editor tab is gone; management moved into the sections.** A
   Manage toggle on the Library and every category view reveals
   per-item rows — reorder, hide, re-target, reset progress — plus
   edit/duplicate/delete for your own libraries, in place. Builtin
   sections stay immutable at the data layer; the user's preferences
   (hide/reorder/target) layer over them, strictly sanitized on restore.

---

## v4.5.0 & v4.5.1 — the print-parity completion + the flow contract

The v4.4 paper-mushaf redesign finished the book's face; v4.5 finishes
how a printed mushaf is actually READ and studied. One brief across the
wave: _facing pages like a desk copy, the margin information a reader
actually looks for, zoom under your fingers, and every study tool from
the classic reader one tap from the book._ 770 tests green (35 new v4.5
suites), eslint 0/0, prettier clean, precache 183 entries all on disk.

**The printed-book reading rhythm:**

1. **Double-page spread.** On wide viewports (≥900px — desktops,
   tablets, landscape) the book opens like a mushaf on a desk: page N
   on the right, N+1 facing it, joined by a soft spine-shadow gutter.
   Page turns step TWO pages at pair granularity (buttons, arrow keys,
   swipes, and jumps all align to the odd right-hand page — page 200
   is the left sheet of the 199|200 spread). A still-loading facing
   page holds its place as a quiet pending sheet — never a layout
   jump. In TRUE fullscreen the spread reads as one wide leaf. The
   preference (`mushafPrefs.spread`, default on) never affects phones:
   single-paging below 900px is guaranteed by a shared matchMedia
   gate, not by CSS hope.
2. **The margin information a reader looks for.** Every juz label —
   topbar, page-head medallion, fullscreen counter — now carries the
   hizb-quarter position: "Juz 18 · 3/8" (honest page-position
   approximation from the mushaf's own juz page index). Every surah
   banner carries its ayah count ("7 ayahs" / "٧ آيات"), and the jump
   drawer's surah rows show the same count at the row's end.
3. **Zoom under your fingers.** Two-finger pinch on the mushaf and
   ctrl+wheel on desktop scale the persisted text size live (the same
   value the settings slider owns, widened to 0.6–2.2×) — the type
   re-wraps like a larger print run instead of scaling pixels, and
   the zoom survives the session.
4. **Fullscreen edge tap zones.** In TRUE fullscreen, a tap near the
   right edge turns back and near the left edge turns forward (the
   physical book's right-to-left rhythm), narrow by design so they
   never cover ayah text; desktop shows a whisper of a chevron on
   hover. The counter reads the spread: "١٩٩–٢٠٠ / ٦٠٤".

**Feature parity, both directions:**

5. **The ayah detail gains the classic reader's whole study row:**
   share-as-image, open-in-study (deep-links the reader centered on
   that ayah — `#/quran/N?ay=A`), and the hifz spaced-repetition
   chips (mark memorized / recalled / struggled).
6. **The classic reader gains immersive mode.** One expand button in
   the reader header: topbar and nav slide away, the reading column
   widens (58rem), a translucent floating pill (or Esc) brings the
   shell back. The playerbar stays — recitation follow-along is part
   of reading, not chrome.
7. **A latent v4.4 icon bug fixed:** the action sheet's "Reader View"
   row referenced an undefined `list` icon (passed through a
   variable, so the gate never saw the literal) and rendered a
   silent blank square; the glyph is defined now and the gate
   catches the pattern.

**The flow of everything, in one file (the DFA spec):**

8. **`docs/APP-FLOW.md`** now specifies the whole app as a
   deterministic finite automaton: 29 routes × overlay layers × the
   three chrome-removing modes, the full transition table, and eight
   navigation invariants (I1–I8: always an exit, Esc unwinds exactly
   one layer, OS-back is a real back, modes die with their route,
   deep-linkable reading positions, the card is the count button,
   the stage is the count button, counting works in normal mode).
   A view without a back path does not ship.
9. **The immersive trap is dead.** Esc used to close a modal AND
   strip the reading mode under it with one press; now the layer
   order is enforced (modal → drawer → mushaf-fullscreen →
   reader-immersive — exactly one layer per press, tested). The
   reader's floating exit pill grew into a full glass control bar
   (exit · prev/next surah · back-to-list · recitation with live
   counter) with the SAME auto-fade contract as the mushaf's bar,
   and the header button reflects its state. From any scroll depth,
   in any mode, the whole navigation is one tap away.
10. **Counting never requires aiming.** The azkar card BODY is the
    count target (tap anywhere on the card, in normal mode — the
    small pill stays only as the keyboard/announced control), the
    focus-mode STAGE counts on any tap, and the tasbih stage is one
    big button — the azkar.md lesson, made a specified invariant and
    wired through the single delegated listener so inner controls
    (listen, favorite, menu, open-focus) keep winning taps by DOM
    proximity.

**Desktop as a first-class citizen** (the explicit v4.5 brief): the
mushaf route claims a 92rem reading column (the standard 720px content
column capped the spread), the spread + spine gutter + hover chevrons
are desktop-native, and the wide-layout gate re-renders live when the
window crosses the breakpoint. A dedicated desktop layer
(`assets/css/desktop.css`, loaded last) then lifts EVERY view, not just
the book: the hub canvas widens to 60rem at ≥960px while reading views
re-narrow to a human measure, library/hadith/surah/stat grids fill the
width with equal-height cards, prayer rows sit beside their sunnah/qada
panels, settings controls group instead of stretching, the tasbih
becomes a centered meditation sheet with a 240px dial, and
pointer-fine hover lifts answer the mouse — with a
`prefers-reduced-motion` escape for every transition. The top-margin
cartouche now also prints the surah's ayah count ("الكهف · ١١٠"),
matching the printed mushaf's habit of carrying it at every surah head.

**v4.5.1** is this same release plus the live-reported fixes: the Esc
layering bug (modal + reading mode both closing on one press), the
immersive glass control bar, the azkar tap-anywhere counting, the
desktop layer for every view, and the top-cartouche ayah count. Anyone
running the earlier 4.5.0 build gets the update automatically through
the service-worker version bump.

---

## v4.4.0 — the paper-mushaf redesign

A full UI/UX redesign of the Qur'an reading experience, driven by one
brief: _the Mushaf must read like a real printed mushaf, it is the
default, and fullscreen means the book and nothing else._ The visual
language follows the calm green/gold family of the popular Azkar
apps. 734 tests green (every gate extended to the new UI), eslint 0/0,
precache 182 entries all on disk.

**The paper mushaf:**

1. **The page is composed like print.** A double-rule gold illumination
   frame with heavier L-bracket corners carrying gold diamonds; margin
   medallions above the text (the juz in a rosette pill, the running
   surah in a hairline cartouche); in-flow surah banners — an
   ornament-framed cartouche flanked by gold diamonds on fading
   hairlines — with the Bismillah beneath; Eastern Arabic-Indic ayah
   markers tinted toward the illumination gold; the printed sajda mark
   ۩ in gold at the fifteen places of prostration; the page number in a
   concentric-ring medallion at the foot; and a paper vignette so the
   surface reads as paper, not a panel. The gold itself shifts with the
   paper (antique on light papers, pale gilding on the night papers).
2. **TRUE fullscreen.** One tap and the book claims the entire viewport —
   measured width AND height, not a centered column. Every piece of app
   chrome hides (top bar, rail, drawer, player bar — the same contract as
   focus mode, plus the desktop rail margins). The transition is
   animated: a bloom-in when entering, a settle-out when leaving, with
   the page morph riding CSS transitions on the same node. A translucent
   glass control bar carries page turns, the page counter, recitation
   start/stop and the live ayah counter, and **auto-fades after three
   idle seconds** — pointer/key activity brings it back (a stationary
   touch tap fires no pointermove, so pointerdown wakes it too). The
   native Fullscreen API hides browser chrome best-effort; a screen wake
   lock keeps the display on through a reading session and re-arms after
   tab switches; the browser's own exit paths (its Esc, notification
   swipes) take the app state down with them so the shell is never left
   half-hidden. PageUp/PageDown and the arrow keys turn pages.
3. **Mushaf-first, everywhere.** The home quick action, both nav items
   (desktop rail and mobile bar — the item stays lit when you switch
   into the classic reader from the book), the returning-user nudge
   (deep-linking to your saved page), continue-reading, and the
   Ramadan/certificate/mutashabihat "read the Qur'an" links all open the
   Mushaf. The classic reader remains one tap away **from the book**
   ("Reader View" in the action sheet) and from the reader back
   ("Mushaf View") — both views stay full citizens.
4. **Feature parity from the book.** The old seven-button topbar became
   a calm app bar + an action sheet: jump drawer (with the khatma
   block), bookmarks with folders/notes, mushaf display settings, the
   translation tray, tajweed, word study, recitation follow — plus real
   links to memorize-this-surah, search, reciters and the reader.
   The translation tray (new) lists this page's ayahs under the paper —
   never on it — with per-ayah tafsir buttons, degrading to skeletons
   while the surah doc arrives.
5. **The reciting ayah now glows gold** on the page (was an ink wash),
   matching the illumination rather than fighting it.

**Also in this release** (from the same session's feature wave, all
domain-pure and wired): continuous listen mode in the player bar with a
sleep timer (90-second fade-out, not a cliff-edge stop), a qada'
(make-up prayer) tracker, a dua journal, a Daily Sunnah checklist, a
mutashabihat (similar-passage) drill view, khatma certificates, plan
export/import, and the mushaf prefs sanitizer grew the translationPanel
key. ~25 unused-import/param warnings left by the mid-work state were
cleared back to the 0/0 gate, and the nudge-CTA contract test was
updated to the mushaf-first target.

---

## v4.3.0 — the third hostile-audit release

A fourth hostile-review round over the v4.2 tree, this time on angles no
prior wave had touched: **domain-math correctness** (an independent
NOAA-factsheet solar reference re-derived every prayer time), **feature
parity against the original v3.27** (a full route/handler/settings/persistence
diff — verdict: the feature lock holds; zero losses across three waves),
**test-suite quality** (which regressions would the suite actually catch?
and **runtime/SW edge cases**. Every confirmed finding is fixed. 734 tests
green (672 + 62 new gates), eslint 0/0, precache 169 entries all on disk.

**Prayer-time correctness (the daily-critical computation):**

1. **Maghrib/Isha past midnight broke everything downstream.** The engine
   wrapped each time to 0–24h independently, so at high latitudes
   (all of Iceland in summer: Maghrib 00:04, Isha 00:28 while Asr was
   18:22) the next-prayer strip said "Fajr" mid-fast, the fasting phase
   flipped to "night" mid-fast, the evening-adhkar window was an empty
   numeric range (never showed all summer), and the SW alert triggers
   fired a full day early. Times are now **day-relative hours** (may be
   ≥24 or <0); `nextPrayer`, `fastPhase`, the adhkar windows, and
   `decimalHoursToDate` all compare/roll correctly across midnight.
2. **Umm al-Qura Isha was ~30 minutes early 11 months a year** — a flat
   90 minutes after Maghrib instead of the official 90-in-Ramadan /
   120-otherwise split. Tehran's Maghrib now uses its own 4.5° convention,
   and the Moonsighting Committee method is labeled as the 18°/18°
   approximation it actually is.
3. **Polar latitudes showed fabricated times as gospel.** Tromsø's polar
   night rendered "Sunrise 11:38 · Dhuhr 11:43 · Maghrib 11:42" with no
   indication anything was special. The engine now exposes per-prayer
   `unreachable` flags and the Prayer view marks fallback rows (*) with an
   honest note naming them and pointing at local authority.
4. **The engine had ZERO tests** — now pinned by a city/date/method matrix
   against an independent NOAA-factsheet implementation (different algorithm
   family), plus Hanafi-Asr magnitude, the midnight wrap, and polar-night
   honesty gates.

**Statistics & calendar honesty:**

5. **`longestDayStreak` double-counted across DST fall-back** (a proven
   3-day run reporting 4 in America/New_York) — the last raw-millisecond
   date walk in the app, now calendar-day arithmetic like the rest.
   **Khatma completion had the same class of bug across spring-forward**
   (the noon-anchor ms division is 23h on a 25h world); both use pure
   calendar-day counting now, and the khatma finish projection no longer
   rounds a day the current pace cannot pay for.
6. **An idle today inflated the longest run by one** until midnight;
   **Laylat al-Qadr was mis-attributed after Maghrib** (the night of the
   27th begins at Maghrib of the 26th — the banner keyed on the raw
   calendar day, so it announced Qadr through day-27 daylight after the
   odd night had ended); **the next Ashura/Arafah was unreachable** by the
   60-day fasting horizon ("none upcoming" while a subscribed fast was
   months away — horizon now spans a full Hijri year); the **hawl
   anniversary follows the tabular Hijri calendar** (a flat 354 days
   drifted ~11 days per 30-year cycle); and the Hijri month-range label on
   the calendar wore today's year on both months across the new year.

**Offline & data integrity (two P0s):**

7. **A failed precache could delete the working app.** The service worker
   "successfully" installed with an empty shell, then its activate handler
   deleted the old (working!) shell cache — leaving the offline-first app
   offline-dead until a fully online session. A failed precache now fails
   the install (the previous worker keeps serving), activate refuses to
   delete old caches while the new shell is incomplete, and the page
   surfaces a real **Retry** toast wired to the worker.
8. **The SW's offline stub bypassed every error+Retry path.** It answered
   `200 OK {"error":"offline"}`, which slipped through `fetchJSON`'s
   `!res.ok` guard — so a cold-cache offline start "booted successfully"
   with empty content, poisoned session caches, and the v4.1 Retry
   machinery never engaged. The stub is now **503** (fetch throws, every
   tier's error state + Retry lights up), the library tier finally joins
   the loadErrors machinery with its own Retry, and `fetchJSON` also
   rejects any legacy 200-stub body defensively.
9. **The entry module was never precached** (v4.0→v4.2): a
   first-visit-then-offline launch served the cached shell HTML but failed
   to load `js/app.js` — a blank app until an online reload happened to
   cache it. The generator now includes the graph root, and a contract
   test pins it. Every manifest icon + the font license are precached too.
10. **Eviction could delete the surah you were reading**: quota-pressure
    eviction dropped the oldest-_inserted_ third with no recency tracking
    (revisiting a cached surah never refreshed its position). Cache hits
    now re-insert the entry, making eviction least-recently-**served** —
    the active surah is never the victim. Background cache writes are
    `waitUntil`-tracked and 206 partial responses can no longer poison
    `cache.put`.

**Runtime & data safety:**

11. **A sustained tasbih session could lose everything.** The persist
    debounce is trailing-edge (200ms), so during continuous tapping no
    write ever landed — closing the app inside the final window silently
    lost the whole burst's counters, statistics, and history. The pending
    save now flushes synchronously on `pagehide`/`visibilitychange`.
12. **Deleting downloaded moshaf audio froze the UI with 114 synchronous
    re-renders** (one dispatch per surah) — now a single batched mutation.
    **Download All runs a 3-wide pool** instead of a strictly sequential
    queue (one slow CDN response no longer stalls a ~1–2GB batch); the
    Stop button still cancels before each new file.
13. **A transient toast could become immortal** when an action toast (the
    PWA update offer) arrived mid-countdown — the pending dismiss timer
    was cancelled and never re-armed. Each slot now owns its timer.
14. The share-card canvas renderer (553 lines used only on explicit share
    taps) loads lazily; the last **ui→domain layer-rule violation** is
    gone (calendar modals receive their Hijri conversion from the caller);
    the static skip-link and bottom-nav landmark labels finally follow the
    app language (they were English-only since v3.x); an unknown route no
    longer titles the tab `title.xyz — Nūr al-Dhikr`; tomorrow's prayer
    times use tomorrow's own UTC offset on DST-change nights; the Qibla
    compass no longer lets a relative reading overwrite an absolute one;
    and a missing `tafsir.title` dictionary key (found by the new contract
    gate — it rendered the raw key as an aria-label) is fixed.

**Test-suite hardening (the meta-fix):**

15. The suite grew +62 tests including **prayer-engine golden values**,
    real khatma-DST and reader-windowing semantics (replacing two vacuous
    v4.2 tests that asserted nothing), and the **contract gates**: en↔ar
    key parity, every `t()` call-site key resolvable, every emitted
    `data-action` resolves to a handler (the dead-UI class that shipped
    twice), version-marker lockstep, core-shell precache completeness,
    Qur'ān corpus ↔ meta verse-count equality, and the CSS release
    protocols. Weak assertions were repaired (a tautological
    `|| true`, a `/4/`-matches-anything regex, a memo test that couldn't
    distinguish cached from recomputed).

---

## v4.2.0 — the second hostile-audit release

A third hostile review wave (four independent audits on NEW angles the
first two waves never covered: runtime lifecycle/leaks, security & data
integrity, interaction-depth a11y, and runtime performance) over the v4.1
tree; every confirmed finding is fixed. 672 tests green (652 + 20 new
regression gates), eslint 0/0, precache 159 entries all on disk.

**Security & data integrity (the stored-XSS class):**

1. **A crafted backup could plant HTML in the live app.** The restore
   sanitizer only shape-checked the slices whose VALUES render as HTML —
   counter pills, the tasbih dial, heatmap counts, bookmark attributes,
   calendar-note form fields. A 3-line hostile backup executing on every
   render. Fixed at the source (restore.js now runs a PERSISTED_KEYS
   **allowlist** — ephemeral slices can no longer ride in through extra
   keys at all — plus per-value int/id/date coercion) and at the sink
   (every render site escapes; `t()` escapes interpolated vars, which also
   closed a **reflected** XSS via the roots search query and the silent
   `$&`/`$1` replacement-pattern bug).
2. **Restored custom reciters could point audio at an attacker's host**
   (the form path validated URLs; the restore path didn't) — servers are
   now http(s)-validated at restore.
3. **DST corrupted earned statistics:** the longest-streak comparison
   (`=== 86400000`) severed runs across every spring/fall boundary; the
   khatma day-index drifted a day on transition days; the heatmap's
   "today" marker used a UTC key (wrong cell every evening in UTC−X).
   All now use calendar-day/noon-anchor math.
4. **Leftover debug instrumentation** was growing `localStorage['dbg']`
   unboundedly in the same ~5MB quota the state persistence needs —
   eventually breaking saveState outright. Removed (and cleaned from
   existing installs).

**Runtime hygiene:**

5. **The modal focus-trap leaked on every modal-on-modal re-open** (tajweed
   drills re-open per word tap): each re-open orphaned a capture-phase
   keydown listener plus the entire detached modal subtree on `document`
   forever, and the focus-restore target was captured from an element
   about to be destroyed — keyboard users landed on `<body>`. Both fixed.
6. **Starting full-surah audio orphaned an active verse-recitation
   session** — a frozen verse console docked over the real playback with
   no pause/seek until the user found "stop recite". One voice now stops
   BOTH consoles; the three back-to-back full re-renders per track start
   are batched into one.
7. **Prayer/Ramadan rollover labels went stale for hours** (the nudge
   fired in the final pre-boundary second, then the next tick jumped
   hours ahead) and **an overnight-open PWA kept yesterday's Hijri date,
   greeting, and "today" rows until the first tap**. Both now dispatch on
   actual target/day change.
8. **A pending search debounce could yank you back to the search view**
   after you'd navigated away within the 180ms window — all debounce
   timers are invalidated on navigation. The hadith worker's blob URL is
   revoked; the custom-adhan blob is released after natural playback
   (previously pinned ~24h); the three lazily-created AudioContexts are
   now one shared singleton (browser cap is ~4–6).

**Performance:**

9. **The hadith reader froze ~1s per keystroke on Bukhari** (7,580 rows ×
   4–6 regex passes per render, on every unrelated dispatch too): haystacks
   are pre-normalized once per book (WeakMap on the doc) — filtering is
   now a plain `.includes()` scan.
10. **The classic Qur'ān reader rebuilt ~1.1MB of HTML per dispatch**
    (Al-Baqarah: 286 cards, ~1,144 inline SVGs; continuous recitation paid
    it once per ayah). The reader now renders a **30-ayah window** with
    honest "show N more" sentinels, recenters on deep links, and slides
    ahead of the reciting ayah automatically. Tajweed classification is
    memoized per ayah (text is immutable); the bookmark-note input is
    debounced; Qur'ān search memoizes the standing query.
11. **Storage write amplification is gone:** every dispatch used to
    serialize the FULL persisted blob (customContent + dailyHistory + …)
    and write localStorage — including ephemeral actions like playback
    ticks and the cheap re-render nudges. Persistence now runs only when
    a persisted slice's reference actually changed.
12. **First visit ran the two biggest network jobs sequentially** (2.2MB
    library download blocking SW registration). The worker now registers
    in parallel, and the pagehide safety net is wired before the await.
13. **The 1,932-line i18n monolith split** into `core/i18n/en.js` +
    `core/i18n/ar.js` + a 45-line loader (both languages load
    synchronously — `t()` never awaits, and a language switch never
    flashes the wrong language).

**UX & accessibility depth:**

14. **The skip-to-content link was a trap** — it routed through the hash
    pipeline, threw the user to Home mid-surah, and showed a spurious
    "error" toast. It now focuses `#main` directly (plus a router guard).
15. **Quiz correctness was color-only** (WCAG 1.4.1): the verdict is now
    announced in words ("Correct" / "Not quite" — EN+AR) with ✓/✗ markers
    on both the right and the wrong choice.
16. **"Download All" (114 files, ~1–2GB) had no stop button** — the cancel
    flag was dead code since v3.x. The button flips to **Stop** while a
    batch runs; everything already saved stays saved.
17. **Big lists got arrow-key navigation** (surah grid: 228 tab stops;
    Mushaf jump drawer: ~150 buttons INSIDE a focus-trapped modal):
    ArrowUp/Down/Home/End rove through `[data-roving]` groups (honest
    group semantics — tiles contain their own buttons, which listbox
    forbids).
18. **Forced-colors (Windows High Contrast) support:** state that lived
    in `color-mix` backgrounds alone (active chips, downloaded cells,
    quiz verdicts, heatmap buckets, legend swatches) falls back to
    borders/underlines/glyphs; information-bearing swatches keep their
    hue via `forced-color-adjust: none`.
19. **Destructive deletes now confirm** (zakat snapshots, reminders,
    bookmark folders), the folder **×** chip meets the 36px touch minimum,
    failure toasts announce assertively (`role="alert"`), the PWA-update
    toast can no longer be wiped by the next "Copied", calendar day cells
    announce localized dates + note markers (was raw ISO keys), the
    tasbih target gets 33/100/500/1000 preset chips + spoken changes,
    form no-ops say why (hadith-jump range, mushaf page NaN), palette
    swatches expose `aria-pressed`, player speed exposes its value,
    tajweed-practice verdicts are announced with a score, remaining
    hardcoded EN strings are localized, and the hifz due-date renders in
    the app locale. Focus-mode Escape no longer double-fires through an
    open modal.

---

## v4.1.0 — the hostile-audit release

A second full hostile review (four independent audits: architecture,
UX/a11y/i18n, CSS design system, PWA/perf/docs) over the v4.0 tree found
~95 genuine defects; every one of them is fixed here. 652 tests green
throughout (651 + a new precache disk-existence gate).

**Ship-stoppers fixed:**

1. **Offline install was silently broken:** two phantom paths in the SW's
   precache list (`js/app/audioStore.js`,
   `js/app/handlers/audioStore.js` — stale flat-layout paths) made
   `cache.addAll()` reject wholesale, leaving a "successfully installed"
   app with an **empty** offline shell. The install now retries once,
   reports failure to the page, and a new test gate asserts every
   precache entry exists on disk.
2. **Custom-adhan import and clear were dead:** two dynamic imports
   resolved to files that don't exist — the feature silently no-opped as
   unhandled rejections. Fixed, and the delegated-event dispatcher now
   catches every handler rejection (toast + named console error) instead
   of letting ~30 async handlers fail invisibly.
3. **The toast system was structurally broken:** the `.toast` wrapper was
   never created, so the PWA-update "Refresh" and fetch-failure action
   buttons were unclickable (`pointer-events: none` on the root), and
   every modal was double-announced to screen readers.
4. **The statistics heatmap layout was destroyed** (the view emitted flat
   children where the CSS expects two 7-column grids — ~38 giant squares),
   and its two hottest buckets failed WCAG AA in light mode (2.8–4.06:1);
   the "NOW" badge failed on 9 of 10 palettes (1.67–2.7:1). All remeasured
   and retuned (heatmap bucket 4 → 92% primary; fixed dark-ink token for
   accent fills).

**Resilience:** every async surface that could show an infinite skeleton
on fetch failure (Mushaf meta/pages, tafsir editions/text, Qur'an surahs,
the search corpus, the reciters catalog) now renders an error state with a
working Retry; the restore sanitizer validates the `history` array (one
`null` entry used to brick every boot); audio download guards are
try/finally; the data cache is **migrated between releases** instead of
wiped (your downloaded Sahihs survive an update); navigations serve the
cached shell first instead of blocking on the network.

**Accessibility:** every settings switch is now a properly-named control
(the whole row is one `<label>` — ~16 nameless checkboxes before), all
search inputs/selects/sliders are labeled, confirm dialogs announce their
title, the Mushaf has one Tab stop per ayah (was two), tafsir tabs support
arrow keys + tabpanel semantics, chips expose `aria-pressed`, charts carry
text alternatives, `document.title` follows the route, modals lock
background scroll, and rapid-tap surfaces (tasbih dial, counter, chips)
can no longer double-tap-zoom.

**i18n/RTL:** AM/PM markers, countdown units, Qibla cardinal letters and
its bearing sentence, the tasbih chips, the last-resort error screen and
the offline page are now fully bilingual; Arabic gets 8-point compass
names; `toLocaleString` respects the app language.

**Performance:** first paint no longer waits for the 2.2MB content
download (theme + static skeleton paint immediately); 13MB hadith books
parse in a Worker (main thread stays responsive); progress bars and the
bar chart animate via transform; zakat inputs debounce per-field; back
navigation restores your scroll position.

**Also:** ~90 lines of dead CSS removed (including keyframes the page-flip
animation referenced but never had — page turns now actually animate, and
the "flip animation" preference is finally honored); 17 dead exports
deleted; `formatBytes`/`clamp`/mm:ss formatters deduplicated into one home;
the Bismillah style setting and calendar White-Day highlight were
name-mismatched against their CSS and never rendered — fixed; the manifest
gains screenshots, a stable id, `minimal-ui` fallback and landscape
support; meta/OG tags and a font preload were added.

## v4.0.0 — the production-hardening release

A full hostile review + architectural refactor. Zero features removed;
651 tests kept green throughout. See ARCHITECTURE.md for the new layout.

**Fixed (found by hostile review):**

1. Corrupted CSS selectors (`aref]` for `a[href]`) made Enter/Space
   activation and the nav-drawer Tab containment **throw** on every use.
2. The delegated `navigate` handler dropped query params — Qur'an search
   results never scrolled to their ayah; the daily-hadith card lost its
   `?n=` jump.
3. The hadith "Jump to №" form was wired to the wrong dispatch path and
   silently did nothing.
4. A stray `>` rendered in the Ramadan explore links.
5. `renderTasbih` read the store directly (impure render); the topbar
   theme icon read the DOM instead of state (desync risk).
6. The search view ran the same query twice per keystroke.
7. Hardcoded English leaked into ~8 bilingual surfaces (not-found
   fallbacks, calendar aria-labels + disclaimer, modal close,
   statistics day-of-week row).
8. Reader fetch failures were console-only — now surfaced with honest
   toasts (auto-retry on next navigation was already in place).
9. **Dark-mode contrast failures:** 19 category colors + 5 quick-action
   tints + tajweed hues were hardcoded with no dark variants (measured
   1.75–3.6:1, WCAG AA failures) — all promoted to tokens with
   brightened dark variants; sub-12px type eliminated; a z-index scale
   replaced 9 magic values.
10. A11y: unnamed progressbars, unlabeled tasbih steppers, tafsir tabs
    without tab semantics, color-only quiz feedback, raw-ISO calendar
    day labels — all fixed with proper roles/labels (EN + AR).
11. `package.json` pointed `validate:data` at a nonexistent test; the
    settings view bypassed the `VIEWS` constant; the docs' hadith count
    was off by 20.

**Restructured:** the 4,222-line `app.js` god-file became 36 focused
modules (composition root, event system, 13 feature-scoped handler maps,
runtime subsystems); the 1,878-line `state.js` became the
`core/state/` package; all 95 modules were reorganized into the
`core / domain / services / ui / views / app` layers; the CSS design
system was rewritten on a token pipeline with mathematical scales; the
docs were consolidated from 3,225 lines of history into this file +
ARCHITECTURE.md + CREDITS.md.
