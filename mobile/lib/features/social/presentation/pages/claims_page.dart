import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/utils/dates.dart';
import '../../../../core/utils/money.dart';
import '../../../../core/widgets/async_view.dart';
import '../../domain/entities/claim.dart';
import '../../domain/entities/donation.dart';
import '../../domain/repositories/social_repository.dart';

/// "Aldıqlarım" (alıcı kimi claim-lər) və "İsmarladıqlarım" (donor kimi — yalnız aqreqatlar).
class ClaimsPage extends StatelessWidget {
  const ClaimsPage({this.showDonations = false, super.key});

  final bool showDonations;

  @override
  Widget build(BuildContext context) => DefaultTabController(
        length: 2,
        initialIndex: showDonations ? 1 : 0,
        child: Scaffold(
          appBar: AppBar(
            title: const Text('Ismarlananlar'),
            bottom: const TabBar(tabs: [Tab(text: 'Aldıqlarım'), Tab(text: 'İsmarladıqlarım')]),
          ),
          body: const TabBarView(children: [_ClaimsTab(), _DonationsTab()]),
        ),
      );
}

class _ClaimsTab extends StatelessWidget {
  const _ClaimsTab();

  @override
  Widget build(BuildContext context) => AsyncView<List<Claim>>(
        load: () => context.get<SocialRepository>().myClaims(),
        builder: (context, claims, reload) => RefreshIndicator(
          onRefresh: reload,
          child: claims.isEmpty
              ? ListView(
                  children: [
                    const EmptyNote('Hələ heç nə götürməmisən.'),
                    Center(
                      child: OutlinedButton(
                        onPressed: () => context.push(AppPaths.offers()),
                        child: const Text('Aktiv təkliflərə bax'),
                      ),
                    ),
                  ],
                )
              : ListView.separated(
                  itemCount: claims.length,
                  separatorBuilder: (_, _) => const Divider(height: 1),
                  itemBuilder: (context, i) {
                    final c = claims[i];
                    return ListTile(
                      leading: Icon(c.isActive ? Icons.qr_code_2 : Icons.check_circle_outline),
                      title: Text(c.title),
                      subtitle: Text('${c.businessName} · ${c.donorDisplayText}'),
                      trailing: Text(c.statusLabel, style: Theme.of(context).textTheme.labelSmall),
                      onTap: () async {
                        await context.push(AppPaths.claim(c.id));
                        await reload();
                      },
                    );
                  },
                ),
        ),
      );
}

/// Donorun gördüyü yeganə şey: neçə vahid/məbləğ, nə qədəri istifadə olunub. Alıcı haqqında heç nə.
final class DonationsView {
  const DonationsView({required this.offers, required this.pools});

  final List<OfferDonationSummary> offers;
  final List<PoolDonationSummary> pools;
}

class _DonationsTab extends StatelessWidget {
  const _DonationsTab();

  Future<DonationsView> _load(SocialRepository social) async {
    final offers = social.myOfferDonations();
    final pools = social.myPoolDonations();
    return DonationsView(offers: await offers, pools: await pools);
  }

  @override
  Widget build(BuildContext context) => AsyncView<DonationsView>(
        load: () => _load(context.get<SocialRepository>()),
        builder: (context, data, reload) {
          final theme = Theme.of(context);
          final confirmed = data.pools.where((p) => p.status == PoolDonationStatus.confirmed);
          final treated = data.offers.fold<int>(0, (sum, o) => sum + o.redeemed);
          final donated = confirmed.fold<int>(0, (sum, p) => sum + p.amountQepik);
          final used = confirmed.fold<int>(0, (sum, p) => sum + p.usedQepik);
          if (data.offers.isEmpty && data.pools.isEmpty) {
            return ListView(
              children: [
                const EmptyNote('Hələ ısmarlamamısan.'),
                Center(
                  child: FilledButton(onPressed: () => context.push(AppPaths.treat()), child: const Text('Ismarla')),
                ),
              ],
            );
          }
          return RefreshIndicator(
            onRefresh: reload,
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Sənin sayəndə', style: theme.textTheme.labelLarge),
                        Text('$treated nəfər qonaq olunub', key: const Key('treated-total'), style: theme.textTheme.headlineSmall),
                        if (donated > 0) Text('Hovuz və kampaniyalara: ${Money.format(donated)} · istifadə olunub: ${Money.format(used)}'),
                      ],
                    ),
                  ),
                ),
                if (data.offers.isNotEmpty) ...[
                  const SizedBox(height: 16),
                  Text('Məhsul ısmarlamaları', style: theme.textTheme.titleMedium),
                  for (final o in data.offers)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text('${o.totalQuantity} × ${o.title}'),
                      subtitle: Text('${o.businessName} · ${BakuTime.date(o.createdAt)}'),
                      trailing: Text('${o.redeemed} verildi · ${o.remaining} qalıb'),
                    ),
                ],
                if (data.pools.isNotEmpty) ...[
                  const SizedBox(height: 16),
                  Text(
                    'Hovuz və kampaniya ianələri',
                    style: theme.textTheme.titleMedium,
                  ),
                  for (final p in data.pools)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text(Money.format(p.amountQepik)),
                      subtitle: Text(
                        '${p.campaignId == null ? 'Hovuz' : 'Kampaniya'} · ${p.donorDisplay.label} · ${BakuTime.date(p.createdAt)}',
                      ),
                      trailing: Text(switch (p.status) {
                        PoolDonationStatus.pending => 'Ödəniş gözlənilir',
                        PoolDonationStatus.cancelled => 'Ləğv edilib',
                        PoolDonationStatus.confirmed => 'İstifadə: ${Money.format(p.usedQepik)}',
                      }),
                    ),
                ],
              ],
            ),
          );
        },
      );
}
