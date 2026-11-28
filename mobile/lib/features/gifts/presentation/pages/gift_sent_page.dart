import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:share_sheet/share_sheet.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/errors/api_exception.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/widgets/async_view.dart';
import '../../domain/entities/gift.dart';
import '../../domain/repositories/gift_repository.dart';

/// Ödənişdən sonra (E15-T05): uğur animasiyası (Flutter-in daxili API-ləri), sonra paylaşma linki.
/// Link serverdən **bir dəfə** alınır, ekranda göstərilir, kopyalanır və `share_sheet` ilə paylaşılır. İtirilsə,
/// "Hədiyyələrim" → "Linki yenidən ver" yeni link verir.
class GiftSentPage extends StatefulWidget {
  const GiftSentPage({required this.giftId, this.pollEvery = const Duration(seconds: 2), super.key});

  final String giftId;
  final Duration pollEvery;

  /// Ödəniş təsdiqi (consumer) bir neçə saniyə çəkə bilər.
  static const maxPolls = 15;

  @override
  State<GiftSentPage> createState() => _GiftSentPageState();
}

class _GiftSentPageState extends State<GiftSentPage> with SingleTickerProviderStateMixin {
  late final AnimationController _celebrate = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1200),
  );
  SentGift? _gift;
  Uri? _link;
  String? _linkError;
  bool _preparing = true;

  @override
  void initState() {
    super.initState();
    unawaited(_prepare());
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Hərəkəti azaltma seçilibsə animasiya dərhal son vəziyyətdədir.
    if (MediaQuery.disableAnimationsOf(context)) {
      _celebrate.value = 1;
    } else if (!_celebrate.isAnimating && _celebrate.value == 0) {
      unawaited(_celebrate.forward());
    }
  }

  @override
  void dispose() {
    _celebrate.dispose();
    super.dispose();
  }

  Future<void> _prepare() async {
    final gifts = context.get<GiftRepository>();
    try {
      for (var i = 0; i < GiftSentPage.maxPolls && mounted; i++) {
        final gift = await gifts.sent(widget.giftId);
        if (gift != null && gift.status != GiftStatus.awaitingPayment) {
          setState(() => _gift = gift);
          if (gift.canTakeLink) {
            final link = await gifts.shareLink(widget.giftId);
            if (mounted) {
              setState(() => _link = link);
            }
          }
          return;
        }
        await Future<void>.delayed(widget.pollEvery);
      }
      if (mounted) {
        setState(() => _linkError = 'Ödəniş hələ təsdiqlənir. Link "Hədiyyələrim" bölməsində görünəcək.');
      }
    } on ProblemException catch (e) {
      if (mounted) {
        setState(
          () => _linkError = e.code == 'gift_link_already_revealed'
              ? 'Link artıq göstərilib. Lazım olsa "Hədiyyələrim"-də yenisini al.'
              : e.userMessage,
        );
      }
    } on Object catch (e) {
      if (mounted) {
        setState(() => _linkError = errorMessage(e));
      }
    } finally {
      if (mounted) {
        setState(() => _preparing = false);
      }
    }
  }

  Future<void> _share(Uri link) => context.get<ShareSheet>().share(
    '${_gift?.recipientName ?? ''}, sənə QONAQET-dən hədiyyə var 🎁',
    link: link,
    title: 'Hədiyyəni paylaş',
  );

  Future<void> _copy(Uri link) async {
    await Clipboard.setData(ClipboardData(text: link.toString()));
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Link kopyalandı')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final gift = _gift;
    final link = _link;
    final scale = CurvedAnimation(parent: _celebrate, curve: Curves.elasticOut);
    final fade = CurvedAnimation(parent: _celebrate, curve: const Interval(0.4, 1, curve: Curves.easeOut));
    return Scaffold(
      appBar: AppBar(automaticallyImplyLeading: false),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            Center(
              child: RotationTransition(
                turns: Tween<double>(begin: -0.08, end: 0).animate(scale),
                child: ScaleTransition(
                  scale: scale,
                  child: CircleAvatar(
                    radius: 56,
                    backgroundColor: theme.colorScheme.primary,
                    foregroundColor: theme.colorScheme.onPrimary,
                    child: const Icon(Icons.card_giftcard, size: 56),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 24),
            FadeTransition(
              opacity: fade,
              child: Column(
                children: [
                  Text('Hədiyyən hazırdır! 🎉', style: theme.textTheme.headlineLarge, textAlign: TextAlign.center),
                  const SizedBox(height: 8),
                  Text(
                    gift == null
                        ? 'Ödəniş qəbul olundu.'
                        : gift.recipientEmail != null
                        ? '${gift.recipientName} vaxtı çatanda email ilə xəbər alacaq.'
                        : 'İndi linki ${gift.recipientName} ilə paylaş.',
                    style: theme.textTheme.bodyLarge,
                    textAlign: TextAlign.center,
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),
            if (_preparing) const Center(child: CircularProgressIndicator()),
            if (link != null) ...[
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      SelectableText(link.toString(), key: const Key('share-link')),
                      const SizedBox(height: 8),
                      Text(
                        'Link yalnız bir dəfə göstərilir və hədiyyənin açarıdır — yalnız alıcı ilə paylaş.',
                        style: theme.textTheme.bodySmall,
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 12),
              FilledButton.icon(
                icon: const Icon(Icons.share),
                label: const Text('Paylaş'),
                onPressed: () => _share(link),
              ),
              const SizedBox(height: 8),
              OutlinedButton.icon(icon: const Icon(Icons.copy), label: const Text('Kopyala'), onPressed: () => _copy(link)),
            ],
            if (_linkError case final error?) Text(error, textAlign: TextAlign.center),
            const SizedBox(height: 24),
            TextButton(onPressed: () => context.go(AppPaths.gifts), child: const Text('Hədiyyələrimə keç')),
            TextButton(onPressed: () => context.go(AppPaths.home), child: const Text('Ana səhifə')),
          ],
        ),
      ),
    );
  }
}
