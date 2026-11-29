import 'package:flutter/material.dart';

import '../../../../core/errors/api_exception.dart';
import '../../../../core/widgets/async_view.dart';
import 'redemption_errors.dart';

/// Təhvil/önizləmə xətası: backend-in Azərbaycan dilində mesajı və sabit xəta kodu (məs. `already_redeemed`), ki işçi müştəriyə
/// və ya dəstəyə dəqiq desin.
class RedemptionErrorView extends StatelessWidget {
  const RedemptionErrorView({required this.error, required this.onNewCode, this.onRetry, super.key});

  final Object error;
  final VoidCallback onNewCode;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final code = switch (error) {
      ProblemException(:final code) => code,
      _ => null,
    };
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Icon(Icons.error_outline, size: 56, color: theme.colorScheme.error),
          const SizedBox(height: 12),
          Semantics(
            liveRegion: true,
            child: Text(errorMessage(error), textAlign: TextAlign.center, style: theme.textTheme.titleMedium),
          ),
          if (code != null) ...[
            if (redemptionErrorHint(code) case final hint?) ...[
              const SizedBox(height: 8),
              Text(hint, key: const Key('error-hint'), textAlign: TextAlign.center, style: theme.textTheme.bodyMedium),
            ],
            const SizedBox(height: 4),
            Text('Xəta kodu: $code', key: const Key('error-code'), textAlign: TextAlign.center, style: theme.textTheme.bodySmall),
          ],
          const SizedBox(height: 24),
          FilledButton(onPressed: onNewCode, child: const Text('Yeni kod')),
          if (onRetry case final retry?) TextButton(onPressed: retry, child: const Text('Yenidən cəhd et')),
        ],
      ),
    );
  }
}
