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

    @Test
    fun armOneExactAlertForTheRunner() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        // SKIPPED, NOT FAILED, when the suite runs without the proof's argument: this
        // class lives in the same instrumentation suite as the stills, and a test that
        // needs the runner to have set something up must not redden every other run.
        val args = InstrumentationRegistry.getArguments()
        // SKIPPED, NOT FAILED, when the suite runs without the proof's flag: this class
        // shares the instrumentation suite with the stills, and a test that needs the
        // runner to have set something up must not redden every other run.
        org.junit.Assume.assumeTrue("not the proof run", args.getString("proof") == "1")
        // The time is computed HERE rather than passed in: a runner argument carrying a
        // timestamp is fragile (gradle warns that it fights configuration caching) and
        // the test knows what "seventy-five seconds from now" means.
        // The lead time is a plain integer the runner can set; seventy-five seconds is
        // the kill scenario, and the reboot scenario needs minutes because the phone
        // has to boot in between.
        val lead = args.getString("lead")?.toLongOrNull() ?: 75L
        val at = System.currentTimeMillis() + lead * 1000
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
        // Hand the time to the script, which has to wait for it after killing us.
        //
        // THE FILE GOES IN THE APP'S OWN DIRECTORY, written with plain file IO. The
        // first version piped it through `uiAutomation.executeShellCommand` and closed
        // the descriptor immediately - the run then reported one test started and one
        // finished, no failure anywhere, and no file at all, so the script failed on a
        // missing file while the test claimed to have passed. A debug app's own
        // directory is readable from the runner with `run-as`, which is one command
        // and no race.
        java.io.File(context.filesDir, PROOF_TIME_FILE).writeText(at.toString())
        println("armed ${spec.id} for $at")
    }

    companion object {
        const val PROOF_ID = "delivery-proof"
        const val PROOF_TIME_FILE = "alert-proof-at.txt"
    }
}
