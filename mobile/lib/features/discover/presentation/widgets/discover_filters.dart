import 'package:flutter/material.dart';

import '../../../business/domain/entities/business.dart';
import '../../../verification/domain/entities/category.dart';

/// Kəşf filtrləri (dəyişməz dəyər).
final class DiscoverFilter {
  const DiscoverFilter({this.type, this.categoryId, this.acceptsNetworkVouchers = false, this.acceptsPool = false});

  final BusinessType? type;

  /// Bu kateqoriya üçün aktiv sosial təklifi olan bizneslər.
  final String? categoryId;
  final bool acceptsNetworkVouchers;
  final bool acceptsPool;

  DiscoverFilter copyWith({
    BusinessType? Function()? type,
    String? Function()? categoryId,
    bool? acceptsNetworkVouchers,
    bool? acceptsPool,
  }) => DiscoverFilter(
    type: type == null ? this.type : type(),
    categoryId: categoryId == null ? this.categoryId : categoryId(),
    acceptsNetworkVouchers: acceptsNetworkVouchers ?? this.acceptsNetworkVouchers,
    acceptsPool: acceptsPool ?? this.acceptsPool,
  );
}

class DiscoverFilters extends StatelessWidget {
  const DiscoverFilters({required this.filter, required this.categories, required this.onChanged, super.key});

  final DiscoverFilter filter;
  final List<TreatCategory> categories;
  final ValueChanged<DiscoverFilter> onChanged;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    scrollDirection: Axis.horizontal,
    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
    child: Row(
      spacing: 8,
      children: [
        // `null` dəyəri PopupMenu-da "ləğv" sayılır, ona görə indeks: -1 = bütün tiplər.
        PopupMenuButton<int>(
          tooltip: 'Biznes tipi',
          onSelected: (i) => onChanged(filter.copyWith(type: () => i < 0 ? null : BusinessType.values[i])),
          itemBuilder: (_) => [
            const PopupMenuItem(value: -1, child: Text('Bütün tiplər')),
            for (final t in BusinessType.values) PopupMenuItem(value: t.index, child: Text(t.label)),
          ],
          child: Chip(
            avatar: const Icon(Icons.storefront_outlined, size: 18),
            label: Text(filter.type?.label ?? 'Bütün tiplər'),
          ),
        ),
        FilterChip(
          label: const Text('Şəbəkə vauçeri'),
          selected: filter.acceptsNetworkVouchers,
          onSelected: (v) => onChanged(filter.copyWith(acceptsNetworkVouchers: v)),
        ),
        FilterChip(
          label: const Text('Hovuz'),
          selected: filter.acceptsPool,
          onSelected: (v) => onChanged(filter.copyWith(acceptsPool: v)),
        ),
        for (final c in categories)
          ChoiceChip(
            label: Text(c.name),
            selected: filter.categoryId == c.id,
            onSelected: (v) => onChanged(filter.copyWith(categoryId: () => v ? c.id : null)),
          ),
      ],
    ),
  );
}
