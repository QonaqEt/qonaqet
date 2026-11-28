import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/platform/device_location.dart';
import '../../../../core/widgets/async_view.dart';
import '../../../../core/widgets/geo_map.dart';
import '../../../business/domain/entities/business.dart';
import '../../../business/domain/repositories/business_repository.dart';
import '../../../social/domain/repositories/social_repository.dart';
import '../../../verification/domain/entities/category.dart';
import '../../../verification/domain/repositories/category_repository.dart';
import '../widgets/discover_filters.dart';

/// Kəşf et (E15-T02): siyahı ↔ xəritə, filtrlər (biznes tipi, kateqoriya təklifləri, şəbəkə vauçeri, hovuz).
/// Yerləşmə icazəsi verilməsə Bakı mərkəzi ilə davam edir və bunu deyir.
class DiscoverPage extends StatefulWidget {
  const DiscoverPage({super.key});

  @override
  State<DiscoverPage> createState() => _DiscoverPageState();
}

class _DiscoverPageState extends State<DiscoverPage> {
  static const radiusKm = 20.0;

  DiscoverFilter _filter = const DiscoverFilter();
  bool _map = false;
  LocationFix? _fix;
  int _generation = 0;

  Future<List<BusinessSummary>> _load() async {
    var fix = _fix;
    if (fix == null) {
      fix = await context.get<DeviceLocation>().current();
      if (!mounted) {
        return const [];
      }
      setState(() => _fix = fix);
    }
    final businesses = context.get<BusinessRepository>();
    final social = context.get<SocialRepository>();
    final searching = businesses.search(
      BusinessQuery(
        latitude: fix.point.latitude,
        longitude: fix.point.longitude,
        radiusKm: radiusKm,
        type: _filter.type,
        acceptsPool: _filter.acceptsPool ? true : null,
        acceptsNetworkVouchers: _filter.acceptsNetworkVouchers ? true : null,
      ),
    );
    final categoryId = _filter.categoryId;
    final offers = categoryId == null ? null : social.offers(categoryId: categoryId);
    final items = await searching;
    if (offers == null) {
      return items;
    }
    final withOffers = {for (final o in await offers) o.businessId};
    return [for (final b in items) if (withOffers.contains(b.id)) b];
  }

  void _setFilter(DiscoverFilter filter) => setState(() {
    _filter = filter;
    _generation++;
  });

  @override
  Widget build(BuildContext context) {
    final categories = context.get<CategoryRepository>();
    return Scaffold(
      appBar: AppBar(
        title: const Text('Kəşf et'),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: SegmentedButton<bool>(
              showSelectedIcon: false,
              segments: const [
                ButtonSegment(value: false, icon: Icon(Icons.list), tooltip: 'Siyahı'),
                ButtonSegment(value: true, icon: Icon(Icons.map_outlined), tooltip: 'Xəritə'),
              ],
              selected: {_map},
              onSelectionChanged: (s) => setState(() => _map = s.first),
            ),
          ),
        ],
      ),
      body: Column(
        children: [
          AsyncView<List<TreatCategory>>(
            compact: true,
            load: categories.list,
            builder: (context, items, _) =>
                DiscoverFilters(filter: _filter, categories: items, onChanged: _setFilter),
          ),
          if (_fix case LocationFix(precise: false))
            const LocationNotice(),
          Expanded(
            child: AsyncView<List<BusinessSummary>>(
              key: ValueKey(_generation),
              load: _load,
              builder: (context, items, reload) {
                if (_map) {
                  return BusinessMap(
                    center: _fix?.point ?? GeoPoint.bakuCenter,
                    showMyLocation: _fix?.precise ?? false,
                    businesses: items,
                    onOpen: _open,
                  );
                }
                if (items.isEmpty) {
                  return const EmptyNote('Bu filtrlərə uyğun biznes tapılmadı.');
                }
                return RefreshIndicator(
                  onRefresh: reload,
                  child: ListView.separated(
                    itemCount: items.length,
                    separatorBuilder: (_, _) => const Divider(height: 1),
                    itemBuilder: (context, i) => BusinessTile(business: items[i], onTap: () => _open(items[i])),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  void _open(BusinessSummary business) => context.push(AppPaths.business(business.slug));
}

class LocationNotice extends StatelessWidget {
  const LocationNotice({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Container(
      width: double.infinity,
      color: theme.colorScheme.surfaceContainerHighest,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Text(
        'Yerləşməyə icazə yoxdur — bizneslər Bakı mərkəzinə görə göstərilir.',
        style: theme.textTheme.bodySmall,
      ),
    );
  }
}

class BusinessTile extends StatelessWidget {
  const BusinessTile({required this.business, required this.onTap, super.key});

  final BusinessSummary business;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final b = business;
    final tags = [
      b.type.label,
      if (b.acceptsNetworkVouchers) 'Şəbəkə vauçeri',
      if (b.acceptsPool) 'Hovuz',
    ];
    return ListTile(
      title: Text(b.name),
      subtitle: Text('${tags.join(' · ')}\n${b.address}'),
      isThreeLine: true,
      trailing: b.distanceLabel == null ? null : Text(b.distanceLabel!),
      onTap: onTap,
    );
  }
}

class BusinessMap extends StatelessWidget {
  const BusinessMap({
    required this.center,
    required this.businesses,
    required this.onOpen,
    this.showMyLocation = false,
    super.key,
  });

  final GeoPoint center;
  final List<BusinessSummary> businesses;
  final void Function(BusinessSummary business) onOpen;
  final bool showMyLocation;

  @override
  Widget build(BuildContext context) => context.get<MapRenderer>().build(
    context,
    center: center,
    showMyLocation: showMyLocation,
    pins: [
      for (final b in businesses)
        MapPin(id: b.id, point: GeoPoint(b.latitude, b.longitude), title: b.name, subtitle: b.type.label),
    ],
    onOpen: (id) => onOpen(businesses.firstWhere((b) => b.id == id)),
  );
}
