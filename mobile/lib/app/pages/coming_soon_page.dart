import 'package:flutter/material.dart';

/// Hələ hazır olmayan bölmə (E15 task-ları ilə doldurulur).
class ComingSoonPage extends StatelessWidget {
  const ComingSoonPage({required this.title, super.key});

  final String title;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(title)),
    body: const Center(child: Text('Bu bölmə tezliklə açılacaq.')),
  );
}
