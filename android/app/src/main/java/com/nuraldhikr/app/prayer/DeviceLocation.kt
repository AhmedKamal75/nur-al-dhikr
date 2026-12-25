package com.nuraldhikr.app.prayer

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.LocationManager
import android.os.Build

/**
 * The reader's place, from the device.
 *
 * COARSE is enough and it is the smaller ask: a prayer time is a property of a
 * region, not of a street, and asking for fine location to compute an angle would
 * be asking for more than the calculation needs.
 *
 * Last known is tried first because it needs no callback and is instant; a single
 * update follows when there is nothing cached. Nothing here runs on its own - the
 * settings screen asks, the reader answers, and only then is this called.
 */
object DeviceLocation {

    fun hasPermission(context: Context): Boolean =
        context.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) ==
            PackageManager.PERMISSION_GRANTED

    /** The freshest place the system already has, or null. */
    @SuppressLint("MissingPermission")
    fun lastKnown(context: Context): Pair<Double, Double>? {
        if (!hasPermission(context)) return null
        val manager = context.getSystemService(LocationManager::class.java) ?: return null
        val providers = listOf(LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER)
        val best = providers.mapNotNull { provider ->
            runCatching { manager.getLastKnownLocation(provider) }.getOrNull()
        }.maxByOrNull { it.time }
        return best?.let { it.latitude to it.longitude }
    }

    /** The permission name to request, kept here so the UI does not spell it twice. */
    fun permission(): String = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        Manifest.permission.ACCESS_COARSE_LOCATION
    } else {
        Manifest.permission.ACCESS_COARSE_LOCATION
    }
}
