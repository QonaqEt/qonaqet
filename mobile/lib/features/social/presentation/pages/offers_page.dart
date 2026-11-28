import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/widgets/async_view.dart';
import '../../domain/entities/offer.dart';
import '../../domain/repositories/social_repository.dart';

/// Aktiv sosial təkliflər (gündəlik, askıda, ısmarlanmış): "Götür" → 30 dəqiqəlik rezerv.
class OffersPage extends StatefulWidget {
  const OffersPage({this.businessId, super.key});

  final String? businessId;

  @override
  State<OffersPage> createState() => _OffersPageState();
}

class _OffersPageState extends State<OffersPage> {
  String? _busy;

  Future<void> _claim(Offer offer) async {
    setState(() => _busy = offer.id);
    final messenger = ScaffoldMessenger.of(context);
    try {
      final claim = await context.get<SocialRepository>().claimOffer(offer.id);
      if (mounted) {
        await context.push(AppPaths.claim(claim.id));
      }
    } on Object catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(errorMessage(e))));
    } finally {
      if (mounted) {
        setState(() => _busy = null);
      }
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Ismarlananlar')),
        body: AsyncView<List<Offer>>(
          load: () => context.get<SocialRepository>().offers(businessId: widget.businessId),
          builder: (context, offers, reload) => RefreshIndicator(
            onRefresh: reload,
            child: offers.isEmpty
                ? ListView(children: const [EmptyNote('Hazırda aktiv təklif yoxdur. Tezliklə yenisi olacaq.')])
                : ListView.separated(
                    itemCount: offers.length,
                    separatorBuilder: (_, _) => const Divider(height: 1),
                    itemBuilder: (context, i) {
                      final o = offers[i];
                      return ListTile(
                        title: Text(o.title),
                        subtitle: Text('${o.businessName} · ${o.donorText} · ${o.available} qalıb'),
                        trailing: FilledButton(
                          // Tema düymələri tam en edir; sətir daxilində kompakt ölçü.
                          style: FilledButton.styleFrom(minimumSize: const Size(88, 40)),
                          onPressed: _busy == null && o.available > 0 ? () => _claim(o) : null,
                          child: const Text('Götür'),
                        ),
                        onTap: () => context.push(AppPaths.business(o.businessId)),
                      );
                    },
                  ),
          ),
        ),
      );
}
