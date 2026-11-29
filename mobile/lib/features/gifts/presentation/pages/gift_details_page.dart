import 'package:flutter/material.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/widgets/async_view.dart';
import '../../domain/entities/gift.dart';
import '../../domain/repositories/gift_repository.dart';
import '../widgets/gift_card.dart';
import '../widgets/sent_gift_view.dart';

/// Hədiyyə detalları (siyahıdan və push-dan: `{type: gift, giftId}`): göndərən və ya alıcı görünüşü.
class GiftDetailsPage extends StatelessWidget {
  const GiftDetailsPage({required this.giftId, super.key});

  final String giftId;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Hədiyyə')),
        body: AsyncView<(SentGift?, ReceivedGift?)>(
          load: () => context.get<GiftRepository>().details(giftId),
          builder: (context, data, reload) => switch (data) {
            (final SentGift sent, _) => SentGiftView(gift: sent),
            (_, final ReceivedGift received) => RefreshIndicator(
                onRefresh: reload,
                child: ListView(padding: const EdgeInsets.all(16), children: [ReceivedGiftCard(gift: received.gift)]),
              ),
            _ => const EmptyNote('Hədiyyə tapılmadı.'),
          },
        ),
      );
}
