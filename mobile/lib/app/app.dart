import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../core/state/notifier_scope.dart';
import '../features/auth/presentation/providers/session_store.dart';
import 'config/app_config.dart';
import 'router.dart';
import 'theme/app_theme.dart';

/// Kök widget: theme, sessiya scope-u və router.
class QonaqetApp extends StatefulWidget {
  const QonaqetApp({required this.config, required this.session, this.initialLocation, super.key});

  final AppConfig config;
  final SessionStore session;
  final String? initialLocation;

  @override
  State<QonaqetApp> createState() => _QonaqetAppState();
}

class _QonaqetAppState extends State<QonaqetApp> {
  late final GoRouter _router = createRouter(widget.session, initialLocation: widget.initialLocation ?? Routes.home);

  @override
  void dispose() {
    _router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => NotifierScope<SessionStore>(
        notifier: widget.session,
        child: MaterialApp.router(
          title: widget.config.appName,
          debugShowCheckedModeBanner: !widget.config.isProduction,
          theme: AppTheme.light(),
          routerConfig: _router,
        ),
      );
}
