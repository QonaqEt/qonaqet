import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../core/push/push_messaging.dart';
import '../core/state/notifier_scope.dart';
import '../features/auth/presentation/providers/session_store.dart';
import 'config/app_config.dart';
import 'push_registrar.dart';
import 'router.dart';
import 'theme/app_theme.dart';

/// Kök widget: theme, sessiya scope-u, router və push bildirişlərinin göstərilməsi.
class QonaqetApp extends StatefulWidget {
  const QonaqetApp({
    required this.config,
    required this.session,
    this.push,
    this.initialLocation,
    super.key,
  });

  final AppConfig config;
  final SessionStore session;
  final PushRegistrar? push;
  final String? initialLocation;

  @override
  State<QonaqetApp> createState() => _QonaqetAppState();
}

class _QonaqetAppState extends State<QonaqetApp> {
  final _messenger = GlobalKey<ScaffoldMessengerState>();
  late final GoRouter _router = createRouter(widget.session, initialLocation: widget.initialLocation ?? Routes.home);

  @override
  void initState() {
    super.initState();
    widget.push
      ?..showForeground = _showForeground
      ..navigate = _router.go;
  }

  /// Android ön planda sistem bildirişi göstərmir — tətbiq daxilində banner (iOS-da sistem də göstərir).
  void _showForeground(PushMessage message) {
    final text = [message.title, message.body].whereType<String>().where((t) => t.isNotEmpty).join('\n');
    if (text.isEmpty) {
      return;
    }
    final route = pushRoute(message.data);
    _messenger.currentState?.showSnackBar(
      SnackBar(
        content: Text(text),
        action: route == null ? null : SnackBarAction(label: 'Bax', onPressed: () => _router.go(route)),
      ),
    );
  }

  @override
  void dispose() {
    widget.push
      ?..showForeground = null
      ..navigate = null;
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
          scaffoldMessengerKey: _messenger,
          routerConfig: _router,
        ),
      );
}
