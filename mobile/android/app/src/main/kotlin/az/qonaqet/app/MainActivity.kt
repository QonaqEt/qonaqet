package az.qonaqet.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import android.view.WindowManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val pendingLocation = mutableListOf<MethodChannel.Result>()
    private var pendingDocuments: MethodChannel.Result? = null
    private var documentsMaxBytes = 0L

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

        // Təsdiq sənədləri (E15-T08): sistem seçicisi; limitdən böyük fayl oxunmur, yalnız ölçüsü qaytarılır.
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "az.qonaqet/documents")
            .setMethodCallHandler { call, result ->
                if (call.method == "pick") pickDocuments(call, result) else result.notImplemented()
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

    private fun pickDocuments(call: io.flutter.plugin.common.MethodCall, result: MethodChannel.Result) {
        if (pendingDocuments != null) {
            result.error("busy", null, null)
            return
        }
        val types = call.argument<List<String>>("mimeTypes") ?: listOf("*/*")
        documentsMaxBytes = (call.argument<Number>("maxBytes") ?: 0).toLong()
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = if (types.size == 1) types[0] else "*/*"
            putExtra(Intent.EXTRA_MIME_TYPES, types.toTypedArray())
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, call.argument<Boolean>("multiple") ?: true)
        }
        pendingDocuments = result
        startActivityForResult(intent, DOCUMENTS_REQUEST)
    }

    @Deprecated("FlutterActivity hələ Activity Result API-ni vermir")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != DOCUMENTS_REQUEST) {
            return
        }
        val result = pendingDocuments ?: return
        pendingDocuments = null
        if (resultCode != Activity.RESULT_OK || data == null) {
            result.success(emptyList<Any>())
            return
        }
        val uris = mutableListOf<Uri>()
        data.clipData?.let { clip -> for (i in 0 until clip.itemCount) uris.add(clip.getItemAt(i).uri) }
        if (uris.isEmpty()) data.data?.let { uris.add(it) }
        val limit = documentsMaxBytes
        // Oxu fon axınında: 10 × 5 MB UI-ni bloklamasın.
        Thread {
            val items = uris.map { readDocument(it, limit) }
            runOnUiThread { result.success(items) }
        }.start()
    }

    private fun readDocument(uri: Uri, limit: Long): Map<String, Any?> {
        var name = "sənəd"
        var size = -1L
        contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                cursor.getString(0)?.let { name = it }
                if (!cursor.isNull(1)) size = cursor.getLong(1)
            }
        }
        val mime = contentResolver.getType(uri) ?: "application/octet-stream"
        var bytes: ByteArray? = null
        if (size in 0..limit) {
            bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() }
            size = bytes?.size?.toLong() ?: size
        }
        return mapOf("name" to name, "mimeType" to mime, "size" to size, "bytes" to bytes)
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
        const val DOCUMENTS_REQUEST = 4102
    }
}
