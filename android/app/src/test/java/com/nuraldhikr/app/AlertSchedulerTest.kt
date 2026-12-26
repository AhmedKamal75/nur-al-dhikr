package com.nuraldhikr.app

import android.app.AlarmManager
import android.content.Context
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.nuraldhikr.app.alerts.AlertKind
import com.nuraldhikr.app.alerts.AlertPermissions
import com.nuraldhikr.app.alerts.AlertScheduler
import com.nuraldhikr.app.alerts.AlertSpec
import com.nuraldhikr.app.alerts.AlertStore
import com.nuraldhikr.app.alerts.Delivery
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/**
 * The alert layer against a simulated device, because the failures that matter
 * here are the ones a working phone hides: a reboot that deletes every alarm, a
 * revoked grant that deletes the exact ones, an alert whose time passed while the
 * phone was off.
 */
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34])
class AlertSchedulerTest {

    private val context: Context get() = ApplicationProvider.getApplicationContext()
    private val now = 1_800_000_000_000L

    private fun alarmManager() = context.getSystemService(AlarmManager::class.java)!!

    private fun spec(id: String, at: Long) = AlertSpec(
        id = id,
        kind = AlertKind.PRAYER,
        triggerAtMillis = at,
        titleKey = "alert_channel_prayer",
        bodyKey = "alert_degraded_sentence",
        bodyArg = "18:04",
    )

    @Test
    fun `arming an alert records it even when the device's promise matches the spec`() {
        // The device in this test allows exact alarms, so the armed spec is identical
        // to the one handed in. The store must still hold it: the receiver looks the
        // id up there at fire time, and an unrecorded alarm fires into silence.
        AlertStore.replaceAll(context, emptyList())
        val armed = AlertScheduler.arm(context, spec("proof-1", now + 60_000), now)
        // What the device allows is its own answer - on Android 14+ a fresh install
        // gets no exact grant - so the test asserts the recording, not the grant.
        assertEquals(AlertScheduler.delivery(context), armed.delivery)
        assertNotNull(
            "the armed alert was not recorded, so it would fire and find nothing",
            AlertStore.find(context, "proof-1"),
        )
    }

    @Test
    fun `a reboot re-arms every alert the store still owes`() {
        AlertStore.replaceAll(context, listOf(spec("a", now + 3_600_000), spec("b", now + 7_200_000)))
        val result = AlertScheduler.reschedule(context, now)

        assertEquals(2, result.armed.size)
        assertEquals(2, AlertStore.all(context).size)
        val scheduled = shadowOf(alarmManager()).scheduledAlarms
        assertEquals("every owed alert is armed again", 2, scheduled.size)
        // The promise is recorded per alert, and it is the one the device allows.
        val expected = if (AlertPermissions.exactGranted(context)) Delivery.EXACT else Delivery.ALLOW_WHILE_IDLE
        assertTrue(result.armed.all { it.delivery == expected })
        assertTrue(AlertStore.all(context).all { it.delivery == expected })
    }

    @Test
    fun `an alert more than an hour late is dropped, not delivered`() {
        AlertStore.replaceAll(context, listOf(spec("missed", now - 2 * 3_600_000)))
        val result = AlertScheduler.reschedule(context, now)

        assertEquals(listOf("missed"), result.dropped.map { it.id })
        assertTrue("nothing is armed for a missed alert", result.armed.isEmpty())
        assertTrue("and it is gone from the store", AlertStore.all(context).isEmpty())
        assertNull(AlertStore.find(context, "missed"))
    }

    @Test
    fun `an alert under an hour late is still delivered`() {
        AlertStore.replaceAll(context, listOf(spec("late", now - 30 * 60_000)))
        val result = AlertScheduler.reschedule(context, now)

        assertEquals(1, result.armed.size)
        assertEquals(0, result.dropped.size)
        assertNotNull(AlertStore.find(context, "late"))
    }

    @Test
    fun `snooze is capped at the next prayer`() {
        val asr = spec("asr", now + 1_000)
        AlertStore.add(context, asr)
        val maghrib = now + 90 * 60_000L

        // Ten minutes is a snooze; two hours would be a missed prayer.
        val snoozed = AlertScheduler.snooze(context, asr, minutes = 120, capMillis = maghrib, nowMillis = now)
        assertEquals(maghrib, snoozed.triggerAtMillis)
        assertTrue(snoozed.isSnooze)
        assertEquals("the original stays in the store", 2, AlertStore.all(context).size)
    }
}
