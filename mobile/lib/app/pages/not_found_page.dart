import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

class NotFoundPage extends StatelessWidget {
  const NotFoundPage({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(),
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('Səhifə tapılmadı.'),
              TextButton(onPressed: () => context.go('/'), child: const Text('Ana səhifə')),
            ],
          ),
        ),
      );
}
