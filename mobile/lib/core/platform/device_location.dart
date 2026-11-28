import 'dart:async';

import 'package:flutter/services.dart';

/// Coğrafi nöqtə (WGS84).
final class GeoPoint {
  const GeoPoint(this.latitude, this.longitude);

  final double latitude;
  final double longitude;

  /// Bakı mərkəzi (Fəvvarələr meydanı): yerləşmə icazəsi verilməyəndə və ya alınmayanda.
  static const bakuCenter = GeoPoint(40.3700, 49.8350);

  @override
  bool operator ==(Object other) => other is GeoPoint && other.latitude == latitude && other.longitude == longitude;

  @override
  int get hashCode => Object.hash(latitude, longitude);
}

/// Cihazın yerləşməsi: [point] və icazənin verilib-verilmədiyi.
final class LocationFix {
  const LocationFix(this.point, {required this.precise});

  final GeoPoint point;

  /// `false` → Bakı mərkəzi işlədilir (icazə rədd edildi, xidmət söndürülüb və ya cihazda yoxdur).
  final bool precise;
}

/// Yerləşmə tətbiqin öz platforma kanalı ilə (paket yoxdur — CLAUDE.md → Dependency policy): Android `LocationManager`,
/// iOS `CLLocationManager` (`MainActivity` / `AppDelegate`). İcazə rədd ediləndə xəta atılmır — Bakı mərkəzi qaytarılır.
class DeviceLocation {
  const DeviceLocation([MethodChannel? channel]) : _channel = channel ?? defaultChannel;

  static const defaultChannel = MethodChannel('az.qonaqet/location');
  static const timeout = Duration(seconds: 15);

  final MethodChannel _channel;

  Future<LocationFix> current() async {
    try {
      // İcazə dialoqu cavabsız qalsa da ekran gözləməsin.
      final result = await _channel.invokeMapMethod<String, Object?>('current').timeout(timeout);
      final lat = result?['latitude'];
      final lng = result?['longitude'];
      if (lat is num && lng is num) {
        return LocationFix(GeoPoint(lat.toDouble(), lng.toDouble()), precise: true);
      }
    } on PlatformException {
      // denied / disabled / unavailable
    } on TimeoutException {
      // cavab gəlmədi
    } on MissingPluginException {
      // test mühiti, dəstəklənməyən platforma
    }
    return const LocationFix(GeoPoint.bakuCenter, precise: false);
  }
}
