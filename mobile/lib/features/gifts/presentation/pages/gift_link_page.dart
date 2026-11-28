import 'package:flutter/material.dart';

/// `{PublicBaseUrl}/g/:token` tətbiqdə açılanda (App Links / Universal Links — E14-T09).
///
/// Token bearer credential-dır: ekranda göstərilmir və loglanmır. Hədiyyə kartı, QR və "Hesabıma əlavə et"
/// E15-də bu səhifəyə gəlir (`GET public/gifts/{token}`).
class GiftLinkPage extends StatelessWidget {
  const GiftLinkPage({required this.token, super.key});

  final String token;

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Hədiyyə')),
        body: const Center(child: Text('Sənə hədiyyə var 🎁')),
      );
}
