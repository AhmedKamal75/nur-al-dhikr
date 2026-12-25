package com.nuraldhikr.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.res.Configuration
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.nuraldhikr.app.R
import com.nuraldhikr.app.alerts.AlertNotifier
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config
import java.io.File
import java.util.Locale

/** The notification copy and the OS-owned channel names follow the active locale. */
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34])
class PrayerAlertLocalizationTest {

    private val context: Context = ApplicationProvider.getApplicationContext()

    private fun localized(language: String): Context {
        val config = Configuration(context.resources.configuration).apply {
            setLocale(Locale(language))
            setLayoutDirection(Locale(language))
        }
        return context.createConfigurationContext(config)
    }

    private fun resourceMap(path: String): Map<String, String> {
        val file = File("src/main/res/$path/strings.xml")
        assertTrue("missing resource file: ${file.path}", file.isFile)
        val source = file.readText()
        val pattern = Regex("""<string\s+name="([^"]+)">([\s\S]*?)</string>""")
        return pattern.findAll(source).associate { match ->
            match.groupValues[1] to match.groupValues[2].trim()
        }
    }

    private fun formatArguments(value: String): List<String> =
        Regex("""%(?:([0-9]+)\$)?([sd])""").findAll(value)
            .map { "${it.groupValues[1]}:${it.groupValues[2]}" }
            .sorted()
            .toList()

    @Test
    fun `every default resource has a non-empty English counterpart with matching format arguments`() {
        val arabic = resourceMap("values")
        val english = resourceMap("values-en")
        val missing = arabic.keys - english.keys
        val extra = english.keys - arabic.keys
        assertTrue("English resources missing: ${missing.sorted()}", missing.isEmpty())
        assertTrue("English-only resources: ${extra.sorted()}", extra.isEmpty())

        for ((key, arabicValue) in arabic) {
            val englishValue = english.getValue(key)
            assertTrue("Arabic value is empty: $key", arabicValue.isNotBlank())
            assertTrue("English value is empty: $key", englishValue.isNotBlank())
            assertEquals("format arguments differ for $key", formatArguments(arabicValue), formatArguments(englishValue))
        }
    }

    @Test
    fun `existing prayer and occasion channel labels follow locale without changing importance`() {
        val manager = context.getSystemService(NotificationManager::class.java)!!
        manager.deleteNotificationChannel(AlertNotifier.CHANNEL_PRAYER)
        manager.deleteNotificationChannel(AlertNotifier.CHANNEL_OCCASION)

        // Seed the existing IDs with non-default importance to model choices already
        // made in Android's notification settings. Re-submitting a channel may
        // update its localized copy, but must not reset that importance.
        manager.createNotificationChannel(
            NotificationChannel(
                AlertNotifier.CHANNEL_PRAYER,
                "Earlier prayer label",
                NotificationManager.IMPORTANCE_LOW,
            ).apply { description = "Earlier prayer description" },
        )
        manager.createNotificationChannel(
            NotificationChannel(
                AlertNotifier.CHANNEL_OCCASION,
                "Earlier occasion label",
                NotificationManager.IMPORTANCE_MIN,
            ).apply { description = "Earlier occasion description" },
        )

        val arabic = localized("ar")
        AlertNotifier.ensureChannels(arabic)
        assertChannelLocale(manager, arabic)
        assertEquals(NotificationManager.IMPORTANCE_LOW, manager.getNotificationChannel(AlertNotifier.CHANNEL_PRAYER)!!.importance)
        assertEquals(NotificationManager.IMPORTANCE_MIN, manager.getNotificationChannel(AlertNotifier.CHANNEL_OCCASION)!!.importance)

        val english = localized("en")
        AlertNotifier.ensureChannels(english)
        assertChannelLocale(manager, english)
        assertEquals(NotificationManager.IMPORTANCE_LOW, manager.getNotificationChannel(AlertNotifier.CHANNEL_PRAYER)!!.importance)
        assertEquals(NotificationManager.IMPORTANCE_MIN, manager.getNotificationChannel(AlertNotifier.CHANNEL_OCCASION)!!.importance)

        AlertNotifier.ensureChannels(arabic)
        assertChannelLocale(manager, arabic)
        assertEquals(NotificationManager.IMPORTANCE_LOW, manager.getNotificationChannel(AlertNotifier.CHANNEL_PRAYER)!!.importance)
        assertEquals(NotificationManager.IMPORTANCE_MIN, manager.getNotificationChannel(AlertNotifier.CHANNEL_OCCASION)!!.importance)

        manager.deleteNotificationChannel(AlertNotifier.CHANNEL_PRAYER)
        manager.deleteNotificationChannel(AlertNotifier.CHANNEL_OCCASION)
    }

    private fun assertChannelLocale(manager: NotificationManager, localized: Context) {
        val prayer = manager.getNotificationChannel(AlertNotifier.CHANNEL_PRAYER)!!
        assertEquals(localized.getString(R.string.alert_channel_prayer), prayer.name.toString())
        assertEquals(localized.getString(R.string.alert_channel_prayer_description), prayer.description)
        val occasion = manager.getNotificationChannel(AlertNotifier.CHANNEL_OCCASION)!!
        assertEquals(localized.getString(R.string.alert_channel_occasion), occasion.name.toString())
        assertEquals(localized.getString(R.string.alert_channel_occasion_description), occasion.description)
    }
}
