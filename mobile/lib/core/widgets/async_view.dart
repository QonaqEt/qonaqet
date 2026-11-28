import 'package:flutter/material.dart';

import '../errors/api_exception.dart';

/// Yüklə → göstər → xəta və "Yenidən cəhd et". Ekranların ortaq yükləmə vəziyyəti (öz kiçik pattern-imiz).
class AsyncView<T> extends StatefulWidget {
  const AsyncView({required this.load, required this.builder, this.compact = false, super.key});

  final Future<T> Function() load;
  final Widget Function(BuildContext context, T data, Future<void> Function() reload) builder;

  /// Bölmə daxilində (ana səhifə kartları): kiçik spinner və bir sətirlik xəta.
  final bool compact;

  @override
  State<AsyncView<T>> createState() => _AsyncViewState<T>();
}

class _AsyncViewState<T> extends State<AsyncView<T>> {
  T? _data;
  bool _loaded = false;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _reload();
  }

  Future<void> _reload() async {
    setState(() => _error = null);
    try {
      final data = await widget.load();
      if (mounted) {
        setState(() {
          _data = data;
          _loaded = true;
        });
      }
    } on Object catch (e) {
      if (mounted) {
        setState(() => _error = e);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_error case final error?) {
      return ErrorRetry(message: errorMessage(error), onRetry: _reload, compact: widget.compact);
    }
    if (!_loaded) {
      return Padding(
        padding: EdgeInsets.all(widget.compact ? 16 : 48),
        child: const Center(child: CircularProgressIndicator()),
      );
    }
    return widget.builder(context, _data as T, _reload);
  }
}

/// İstifadəçiyə göstərilən xəta mətni; ApiException olmayan xətanın detalı göstərilmir.
String errorMessage(Object error) =>
    error is ApiException ? error.userMessage : 'Nəsə alınmadı. Bir az sonra yenidən cəhd edin.';

class ErrorRetry extends StatelessWidget {
  const ErrorRetry({required this.message, required this.onRetry, this.compact = false, super.key});

  final String message;
  final VoidCallback onRetry;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: EdgeInsets.all(compact ? 12 : 32),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(message, textAlign: TextAlign.center, style: theme.textTheme.bodyMedium),
          TextButton(onPressed: onRetry, child: const Text('Yenidən cəhd et')),
        ],
      ),
    );
  }
}

/// Bölmə başlığı + istəyə bağlı "Hamısı" linki.
class SectionHeader extends StatelessWidget {
  const SectionHeader(this.title, {this.action, this.onAction, super.key});

  final String title;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(16, 24, 8, 8),
    child: Row(
      children: [
        Expanded(child: Text(title, style: Theme.of(context).textTheme.headlineSmall)),
        if (action case final label?) TextButton(onPressed: onAction, child: Text(label)),
      ],
    ),
  );
}

/// Boş siyahı mesajı.
class EmptyNote extends StatelessWidget {
  const EmptyNote(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
    child: Text(text, style: Theme.of(context).textTheme.bodyMedium),
  );
}
