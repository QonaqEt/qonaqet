import 'package:flutter/material.dart';
import 'package:google_maps_flutter/google_maps_flutter.dart';

import '../platform/device_location.dart';

/// Xəritədəki nöqtə.
final class MapPin {
  const MapPin({required this.id, required this.point, required this.title, this.subtitle});

  final String id;
  final GeoPoint point;
  final String title;
  final String? subtitle;
}

/// Xəritə widget-i DI ilə verilir: tətbiqdə `google_maps_flutter`, testlərdə platforma görünüşü olmayan fake.
abstract class MapRenderer {
  const MapRenderer();

  Widget build(
    BuildContext context, {
    required GeoPoint center,
    required List<MapPin> pins,
    required void Function(String id) onOpen,
    bool showMyLocation = false,
    double zoom = 13,
  });
}

/// `google_maps_flutter` (flutter.dev). API açarı native tərəfdə: Android `MAPS_API_KEY` gradle xassəsi,
/// iOS `Info.plist` → `GMSApiKey` (mobile/README → Xəritə).
class GoogleMapRenderer extends MapRenderer {
  const GoogleMapRenderer();

  @override
  Widget build(
    BuildContext context, {
    required GeoPoint center,
    required List<MapPin> pins,
    required void Function(String id) onOpen,
    bool showMyLocation = false,
    double zoom = 13,
  }) => GoogleMap(
    initialCameraPosition: CameraPosition(target: LatLng(center.latitude, center.longitude), zoom: zoom),
    myLocationEnabled: showMyLocation,
    myLocationButtonEnabled: showMyLocation,
    mapToolbarEnabled: false,
    markers: {
      for (final pin in pins)
        Marker(
          markerId: MarkerId(pin.id),
          position: LatLng(pin.point.latitude, pin.point.longitude),
          infoWindow: InfoWindow(title: pin.title, snippet: pin.subtitle, onTap: () => onOpen(pin.id)),
        ),
    },
  );
}
