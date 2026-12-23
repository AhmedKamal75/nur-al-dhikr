# Arabic words the app has already spoken for

Row 107 in `docs/OPEN-ISSUES.md`. The app's Arabic has a small vocabulary that is
already taken, and a new string that reuses one of these words means something
else to the reader.

| word   | what it already means in this app                                               | do not use it for                     |
| ------ | ------------------------------------------------------------------------------- | ------------------------------------- |
| تنبيه  | a notification: the suhoor and iftar alerts, prayer alerts, the alert toggles   | any on-screen note, banner or message |
| إشعار  | the same field as تنبيه - the notification permission and delivery strings      | a note, a message, a status line      |
| ملاحظة | the reader's own notes: ayah notes, the notes page, a note attached to a hadith | a transient message, a notice         |

The reveal notices use «السطر», which names the thing by its form and collides
with nothing. The mark on the target uses «محدَّدة» / «محدَّدًا», agreeing in gender
with its noun (الآية / الحديث), and the release notes use the same word for the
same noun.

## The rule this list is for

A new key whose Arabic value contains one of those words has to say why. The
check is `tests/arabic-reserved-words.test.js`: it holds the keys that legitimately
use them today, and a new one fails until it is added there deliberately. That is
the whole point - the list is a decision record, not a memory.
