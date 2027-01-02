package com.nuraldhikr.app.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.nuraldhikr.app.R
import com.nuraldhikr.app.alerts.AlertPermissions
import com.nuraldhikr.app.alerts.PrayerAlerts
import com.nuraldhikr.app.prayer.CityDirectory
import com.nuraldhikr.app.prayer.DeviceLocation
import com.nuraldhikr.app.prayer.PrayerEngine
import com.nuraldhikr.app.prayer.PrayerSettings

/**
 * The place, the method, and the two grants - asked here rather than at launch.
 *
 * Asking at first launch is a stranger asking for something. Asking here is the app
 * explaining what it needs at the moment it needs it: the reader has just chosen a
 * city, so the sentence that follows is about their prayer alerts and not about the
 * app's permissions.
 *
 * Three honest states, and the screen says which one it is in:
 *  - no city: nothing is armed, and the line says so rather than showing a prayer
 *    screen that looks live and is not;
 *  - a city, notifications refused: the alerts exist and will not be seen;
 *  - a city, exact refused: they arrive within about fifteen minutes at best, later
 *    after a long sleep - the words ALERTS.md allows, never "on time".
 */
@Composable
fun PrayerAlertsSection(modifier: Modifier = Modifier) {
    val context = LocalContext.current
    var settings by remember { mutableStateOf(PrayerSettings.load(context)) }
    var refresh by remember { mutableStateOf(0) }
    // Re-read after any change so the state line is never a stale copy of the truth.
    val current = remember(refresh) { PrayerSettings.load(context) }
    settings = current

    // A permission request needs a host that can answer it. A preview or a test
    // host has none, and asking there threw before the screen could be drawn - so
    // the launchers exist only where there is something to launch into, and the
    // section still renders everywhere. The asks are the same asks; what changes is
    // whether this host can carry them.
    // THE LOCATION ASK COMES FROM THE SAME PLACE AS THE NOTIFICATION ASK, and the
    // sheet this section may be inside is closed before the request goes out.
    //
    // closeOurSurface IS NOT PASSED HERE, AND THAT IS ONLY CORRECT WHILE THIS SECTION IS
    // INLINE. It defaults to a no-op, so nothing is closed - which is right today because
    // the alerts section sits in the scrolling settings page and there is no surface of
    // ours for the system dialog to hide behind. If this section ever moves into a sheet,
    // a dialog or a bottom bar, the mechanism that stops his video's fault is already in
    // LocationAsk and this call site will not use it: pass `closeOurSurface = { ... }`
    // when that move happens, or the request will be raised while our own surface is
    // still on screen and can be swallowed exactly as it was on the web.
    val locationPermission = rememberLocationAsk(onResult = { granted ->
        if (granted) {
            DeviceLocation.lastKnown(context)?.let { (lat, lon) ->
                PrayerSettings.save(context, current.copy(latitude = lat, longitude = lon))
                PrayerAlerts.refresh(context)
                refresh++
            }
        }
    })

    val isArabic = androidx.compose.ui.platform.LocalConfiguration.current.locales[0].language == "ar"

    Column(
        modifier = modifier,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(
            text = stringResource(R.string.alerts_section_title),
            style = MaterialTheme.typography.titleSmall,
            modifier = Modifier.testTag("alerts-section-title"),
        )

        // THE STATE LINE. One sentence, and it is the truth rather than a wish.
        // A CHOSEN CITY IS NOT ALWAYS THE READER'S CITY. A reader in Cairo who picks
        // Mecca gets Mecca's clock, which is right for the place and wrong for them;
        // saying it in one sentence is the only thing that stops the alert misleading
        // someone. The reverse matters too: a traveller wants the confirmation.
        val deviceZone = java.time.ZoneId.systemDefault().id
        val zoneDiffers = current.isSet && current.zone != deviceZone
        val stateLine = when {
            !current.isSet -> stringResource(R.string.alerts_no_city)
            !AlertPermissions.notificationsGranted(context) -> stringResource(R.string.alerts_no_notifications)
            !AlertPermissions.exactGranted(context) -> stringResource(R.string.alert_degraded_sentence)
            zoneDiffers -> current.placeName?.let {
                stringResource(R.string.alerts_zone_mismatch_city, it, current.zone)
            } ?: stringResource(R.string.alerts_zone_mismatch, current.zone)
            else -> stringResource(R.string.alerts_armed)
        }
        Text(
            text = stateLine,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.testTag("alerts-state"),
        )

        OutlinedButton(
            onClick = {
                if (DeviceLocation.hasPermission(context)) {
                    DeviceLocation.lastKnown(context)?.let { (lat, lon) ->
                        PrayerSettings.save(context, current.copy(latitude = lat, longitude = lon))
                        PrayerAlerts.refresh(context)
                        refresh++
                    }
                } else {
                    locationPermission.ask()
                }
            },
            modifier = Modifier.testTag("alerts-use-location"),
        ) {
            Text(stringResource(R.string.alerts_use_my_location))
        }

        // THE FALLBACK FOR A READER WHO DECLINED LOCATION, BEHIND A TAP.
        //
        // The list of places is long - eight rows of city names - and putting it
        // inline pushed the permission asks, which are the point of this page,
        // below the fold. So the picker opens on demand: the state line and the two
        // asks stay where a reader can see them, and the list is one tap away for
        // the reader who needs it.
        var pickerOpen by remember { mutableStateOf(false) }
        var query by remember { mutableStateOf("") }
        val cities = remember(query) {
            if (query.isBlank()) {
                CityDirectory.all(context).filter { it.region == "me" }.take(8)
            } else {
                CityDirectory.search(context, query, isArabic).take(8)
            }
        }
        // THE CONTROL IS VISIBLE WHEN THE LIST IS NOT. A label with blank space under
        // it reads as a broken screen: the reader looks for the control the label
        // promises and finds nothing. So the collapsed state is a real button that
        // names the city in force - the current place, or the prompt when none is set -
        // and the list opens under it, where the reader was already looking.
        OutlinedButton(
            onClick = { pickerOpen = !pickerOpen },
            modifier = Modifier.testTag("alerts-city-toggle"),
        ) {
            Text(
                current.placeName?.let { stringResource(R.string.alerts_city_current, it) }
                    ?: stringResource(R.string.alerts_city_title),
            )
        }
        if (pickerOpen) {
            androidx.compose.material3.OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                singleLine = true,
                label = { Text(stringResource(R.string.alerts_city_search)) },
                modifier = Modifier.fillMaxWidth().testTag("alerts-city-search"),
            )
            cities.forEach { city ->
                TextButton(
                    onClick = {
                        PrayerSettings.save(
                            context,
                            current.copy(
                                latitude = city.latitude,
                                longitude = city.longitude,
                                zone = city.timezone,
                                placeName = city.name(isArabic),
                            ),
                        )
                        PrayerAlerts.refresh(context)
                        pickerOpen = false
                        refresh++
                    },
                    modifier = Modifier.testTag("alerts-city-${city.id}"),
                ) {
                    Text(city.name(isArabic))
                }
            }
            Text(
                text = stringResource(R.string.alerts_city_approximate),
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }

        Text(
            text = stringResource(R.string.alerts_method_title),
            style = MaterialTheme.typography.labelLarge,
        )
        // A CLEAN EDGE, NOT A FADE. With short labels a chip that runs past the edge is
        // cut at the screen's own boundary, which every scrollable row in the world does
        // and every reader reads as "there is more". A faded chip is neither a clean cut
        // nor a hidden one: it looks like something went wrong in the drawing.
        Row(
            modifier = Modifier
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 0.dp)
                .testTag("alerts-method-row"),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            PrayerEngine.methods.take(6).forEach { method ->
                FilterChip(
                    selected = method.id == current.methodId,
                    onClick = {
                        PrayerSettings.save(context, current.copy(methodId = method.id))
                        // A method change re-arms through the one producer: a stale
                        // time left behind after a change is how a prayer is missed.
                        PrayerAlerts.refresh(context)
                        refresh++
                    },
                    label = { Text(methodLabel(method, isArabic)) },
                    modifier = Modifier.testTag("alerts-method-${method.id}"),
                )
            }
        }

        // THE OPTIONAL BEFORE-REMINDER. Zero is the first chip and the default: the
        // alert is for the time, and the app does not decide how early a reader wants
        // to be told. A field with no control is not a setting, which is why this row
        // exists rather than only the value in the store.
        Text(
            text = stringResource(R.string.alerts_before_title),
            style = MaterialTheme.typography.labelLarge,
        )
        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.testTag("alerts-before-row"),
        ) {
            listOf(0, 5, 10, 15).forEach { minutes ->
                FilterChip(
                    selected = current.beforeMinutes == minutes,
                    onClick = {
                        PrayerSettings.save(context, current.copy(beforeMinutes = minutes))
                        PrayerAlerts.refresh(context)
                        refresh++
                    },
                    label = {
                        Text(
                            if (minutes == 0) stringResource(R.string.alerts_before_none)
                            else digits(minutes, isArabic),
                        )
                    },
                    modifier = Modifier.testTag("alerts-before-$minutes"),
                )
            }
        }

        if (!AlertPermissions.notificationsGranted(context)) {
            Column {
                Text(
                    text = stringResource(R.string.alerts_notifications_reason),
                    style = MaterialTheme.typography.bodySmall,
                )
                // THE ASK IS THE ONE ASK. The sentence above says why the permission
                // matters; the button comes from the single request flow every surface
                // shares, so no other file can raise a permission request of its own.
                NotificationStateAndAsk(
                    showState = false,
                    onResult = { refresh++ },
                )
            }
        }
        if (!AlertPermissions.exactGranted(context)) {
            Column {
                // THE PERMANENT HOME OF A RECURRING FACT. A reboot resets the exact-alarm
                // app-op, so this state can return every restart; a notification for each
                // one would be nagging and the reader would learn to swipe it away. Here
                // it is a state they can find when they care, with the same tap target.
                Text(
                    text = stringResource(R.string.alerts_state_approximate),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.testTag("alerts-state-approximate"),
                )
                Text(
                    text = stringResource(R.string.alerts_exact_reason),
                    style = MaterialTheme.typography.bodySmall,
                )
                TextButton(
                    onClick = {
                        context.startActivity(AlertPermissions.exactAlarmSettingsIntent(context))
                    },
                    modifier = Modifier.testTag("alerts-ask-exact"),
                ) {
                    Text(stringResource(R.string.alerts_allow_exact))
                }
            }
        }
    }
}

/**
 * A method's name in the reader's language.
 *
 * English uses the method's own display name. Arabic uses the web app's
 * prayer.methodRegion.* words: an Arabic screen showing "Muslim World League" is the
 * same fault as an English book name inside an Arabic citation, and this screen is
 * the one that asks the reader to choose.
 */
@Composable
private fun methodLabel(method: PrayerEngine.Method, isArabic: Boolean): String {
    // SHORT NAMES IN THE CHIPS, in both languages. The library's display names are
    // organisation names - "Islamic Society of North America" - and no chip row holds
    // one at phone width. The full name is on the home screen's method line, where a
    // reader who wants it can find it.
    val short = when (method.id) {
        "MWL" -> R.string.method_short_MWL
        "ISNA" -> R.string.method_short_ISNA
        "Egyptian" -> R.string.method_short_Egyptian
        "Karachi" -> R.string.method_short_Karachi
        "UmmAlQura" -> R.string.method_short_UmmAlQura
        "Tehran" -> R.string.method_short_Tehran
        "MoonsightingCommittee" -> R.string.method_short_MoonsightingCommittee
        else -> null
    }
    short?.let { return stringResource(it) }
    if (!isArabic) return method.displayName
    val resource = when (method.id) {
        "MWL" -> R.string.method_region_MWL
        "ISNA" -> R.string.method_region_ISNA
        "Egyptian" -> R.string.method_region_Egyptian
        "Karachi" -> R.string.method_region_Karachi
        "UmmAlQura" -> R.string.method_region_UmmAlQura
        "Tehran" -> R.string.method_region_Tehran
        else -> null
    }
    return resource?.let { stringResource(it) } ?: method.displayName
}

/**
 * Digits follow the language. The English build said ٥ ١٠ ١٥ beside the English word
 * "None", because the chip formatted its number with the mushaf's Arabic-Indic helper -
 * right for a mushaf page, wrong for a settings chip, which is UI copy and belongs to
 * the reader's language.
 */
private fun digits(minutes: Int, isArabic: Boolean): String =
    if (isArabic) com.nuraldhikr.app.mushaf.toArabicDigits(minutes) else minutes.toString()
