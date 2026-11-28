import 'package:flutter/material.dart';

/// Saxlanan sessiya yoxlanarkən.
class SplashPage extends StatelessWidget {
  const SplashPage({super.key});

  @override
  Widget build(BuildContext context) => const Scaffold(body: Center(child: CircularProgressIndicator()));
}
