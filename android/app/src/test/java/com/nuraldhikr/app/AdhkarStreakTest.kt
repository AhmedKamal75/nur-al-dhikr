package com.nuraldhikr.app

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.nuraldhikr.app.adhkar.AdhkarProgress
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config

/**
 * The streak, checked against known sequences of days rather than against the
 * code's intent.
 *
 * A streak is the kind of number that is wrong in a way nobody notices: it moves
 * on its own as the date changes, so a fault shows up as a plausible number
 * rather than a broken screen. These are the sequences that decide it - a gap
 * breaks it, today not yet started does not, and a single day is a streak of one.
 */
@RunWith(AndroidJUnit4::class)
@Config(sdk = [34])
class AdhkarStreakTest {

    private fun fresh(): AdhkarProgress {
        val context = ApplicationProvider.getApplicationContext<Context>()
        context.getSharedPreferences("nur-adhkar-progress", Context.MODE_PRIVATE).edit().clear().commit()
        return AdhkarProgress(context)
    }

    @Test
    fun `no completions at all is a streak of zero`() {
        assertEquals(0, fresh().streak(LocalDate.of(2026, 12, 25)))
    }

    @Test
    fun `one day alone is a streak of one`() {
        val p = fresh()
        val today = LocalDate.of(2026, 12, 25)
        p.markComplete("adh-mor-001", today)
        assertEquals(1, p.streak(today))
    }

    @Test
    fun `four consecutive days ending today is four`() {
        val p = fresh()
        val today = LocalDate.of(2026, 12, 25)
        for (i in 0 until 4) p.markComplete("adh-mor-001", today.minusDays(i.toLong()))
        assertEquals(4, p.streak(today))
    }

    @Test
    fun `a gap breaks the streak at the gap`() {
        val p = fresh()
        val today = LocalDate.of(2026, 12, 25)
        // today, yesterday, then a missing day, then three more
        p.markComplete("adh-mor-001", today)
        p.markComplete("adh-mor-001", today.minusDays(1))
        p.markComplete("adh-mor-001", today.minusDays(3))
        p.markComplete("adh-mor-001", today.minusDays(4))
        assertEquals(2, p.streak(today))
    }

    @Test
    fun `today not yet started keeps yesterday's streak alive`() {
        val p = fresh()
        val today = LocalDate.of(2026, 12, 25)
        p.markComplete("adh-mor-001", today.minusDays(1))
        p.markComplete("adh-mor-001", today.minusDays(2))
        assertEquals(2, p.streak(today))
    }

    @Test
    fun `a streak that ended two days ago is zero`() {
        val p = fresh()
        val today = LocalDate.of(2026, 12, 25)
        p.markComplete("adh-mor-001", today.minusDays(2))
        p.markComplete("adh-mor-001", today.minusDays(3))
        assertEquals(0, p.streak(today))
    }
}
