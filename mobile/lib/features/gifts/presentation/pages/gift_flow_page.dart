import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/navigation/app_paths.dart';
import '../../../../core/network/json.dart';
import '../../../../core/widgets/async_view.dart';
import '../../../business/domain/repositories/business_repository.dart';
import '../../../payments/domain/entities/payment.dart';
import '../../domain/entities/gift.dart';
import '../../domain/repositories/gift_repository.dart';
import '../providers/gift_flow_store.dart';
import '../widgets/gift_flow_steps.dart';

/// "Hədiyyə et" axını (E15-T04): 6 addım, sonra ödəniş (webview + status poll) və uğur ekranı.
class GiftFlowPage extends StatefulWidget {
  const GiftFlowPage({this.businessId, this.theme, super.key});

  /// Biznes səhifəsindən gələndə əvvəlcədən seçilir.
  final String? businessId;

  /// Sürətli əməliyyatdan (backend `GiftTheme` adı).
  final String? theme;

  @override
  State<GiftFlowPage> createState() => _GiftFlowPageState();
}

class _GiftFlowPageState extends State<GiftFlowPage> {
  late final GiftFlowStore _store = GiftFlowStore(
    theme: widget.theme == null ? null : parseEnum(widget.theme, GiftTheme.personal, GiftTheme.justBecause),
  );
  late final Future<void> _preset = _loadPreset();
  bool _submitting = false;
  String? _error;

  Future<void> _loadPreset() async {
    final id = widget.businessId;
    if (id != null) {
      _store.chooseBusiness(await context.get<BusinessRepository>().page(id));
    }
  }

  @override
  void dispose() {
    _store.dispose();
    super.dispose();
  }

  void _next() {
    setState(() => _error = _store.errorFor(_store.step));
    if (_error == null) {
      _store.next();
    }
  }

  void _back() {
    setState(() => _error = null);
    if (!_store.back()) {
      context.pop();
    }
  }

  Future<void> _pay() async {
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final draft = _store.draft();
      final started = await context.get<GiftRepository>().create(draft, idempotencyKey: _store.idempotencyKey(draft));
      if (!mounted) {
        return;
      }
      final outcome = await context.push<PaymentOutcome>(
        AppPaths.payment,
        extra: PaymentRequest(
          paymentId: started.paymentId,
          paymentUrl: started.paymentUrl,
          amountQepik: started.amountQepik,
        ),
      );
      if (!mounted) {
        return;
      }
      switch (outcome) {
        case PaymentOutcome.paid:
          context.pushReplacement(AppPaths.giftSent(started.giftId));
        case PaymentOutcome.failed:
          setState(() => _error = 'Ödəniş alınmadı. Yenidən cəhd edə bilərsən.');
        case PaymentOutcome.closed || null:
          setState(() => _error = 'Ödəniş tamamlanmadı. Hədiyyə ödənişdən sonra göndəriləcək.');
      }
    } on Object catch (e) {
      setState(() => _error = errorMessage(e));
    } finally {
      if (mounted) {
        setState(() => _submitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: _store,
    builder: (context, _) {
      final step = _store.step;
      final last = step == GiftFlowStore.stepTitles.length - 1;
      return PopScope(
        canPop: step == 0,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) {
            _back();
          }
        },
        child: Scaffold(
          appBar: AppBar(
            title: Text('Hədiyyə et · ${step + 1}/${GiftFlowStore.stepTitles.length}'),
            bottom: PreferredSize(
              preferredSize: const Size.fromHeight(4),
              child: LinearProgressIndicator(value: (step + 1) / GiftFlowStore.stepTitles.length),
            ),
          ),
          body: FutureBuilder<void>(
            future: _preset,
            builder: (context, snapshot) {
              if (snapshot.connectionState != ConnectionState.done) {
                return const Center(child: CircularProgressIndicator());
              }
              if (snapshot.hasError && _store.scope == null && widget.businessId != null) {
                return ErrorRetry(message: errorMessage(snapshot.error!), onRetry: () => context.pop());
              }
              return ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Text(GiftFlowStore.stepTitles[step], style: Theme.of(context).textTheme.headlineMedium),
                  const SizedBox(height: 16),
                  switch (step) {
                    0 => WhatStep(store: _store, lockedBusiness: widget.businessId != null),
                    1 => WhoStep(store: _store),
                    2 => ThemeStep(store: _store),
                    3 => WhenStep(store: _store),
                    4 => ExpiryStep(store: _store),
                    _ => SummaryStep(store: _store),
                  },
                  if (_error case final message?) ...[
                    const SizedBox(height: 12),
                    Semantics(
                      liveRegion: true,
                      child: Text(message, style: TextStyle(color: Theme.of(context).colorScheme.error)),
                    ),
                  ],
                ],
              );
            },
          ),
          bottomNavigationBar: SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                spacing: 12,
                children: [
                  if (step > 0) OutlinedButton(onPressed: _submitting ? null : _back, child: const Text('Geri')),
                  Expanded(
                    child: FilledButton(
                      onPressed: _submitting ? null : (last ? _pay : _next),
                      child: _submitting
                          ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2))
                          : Text(last ? 'Ödənişə keç' : 'Davam et'),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    },
  );
}
