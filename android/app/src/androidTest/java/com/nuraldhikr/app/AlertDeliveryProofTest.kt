package com.nuraldhikr.app

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.nuraldhikr.app.alerts.AlertKind
import com.nuraldhikr.app.alerts.AlertNotifier
import com.nuraldhikr.app.alerts.AlertScheduler
import com.nuraldhikr.app.alerts.AlertSpec
import com.nuraldhikr.app.alerts.AlertStore
import com.nuraldhikr.app.alerts.Delivery
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Test
import org.junit.runner.RunWith

/**
 * THE ARRANGEMENT HALF OF THE DELIVERY PROOF.
 *
 * This test does not check that a notification appears - it cannot, because the
 * notification has to arrive while THIS PROCESS IS DEAD. It arms one exact alert at
 * a time the runner passes in, asserts the alarm is really registered and really
 * recorded, and returns; scripts/alert-proof.sh then force-stops the app, confirms
 * the process is gone, waits for the time, and reads the notification out of the
 * system with the app still dead. The proof is the script's, and this is the part
 * that has to be true before it means anything.
 */
@RunWith(AndroidJUnit4::class)
class AlertDeliveryProofTest {

    /**
     * THE KILL SCENARIO: arm, then the script kills the process and waits.
     *
     * THE SKIP CONDITION IS THE CLASS FILTER ITSELF, and that is deliberate. The
     * first version asked for a custom `proof` argument, and the run proved that a
     * custom instrumentation argument does not reliably reach the runner from
     * gradle: the test was filtered in correctly and then skipped, one test started
     * and one finished, no failure anywhere. The class filter demonstrably works -
     * it is what selected this class - so it is what the test reads. Two named
     * methods carry the two lead times instead of a second argument for the same
     * reason.
     */
    @Test
    fun armOneExactAlertForTheRunner() = armForTheRunner(75L)

    /** THE REBOOT SCENARIO: four minutes, because the phone boots in between. */
    @Test
    fun armOneExactAlertAcrossAReboot() = armForTheRunner(240L)

    private fun armForTheRunner(leadSeconds: Long) {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val args = InstrumentationRegistry.getArguments()
        // SKIPPED, NOT FAILED, when the suite runs without the class filter: this
        // class shares the instrumentation suite with the stills, and a test that
        // needs the runner to have set something up must not redden every other run.
        org.junit.Assume.assumeTrue(
            "not the proof run",
            args.getString("class")?.contains("AlertDeliveryProofTest") == true,
        )
        val at = System.currentTimeMillis() + leadSeconds * 1000
        AlertNotifier.ensureChannels(context)
        AlertStore.replaceAll(context, emptyList())

        val spec = AlertSpec(
            id = PROOF_ID,
            kind = AlertKind.PRAYER,
            triggerAtMillis = at,
            titleKey = "alert_prayer_title",
            bodyKey = "alert_prayer_body",
            bodyArg = "proof",
        )
        val armed = AlertScheduler.arm(context, spec)

        // The proof is of the EXACT path: a windowed alert arriving fifteen minutes
        // late would prove nothing about an alert that has to arrive on time.
        assertEquals("the device did not grant exact alarms; the proof needs it", Delivery.EXACT, armed.delivery)
        assertNotNull("the armed alert was not recorded", AlertStore.find(context, PROOF_ID))
        // Whether the SYSTEM holds the alarm is not assertable from inside the app
        // without a shadow that lies; the script reads `dumpsys alarm` after killing
        // the process, which is the only place that answer is worth anything.
        //
        // THE TIME GOES IN A FILE, written with plain file IO. The first version piped
        // it through uiAutomation.executeShellCommand and closed the descriptor at
        // once, so the write never landed while the test reported success. The file is
        // also the only signal the script trusts: it does not read stdout, because
        // instrumentation output is not reliably forwarded into the job log.
        // THE ARMED TIME GOES TO LOGCAT, because logcat outlives the process and the
        // app. The first version handed it over through a shell command that was
        // closed before it wrote; the second wrote it into the app's own directory,
        // which the gradle task deleted when it uninstalled the app at the end of the
        // run. A log line survives both.
        android.util.Log.i("AlertProof", "armed at $at")
        println("armed ${spec.id} for $at")
    }

    companion object {
        const val PROOF_ID = "delivery-proof"
        const val PROOF_TIME_FILE = "alert-proof-at.txt"
    }
}
