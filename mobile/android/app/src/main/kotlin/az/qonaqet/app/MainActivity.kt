package az.qonaqet.app

import android.view.WindowManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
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
    }
}
