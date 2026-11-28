import 'dart:async';

import 'package:flutter/material.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/utils/money.dart';
import '../../../../core/widgets/web_page_view.dart';
import '../../domain/entities/payment.dart';
import '../../domain/repositories/payment_repository.dart';

/// Ödəniş (CLAUDE.md → Payments): Payriff səhifəsi `webview_flutter`-də açılır, status isə serverdən poll edilir
/// (`GET payments/{id}`) — callback/redirect-ə güvənilmir. Nəticə [PaymentOutcome] kimi geri qaytarılır.
class PaymentPage extends StatefulWidget {
  const PaymentPage({required this.request, this.pollEvery = const Duration(seconds: 3), super.key});

  final PaymentRequest request;
  final Duration pollEvery;

  @override
  State<PaymentPage> createState() => _PaymentPageState();
}

class _PaymentPageState extends State<PaymentPage> {
  Timer? _timer;
  bool _checking = false;
  PaymentStatus? _final;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(widget.pollEvery, (_) => _check());
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _check() async {
    if (_checking || _final != null) {
      return;
    }
    _checking = true;
    try {
      final payment = await context.get<PaymentRepository>().get(widget.request.paymentId);
      if (!mounted || !payment.isFinal) {
        return;
      }
      _timer?.cancel();
      if (payment.isPaid) {
        Navigator.of(context).pop(PaymentOutcome.paid);
      } else {
        setState(() => _final = payment.status);
      }
    } on Object {
      // Şəbəkə xətası: növbəti poll yenidən cəhd edir.
    } finally {
      _checking = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final failed = _final;
    return Scaffold(
      appBar: AppBar(
        title: Text('Ödəniş · ${Money.format(widget.request.amountQepik)}'),
        leading: IconButton(
          icon: const Icon(Icons.close),
          tooltip: 'Bağla',
          onPressed: () => Navigator.of(context).pop(PaymentOutcome.closed),
        ),
      ),
      body: failed != null
          ? Center(
              child: Padding(
                padding: const EdgeInsets.all(32),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      failed == PaymentStatus.expired ? 'Ödənişin vaxtı bitdi.' : 'Ödəniş alınmadı.',
                      style: theme.textTheme.titleMedium,
                    ),
                    const SizedBox(height: 8),
                    const Text('Kartınızdan pul tutulmayıb. Yenidən cəhd edə bilərsiniz.', textAlign: TextAlign.center),
                    const SizedBox(height: 16),
                    FilledButton(
                      onPressed: () => Navigator.of(context).pop(PaymentOutcome.failed),
                      child: const Text('Geri qayıt'),
                    ),
                  ],
                ),
              ),
            )
          : Column(
              children: [
                if (widget.request.notice case final notice?)
                  Container(
                    width: double.infinity,
                    color: theme.colorScheme.surfaceContainerHighest,
                    padding: const EdgeInsets.all(12),
                    child: Text(notice, style: theme.textTheme.bodySmall),
                  ),
                Expanded(child: context.get<WebPageRenderer>().build(context, widget.request.paymentUrl)),
              ],
            ),
    );
  }
}
