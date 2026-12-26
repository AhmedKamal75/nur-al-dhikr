package com.nuraldhikr.app

import android.Manifest
import android.app.Application
import android.app.NotificationManager
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.nuraldhikr.app.alerts.AlertPromiseNotice
import com.nuraldhikr.app.alerts.Delivery
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/**
 * The notice that tells a reader their prayer alerts are approximate - and the cap
 * that stops it becoming nagging.
 *
 * The cap is the part worth a test: a reboot resets the exact-alarm app-op, so a
 * reader who grants the permission loses it again at their next restart. A notice
 * every restart is the same sentence until the reader learns to swipe it away, which
 * costs the alert that matters. First degradation explains, second reminds, and after
 * that the state lives in the prayer settings row.
 */
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34])
class AlertPromiseNoticeTest {

    private lateinit var app: Application

    @Before
    fun setUp() {
        app = ApplicationProvider.getApplicationContext()
        shadowOf(app).grantPermissions(Manifest.permission.POST_NOTIFICATIONS)
        app.getSharedPreferences("alert_promise_notice", 0).edit().clear().commit()
    }

    private fun posted(): Int =
        shadowOf(app.getSystemService(NotificationManager::class.java)).size()

    @Test
    fun firstDegradationExplainsAndTheSecondOnlyReminds() {
        assertEquals("posted: first notice", AlertPromiseNotice.update(app, Delivery.ALLOW_WHILE_IDLE))
        assertEquals(1, posted())

        // The reader grants the permission: the notice goes, and the grant is recorded.
        assertEquals("withdrawn", AlertPromiseNotice.update(app, Delivery.EXACT))
        assertEquals(0, posted())

        // The next reboot loses it again. That is the second time, so it is shorter.
        assertEquals("posted: short notice", AlertPromiseNotice.update(app, Delivery.ALLOW_WHILE_IDLE))
        assertEquals(1, posted())
    }

    @Test
    fun afterTwoTheStateMovesToSettingsAndTheNoticeStops() {
        AlertPromiseNotice.update(app, Delivery.ALLOW_WHILE_IDLE)
        AlertPromiseNotice.update(app, Delivery.EXACT)
        AlertPromiseNotice.update(app, Delivery.ALLOW_WHILE_IDLE)
        AlertPromiseNotice.update(app, Delivery.EXACT)
        // The third degradation gets no notification at all.
        assertEquals(
            "capped: the prayer settings row carries the state",
            AlertPromiseNotice.update(app, Delivery.ALLOW_WHILE_IDLE),
        )
        assertEquals(0, posted())
    }

    @Test
    fun theSameDegradationIsNotRepeatedOnEveryReschedule() {
        AlertPromiseNotice.update(app, Delivery.ALLOW_WHILE_IDLE)
        assertEquals("already told", AlertPromiseNotice.update(app, Delivery.ALLOW_WHILE_IDLE))
        assertEquals(1, posted())
        assertTrue(
            "a reader who never grants is told once, not once per boot",
            AlertPromiseNotice.update(app, Delivery.ALLOW_WHILE_IDLE).startsWith("already told"),
        )
    }

    @Test
    fun exactWithNothingToWithdrawIsSilent() {
        assertEquals("nothing to withdraw", AlertPromiseNotice.update(app, Delivery.EXACT))
        assertEquals(0, posted())
    }
}
