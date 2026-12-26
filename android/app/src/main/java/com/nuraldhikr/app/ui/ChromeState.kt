package com.nuraldhikr.app.ui

import androidx.compose.foundation.ScrollState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.foundation.gestures.detectTapGestures

/**
 * WHEN THE CHROME LEAVES, and it is not the same answer on every screen.
 *
 * A reading surface hides its bar on a clock: reading is one act, and a reader who
 * tapped to look does not want to tap again to be left alone. A surface whose
 * chrome holds a CHOICE - the adhkar category chips - must not do that: a bar that
 * vanishes while the reader is deciding makes them open it again and again. That
 * one leaves on a scroll or on the choice itself.
 *
 * It is an enum rather than a number so the reason travels with the choice, and so
 * a new surface has to say which one it is instead of inheriting a default.
 */
enum class ChromeHide {
    /** After four seconds, for a surface that is being read. */
    AfterFourSeconds,

    /** On a scroll or on a choice, for a surface whose chrome holds a choice. */
    OnScrollOrChoice,
}

/**
 * Whether a surface's chrome is showing, and the one place that decides.
 *
 * Deliberately not a layout: the reader puts its bar in the empty band above the
 * page and the adhkar screen slides one over the matn, and those are different
 * placements for the same behaviour. What is shared is the state, the hide policy
 * and the gesture - so the policy cannot drift between surfaces the way the
 * duplicated six-name prayer list drifted on the web.
 */
@Stable
class ChromeState(initial: Boolean = false) {
    var visible by mutableStateOf(initial)
        private set

    fun toggle() {
        visible = !visible
    }

    fun show() {
        visible = true
    }

    fun hide() {
        visible = false
    }
}

/**
 * A chrome state that applies [hide] by itself.
 *
 * [scrollState] is only read for [ChromeHide.OnScrollOrChoice]: the surface passes
 * the state it is actually scrolling, so "the reader moved the page" is measured
 * rather than guessed.
 */
@Composable
fun rememberChromeState(
    hide: ChromeHide,
    scrollState: ScrollState? = null,
): ChromeState {
    val state = remember { ChromeState() }
    when (hide) {
        ChromeHide.AfterFourSeconds -> LaunchedEffect(state.visible) {
            if (state.visible) {
                kotlinx.coroutines.delay(4_000)
                state.hide()
            }
        }

        ChromeHide.OnScrollOrChoice -> {
            val offset = scrollState?.value ?: 0
            LaunchedEffect(offset) {
                if (offset > 0 && state.visible) state.hide()
            }
        }
    }
    return state
}

/** A tap on the content toggles the chrome: the reader's own way in. */
fun Modifier.chromeTapToggle(state: ChromeState): Modifier =
    this.pointerInput(state) {
        detectTapGestures { state.toggle() }
    }
