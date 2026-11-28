import 'package:flutter/material.dart';

/// Auth addımlarının ortaq çərçivəsi: başlıq, izah, forma, xəta və əsas düymə.
/// Yekun vizual dizayn UI həmkarından gələcək; burada yalnız theme token-ləri işlədilir.
class AuthScaffold extends StatelessWidget {
  const AuthScaffold({
    required this.title,
    required this.subtitle,
    required this.field,
    required this.actionLabel,
    required this.onAction,
    this.busy = false,
    this.error,
    this.footer,
    super.key,
  });

  final String title;
  final String subtitle;
  final Widget field;
  final String actionLabel;
  final VoidCallback onAction;
  final bool busy;
  final String? error;
  final Widget? footer;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Scaffold(
      appBar: AppBar(),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            Text(title, style: theme.textTheme.headlineLarge),
            const SizedBox(height: 8),
            Text(subtitle, style: theme.textTheme.bodyLarge),
            const SizedBox(height: 24),
            field,
            if (error case final message?) ...[
              const SizedBox(height: 12),
              Semantics(
                liveRegion: true,
                child: Text(message, style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.error)),
              ),
            ],
            const SizedBox(height: 24),
            FilledButton(
              onPressed: busy ? null : onAction,
              child: busy
                  ? const SizedBox.square(dimension: 20, child: CircularProgressIndicator(strokeWidth: 2))
                  : Text(actionLabel),
            ),
            if (footer case final footer?) ...[const SizedBox(height: 12), footer],
          ],
        ),
      ),
    );
  }
}
