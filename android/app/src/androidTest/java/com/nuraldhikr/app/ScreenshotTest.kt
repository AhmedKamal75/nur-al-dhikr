package com.nuraldhikr.app

import android.content.Context
import android.content.res.Configuration
import android.os.Environment
import android.content.ContentValues
import android.graphics.Bitmap
import android.provider.MediaStore
import android.util.Log
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.getBoundsInRoot
import androidx.activity.ComponentActivity
import androidx.activity.compose.LocalActivityResultRegistryOwner
import androidx.activity.result.ActivityResultRegistry
import androidx.activity.result.ActivityResultRegistryOwner
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertTextEquals
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.click
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pinch
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performScrollToNode
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.nuraldhikr.app.mushaf.MushafPageView
import com.nuraldhikr.app.prayer.CountryMethods
import com.nuraldhikr.app.prayer.PrayerEngine
import com.nuraldhikr.app.ui.HomeScreen
import com.nuraldhikr.app.ui.theme.NurShell
import com.nuraldhikr.app.ui.theme.Palette
import com.nuraldhikr.app.ui.theme.ThemeMode
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.Locale

/**
 * The delivery mechanism, not a test.
 *
 * A change reaches the person the app is for as pictures, without him installing
 * anything. Four stills - light and dark, Arabic and English - plus a short
 * sequence of frames showing the countdown actually ticking, because a still
 * cannot show that the app is alive.
 *
 * Capture happens inside the instrumentation, where there is no race with the
 * activity teardown: the composition is ours, the root is ours, and the bitmap
 * is taken from it directly.
 */
@RunWith(AndroidJUnit4::class)
class ScreenshotTest {

    /**
     * THE STILLS ARE COMPOSED IN A HOST THAT CAN CARRY AN ACTIVITY RESULT.
     *
     * `createComposeRule()` provided no activity result registry, and neither did a plain
     * ComponentActivity host in this Compose version: `LocalActivityResultRegistryOwner` was
     * null, `rememberLauncherForActivityResult` returned null, and every screen with a
     * permission ask composed with its ask DISABLED. The settings still photographed that -
     * the notification ask in Material's disabled grey - and it was read as a reader-facing
     * fault by two agents before the semantics were checked beside the picture.
     *
     * So the owner is provided explicitly from the host activity.
     */
    private fun setScreenContent(content: @Composable () -> Unit) {
        val activity = rule.activity
        rule.setContent {
            CompositionLocalProvider(
                LocalActivityResultRegistryOwner provides object : ActivityResultRegistryOwner {
                    override val activityResultRegistry: ActivityResultRegistry =
                        activity.activityResultRegistry
                },
            ) {
                content()
            }
        }
    }

    private companion object {
        const val TAG = "SCREENSHOT"
    }

    // THE HOST HAS TO BE THE APP'S KIND OF HOST, or the stills lie about what a reader
    // sees. createComposeRule() provides no activity result registry, so every screen
    // carrying a permission ask composed with `rememberLauncherForActivityResult`
    // returning null, `canAsk` false, and the button rendered DISABLED - and Material
    // paints a disabled action in the grey that started this whole thread. The picture
    // was of a state the app never enters. A ComponentActivity host carries a registry,
    // so an ask in a still is the ask a reader gets.
    @get:Rule
    val rule = createAndroidComposeRule<ComponentActivity>()

    /** Where the stills are written inside the app, before the shell copies them out. */
    private val localDir: File by lazy {
        File(InstrumentationRegistry.getInstrumentation().targetContext.cacheDir, "screenshots")
            .apply { mkdirs() }
    }

    /** A context whose resources answer in [language], so stringResource follows. */
    private fun localizedContext(language: String): Pair<Context, Configuration> {
        val base = InstrumentationRegistry.getInstrumentation().targetContext
        val config = Configuration(base.resources.configuration)
        config.setLocale(Locale(language))
        config.setLayoutDirection(Locale(language))
        return base.createConfigurationContext(config) to config
    }

    /**
     * The still has to survive the test run and reach the runner.
     *
     * Three routes failed before this one, each for a reason worth keeping:
     *
     * 1. The app's own directory. `connectedDebugAndroidTest` uninstalls the
     *    APK when it finishes, so the files are gone before `adb pull` runs and
     *    `run-as` then answers "unknown package". The app's *external* files
     *    directory is no better: scoped storage refuses `adb pull` there.
     * 2. /data/local/tmp. It belongs to the shell user, so the app cannot
     *    create a file in it.
     * 3. `UiAutomation.executeShellCommandRw`, to let the shell's own `cat`
     *    write the file. The write side worked; the read side then failed with
     *    EBADF, because closing the write descriptor invalidated the one the
     *    pair handed back for stdout.
     *
     * MediaStore is the route that needs no pipe and no privilege: the app
     * inserts into the user's Pictures collection (no permission needed for its
     * own insert on API 29+), writes the PNG, and clears IS_PENDING. The file
     * then sits at /sdcard/Pictures/NurAlDhikr/, which `adb pull` reads and
     * which survives the uninstall.
     *
     * The size is checked here, so a broken capture is a red run rather than a
     * green one with an empty artifact. That check has already earned its keep:
     * it is what turned two runs red instead of shipping nothing quietly.
     */
    private fun save(stillName: String, bitmap: Bitmap) {
        // THE FILENAME CARRIES THE COMMIT, so a still says what it is a picture of.
        // Judging a photograph of one build as the state of another cost a review
        // round; a name that cannot be read without the build order cannot do that.
        val name = stillName.replace(".png", "-${com.nuraldhikr.app.BuildConfig.GIT_SHA}.png")
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val resolver = context.contentResolver
        val pending = ContentValues().apply {
            put(MediaStore.MediaColumns.DISPLAY_NAME, name)
            put(MediaStore.MediaColumns.MIME_TYPE, "image/png")
            put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/NurAlDhikr")
            put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, pending)
            ?: error("MediaStore refused an insert for $name")
        resolver.openOutputStream(uri).use { out ->
            checkNotNull(out) { "no output stream for $name" }
            check(bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)) { "PNG encode failed for $name" }
        }
        resolver.update(uri, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
        val bytes = resolver.openFileDescriptor(uri, "r")?.use { it.statSize } ?: 0L
        Log.i(TAG, "still $name: $bytes bytes at $uri")
        check(bytes > 1024) { "capture $name came out at $bytes bytes" }
    }

    private fun capture(mode: ThemeMode, language: String, name: String) {
        val (context, config) = localizedContext(language)
        val country = CountryMethods.load(context).firstOrNull { it.iso2 == "EG" }
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                // The app's own frame, not a copy of it: the theme, the page,
                // and the reading direction. Composing HomeScreen directly is
                // what produced cream "dark" stills and Arabic laid out LTR.
                NurShell(mode = mode) {
                    HomeScreen(
                    alertsUnarmed = true,
                        latitude = 31.2001,
                        longitude = 29.9187,
                        zone = java.time.ZoneId.of("Africa/Cairo"),
                        locationLabel = if (language == "ar") "الإسكندرية" else "Alexandria",
                        locationIsDevice = false,
                        methodId = CountryMethods.suggestedMethodId(country) ?: "MWL",
                        asr = PrayerEngine.AsrSchool.Standard,
                        country = country,
                    )
                }
            }
        }
        rule.waitForIdle()
        save(name, rule.onRoot().captureToImage().asAndroidBitmap())
    }

    @Test
    fun fourStillsOfTheHomeScreen() {
        captureAllVariants()
    }

    /** One composition, four captures: setContent may only be called once per test. */
    private fun captureAllVariants() {
        var mode by mutableStateOf(ThemeMode.Dark)
        var language by mutableStateOf("ar")
        setScreenContent {
            val (context, config) = remember(language) { localizedContext(language) }
            val country = remember(context) { CountryMethods.load(context).firstOrNull { it.iso2 == "EG" } }
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                // The app's own frame, not a copy of it: the theme, the page,
                // and the reading direction. Composing HomeScreen directly is
                // what produced cream "dark" stills and Arabic laid out LTR.
                NurShell(mode = mode) {
                    HomeScreen(
                        // A fresh install: no place set, so the still shows the line
                        // that says nothing is scheduled. A capture that passes the
                        // composable its own defaults cannot show the state it names.
                        alertsUnarmed = true,
                        latitude = 31.2001,
                        longitude = 29.9187,
                        zone = java.time.ZoneId.of("Africa/Cairo"),
                        locationLabel = if (language == "ar") "الإسكندرية" else "Alexandria",
                        locationIsDevice = false,
                        methodId = CountryMethods.suggestedMethodId(country) ?: "MWL",
                        asr = PrayerEngine.AsrSchool.Standard,
                        country = country,
                    )
                }
            }
        }
        for ((m, l) in listOf(
            ThemeMode.Dark to "ar",
            ThemeMode.Dark to "en",
            ThemeMode.Light to "ar",
            ThemeMode.Light to "en",
        )) {
            mode = m
            language = l
            rule.waitForIdle()
            save("home-${m.id}-$l.png", rule.onRoot().captureToImage().asAndroidBitmap())
        }
    }

    /**
     * The bottom of the screen, which is where the app says what it is: the
     * calculation method, the confidence line that states what has been verified
     * and what has not, and the ways into reading, adhkar and settings. The four
     * stills above stop at the fold, so without these a reader judges a design
     * and never sees the claim that makes it different.
     */
    @Test
    fun theBottomOfTheScreen() {
        var language by mutableStateOf("ar")
        setScreenContent {
            val (context, config) = remember(language) { localizedContext(language) }
            val country = remember(context) { CountryMethods.load(context).firstOrNull { it.iso2 == "EG" } }
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    HomeScreen(
                        // A fresh install: no place set, so the still shows the line
                        // that says nothing is scheduled. A capture that passes the
                        // composable its own defaults cannot show the state it names.
                        alertsUnarmed = true,
                        latitude = 31.2001,
                        longitude = 29.9187,
                        zone = java.time.ZoneId.of("Africa/Cairo"),
                        locationLabel = if (language == "ar") "الإسكندرية" else "Alexandria",
                        locationIsDevice = false,
                        methodId = CountryMethods.suggestedMethodId(country) ?: "MWL",
                        asr = PrayerEngine.AsrSchool.Standard,
                        country = country,
                    )
                }
            }
        }
        for (l in listOf("ar", "en")) {
            language = l
            rule.waitForIdle()
            rule.onNodeWithTag("home-scroll").performScrollToNode(hasTestTag("open-settings"))
            rule.waitForIdle()
            // The still is evidence, not a picture to be interpreted: if the
            // confidence line ever stops rendering, this is a red run naming the
            // node rather than a still of a screen that looks like every other
            // prayer app.
            rule.onNodeWithTag("country-confidence").assertExists()
            save("bottom-dark-$l.png", rule.onRoot().captureToImage().asAndroidBitmap())
        }
    }


    /**
     * THE PAGE IS INK ON PAPER, AND NO LINE OF IT IS FAINTER THAN ANOTHER.
     *
     * This exists because a downscaled preview of this still looked as though its last
     * line had been faded, and neither of us could settle it without measuring: the
     * last line read mean ink 56.4 against 58.2 for the line above, both bottoming at
     * 37 - the same ink, a shorter line. So the check is a number now, and a fade
     * introduced later fails the build instead of being argued about in a preview.
     *
     * Measured on page 534: per-line mean ink runs 50.1-59.7 against a median of
     * 55.3-55.7 on the tablet and the phone, a worst ratio of 1.07. A line faded to
     * half strength would read near 120. The threshold is 1.15 - above every natural
     * line and far below any fade.
     */
    private fun assertInkIsEven(bitmap: Bitmap, label: String) {
        val w = bitmap.width
        val h = bitmap.height
        val px = IntArray(w * h)
        bitmap.getPixels(px, 0, w, 0, 0, w, h)
        fun lum(x: Int, y: Int): Int {
            val p = px[y * w + x]
            val r = (p shr 16) and 0xFF
            val g = (p shr 8) and 0xFF
            val b = p and 0xFF
            return (r * 299 + g * 587 + b * 114) / 1000
        }
        // The paper: rows where most of the width is light. The surface around the page
        // is near-black, so this finds the page's own rows without being told where it is.
        val paperRows = (0 until h).filter { y ->
            (0 until w step 4).count { lum(it, y) > 200 } > (w / 4) / 2
        }
        check(paperRows.size > h / 3) { "$label: the page was not found in the still" }
        val top = paperRows.first()
        val bottom = paperRows.last()

        // THE PAGE'S OWN COLUMNS, because the surface around it is dark and would be
        // counted as ink. The first version measured x = 30..w-30 and found exactly one
        // line on the phone: the page is 985px wide inside a 1080px still, so the dark
        // margin down each side put "ink" on every row and the whole page became one
        // band. On the tablet the margins were 27px and it happened to work - which is
        // the same accident as every other check that passed for the wrong reason.
        val paperCols = (0 until w).filter { x ->
            (top..bottom step 4).count { lum(x, it) > 200 } > (bottom - top + 1) / 8
        }
        check(paperCols.size > w / 3) { "$label: the page's columns were not found in the still" }
        val left = paperCols.first() + 8
        val right = paperCols.last() - 8

        val bands = mutableListOf<IntRange>()
        var start = -1
        for (y in top..bottom) {
            val inkCount = (left until right).count { lum(it, y) < 120 }
            if (inkCount > 5) {
                if (start < 0) start = y
            } else if (start >= 0) {
                bands += start until y
                start = -1
            }
        }
        if (start >= 0) bands += start until bottom

        val means = bands.filter { it.last - it.first >= 12 }.mapNotNull { band ->
            val values = mutableListOf<Int>()
            for (y in band) for (x in left until right) {
                val v = lum(x, y)
                if (v < 120) values += v
            }
            if (values.size < 300) null else values.average()
        }
        check(means.size >= 5) { "$label: only ${means.size} text lines measured" }

        val median = means.sorted()[means.size / 2]
        val last = means.last()
        Log.i(TAG, "$label: ${means.size} lines, median ink %.1f, last line %.1f, ratio %.3f".format(median, last, last / median))
        check(last <= median * 1.15) {
            "$label: the last text line reads mean ink %.1f against a median of %.1f - " +
                "a page of a mushaf is ink on paper and no line of it is fainter than another".format(last, median)
        }
    }

    /**
     * The mushaf page, unscaled, which is the first thing worth looking at: a
     * page that is correct and unscaled before a page that is scaled and wrong.
     * Page 534 is the one Ahmed pointed at - the end of Ar-Rahman running into
     * Al-Waqi'ah, with the surah frame between them.
     */
    @Test
    fun mushafPage534() {
        val (context, config) = localizedContext("ar")
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    MushafPageView(pageNumber = 534)
                }
            }
        }
        rule.waitForIdle()
        val page = rule.onRoot().captureToImage().asAndroidBitmap()
        save("mushaf-534-dark.png", page)
        assertInkIsEven(page, "mushaf-534-dark")
    }

    @Test
    fun mushafPage534Fitted() {
        val (context, config) = localizedContext("ar")
        // The fit is only done when the page as DRAWN is inside the box. A
        // bisection that trusts its own estimate is a control that does not
        // check itself, and that failure already cost a run: the estimate was
        // short by the rosette floor and the tail of the page fell off the
        // screen while the numbers said it fitted.
        var fit: com.nuraldhikr.app.mushaf.FitResult? = null
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    MushafPageView(
                        pageNumber = 534,
                        autoFit = true,
                        onFitResult = { fit = it },
                    )
                }
            }
        }
        rule.waitForIdle()
        val measured = fit ?: error("the page never reported a fit")
        // Printed on success too, not only in the failure message: the scale is
        // the baseline every later still is compared against, and a frame that
        // steals room from the text shows up here as a scale that moved.
        Log.i(
            TAG,
            "fit page 534: scale=${measured.scale} content=${measured.contentHeightPx}px " +
                "box=${measured.boxHeightPx}px scrollRange=${measured.scrollRangePx}px " +
                "overflow=${measured.lineOverflowPx}px",
        )
        check(measured.fits) {
            "rendered page is ${measured.contentHeightPx}px in a ${measured.boxHeightPx}px box at scale ${measured.scale}, ${measured.scrollRangePx}px left to scroll"
        }
        save("mushaf-534-fitted.png", rule.onRoot().captureToImage().asAndroidBitmap())
    }

    /**
     * The theme picker in both languages.
     *
     * The three labels it shows are Arabic string literals in `Theme.kt`, which
     * the scripture-literal test allows because they are UI copy rather than
     * verse - but a literal in the wrong language is a defect a reader sees, so
     * these stills are the check that the English build really says Light and
     * Dark rather than the Arabic words.
     */
    @Test
    fun settingsThemePickerEnglish() = captureSettings("en")

    /**
     * THE COMBINATION THAT HAS TO RESOLVE: the reader picked Light, then picked True
     * Black. The palette wins, so the still must be dark - and the selected swatch must
     * show its ring, since eleven colours with no visible label are hard to tell apart.
     */
    @Test
    fun settingsPaletteAmoledWhileTheReaderChoseLight() = capturePalette(
        mode = ThemeMode.Light,
        palette = Palette.Amoled,
        name = "settings-amoled-light.png",
    )

    /** A second palette in the same row, so the ring is visible on a different swatch. */
    @Test
    fun settingsPaletteSapphire() = capturePalette(
        mode = ThemeMode.Light,
        palette = Palette.Sapphire,
        name = "settings-sapphire.png",
    )

    private fun capturePalette(mode: ThemeMode, palette: Palette, name: String) {
        val (context, config) = localizedContext("en")
        rule.setContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = mode, palette = palette) {
                    com.nuraldhikr.app.ui.SettingsScreen(
                        themeMode = mode,
                        onThemeModeChange = {},
                        palette = palette,
                        onPaletteChange = {},
                        onBack = {},
                    )
                }
            }
        }
        rule.waitForIdle()
        save(name, rule.onRoot().captureToImage().asAndroidBitmap())
    }

    @Test
    fun settingsThemePickerArabic() = captureSettings("ar")

    private fun captureSettings(language: String) {
        val (context, config) = localizedContext(language)
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark, palette = Palette.Default) {
                    com.nuraldhikr.app.ui.SettingsScreen(
                        themeMode = ThemeMode.System,
                        onThemeModeChange = {},
                        palette = Palette.Default,
                        onBack = {},
                    )
                }
            }
        }
        rule.waitForIdle()
        // THE STILL AND THE SEMANTICS HAVE TO AGREE, OR THE STILL IS LYING.
        // The settings still shows the notification ask in the colour Material draws a
        // disabled action in - onSurface at 38% over the surface, rgb(104,103,95) - while
        // the same node in an instrumented composition reports enabled. One of those two
        // is wrong about the same button, so this captures the semantics state into the
        // log right beside the picture. A disabled ask here means the still is a harness
        // artefact; an enabled one means the paint is the defect.
        val askNodes = rule.onAllNodesWithTag("notification-ask").fetchSemanticsNodes()
        var askEnabled = "absent"
        if (askNodes.size == 1) {
            askEnabled = try {
                rule.onNodeWithTag("notification-ask").assertIsEnabled()
                "enabled"
            } catch (e: AssertionError) {
                "DISABLED"
            }
        }
        Log.i("SCREENSHOT", "settings-$language: notification-ask nodes=${askNodes.size} state=$askEnabled")
        save("settings-$language.png", rule.onRoot().captureToImage().asAndroidBitmap())
    }

    /**
     * The grid on the pages that prove it is a grid rather than a paragraph.
     *
     * Page 451 carries the one verse where our text splits a word the print
     * counts as one (37:130, Il-yasin); pages 1 and 2 are the two pages the print
     * sets with eight lines instead of fifteen. A grid that quietly assumed
     * fifteen everywhere would draw both of them wrong, and a paragraph would
     * draw all three without the print's line breaks at all.
     */
    /**
     * The grid on the pages that prove it is a grid rather than a paragraph.
     *
     * Page 451 carries the one verse where our text splits a word the print
     * counts as one (37:130, Il-yasin); pages 1 and 2 are the two pages the print
     * sets with eight lines instead of fifteen. A grid that quietly assumed
     * fifteen everywhere would draw both of them wrong, and a paragraph would
     * draw all three without the print's line breaks at all.
     *
     * One page per test: a compose test rule allows one setContent per test, and
     * the first attempt at looping over the three failed on exactly that.
     */
    @Test
    fun mushafGridPage451() = captureGridPage(451)

    @Test
    fun mushafGridPage1() = captureGridPage(1)

    @Test
    fun mushafGridPage2() = captureGridPage(2)

    /**
     * How the leading ratio comes out in each face.
     *
     * The grid's line breaks are the print's, so the type size is pinned by the
     * widest line fitting the page's width. Amiri Quran is a wide calligraphic
     * face; Uthman Taha's hand in the print is much more compact. This measures
     * the leading ratio each face produces for the same page, because that
     * number decides whether the print's 2:1 leading is reachable at all.
     */
    @Test
    fun mushafRatioAmiriQuran() = measureFace("amiriQuran")

    @Test
    fun mushafRatioScheherazade() = measureFace("scheherazade")

    @Test
    fun mushafRatioAmiri() = measureFace("amiri")

    /**
     * MEASUREMENT, NOT A CAPTURE. This is the only place a face is named explicitly,
     * and it writes no image: it reports what the page measures in that face. Every
     * still of a reading surface takes the app's own face through
     * MushafTypeface.from(null), and MushafCaptureGuardTest fails the build if one
     * ever passes a face of its own.
     */
    private fun measureFace(face: String) {
        var fit: com.nuraldhikr.app.mushaf.FitResult? = null
        val (context, config) = localizedContext("ar")
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    MushafPageView(
                        pageNumber = 534,
                        autoFit = true,
                        typeface = com.nuraldhikr.app.mushaf.MushafTypeface.from(face),
                        onFitResult = { fit = it },
                    )
                }
            }
        }
        rule.waitForIdle()
        val measured = fit ?: error("face $face never reported a fit")
        Log.i(
            TAG,
            "face $face: sp=${measured.fontSizeSp} page=${measured.pageWidthPx}x${measured.pageHeightPx}px " +
                "line=${measured.lineHeightPx}px gap=${measured.worstLineGapPx}px " +
                "ratio=${measured.lineHeightPx / measured.fontSizePx.coerceAtLeast(0.01f)}",
        )
    }

    /** The same page with kashida on, to judge the stretch as a picture. */
    @Test
    fun mushafKashida534() = captureKashida(534)

    @Test
    fun mushafKashida1() = captureKashida(1)

    private fun captureKashida(page: Int) {
        var fit: com.nuraldhikr.app.mushaf.FitResult? = null
        val (context, config) = localizedContext("ar")
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    MushafPageView(
                        pageNumber = page,
                        autoFit = true,
                        paper = com.nuraldhikr.app.mushaf.MushafPaper.Ivory,
                        onFitResult = { fit = it },
                    )
                }
            }
        }
        rule.waitForIdle()
        val measured = fit ?: error("kashida $page never reported a fit")
        Log.i(
            TAG,
            "kashida $page: full=${measured.linesFull} printShort=${measured.linesShortByPrint} " +
                "capShort=${measured.linesShortByCap} worstJoinEm=${measured.worstJoinEm} " +
                "joins=${measured.joinsUsed} untouched=${measured.wordsUntouched}/${measured.wordsTotal} " +
                "sp=${measured.fontSizeSp}",
        )
        // The still is saved BEFORE the assertions: a run that fails on the
        // counts is exactly the run whose picture is worth looking at, and the
        // first version of this test threw before it drew anything.
        save("mushaf-kashida-$page.png", rule.onRoot().captureToImage().asAndroidBitmap())
        // The numbers, asserted rather than read off the picture: on page 534 the
        // page is the one whose line filling the whole design was measured on, so
        // a regression there is a regression in what the page is for. The cap is
        // 3.5em, and a join longer than that means the stretch ran away.
        // THE PROPERTY, NOT A COUNT. The first version asserted that page 534
        // would reach ten full lines at 3.5em; it reaches five, and that
        // assertion was a guess about what a page would do dressed as a test.
        // A count of full lines is also the wrong property: stretching can buy
        // it, so the count goes UP on the page that reads worst. What the page
        // must actually guarantee is that every line is accounted for - it
        // fills, or it is short for a reason the code can name - and that no
        // join runs past the budget.
        if (page == 534) {
        val accounted = measured.linesFull + measured.linesShortByPrint + measured.linesShortByCap
        // The count comes from the page, not from a guess: the first version of
        // this assertion hard-coded 13, and the page has as many lines as it has.
        check(measured.linesTotal > 0 && accounted == measured.linesTotal) {
            "page 534: $accounted of ${measured.linesTotal} lines accounted for " +
                "(full=${measured.linesFull}, printShort=${measured.linesShortByPrint}, " +
                "capShort=${measured.linesShortByCap})"
        }
        // THE CEILING IS A FRACTION OF THE COLUMN, measured on the print, so the
        // check is in the same unit: the longest drawn run, as a fraction of the
        // column, against the print's own maximum. No font constant enters it.
        // The ceiling is the print's longest run, in em: the scale-free unit,
        // measured in the print's own em rather than the app's.
        val ceilingEm = com.nuraldhikr.app.mushaf.LinePlanner.PRINT_RUN_MAX_EM
        check(measured.worstJoinEm <= ceilingEm * 1.15f) {
            "page 534: a run is drawn at ${measured.worstJoinEm}em, past the print's " +
                "${ceilingEm}em ceiling"
        }
        }
    }

    // THE LADDER, IN TATWEELS. The budget is a count of tatweels, so the ladder
    // counts tatweels. The em ladder that came before measured a face at a size
    // and its numbers did not mean the same thing in the next face; these do.
    //
    // The question this pair answers is not "which number is bigger" but
    // whether the budget is per join or per line: 451 has many joins to share
    // the allowance between and 534 has few, so the same count can look right on
    // one page and stretched on the other. Fifteen against eighteen, on both
    // pages, is what decides it.
    // DOES THE PAGE SCALE WITH THE SCREEN, OR DOES THE TYPE STAY ABSOLUTE?
    // The label on the button says the page keeps its shape, and that is honest
    // only if a wider screen gives a bigger page rather than more margin. These
    // two stills are the same page at two widths, with the fit reported.
    @Test
    fun mushafWidthNarrow() = captureAtWidth(360)

    @Test
    fun mushafWidthWide() = captureAtWidth(540)

    private fun captureAtWidth(widthDp: Int) {
        var fit: com.nuraldhikr.app.mushaf.FitResult? = null
        val (context, config) = localizedContext("ar")
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    androidx.compose.foundation.layout.Box(
                        // requiredWidth, not width: the page fills its parent, so
                        // a plain width was overridden and both stills came out
                        // the same page at the same size.
                        modifier = androidx.compose.ui.Modifier.requiredWidth(widthDp.dp)
                    ) {
                        com.nuraldhikr.app.mushaf.MushafGridPage(
                            pageNumber = 534,
                            paper = com.nuraldhikr.app.mushaf.MushafPaper.Ivory,
                            onFitResult = { fit = it },
                            // The app's own default face, not a face named here: a still that
                            // hardcodes a face cannot show the face a reader gets.
                            typeface = com.nuraldhikr.app.mushaf.MushafTypeface.from(null),
                        )
                    }
                }
            }
        }
        rule.waitForIdle()
        val m = fit ?: error("width $widthDp never reported a fit")
        android.util.Log.i(
            TAG,
            "width $widthDp dp: page ${m.pageWidthPx}px wide, type ${m.fontSizePx}px, " +
                "type as a fraction of the page ${m.fontSizePx / m.pageWidthPx}",
        )
        save("mushaf-width-$widthDp.png", rule.onRoot().captureToImage().asAndroidBitmap())
    }


    // THE ADHKAR SCREEN, with the fields that make a dhikr checkable. The point
    // of the still is the grade and the reference: they were in the data and
    // nothing rendered them.
    @Test
    fun adhkarScreen() {
        val (context, config) = localizedContext("ar")
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    com.nuraldhikr.app.adhkar.AdhkarScreen(onBack = {})
                }
            }
        }
        rule.waitForIdle()
        // THE MATN IS THE SCREEN AND THE COUNTER NEVER LEAVES IT. Three claims, all
        // asserted rather than described: the chrome is not there until it is asked
        // for, the counter is on screen while it is not, and the counter is still on
        // screen - in the same place - once the bar is open.
        rule.onNodeWithTag("adhkar-categories").assertDoesNotExist()
        rule.onNodeWithTag("adhkar-title").assertDoesNotExist()
        rule.onNodeWithTag("adhkar-counter").assertExists()
        val counterHidden = rule.onNodeWithTag("adhkar-counter").getBoundsInRoot()
        val root = rule.onRoot().getBoundsInRoot()
        check(counterHidden.bottom.value >= root.bottom.value - 20f) {
            "the counter is not at the foot of the screen: it ends at ${counterHidden.bottom} " +
                "and the screen ends at ${root.bottom}"
        }
        check(counterHidden.top.value > root.bottom.value * 0.6f) {
            "the counter is not at the bottom of the screen at all: it starts at " +
                "${counterHidden.top} on a screen ${root.bottom} tall"
        }
        save("adhkar-screen.png", rule.onRoot().captureToImage().asAndroidBitmap())

        // A tap on the matn slides the bar in, which is the reader's own gesture.
        rule.onNodeWithTag("adhkar-item-text").performTouchInput { click(center) }
        rule.waitForIdle()
        rule.onNodeWithTag("adhkar-categories").assertExists()
        save("adhkar-chrome.png", rule.onRoot().captureToImage().asAndroidBitmap())
        // The counter is drawn ABOVE the bar, so opening the bar must not take it
        // away or move it.
        rule.onNodeWithTag("adhkar-counter").assertExists()
        val counterShown = rule.onNodeWithTag("adhkar-counter").getBoundsInRoot()
        check(
            kotlin.math.abs(counterShown.top.value - counterHidden.top.value) <= 2f &&
                kotlin.math.abs(counterShown.bottom.value - counterHidden.bottom.value) <= 2f,
        ) {
            "opening the chrome moved the counter: $counterHidden -> $counterShown"
        }
    }

    /**
     * THE OCCASIONS LIST, in both languages.
     *
     * The point of the still is the contested marker: a date that may move with the
     * local sighting has to LOOK like one in the surface, not only in the data.
     */
    @Test
    fun occasionsScreenArabic() = captureOccasions("ar")

    @Test
    fun occasionsScreenEnglish() = captureOccasions("en")

    /**
     * THE LIST A READER SEES TONIGHT. The pinned still above proves the layout; this
     * one proves the content, because a pinned date cannot show whether the list
     * filters to occasions still ahead of the device clock.
     */
    @Test
    fun occasionsTonightArabic() = captureOccasionsTonight("ar")

    private fun captureOccasionsTonight(language: String) {
        val (context, config) = localizedContext(language)
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    com.nuraldhikr.app.ui.OccasionsScreen(today = java.time.LocalDate.now(), onBack = {})
                }
            }
        }
        rule.waitForIdle()
        save("occasions-tonight-$language.png", rule.onRoot().captureToImage().asAndroidBitmap())
    }

    private fun captureOccasions(language: String) {
        val (context, config) = localizedContext(language)
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    com.nuraldhikr.app.ui.OccasionsScreen(
                        today = java.time.LocalDate.of(2026, 2, 1),
                        onBack = {},
                    )
                }
            }
        }
        rule.waitForIdle()
        save("occasions-$language.png", rule.onRoot().captureToImage().asAndroidBitmap())
    }

    // THE TWO-NUMBER PLANNER. The print's own page 534 has a typical run of
    // 1.7em and a longest of 2.7em, so the planner spends toward the first and
    // may only reach the second on a line that cannot otherwise reach the edge.
    // These two stills are that rule with no override, one page each.
    @Test
    fun mushafLadder534() = captureLadder(534, null)

    @Test
    fun mushafLadder451() = captureLadder(451, null)

    // THE PRINT'S OWN TYPE PROPORTION. Its em is 0.0394 of its text column; the
    // app's fit lands at 0.032, so the app sets the print's line breaks at a
    // type 24 per cent narrower relative to the column and the stretch has to
    // make up the difference. This still is the same page, same ceiling, at the
    // print's proportion.
    @Test
    fun mushafLadder534PrintType() = captureLadder(534, null, 0.0394f)

    @Test
    fun mushafLadder451PrintType() = captureLadder(451, null, 0.0394f)

    // THE READER, WITH ITS DIAL. The bar carries the mode and the size; the page
    // under it is the same page, and what the dial changes is how much stretch a
    // line may take - not the line breaks, not the ceiling, not the words.
    @Test
    fun mushafReader() {
        val (context, config) = localizedContext("ar")
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    // With the panel callback, because that is the shape the route
                    // uses: five actions in the bar, which is where the previous
                    // four-control row went off the edge.
                    com.nuraldhikr.app.mushaf.MushafReaderScreen(
                        pageNumber = 534,
                        onOpenPanel = {},
                    )
                }
            }
        }
        rule.waitForIdle()
        val reader = rule.onRoot().captureToImage().asAndroidBitmap()
        save("mushaf-reader.png", reader)
        // THE PAGE IS CENTRED, NOT PINNED TO THE TOP. The band above and the band
        // below are the same surface, so they have to be the same size; a page at
        // the top with a quarter of the screen dead under it reads as unfinished.
        // Measured from the paper's own pixels rather than from a layout number,
        // because the paper is what the reader sees.
        val bounds = paperBoundsPx(reader)
        val above = bounds[1]
        val below = reader.height - 1 - bounds[3]
        check(kotlin.math.abs(above - below) <= 8) {
            "the page is not centred: $above px of surface above it and $below px below"
        }
    }

    /**
     * PINCH IN, THEN COME BACK - the two states the reader's size actually has.
     *
     * The size dial is gone: a reader who wants a closer look pinches, and one
     * control takes the page back to the fitted state, which is the only way home
     * once the page is zoomed and panned. These two stills are that pair, and the
     * test asserts the pinch MOVED the page - if the two captures are identical the
     * gesture never landed and the second still would be a picture of nothing.
     */
    @Test
    fun mushafReaderZoomAndFit() {
        val (context, config) = localizedContext("ar")
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    com.nuraldhikr.app.mushaf.MushafReaderScreen(pageNumber = 534, onOpenPanel = {})
                }
            }
        }
        rule.waitForIdle()

        rule.onNodeWithTag("mushaf-page").performTouchInput {
            pinch(
                // Small offsets: the injection fails if a point lands outside the
                // node, and the first attempt used +-260px on a page whose visible
                // height is smaller than that. 120px each way is inside any phone page
                // and still a visible pinch.
                start0 = center + androidx.compose.ui.geometry.Offset(-40f, -40f),
                end0 = center + androidx.compose.ui.geometry.Offset(-120f, -120f),
                start1 = center + androidx.compose.ui.geometry.Offset(40f, 40f),
                end1 = center + androidx.compose.ui.geometry.Offset(120f, 120f),
            )
        }
        rule.waitForIdle()
        val zoomed = rule.onRoot().captureToImage().asAndroidBitmap()
        save("mushaf-reader-zoomed.png", zoomed)

        // THE FIT CONTROL LIVES IN THE CHROME, AND THE CHROME STARTS HIDDEN, so a
        // test that reaches for it without revealing it is testing a node that is
        // not there. Worse, the bar hides itself after four seconds, and a Compose
        // test's idle clock advances through that delay - so the clock is stopped
        // here, the page is tapped to slide the bar in, and it stays in long enough
        // to use. That is the reader's own path, not a shortcut around it.
        rule.mainClock.autoAdvance = false
        rule.onNodeWithTag("mushaf-page").performTouchInput { click(center) }
        rule.mainClock.advanceTimeBy(600)
        rule.onNodeWithTag("mushaf-fit-page").assertExists(
            "the fit control must be reachable from the chrome the reader can open",
        )
        rule.onNodeWithTag("mushaf-fit-page").performClick()
        rule.mainClock.advanceTimeBy(600)
        // The bar, over the fitted page, before it fades: the still that shows the
        // chrome exists and what is on it.
        val chromeShot = rule.onRoot().captureToImage().asAndroidBitmap()
        save("mushaf-reader-chrome.png", chromeShot)
        // Then let the bar go by itself, which is the state the reader is left in.
        rule.mainClock.advanceTimeBy(4_500)
        rule.mainClock.autoAdvance = true
        rule.waitForIdle()
        val fitted = rule.onRoot().captureToImage().asAndroidBitmap()
        save("mushaf-reader-fit.png", fitted)

        val a = java.io.ByteArrayOutputStream().also {
            zoomed.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, it)
        }.toByteArray()
        val b = java.io.ByteArrayOutputStream().also {
            fitted.compress(android.graphics.Bitmap.CompressFormat.PNG, 100, it)
        }.toByteArray()
        check(!a.contentEquals(b)) {
            "the pinch changed nothing, so the fit still proves nothing: the gesture " +
                "never landed on the page"
        }
        // THE PAPER HAS TO ZOOM WITH ITS INK, and this is the assertion that says
        // so. It failed on the first build: the background was drawn before the
        // transform, so the words grew and the page did not, and the still showed
        // ink hanging off its own paper. Comparing the paper's own area is the
        // measure, because it is what a reader sees move.
        val paperZoomed = paperAreaPx(zoomed)
        val paperFitted = paperAreaPx(fitted)
        // AT THIS ZOOM THE PAPER RUNS PAST EVERY EDGE AND THE FRAME IS OFF SCREEN.
        // That is the zoom working, not the frame missing: the page is bigger than
        // the window, so its own gold rule is outside the window too. Said here
        // because the next person to look at mushaf-reader-zoomed.png will see a
        // page with no frame and call it a bug.
        val zoomedPaper = paperBoundsPx(zoomed)
        val fillsWindow = zoomedPaper[0] <= 1 && zoomedPaper[1] <= 1 &&
            zoomedPaper[2] >= zoomed.width - 2 && zoomedPaper[3] >= zoomed.height - 2
        // GROWN OR FILLING THE WINDOW, because the window is the ceiling. On a phone
        // the page is a fifth of the screen and a pinch multiplies its paper area by
        // 1.5; on a tablet the page already fills most of the screen, so the most it
        // can grow is 1.16 and a 20% threshold would fail on a correct build. The
        // claim being tested is that the paper scales with its ink, and a paper that
        // has reached every edge of the window has scaled as far as it can.
        check(fillsWindow || paperZoomed > paperFitted * 1.2f) {
            "the paper neither grew with the type nor reached the window: " +
                "$paperFitted px2 fitted, $paperZoomed px2 zoomed, bounds " +
                "${zoomedPaper.toList()} in a ${zoomed.width}x${zoomed.height} still - " +
                "the background is outside the transform"
        }

        // THE CHROME COVERS NO PAGE PIXEL. It sits in the empty band above the
        // centred page, so the page in the open still has to be pixel-identical to
        // the page in the closed one - same bounds, same pixels inside them. This
        // fails if the bar overlays the first line of scripture, which is the
        // thing it must never do.
        val fittedBounds = paperBoundsPx(fitted)
        val chromeBounds = paperBoundsPx(chromeShot)
        check(fittedBounds.contentEquals(chromeBounds)) {
            "opening the chrome changed the page's bounds: ${fittedBounds.toList()} -> " +
                "${chromeBounds.toList()}"
        }
        check(regionEquals(fitted, chromeShot, fittedBounds)) {
            "the chrome covers the page: pixels inside the page changed when the bar opened"
        }
    }

    // FLOW IS FIXED WITH NO STRETCH AT ALL, not a smaller budget: the ceiling at
    // zero returns before any tatweel is considered, so every line that does not
    // fill naturally ends where its last word ends.
    @Test
    fun mushafFlow534() {
        val (context, config) = localizedContext("ar")
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    // Flow is the reflowing page, not the grid with the stretch
                    // switched off: the lines are the column's, the type is the
                    // reader's, and nothing calls the kashida planner.
                    com.nuraldhikr.app.mushaf.MushafFlowPage(
                        pageNumber = 534,
                        typeSp = 20f,
                    )
                }
            }
        }
        rule.waitForIdle()
        save("mushaf-flow-534.png", rule.onRoot().captureToImage().asAndroidBitmap())
    }

    private fun captureLadder(page: Int, fraction: Float?, typeRatio: Float? = null) {
        var fit: com.nuraldhikr.app.mushaf.FitResult? = null
        val (context, config) = localizedContext("ar")
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    com.nuraldhikr.app.mushaf.MushafGridPage(
                        pageNumber = page,
                        paper = com.nuraldhikr.app.mushaf.MushafPaper.Ivory,
                        onFitResult = { fit = it },
                        runFraction = fraction,
                        typeColumnRatio = typeRatio,
                        // The page's face, named rather than defaulted: the first
                        // ladder ran in Amiri because this entry point still
                        // defaulted to it, so the ladder measured the wrong font.
                        // The app's own default face, not a face named here: a still that
                            // hardcodes a face cannot show the face a reader gets.
                            typeface = com.nuraldhikr.app.mushaf.MushafTypeface.from(null),
                    )
                }
            }
        }
        rule.waitForIdle()
        val m = fit ?: error("ladder $page at $fraction never reported a fit")
        Log.i(
            TAG,
            "ladder $page frac=${fraction ?: "two-number"} type=${typeRatio ?: "fit"}: lines=${m.linesTotal} full=${m.linesFull} printShort=${m.linesShortByPrint} " +
                "capShort=${m.linesShortByCap} worstJoinEm=${m.worstJoinEm} joins=${m.joinsUsed} " +
                "untouched=${m.wordsUntouched}/${m.wordsTotal} sp=${m.fontSizeSp}",
        )
        save("mushaf-ladder-$page${if (typeRatio != null) "-printtype" else ""}.png", rule.onRoot().captureToImage().asAndroidBitmap())
    }

    @Test
    fun mushafPaperIvory() = capturePaper("ivory", com.nuraldhikr.app.mushaf.MushafPaper.Ivory)

    @Test
    fun mushafPaperMadinah() = capturePaper("madinah", com.nuraldhikr.app.mushaf.MushafPaper.Madinah)

    @Test
    fun mushafPaperNight() = capturePaper("night", com.nuraldhikr.app.mushaf.MushafPaper.Night)

    private fun capturePaper(id: String, paper: com.nuraldhikr.app.mushaf.MushafPaper) {
        var fit: com.nuraldhikr.app.mushaf.FitResult? = null
        val (context, config) = localizedContext("ar")
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    MushafPageView(
                        pageNumber = 534,
                        autoFit = true,
                        paper = paper,
                        onFitResult = { fit = it },
                    )
                }
            }
        }
        rule.waitForIdle()
        val measured = fit ?: error("paper $id never reported a fit")
        Log.i(
            TAG,
            "fit paper $id: scale=${measured.scale} sp=${measured.fontSizeSp} " +
                "content=${measured.contentHeightPx}px box=${measured.boxHeightPx}px " +
                "overflow=${measured.lineOverflowPx}px",
        )
        check(measured.fits) { "paper $id does not fit: ${measured.lineOverflowPx}px overflow" }
        save("mushaf-paper-$id.png", rule.onRoot().captureToImage().asAndroidBitmap())
    }

    private fun captureGridPage(page: Int) {
        var fit: com.nuraldhikr.app.mushaf.FitResult? = null
        val (context, config) = localizedContext("ar")
        setScreenContent {
            CompositionLocalProvider(
                LocalContext provides context,
                LocalConfiguration provides config,
            ) {
                NurShell(mode = ThemeMode.Dark) {
                    MushafPageView(
                        pageNumber = page,
                        autoFit = true,
                        onFitResult = { fit = it },
                    )
                }
            }
        }
        rule.waitForIdle()
        val measured = fit ?: error("page $page never reported a fit")
        Log.i(
            TAG,
            "fit page $page: scale=${measured.scale} sp=${measured.fontSizeSp} " +
                "page=${measured.pageWidthPx}x${measured.pageHeightPx}px line=${measured.lineHeightPx}px " +
                "gap=${measured.worstLineGapPx}px box=${measured.boxHeightPx}px " +
                "overflow=${measured.lineOverflowPx}px",
        )
        check(measured.fits) {
            "page $page: rendered ${measured.contentHeightPx}px in a ${measured.boxHeightPx}px box " +
                "at scale ${measured.scale}, ${measured.lineOverflowPx}px of line overflow"
        }
        save("mushaf-grid-$page.png", rule.onRoot().captureToImage().asAndroidBitmap())
    }

    // The countdown frames are gone on purpose. Liveness was never the question
    // these stills answer: Ahmed has watched the countdown tick on his own
    // phone, twice, at the numbers he cares about. Three attempts to film it
    // from an emulator produced three byte-identical frames, because the
    // ticker's delay() does not advance under the compose test clock, and a
    // fourth attempt is not worth a run. The stills show the design; the design
    // is the thing he cannot see without installing.
}

/**
 * The area of the page's own paper in a still, in square pixels.
 *
 * The paper is the only near-white surface on a dark screen, so counting its
 * pixels is enough to tell whether it scaled - and sampling every fourth pixel
 * keeps a two-million-pixel bitmap from costing a second.
 */
private fun paperAreaPx(bitmap: android.graphics.Bitmap): Long {
    var count = 0L
    var y = 0
    while (y < bitmap.height) {
        var x = 0
        while (x < bitmap.width) {
            val p = bitmap.getPixel(x, y)
            val r = (p shr 16) and 0xFF
            val g = (p shr 8) and 0xFF
            val b = p and 0xFF
            if (r > 200 && g > 190 && b > 160) count++
            x += 4
        }
        y += 4
    }
    return count * 16
}

/**
 * The page's own paper in a still: left, top, right, bottom, in pixels.
 *
 * The paper is the only near-white surface on the screen, which is what makes it
 * findable without asking the layout what it thinks it did.
 */
private fun paperBoundsPx(bitmap: android.graphics.Bitmap): IntArray {
    // A PAPER ROW IS MOSTLY PAPER, and that distinction is the point. The first
    // version asked for "a near-white pixel anywhere", and the chrome's own labels
    // are cream ink on the dark bar - so opening the bar moved the page's measured
    // top from 234 px to 56 px and the assertion failed on a build that was right.
    // A row counts only when the paper covers a good share of the width.
    val minSamples = bitmap.width / 5
    var left = bitmap.width
    var top = -1
    var right = -1
    var bottom = -1
    var y = 0
    while (y < bitmap.height) {
        var count = 0
        var first = -1
        var last = -1
        var x = 0
        while (x < bitmap.width) {
            val p = bitmap.getPixel(x, y)
            val r = (p shr 16) and 0xFF
            val g = (p shr 8) and 0xFF
            val b = p and 0xFF
            if (r > 200 && g > 190 && b > 160) {
                count++
                if (first < 0) first = x
                last = x
            }
            x += 2
        }
        if (count >= minSamples) {
            if (top < 0) top = y
            bottom = y
            if (first < left) left = first
            if (last > right) right = last
        }
        y += 2
    }
    if (top < 0) return intArrayOf(0, 0, bitmap.width - 1, bitmap.height - 1)
    return intArrayOf(left, top, right, bottom)
}

/**
 * Whether two stills are identical inside a rectangle.
 *
 * Used to say "the bar covers no page pixel" as a fact rather than as a hope: the
 * page's own bounds are the region, and every pixel in it has to match.
 */
private fun regionEquals(
    a: android.graphics.Bitmap,
    b: android.graphics.Bitmap,
    rect: IntArray,
): Boolean {
    if (a.width != b.width || a.height != b.height) return false
    var y = rect[1]
    while (y <= rect[3]) {
        var x = rect[0]
        while (x <= rect[2]) {
            if (a.getPixel(x, y) != b.getPixel(x, y)) return false
            x += 2
        }
        y += 2
    }
    return true
}
