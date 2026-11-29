import 'package:code_scanner/code_scanner.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/widgets/async_view.dart';
import '../../../../core/widgets/code_entry.dart';
import '../../domain/entities/day_redemptions.dart';
import '../../domain/entities/staff_business.dart';
import '../../domain/repositories/business_mode_repository.dart';
import '../providers/business_mode_store.dart';
import '../widgets/business_switcher.dart';
import '../widgets/quick_stats.dart';
import 'redeem_page.dart';

/// Biznes rejiminin ana ekranı (piştaxta): biznes seçicisi, təhvil girişi və qısa yollar.
/// İstifadəçi rejiminə qayıtmaq üçün AppBar-da düymə var.
class BusinessHomePage extends StatefulWidget {
  const BusinessHomePage({super.key});

  @override
  State<BusinessHomePage> createState() => _BusinessHomePageState();
}

class _BusinessHomePageState extends State<BusinessHomePage> {
  late final BusinessModeStore _store = context.get<BusinessModeStore>();

  @override
  void initState() {
    super.initState();
    _store.load();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: _store,
    builder: (context, _) => Scaffold(
      appBar: AppBar(
        title: BusinessSwitcher(store: _store),
        actions: [
          IconButton(
            tooltip: 'İstifadəçi rejimi',
            icon: const Icon(Icons.person_outline),
            onPressed: () => context.go(AppPaths.profile),
          ),
        ],
      ),
      body: _body(context),
    ),
  );

  Widget _body(BuildContext context) {
    if (_store.error case final error? when _store.businesses == null) {
      return ErrorRetry(message: errorMessage(error), onRetry: () => _store.load(force: true));
    }
    final businesses = _store.businesses;
    if (businesses == null) {
      return const Center(child: CircularProgressIndicator());
    }
    final business = _store.selected;
    if (business == null) {
      return ListView(
        children: const [EmptyNote('Aktiv biznesiniz yoxdur. Müraciətiniz təsdiqləndikdən sonra biznes rejimi açılacaq.')],
      );
    }
    return RefreshIndicator(
      onRefresh: () => _store.load(force: true),
      child: ListView(
        key: ValueKey(business.id),
        padding: const EdgeInsets.all(16),
        children: _sections(context, business),
      ),
    );
  }

  List<Widget> _sections(BuildContext context, StaffBusiness business) => [
    Text(BusinessSwitcher.roleLabel(business.role), style: Theme.of(context).textTheme.labelLarge),
    const SizedBox(height: 8),
    Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Kod yoxla / Təhvil ver', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 12),
            CodeEntry(
              scanner: context.get<CodeScanner>(),
              onCode: (code, _) async {
                await context.push(AppPaths.businessRedeem, extra: RedeemRequest(businessId: business.id, code: code));
                _refreshStats();
              },
            ),
            TextButton.icon(
              onPressed: () async {
                await context.push(AppPaths.businessManualCode(business.id));
                _refreshStats();
              },
              icon: const Icon(Icons.keyboard_outlined),
              label: const Text('Kodu əl ilə yaz və ya skanerlə oxut'),
            ),
            TextButton.icon(
              onPressed: () => context.push(AppPaths.businessManualCode(business.id)),
              icon: const Icon(Icons.keyboard_outlined),
              label: const Text('Kodu əl ilə yaz və ya skanerlə oxut'),
            ),
          ],
        ),
      ),
    ),
    const SizedBox(height: 8),
    Card(
      child: ListTile(
        leading: const Icon(Icons.coffee_outlined),
        title: const Text('Askıda əlavə et'),
        subtitle: const Text('Müştəri kassada başqası üçün ödəyib'),
        trailing: const Icon(Icons.chevron_right),
        onTap: () => context.push(AppPaths.businessSuspended(business.id)),
      ),
    ),
    SectionHeader(
      'Bu gün',
      action: 'Təhvillər',
      onAction: () async {
        await context.push(AppPaths.businessToday(business.id));
        _refreshStats();
      },
    ),
    AsyncView<DayRedemptions>(
      key: ValueKey('stats-${business.id}-$_statsVersion'),
      compact: true,
      load: () => context.get<BusinessModeRepository>().today(business.id),
      builder: (context, day, _) => QuickStats(day: day),
    ),
  ];

  /// Təhvildən sonra ana ekrana qayıdanda statistika yenilənir.
  int _statsVersion = 0;

  void _refreshStats() {
    if (mounted) {
      setState(() => _statsVersion++);
    }
  }
}
