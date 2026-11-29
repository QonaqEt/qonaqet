import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/widgets/async_view.dart';
import '../../domain/entities/gift.dart';
import '../../domain/repositories/gift_repository.dart';
import '../widgets/gift_card.dart';

/// `{PublicBaseUrl}/g/:token` tətbiqdə açılanda (App Links / Universal Links).
///
/// Giriş tələb etmir. Token bearer credential-dır: ekranda göstərilmir və loglanmır.
/// "Hesabıma əlavə et" girişdən sonra hədiyyəni hesaba bağlayır; link isə işləməyə davam edir.
class GiftLinkPage extends StatefulWidget {
  const GiftLinkPage({required this.token, required this.signedIn, required this.onSignIn, super.key});

  final String token;
  final bool signedIn;

  /// Giriş ekranına keçid; girişdən sonra bu səhifəyə qayıdılır.
  final VoidCallback onSignIn;

  @override
  State<GiftLinkPage> createState() => _GiftLinkPageState();
}

class _GiftLinkPageState extends State<GiftLinkPage> {
  bool _busy = false;

  Future<void> _claim(Future<void> Function() reload) async {
    if (!widget.signedIn) {
      widget.onSignIn();
      return;
    }
    setState(() => _busy = true);
    final messenger = ScaffoldMessenger.of(context);
    try {
      final received = await context.get<GiftRepository>().claimToAccount(widget.token);
      messenger.showSnackBar(const SnackBar(content: Text('Hədiyyə hesabına əlavə olundu 🎉')));
      if (mounted) {
        context.go(AppPaths.gift(received.id));
      }
    } on Object catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(errorMessage(e))));
      await reload();
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Sənə hədiyyə var 🎁')),
        body: AsyncView<PublicGift>(
          load: () => context.get<GiftRepository>().openPublic(widget.token),
          builder: (context, gift, reload) => ListView(
            padding: const EdgeInsets.all(16),
            children: [
              ReceivedGiftCard(gift: gift),
              const SizedBox(height: 16),
              if (gift.isClaimedToAccount)
                const Text('Bu hədiyyə hesaba əlavə olunub. Onu "Hədiyyələrim"-də də tapa bilərsən.', textAlign: TextAlign.center)
              else if (gift.isRedeemable)
                FilledButton.icon(
                  icon: const Icon(Icons.person_add_alt_1),
                  label: const Text('Hesabıma əlavə et'),
                  onPressed: _busy ? null : () => _claim(reload),
                ),
            ],
          ),
        ),
      );
}
