import 'package:flutter/services.dart';

/// Seçilmiş sənəd. [bytes] yalnız ölçü limitə sığanda gəlir (böyük fayl yaddaşa oxunmur).
final class PickedDocument {
  const PickedDocument({required this.name, required this.mimeType, required this.sizeBytes, this.bytes});

  final String name;
  final String mimeType;
  final int sizeBytes;
  final Uint8List? bytes;
}

/// Sənəd seçimi tətbiqin öz platforma kanalı ilə (paket yoxdur — CLAUDE.md → Dependency policy):
/// Android `ACTION_OPEN_DOCUMENT`, iOS `UIDocumentPickerViewController` (`MainActivity` / `AppDelegate`).
/// Məzmun heç yerdə loglanmır.
class DocumentPicker {
  const DocumentPicker([MethodChannel? channel]) : _channel = channel ?? defaultChannel;

  static const defaultChannel = MethodChannel('az.qonaqet/documents');

  final MethodChannel _channel;

  /// İstifadəçi imtina edərsə boş siyahı.
  Future<List<PickedDocument>> pick({required List<String> mimeTypes, required int maxBytes, bool multiple = true}) async {
    final raw = await _channel.invokeListMethod<Object?>('pick', {
      'mimeTypes': mimeTypes,
      'maxBytes': maxBytes,
      'multiple': multiple,
    });
    return [
      for (final item in raw ?? const <Object?>[])
        if (item is Map)
          PickedDocument(
            name: item['name'] as String? ?? 'sənəd',
            mimeType: item['mimeType'] as String? ?? 'application/octet-stream',
            sizeBytes: (item['size'] as num?)?.toInt() ?? 0,
            bytes: item['bytes'] as Uint8List?,
          ),
    ];
  }
}
