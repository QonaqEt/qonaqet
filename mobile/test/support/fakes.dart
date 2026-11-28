import 'package:flutter/material.dart';

import 'package:qonaqet/core/platform/device_location.dart';
import 'package:qonaqet/core/widgets/geo_map.dart';
import 'package:qonaqet/core/widgets/web_page_view.dart';

/// Testlərdə platforma kanalı yoxdur: sabit nöqtə (default — icazə rədd edilib, Bakı mərkəzi).
class FixedLocation extends DeviceLocation {
  const FixedLocation([this.fix = const LocationFix(GeoPoint.bakuCenter, precise: false)]);

  final LocationFix fix;

  @override
  Future<LocationFix> current() async => fix;
}

/// Platforma görünüşü olmayan xəritə: pin-lər düymə kimi.
class FakeMapRenderer extends MapRenderer {
  const FakeMapRenderer();

  @override
  Widget build(
    BuildContext context, {
    required GeoPoint center,
    required List<MapPin> pins,
    required void Function(String id) onOpen,
    bool showMyLocation = false,
    double zoom = 13,
  }) => ListView(
    key: const Key('fake-map'),
    children: [
      Text('Xəritə ${center.latitude},${center.longitude}'),
      for (final p in pins) TextButton(onPressed: () => onOpen(p.id), child: Text('📍 ${p.title}')),
    ],
  );
}

/// Webview əvəzinə URL-i göstərir.
class FakeWebRenderer extends WebPageRenderer {
  const FakeWebRenderer();

  @override
  Widget build(BuildContext context, Uri url) => Center(child: Text('web: $url'));
}
