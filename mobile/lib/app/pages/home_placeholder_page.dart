import 'package:flutter/material.dart';

import '../../core/state/notifier_scope.dart';
import '../../features/auth/presentation/providers/session_store.dart';

/// Ana səhifənin yeri (E15: tablar, kampaniyalar, yaxın bizneslər). Hələlik giriş/çıxışı yoxlamaq üçün.
class HomePlaceholderPage extends StatelessWidget {
  const HomePlaceholderPage({super.key});

  @override
  Widget build(BuildContext context) {
    final session = NotifierScope.of<SessionStore>(context);
    return Scaffold(
      appBar: AppBar(title: const Text('QONAQET')),
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text('Salam, ${session.user?.firstName ?? ''}!', style: Theme.of(context).textTheme.headlineMedium),
            const SizedBox(height: 16),
            OutlinedButton(onPressed: session.logout, child: const Text('Çıxış')),
          ],
        ),
      ),
    );
  }
}
