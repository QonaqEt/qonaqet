import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/platform/device_location.dart';
import '../../../../core/widgets/async_view.dart';
import '../../../business/domain/entities/business.dart';
import '../../../business/domain/repositories/business_repository.dart';
import '../../../leaderboard/domain/entities/leaderboard.dart';
import '../../../leaderboard/domain/repositories/leaderboard_repository.dart';
import '../../../social/domain/entities/campaign.dart';
import '../../../social/domain/entities/offer.dart';
import '../../../social/domain/repositories/social_repository.dart';
import '../widgets/home_sections.dart';

/// Ana səhifə (E15-T01): sürətli əməliyyatlar, kampaniya karuseli, yaxın bizneslər, aktiv sosial təkliflər, top-3 reytinq.
/// Hər bölmə öz-özünə yüklənir: biri alınmasa, digərləri görünür.
class HomePage extends StatefulWidget {
  const HomePage({required this.firstName, super.key});

  final String firstName;

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  int _generation = 0;

  Future<void> _refresh() async => setState(() => _generation++);

  @override
  Widget build(BuildContext context) {
    final businesses = context.get<BusinessRepository>();
    final social = context.get<SocialRepository>();
    final leaderboard = context.get<LeaderboardRepository>();
    final location = context.get<DeviceLocation>();

    return Scaffold(
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _refresh,
          // Bölmələr azdır: hamısı bir dəfə qurulur (sürüşdürəndə yenidən yüklənməsin).
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.only(bottom: 24),
            child: Column(
              key: ValueKey(_generation),
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
              HomeHero(firstName: widget.firstName),
              QuickActions(onSelected: (path) => context.push(path)),
              const SectionHeader('Kampaniyalar'),
              AsyncView<List<Campaign>>(
                compact: true,
                load: social.activeCampaigns,
                builder: (context, items, _) => items.isEmpty
                    ? const EmptyNote('Hazırda aktiv kampaniya yoxdur.')
                    : CampaignCarousel(
                        campaigns: items,
                        onOpen: (c) => context.push(AppPaths.treat(campaign: c.id)),
                      ),
              ),
              SectionHeader('Yaxınlıqda', action: 'Hamısı', onAction: () => context.go(AppPaths.discover)),
              AsyncView<List<BusinessSummary>>(
                compact: true,
                load: () async {
                  final fix = await location.current();
                  return businesses.search(
                    BusinessQuery(
                      latitude: fix.point.latitude,
                      longitude: fix.point.longitude,
                      radiusKm: 5,
                      pageSize: 10,
                    ),
                  );
                },
                builder: (context, items, _) => items.isEmpty
                    ? const EmptyNote('Yaxınlıqda hələ partnyor biznes yoxdur.')
                    : NearbyBusinesses(businesses: items, onOpen: (b) => context.push(AppPaths.business(b.slug))),
              ),
              SectionHeader('Ismarlananlar', action: 'Aldıqlarım', onAction: () => context.push(AppPaths.claims)),
              AsyncView<List<Offer>>(
                compact: true,
                load: () => social.offers(),
                builder: (context, items, _) => items.isEmpty
                    ? const EmptyNote('Hazırda aktiv təklif yoxdur. Tezliklə yenisi olacaq.')
                    : ActiveOffers(
                        offers: items.take(5).toList(),
                        onOpen: (o) => context.push(AppPaths.business(o.businessId)),
                      ),
              ),
              SectionHeader('Reytinq · bu ay', action: 'Hamısı', onAction: () => context.push(AppPaths.leaderboard)),
              AsyncView<Leaderboard>(
                compact: true,
                load: () => leaderboard.board(LeaderboardSubject.user, LeaderboardPeriod.month),
                builder: (context, board, _) => board.items.isEmpty
                    ? const EmptyNote('Bu ay hələ heç kim ısmarlamayıb. İlk sən ol!')
                    : TopThree(items: board.items.take(3).toList()),
              ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
