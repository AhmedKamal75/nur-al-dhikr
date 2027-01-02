package com.nuraldhikr.app

import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/**
 * ONE FILE ASKS FOR THE NOTIFICATION PERMISSION, AND ONE FILE ANSWERS IT.
 *
 * The posting end was already one path: every alert of every kind goes through
 * `AlertNotifier.show()`, which asks `AlertPermissions.notificationsGranted()`. The
 * asking end was not - the only ask lived inside the prayer-alerts section of
 * Settings, so a reader who never opened Settings was armed and never asked, and the
 * occasions screen said nothing at all.
 *
 * A rule nobody can break silently is the only kind that holds, so this test reads the
 * source tree. The next reminder type cannot invent its own permission behaviour: it
 * has to call the one component, or the build stops.
 *
 * The allowed files are the pair the design is made of, plus the second ask that landed
 * with the alerts screen:
 * - `ui/PermissionAsk.kt` raises the notification request, which is what keeps "close our
 *   surface first, ask two frames later" true for every caller.
 * - `ui/LocationAsk.kt` raises the location request the alerts screen needs. It exists
 *   because the prayer times cannot be computed without a place; it is not an exception
 *   to the rule, it is the second of the two asks, and the allowlist below names both.
 * - `alerts/AlertPermissions.kt` answers whether the app may post, and never asks.
 */
class PermissionAskGuardTest {

    private val root = File("src/main/java/com/nuraldhikr/app")

    private fun offenders(token: String, allowed: Set<String>): List<String> =
        root.walkTopDown()
            .filter { it.isFile && it.extension == "kt" }
            .map { it.relativeTo(root).invariantSeparatorsPath to it.readText() }
            .filter { (_, text) -> text.contains(token) }
            .map { it.first }
            .filterNot { it in allowed }
            .sorted()
            .toList()

    @Test
    fun `only the ask module raises a permission request`() {
        val offenders = offenders(
            "rememberLauncherForActivityResult",
            allowed = setOf("ui/PermissionAsk.kt", "ui/LocationAsk.kt"),
        )
        assertEquals(
            "these files raise a permission request outside the one ask:\n" +
                offenders.joinToString("\n"),
            emptyList<String>(),
            offenders,
        )
    }

    @Test
    fun `only the ask module and the one decision name the notification permission`() {
        // The launcher names it to request it; AlertPermissions names it to read it.
        // A file that both names it AND checks or launches it is a second decision, and
        // that is the offence. A log line that happens to spell the permission out is
        // not - it asks nothing and decides nothing - so it is not counted here.
        val offenders = offenders(
            "POST_NOTIFICATIONS",
            allowed = setOf("ui/PermissionAsk.kt", "alerts/AlertPermissions.kt"),
        ).filter { path ->
            val text = File(root, path).readText()
            text.contains("checkSelfPermission") || text.contains(".launch(")
        }
        assertEquals(
            "these files name POST_NOTIFICATIONS outside the ask and the one decision:\n" +
                offenders.joinToString("\n"),
            emptyList<String>(),
            offenders,
        )
    }

    @Test
    fun `the ask exists and is used by more than one surface`() {
        val ask = File(root, "ui/PermissionAsk.kt")
        assertEquals("the one ask module is missing", true, ask.isFile)
        val callers = root.walkTopDown()
            .filter { it.isFile && it.extension == "kt" }
            .filter { it.relativeTo(root).invariantSeparatorsPath != "ui/PermissionAsk.kt" }
            .filter { it.readText().contains("NotificationStateAndAsk(") }
            .map { it.relativeTo(root).invariantSeparatorsPath }
            .toList()
        // THE PROPERTY, NOT THE TALLY. This used to assert exactly three callers, which
        // meant a fourth legitimate surface broke the build and the obvious repair was to
        // change the 3 - a check that punishes the thing it wants. What the guard is for
        // is that the ask reaches the places a reader actually is, so it names those and
        // allows any surface added later.
        val required = setOf(
            "ui/PrayerAlertsSection.kt",
            "ui/OccasionsScreen.kt",
            "ui/HomeScreen.kt",
        )
        val missing = required - callers.toSet()
        assertEquals(
            "the ask is not mounted where the reader is - missing $missing. " +
                "Callers found: $callers",
            emptySet<String>(),
            missing,
        )
    }
}
