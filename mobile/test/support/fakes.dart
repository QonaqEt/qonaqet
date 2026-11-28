import 'package:qonaqet/core/platform/device_location.dart';

/// Testlərdə platforma kanalı yoxdur: sabit nöqtə (default — icazə rədd edilib, Bakı mərkəzi).
class FixedLocation extends DeviceLocation {
  const FixedLocation([this.fix = const LocationFix(GeoPoint.bakuCenter, precise: false)]);

  final LocationFix fix;

  @override
  Future<LocationFix> current() async => fix;
}
