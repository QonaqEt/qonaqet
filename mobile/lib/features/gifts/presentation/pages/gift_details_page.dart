import 'package:flutter/material.dart';

/// Hədiyyə detalları (push-dan açılır: `{type: gift, giftId}`). Məzmun E15-də ("Hədiyyələrim").
class GiftDetailsPage extends StatelessWidget {
  const GiftDetailsPage({required this.giftId, super.key});

  final String giftId;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Hədiyyə')),
        body: const Center(child: Text('Hədiyyə məlumatı tezliklə burada olacaq.')),
      );
}
