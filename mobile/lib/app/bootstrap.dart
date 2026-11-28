import 'dart:async';

import 'package:flutter/widgets.dart';

import '../core/di/app_scope.dart';
import '../features/auth/presentation/providers/session_store.dart';
import 'app.dart';
import 'config/app_config.dart';
import 'di.dart';

/// Bütün flavor-ların ortaq başlanğıcı.
Future<void> bootstrap(AppConfig config) async {
  WidgetsFlutterBinding.ensureInitialized();
  final locator = configureDependencies(config);
  final session = locator.get<SessionStore>();
  unawaited(session.restore());
  runApp(AppScope(locator: locator, child: QonaqetApp(config: config, session: session)));
}
