package com.nuraldhikr.app

import org.junit.Assert.assertEquals
import org.junit.Test
import java.io.File

/**
 * ONE FILE OWNS AlarmManager.
 *
 * The rule the alert layer exists for is that every reminder goes through one
 * scheduler, because otherwise one of the schedulers will be the one that forgot
 * the exact-alarm check - and it will be the prayer alert. A rule nobody can break
 * silently is the only kind that holds, so this test reads the source tree and
 * fails when a second file reaches for AlarmManager.
 *
 * AlertPermissions is the one allowed second reader: it asks
 * `canScheduleExactAlarms()` and never sets or cancels anything.
 */
class AlertSourceGuardTest {

    @Test
    fun `only the scheduler and the permission reader touch AlarmManager`() {
        val root = File("src/main/java/com/nuraldhikr/app")
        val allowed = setOf("alerts/AlertScheduler.kt", "alerts/AlertPermissions.kt")
        val offenders = root.walkTopDown()
            .filter { it.isFile && it.extension == "kt" }
            .map { it.relativeTo(root).invariantSeparatorsPath to it.readText() }
            .filter { (_, text) -> text.contains("AlarmManager") }
            .map { it.first }
            .filterNot { it in allowed }
            .toList()

        assertEquals(
            "these files touch AlarmManager outside the one scheduler:\n" + offenders.joinToString("\n"),
            emptyList<String>(),
            offenders,
        )
    }
}
