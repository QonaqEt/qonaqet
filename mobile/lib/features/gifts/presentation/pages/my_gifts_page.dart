import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/utils/dates.dart';
import '../../../../core/utils/money.dart';
import '../../../../core/widgets/async_view.dart';
import '../../domain/entities/gift.dart';
import '../../domain/repositories/gift_repository.dart';
import '../widgets/gift_card.dart';

/// "Hədiyyələrim": Alınanlar / Göndərilənlər.
class MyGiftsPage extends StatelessWidget {
  const MyGiftsPage({super.key});

  @override
  Widget build(BuildContext context) => DefaultTabController(
        length: 2,
        child: Scaffold(
          appBar: AppBar(
            title: const Text('Hədiyyələrim'),
            bottom: const TabBar(tabs: [Tab(text: 'Alınanlar'), Tab(text: 'Göndərilənlər')]),
          ),
          body: const TabBarView(children: [_ReceivedTab(), _SentTab()]),
        ),
      );
}

String _summary(GiftKind kind, List<GiftLine> items, int remainingQepik) => kind == GiftKind.items
    ? items.map((l) => '${l.qty} × ${l.title}').join(', ')
    : 'Qalıq: ${Money.format(remainingQepik)}';

class _ReceivedTab extends StatelessWidget {
  const _ReceivedTab();

  @override
  Widget build(BuildContext context) => AsyncView<List<ReceivedGift>>(
        load: () => context.get<GiftRepository>().receivedList(),
        builder: (context, gifts, reload) => RefreshIndicator(
          onRefresh: reload,
          child: gifts.isEmpty
              ? ListView(children: const [EmptyNote('Hələ hədiyyə almamısan. Gələndə burada görünəcək 🎁')])
              : ListView.separated(
                  itemCount: gifts.length,
                  separatorBuilder: (_, _) => const Divider(height: 1),
                  itemBuilder: (context, i) {
                    final r = gifts[i];
                    final g = r.gift;
                    return ListTile(
                      leading: CircleAvatar(backgroundColor: giftAccent(context, g.theme), child: Text(g.theme.emoji)),
                      title: Text(g.senderName),
                      subtitle: Text(_summary(g.kind, g.items, g.remainingQepik)),
                      trailing: Text(
                        g.isRedeemable ? BakuTime.date(g.expiresAt) : g.status.label,
                        style: Theme.of(context).textTheme.labelSmall,
                      ),
                      onTap: () => context.push(AppPaths.gift(r.id)),
                    );
                  },
                ),
        ),
      );
}

class _SentTab extends StatelessWidget {
  const _SentTab();

  @override
  Widget build(BuildContext context) => AsyncView<List<SentGift>>(
        load: () => context.get<GiftRepository>().sentList(),
        builder: (context, gifts, reload) => RefreshIndicator(
          onRefresh: reload,
          child: gifts.isEmpty
              ? ListView(
                  children: [
                    const EmptyNote('Hələ hədiyyə göndərməmisən.'),
                    Center(
                      child: FilledButton(onPressed: () => context.push(AppPaths.sendGift()), child: const Text('Hədiyyə et')),
                    ),
                  ],
                )
              : ListView.separated(
                  itemCount: gifts.length,
                  separatorBuilder: (_, _) => const Divider(height: 1),
                  itemBuilder: (context, i) {
                    final g = gifts[i];
                    return ListTile(
                      leading: CircleAvatar(backgroundColor: giftAccent(context, g.theme), child: Text(g.theme.emoji)),
                      title: Text(g.recipientName),
                      subtitle: Text(_summary(g.kind, g.items, g.remainingQepik)),
                      trailing: Text(g.status.label, style: Theme.of(context).textTheme.labelSmall),
                      onTap: () async {
                        await context.push(AppPaths.gift(g.id));
                        await reload();
                      },
                    );
                  },
                ),
        ),
      );
}
