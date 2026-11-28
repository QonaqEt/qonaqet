import 'package:flutter/services.dart';

/// Sistem paylaşım pəncərəsi (E14-T07): Android `ACTION_SEND`, iOS `UIActivityViewController`.
///
/// Mətn və link **bir mətn** kimi göndərilir — link ayrıca sətirdə, sonda. WhatsApp və Telegram belə mətndə
/// linki tanıyır, kliklənən edir və önizləmə (Open Graph) göstərir.
class ShareSheet {
  const ShareSheet([MethodChannel? channel]) : _channel = channel ?? defaultChannel;

  static const defaultChannel = MethodChannel('az.qonaqet/share_sheet');

  final MethodChannel _channel;

  /// [subject] email kimi tətbiqlərdə mövzu olur; [title] Android chooser-in başlığıdır.
  Future<void> share(String text, {Uri? link, String? subject, String? title}) =>
      _channel.invokeMethod<void>('share', {
        'text': compose(text, link),
        'subject': ?subject,
        'title': ?title,
      });

  /// `"Sənə hədiyyə var 🎁\n\nhttps://qonaqet.az/g/…"`
  static String compose(String text, Uri? link) {
    final message = text.trim();
    if (link == null) {
      return message;
    }
    return message.isEmpty ? link.toString() : '$message\n\n$link';
  }
}
