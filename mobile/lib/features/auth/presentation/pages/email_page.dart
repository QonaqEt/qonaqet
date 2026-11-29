import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/di/app_scope.dart';
import '../../../../core/errors/api_exception.dart';
import '../../../../core/state/notifier_scope.dart';
import '../../domain/repositories/auth_repository.dart';
import '../providers/session_store.dart';
import '../widgets/auth_scaffold.dart';

/// Addım 1: email.
class EmailPage extends StatefulWidget {
  const EmailPage({super.key});

  static final _emailPattern = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');

  @override
  State<EmailPage> createState() => _EmailPageState();
}

class _EmailPageState extends State<EmailPage> {
  final _email = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _error = NotifierScope.read<SessionStore>(context).expiredMessage;
  }

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final email = _email.text.trim().toLowerCase();
    if (!EmailPage._emailPattern.hasMatch(email)) {
      setState(() => _error = 'Düzgün email ünvanı daxil edin.');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await context.get<AuthRepository>().sendCode(email);
      if (mounted) {
        // `from` saxlanır ki, girişdən sonra açılan səhifəyə (məs. `/g/:token`) qayıdılsın.
        final from = GoRouterState.of(context).uri.queryParameters['from'];
        unawaited(
          context.push(Uri(path: '/auth/code', queryParameters: {'email': email, 'from': ?from}).toString()),
        );
      }
    } on ApiException catch (e) {
      setState(() => _error = e.userMessage);
    } finally {
      if (mounted) {
        setState(() => _busy = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) => AuthScaffold(
        title: 'Xoş gəldin!',
        subtitle: 'Email ünvanını yaz, sənə 6 rəqəmli giriş kodu göndərək.',
        busy: _busy,
        error: _error,
        actionLabel: 'Kod göndər',
        onAction: _send,
        field: TextField(
          key: const Key('email'),
          controller: _email,
          keyboardType: TextInputType.emailAddress,
          autofillHints: const [AutofillHints.email],
          autocorrect: false,
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => _send(),
          decoration: const InputDecoration(labelText: 'Email'),
        ),
      );
}
