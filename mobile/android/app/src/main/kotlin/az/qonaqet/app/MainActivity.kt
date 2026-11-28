package az.qonaqet.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.os.Build
import android.view.WindowManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val pendingLocation = mutableListOf<MethodChannel.Result>()

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        // QR göstəriləndə ekran parlaqlığı (E14-T10). Yalnız bu pəncərəyə aiddir: tətbiqdən çıxanda sistem
        // parlaqlığı özü qayıdır, "restore" isə pəncərəni yenidən sistem dəyərinə buraxır.
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "az.qonaqet/screen_brightness")
            .setMethodCallHandler { call, result ->
                val value = when (call.method) {
                    "boost" -> WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_FULL
                    "restore" -> WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
                    else -> {
                        result.notImplemented()
                        return@setMethodCallHandler
                    }
                }
                window.attributes = window.attributes.apply { screenBrightness = value }
                result.success(null)
            }

        // Cari yerləşmə (E15): yalnız təxmini, bir dəfəlik. Rədd ediləndə Dart tərəfi Bakı mərkəzini götürür.
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "az.qonaqet/location")
            .setMethodCallHandler { call, result ->
                if (call.method != "current") {
                    result.notImplemented()
                    return@setMethodCallHandler
                }
                if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    readLocation(result)
                    return@setMethodCallHandler
                }
                pendingLocation.add(result)
                if (pendingLocation.size == 1) {
                    requestPermissions(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION), LOCATION_REQUEST)
                }
            }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != LOCATION_REQUEST) {
            return
        }
        val waiting = pendingLocation.toList()
        pendingLocation.clear()
        val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
        waiting.forEach { if (granted) readLocation(it) else it.error("denied", null, null) }
    }

    @SuppressLint("MissingPermission")
    private fun readLocation(result: MethodChannel.Result) {
        val manager = getSystemService(Context.LOCATION_SERVICE) as LocationManager
        val providers = listOf(LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER)
            .filter { manager.isProviderEnabled(it) }
        if (providers.isEmpty()) {
            result.error("disabled", null, null)
            return
        }
        val last = providers.mapNotNull { manager.getLastKnownLocation(it) }.maxByOrNull { it.time }
        if (last != null) {
            result.success(toMap(last))
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            manager.getCurrentLocation(providers.first(), null, mainExecutor) { location ->
                if (location != null) result.success(toMap(location)) else result.error("unavailable", null, null)
            }
        } else {
            result.error("unavailable", null, null)
        }
    }

    private fun toMap(location: Location) = mapOf("latitude" to location.latitude, "longitude" to location.longitude)

    private companion object {
        const val LOCATION_REQUEST = 4101
    }
}
